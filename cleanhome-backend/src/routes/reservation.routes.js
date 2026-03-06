const express = require('express');
const router = express.Router();
const reservationController = require('../controllers/reservationController');
const { authenticateToken } = require('../middlewares/auth.middleware');
const db = require('../config/database');
const { createNotification } = require('../helpers/notification.helper');

// Types de nettoyage disponibles (pas besoin d'auth)
router.get('/types', (req, res) => {
  res.json({
    success: true,
    data: [
      { value: 'maison', label: 'Maison', description: 'Nettoyage de maison ou appartement' },
      { value: 'voiture', label: 'Voiture', description: 'Nettoyage de véhicule' },
      { value: 'batiment', label: 'Bâtiment', description: 'Nettoyage de bâtiment commercial' },
      { value: 'bureau', label: 'Bureau', description: 'Nettoyage de bureau' },
      { value: 'jardin', label: 'Jardin', description: 'Entretien de jardin' },
    ]
  });
});

// Toutes les routes suivantes nécessitent une authentification
router.use(authenticateToken);

// Stats client
router.get('/stats/client', async (req, res) => {
  try {
    const client_id = req.user.id;
    const [stats] = await db.query(
      `SELECT
        COUNT(*) as total,
        SUM(CASE WHEN statut = 'en_cours' OR statut = 'affectee' THEN 1 ELSE 0 END) as en_cours,
        SUM(CASE WHEN statut = 'terminee' THEN 1 ELSE 0 END) as terminees,
        SUM(CASE WHEN statut = 'annulee' THEN 1 ELSE 0 END) as annulees,
        SUM(CASE WHEN statut = 'en_attente' THEN 1 ELSE 0 END) as en_attente
      FROM reservations WHERE client_id = ?`,
      [client_id]
    );
    const [depenses] = await db.query(
      `SELECT COALESCE(SUM(montant_total), 0) as total_depenses
       FROM paiements WHERE client_id = ? AND statut = 'valide'`,
      [client_id]
    );
    res.json({ success: true, data: { ...stats[0], total_depenses: depenses[0].total_depenses } });
  } catch (error) {
    console.error('Erreur stats client:', error);
    res.status(500).json({ success: false, message: 'Erreur serveur' });
  }
});

// Stats nettoyeur
router.get('/stats/nettoyeur', async (req, res) => {
  try {
    const nettoyeur_id = req.user.id;
    const [missions] = await db.query(
      `SELECT
        COUNT(*) as total,
        SUM(CASE WHEN r.statut = 'en_cours' OR r.statut = 'affectee' THEN 1 ELSE 0 END) as en_cours,
        SUM(CASE WHEN r.statut = 'terminee' THEN 1 ELSE 0 END) as terminees
      FROM reservations r
      JOIN affectations a ON r.id = a.reservation_id
      WHERE a.nettoyeur_id = ?`,
      [nettoyeur_id]
    );
    // Revenus confirmés (paiements validés, après commission 10%)
    const [revenusPaies] = await db.query(
      `SELECT COALESCE(SUM(montant_nettoyeur), 0) as revenus_paies
       FROM paiements WHERE nettoyeur_id = ? AND statut = 'valide'`,
      [nettoyeur_id]
    );
    // Revenus estimés (prix des candidatures acceptées pour missions terminées, sans paiement encore)
    const [revenusEstimes] = await db.query(
      `SELECT COALESCE(SUM(c.prix_propose * 0.90), 0) as revenus_estimes
       FROM candidatures c
       JOIN reservations r ON c.reservation_id = r.id
       JOIN affectations a ON r.id = a.reservation_id AND a.nettoyeur_id = c.nettoyeur_id
       LEFT JOIN paiements p ON r.id = p.reservation_id
       WHERE c.nettoyeur_id = ? AND c.statut = 'acceptee' AND r.statut = 'terminee' AND p.id IS NULL`,
      [nettoyeur_id]
    );
    const [profil] = await db.query(
      'SELECT note_moyenne, nombre_avis FROM nettoyeurs WHERE id = ?',
      [nettoyeur_id]
    );
    const total_revenus = Math.round((parseFloat(revenusPaies[0].revenus_paies) + parseFloat(revenusEstimes[0].revenus_estimes)) * 100) / 100;
    res.json({
      success: true,
      data: {
        ...missions[0],
        total_revenus: total_revenus.toFixed(2),
        revenus_paies: revenusPaies[0].revenus_paies,
        revenus_en_attente: revenusEstimes[0].revenus_estimes,
        note_moyenne: profil[0]?.note_moyenne || 0,
        nombre_avis: profil[0]?.nombre_avis || 0
      }
    });
  } catch (error) {
    console.error('Erreur stats nettoyeur:', error);
    res.status(500).json({ success: false, message: 'Erreur serveur' });
  }
});

// GET /api/reservations/disponibles/count — nombre d'offres disponibles pour le nettoyeur
router.get('/disponibles/count', async (req, res) => {
  try {
    if (req.user.type !== 'nettoyeur') {
      return res.status(403).json({ success: false, message: 'Accès refusé' });
    }
    const nettoyeur_id = req.user.id;
    const since = req.query.since; // timestamp de la dernière visite

    let query = `SELECT COUNT(*) as count FROM offres
       WHERE statut = 'active'
       AND reservation_id NOT IN (SELECT reservation_id FROM candidatures WHERE nettoyeur_id = ?)`;
    const params = [nettoyeur_id];

    if (since) {
      query += ` AND created_at > ?`;
      params.push(new Date(since));
    }

    const [result] = await db.query(query, params);
    res.status(200).json({ success: true, count: result[0].count });
  } catch (error) {
    console.error('Erreur count offres disponibles:', error);
    res.status(500).json({ success: false, message: 'Erreur serveur' });
  }
});

// GET /api/reservations/disponibles — toutes les réservations en attente (pour nettoyeurs)
router.get('/disponibles', async (req, res) => {
  try {
    if (req.user.type !== 'nettoyeur') {
      return res.status(403).json({ success: false, message: 'Accès refusé' });
    }

    const nettoyeur_id = req.user.id;

    const [reservations] = await db.query(
      `SELECT r.*, tl.nom as type_service,
              c.nom as client_nom, c.prenom as client_prenom,
              c.telephone as client_telephone, c.email as client_email,
              c.photo_profil as client_photo,
              c.ville as client_ville, c.latitude as client_latitude, c.longitude as client_longitude,
              o.id as offre_id, o.statut as offre_statut
       FROM offres o
       JOIN reservations r ON o.reservation_id = r.id
       JOIN clients c ON r.client_id = c.id
       LEFT JOIN types_lieu tl ON r.type_lieu_id = tl.id
       WHERE o.statut = 'active'
       AND o.reservation_id NOT IN (
         SELECT reservation_id FROM candidatures WHERE nettoyeur_id = ?
       )
       ORDER BY o.created_at DESC`,
      [nettoyeur_id]
    );

    // Charger les détails spécifiques pour chaque réservation
    const mapped = await Promise.all(reservations.map(async (r) => {
      let details = null;
      const ts = r.type_service || '';
      try {
        let d;
        if (ts === 'maison') { [d] = await db.query('SELECT * FROM details_maison WHERE reservation_id = ?', [r.id]); }
        else if (ts === 'voiture') { [d] = await db.query('SELECT * FROM details_voiture WHERE reservation_id = ?', [r.id]); }
        else if (ts === 'batiment') { [d] = await db.query('SELECT * FROM details_batiment WHERE reservation_id = ?', [r.id]); }
        else if (ts === 'bureau') { [d] = await db.query('SELECT * FROM details_bureau WHERE reservation_id = ?', [r.id]); }
        else if (ts === 'jardin') { [d] = await db.query('SELECT * FROM details_jardin WHERE reservation_id = ?', [r.id]); }
        if (d && d.length) details = d[0];
      } catch { /* tables may not exist */ }

      return {
        ...r,
        titre: r.commentaire_client || r.type_service || 'Mission de nettoyage',
        date_service: r.date_reservation,
        adresse_service: r.adresse,
        prix_propose: r.prix_propose_client,
        details,
      };
    }));

    res.status(200).json({ success: true, data: mapped });
  } catch (error) {
    console.error('Erreur récupération offres:', error);
    res.status(500).json({ success: false, message: 'Erreur lors de la récupération des offres' });
  }
});

// Routes CLIENT
router.post('/', reservationController.createReservation);

// GET /api/reservations/nettoyeur — missions du nettoyeur connecté
router.get('/nettoyeur', async (req, res) => {
  try {
    const nettoyeur_id = req.user.id;
    const [missions] = await db.query(
      `SELECT r.*, tl.nom as type_service,
              c.nom as client_nom, c.prenom as client_prenom,
              c.telephone as client_telephone, c.email as client_email
       FROM reservations r
       JOIN clients c ON r.client_id = c.id
       LEFT JOIN types_lieu tl ON r.type_lieu_id = tl.id
       JOIN affectations a ON r.id = a.reservation_id
       WHERE a.nettoyeur_id = ?
       ORDER BY r.date_reservation DESC`,
      [nettoyeur_id]
    );

    const mapped = missions.map(r => ({
      ...r,
      titre: r.commentaire_client || r.type_service || 'Mission',
      date_service: r.date_reservation,
      adresse_service: r.adresse,
      prix_propose: r.prix_propose_client,
    }));

    res.status(200).json({ success: true, data: mapped });
  } catch (error) {
    console.error('Erreur récupération missions nettoyeur:', error);
    res.status(500).json({ success: false, message: 'Erreur lors de la récupération des missions' });
  }
});

// GET /api/reservations — réservations du client connecté
router.get('/', async (req, res) => {
  try {
    const client_id = req.user.id;
    const [reservations] = await db.query(
      `SELECT r.*, tl.nom as type_service,
        n.prenom as nettoyeur_prenom, n.nom as nettoyeur_nom, n.telephone as nettoyeur_telephone, n.email as nettoyeur_email
       FROM reservations r
       LEFT JOIN types_lieu tl ON r.type_lieu_id = tl.id
       LEFT JOIN affectations a ON r.id = a.reservation_id
       LEFT JOIN nettoyeurs n ON a.nettoyeur_id = n.id
       WHERE r.client_id = ?
       ORDER BY r.created_at DESC`,
      [client_id]
    );

    const mapped = reservations.map(r => ({
      ...r,
      titre: r.commentaire_client || r.type_service || 'Réservation',
      date_service: r.date_reservation,
      adresse_service: r.adresse,
      prix_propose: r.prix_propose_client,
    }));

    res.status(200).json({ success: true, data: mapped });
  } catch (error) {
    console.error('Erreur récupération réservations client:', error);
    res.status(500).json({ success: false, message: 'Erreur lors de la récupération des réservations' });
  }
});

// Routes communes (/:id doit être À LA FIN)
router.get('/:id', reservationController.getReservationById);
router.put('/:id/cancel', reservationController.cancelReservation);

// Modifier une réservation (CLIENT, seulement si en_attente)
router.put('/:id/modifier', async (req, res) => {
  try {
    const { id } = req.params;
    const user_id = req.user.id;
    const { date_service, heure_debut, adresse_service, ville, prix_propose, description } = req.body;

    const [reservation] = await db.query('SELECT * FROM reservations WHERE id = ?', [id]);

    if (reservation.length === 0) {
      return res.status(404).json({ success: false, message: 'Réservation non trouvée' });
    }

    const resaData = reservation[0];

    if (resaData.client_id !== user_id) {
      return res.status(403).json({ success: false, message: 'Non autorisé' });
    }

    if (resaData.statut !== 'en_attente') {
      return res.status(400).json({ success: false, message: 'Seules les réservations en attente peuvent être modifiées' });
    }

    await db.query(
      `UPDATE reservations SET
        date_reservation = COALESCE(?, date_reservation),
        heure_debut = COALESCE(?, heure_debut),
        adresse = COALESCE(?, adresse),
        ville = COALESCE(?, ville),
        prix_propose_client = COALESCE(?, prix_propose_client),
        commentaire_client = COALESCE(?, commentaire_client)
       WHERE id = ?`,
      [date_service || null, heure_debut || null, adresse_service || null, ville || null, prix_propose || null, description || null, id]
    );

    res.status(200).json({ success: true, message: 'Réservation modifiée avec succès' });
  } catch (error) {
    console.error('Erreur modification réservation:', error);
    res.status(500).json({ success: false, message: 'Erreur lors de la modification' });
  }
});

// Annuler une réservation
router.put('/:id/annuler', async (req, res) => {
  try {
    const { id } = req.params;
    const user_id = req.user.id;
    const { motif_annulation } = req.body || {};

    const [reservation] = await db.query('SELECT * FROM reservations WHERE id = ?', [id]);

    if (reservation.length === 0) {
      return res.status(404).json({ success: false, message: 'Réservation non trouvée' });
    }

    const resaData = reservation[0];

    if (resaData.client_id !== user_id) {
      return res.status(403).json({ success: false, message: 'Non autorisé' });
    }

    if (resaData.statut === 'annulee' || resaData.statut === 'terminee') {
      return res.status(400).json({ success: false, message: `Impossible d'annuler cette réservation` });
    }

    // Vérifier la règle : annulation interdite moins d'1 heure avant le service
    const dateService = new Date(resaData.date_reservation);
    if (resaData.heure_debut) {
      const [h, m] = resaData.heure_debut.split(':');
      dateService.setHours(parseInt(h), parseInt(m), 0, 0);
    }
    const oneHourBefore = new Date(dateService.getTime() - 60 * 60 * 1000);
    if (new Date() >= oneHourBefore) {
      return res.status(400).json({ success: false, message: `Annulation impossible moins d'une heure avant le service` });
    }

    await db.query('UPDATE reservations SET statut = ? WHERE id = ?', ['annulee', id]);
    await db.query("UPDATE offres SET statut = 'annulee' WHERE reservation_id = ?", [id]);

    // Notifier le nettoyeur si affecté
    const [aff] = await db.query('SELECT nettoyeur_id FROM affectations WHERE reservation_id = ?', [id]);
    if (aff.length > 0) {
      await createNotification(
        'nettoyeur', aff[0].nettoyeur_id, 'reservation_annulee',
        'Réservation annulée',
        'Le client a annulé une réservation qui vous était attribuée',
        '/reservations'
      );
    }

    res.status(200).json({ success: true, message: 'Réservation annulée avec succès' });
  } catch (error) {
    console.error('Erreur annulation réservation:', error);
    res.status(500).json({ success: false, message: 'Erreur lors de l\'annulation' });
  }
});

// Terminer une mission (nettoyeur)
router.put('/:id/terminer', async (req, res) => {
  try {
    const { id } = req.params;
    const nettoyeur_id = req.user.id;

    // Vérifier que le nettoyeur est bien affecté à cette réservation
    const [affectation] = await db.query(
      'SELECT * FROM affectations WHERE reservation_id = ? AND nettoyeur_id = ?',
      [id, nettoyeur_id]
    );

    if (affectation.length === 0) {
      return res.status(403).json({ success: false, message: 'Non autorisé' });
    }

    const [reservation] = await db.query('SELECT statut FROM reservations WHERE id = ?', [id]);

    if (reservation.length === 0) {
      return res.status(404).json({ success: false, message: 'Réservation non trouvée' });
    }

    if (reservation[0].statut === 'terminee') {
      return res.status(400).json({ success: false, message: 'Cette mission est déjà terminée' });
    }

    if (reservation[0].statut === 'annulee') {
      return res.status(400).json({ success: false, message: 'Cette mission a été annulée' });
    }

    await db.query('UPDATE reservations SET statut = ? WHERE id = ?', ['terminee', id]);

    // Notifier le client
    const [resa] = await db.query('SELECT client_id FROM reservations WHERE id = ?', [id]);
    if (resa.length > 0) {
      await createNotification(
        'client', resa[0].client_id, 'mission_terminee',
        'Mission terminée',
        'Le nettoyeur a marqué votre mission comme terminée. Vous pouvez maintenant noter et payer.',
        '/reservations'
      );
    }

    res.status(200).json({ success: true, message: 'Mission terminée avec succès' });
  } catch (error) {
    console.error('Erreur terminer mission:', error);
    res.status(500).json({ success: false, message: 'Erreur lors de la mise à jour' });
  }
});

module.exports = router;
