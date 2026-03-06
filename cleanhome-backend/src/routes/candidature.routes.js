const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middlewares/auth.middleware');
const db = require('../config/database');
const { createNotification } = require('../helpers/notification.helper');

// Lister les candidatures (selon le type d'utilisateur)
router.get('/', authenticateToken, async (req, res) => {
  try {
    const user_id = req.user.id;
    const user_type = req.user.type;

    let results;
    if (user_type === 'nettoyeur') {
      // Récupérer le profil du nettoyeur (spécialités + ville)
      const [nettoyeurRows] = await db.query(
        'SELECT specialites, ville FROM nettoyeurs WHERE id = ?',
        [user_id]
      );
      const nettoyeur = nettoyeurRows[0];
      let specialites = [];
      if (nettoyeur?.specialites) {
        try { specialites = JSON.parse(nettoyeur.specialites); } catch { specialites = []; }
      }

      // Filtrer par spécialités du nettoyeur et sa ville
      let query = `SELECT r.*, tl.nom as type_service,
                c.nom as client_nom, c.prenom as client_prenom,
                c.latitude as client_latitude, c.longitude as client_longitude
         FROM reservations r
         JOIN clients c ON r.client_id = c.id
         LEFT JOIN types_lieu tl ON r.type_lieu_id = tl.id
         WHERE r.statut = 'en_attente'
         AND r.id NOT IN (
           SELECT reservation_id FROM candidatures WHERE nettoyeur_id = ?
         )`;
      const params = [user_id];

      // Filtrer par type de service (spécialités)
      if (specialites.length > 0) {
        const typeIds = [];
        const typeMap = { maison: 1, voiture: 2, batiment: 3, bureau: 4, jardin: 5 };
        specialites.forEach(s => { if (typeMap[s]) typeIds.push(typeMap[s]); });
        if (typeIds.length > 0) {
          query += ` AND r.type_lieu_id IN (${typeIds.map(() => '?').join(',')})`;
          params.push(...typeIds);
        }
      }

      // Filtrer par ville du nettoyeur
      if (nettoyeur?.ville) {
        query += ` AND LOWER(r.ville) = LOWER(?)`;
        params.push(nettoyeur.ville);
      }

      query += ` ORDER BY r.created_at DESC`;

      [results] = await db.query(query, params);

      // Mapper les champs pour le frontend
      results = results.map(r => ({
        ...r,
        titre: r.commentaire_client || r.type_service || 'Mission de nettoyage',
        date_service: r.date_reservation,
        adresse_service: r.adresse,
        prix_propose: r.prix_propose_client,
      }));
    } else {
      // Pour un client : afficher les candidatures reçues pour ses réservations
      [results] = await db.query(
        `SELECT c.*, n.nom, n.prenom, n.telephone, n.email as nettoyeur_email,
                n.photo_profil, n.specialites, n.note_moyenne,
                tl.nom as type_service, r.date_reservation as date_service
         FROM candidatures c
         JOIN nettoyeurs n ON c.nettoyeur_id = n.id
         JOIN reservations r ON c.reservation_id = r.id
         LEFT JOIN types_lieu tl ON r.type_lieu_id = tl.id
         WHERE r.client_id = ?
         ORDER BY c.date_candidature DESC`,
        [user_id]
      );
    }

    res.status(200).json({ success: true, data: results });
  } catch (error) {
    console.error('Erreur liste candidatures:', error);
    res.status(500).json({ success: false, message: 'Erreur lors de la récupération des candidatures' });
  }
});

// Compter les postulations en attente du nettoyeur
router.get('/mes-postulations/count', authenticateToken, async (req, res) => {
  try {
    if (req.user.type !== 'nettoyeur') {
      return res.status(403).json({ success: false, message: 'Accès refusé' });
    }
    const [result] = await db.query(
      `SELECT COUNT(*) as count FROM candidatures WHERE nettoyeur_id = ? AND statut = 'en_attente'`,
      [req.user.id]
    );
    res.status(200).json({ success: true, count: result[0].count });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Erreur serveur' });
  }
});

// Mes postulations (nettoyeur voit ses propres candidatures)
router.get('/mes-postulations', authenticateToken, async (req, res) => {
  try {
    if (req.user.type !== 'nettoyeur') {
      return res.status(403).json({ success: false, message: 'Accès refusé' });
    }

    const nettoyeur_id = req.user.id;

    const [candidatures] = await db.query(
      `SELECT c.id, c.prix_propose as prix_candidature, c.message_motivation,
              c.statut as statut_candidature, c.date_candidature,
              r.id as reservation_id, r.date_reservation, r.heure_debut, r.adresse, r.ville,
              r.code_postal, r.prix_propose_client, r.commentaire_client, r.statut as statut_reservation,
              tl.nom as type_service,
              cl.nom as client_nom, cl.prenom as client_prenom, cl.telephone as client_telephone, cl.email as client_email
       FROM candidatures c
       JOIN reservations r ON c.reservation_id = r.id
       LEFT JOIN types_lieu tl ON r.type_lieu_id = tl.id
       JOIN clients cl ON r.client_id = cl.id
       WHERE c.nettoyeur_id = ?
       ORDER BY c.date_candidature DESC`,
      [nettoyeur_id]
    );

    res.status(200).json({ success: true, data: candidatures });
  } catch (error) {
    console.error('Erreur mes postulations:', error);
    res.status(500).json({ success: false, message: 'Erreur lors de la récupération des postulations' });
  }
});

// Créer une candidature (nettoyeur postule)
router.post('/', authenticateToken, async (req, res) => {
  try {
    const nettoyeur_id = req.user.id;
    const { reservation_id, prix_propose, message_motivation, prix_negociable } = req.body;

    const [reservation] = await db.query(
      'SELECT * FROM reservations WHERE id = ? AND statut = "en_attente"',
      [reservation_id]
    );

    if (reservation.length === 0) {
      return res.status(404).json({ success: false, message: 'Réservation non trouvée ou déjà attribuée' });
    }

    const [existing] = await db.query(
      'SELECT * FROM candidatures WHERE reservation_id = ? AND nettoyeur_id = ?',
      [reservation_id, nettoyeur_id]
    );

    if (existing.length > 0) {
      return res.status(400).json({ success: false, message: 'Vous avez déjà postulé pour cette réservation' });
    }

    const [result] = await db.query(
      'INSERT INTO candidatures (reservation_id, nettoyeur_id, prix_propose, message_motivation, prix_negociable, statut) VALUES (?, ?, ?, ?, ?, ?)',
      [reservation_id, nettoyeur_id, prix_propose, message_motivation, prix_negociable || 0, 'en_attente']
    );

    // Notifier le client
    await createNotification(
      'client', reservation[0].client_id, 'nouvelle_candidature',
      'Nouvelle candidature',
      'Un nettoyeur a postulé pour votre demande de nettoyage',
      '/reservations'
    );

    res.status(201).json({
      success: true,
      message: 'Candidature envoyée avec succès',
      data: { id: result.insertId, reservation_id, nettoyeur_id, statut: 'en_attente' }
    });
  } catch (error) {
    console.error('Erreur candidature:', error);
    res.status(500).json({ success: false, message: 'Erreur lors de l\'envoi de la candidature' });
  }
});

// Voir les candidatures pour une réservation (client)
router.get('/reservation/:reservation_id', authenticateToken, async (req, res) => {
  try {
    const { reservation_id } = req.params;
    const client_id = req.user.id;

    const [reservation] = await db.query(
      'SELECT * FROM reservations WHERE id = ? AND client_id = ?',
      [reservation_id, client_id]
    );

    if (reservation.length === 0) {
      return res.status(404).json({ success: false, message: 'Réservation non trouvée' });
    }

    const [candidatures] = await db.query(
      `SELECT c.id, c.prix_propose, c.message_motivation, c.prix_negociable, c.statut, c.date_candidature,
              n.nom, n.prenom, n.telephone, n.email, n.ville, n.region, n.photo_profil,
              n.latitude, n.longitude,
              n.specialites, n.experience_annees, n.note_moyenne, n.nombre_avis, n.description_profil
       FROM candidatures c
       JOIN nettoyeurs n ON c.nettoyeur_id = n.id
       WHERE c.reservation_id = ?
       ORDER BY c.date_candidature DESC`,
      [reservation_id]
    );

    res.status(200).json({ success: true, data: candidatures });
  } catch (error) {
    console.error('Erreur récupération candidatures:', error);
    res.status(500).json({ success: false, message: 'Erreur lors de la récupération des candidatures' });
  }
});

// Accepter une candidature (client)
router.put('/:candidature_id/accepter', authenticateToken, async (req, res) => {
  try {
    const { candidature_id } = req.params;
    const client_id = req.user.id;

    const [candidature] = await db.query(
      `SELECT c.*, r.client_id, r.statut as statut_reservation
       FROM candidatures c
       JOIN reservations r ON c.reservation_id = r.id
       WHERE c.id = ?`,
      [candidature_id]
    );

    if (candidature.length === 0) {
      return res.status(404).json({ success: false, message: 'Candidature non trouvée' });
    }

    if (candidature[0].client_id !== client_id) {
      return res.status(403).json({ success: false, message: 'Non autorisé' });
    }

    if (candidature[0].statut_reservation !== 'en_attente') {
      return res.status(400).json({ success: false, message: 'Cette réservation a déjà été attribuée' });
    }

    // Accepter la candidature
    await db.query('UPDATE candidatures SET statut = ? WHERE id = ?', ['acceptee', candidature_id]);

    // Créer l'affectation
    await db.query(
      'INSERT INTO affectations (reservation_id, nettoyeur_id, candidature_id) VALUES (?, ?, ?)',
      [candidature[0].reservation_id, candidature[0].nettoyeur_id, candidature_id]
    );

    // Mettre à jour la réservation
    await db.query('UPDATE reservations SET statut = ? WHERE id = ?', ['affectee', candidature[0].reservation_id]);

    // Marquer l'offre comme pourvue
    await db.query("UPDATE offres SET statut = 'pourvue' WHERE reservation_id = ?", [candidature[0].reservation_id]);

    // Refuser les autres candidatures
    await db.query(
      'UPDATE candidatures SET statut = ? WHERE reservation_id = ? AND id != ?',
      ['refusee', candidature[0].reservation_id, candidature_id]
    );

    // Notifier le nettoyeur accepté
    await createNotification(
      'nettoyeur', candidature[0].nettoyeur_id, 'candidature_acceptee',
      'Candidature acceptée !',
      'Votre candidature a été acceptée. Vous pouvez commencer la mission.',
      '/reservations'
    );

    res.status(200).json({
      success: true,
      message: 'Candidature acceptée avec succès',
      data: { candidature_id, reservation_id: candidature[0].reservation_id, nettoyeur_id: candidature[0].nettoyeur_id }
    });
  } catch (error) {
    console.error('Erreur acceptation candidature:', error);
    res.status(500).json({ success: false, message: 'Erreur lors de l\'acceptation de la candidature' });
  }
});

// Refuser une candidature (client)
router.put('/:candidature_id/refuser', authenticateToken, async (req, res) => {
  try {
    const { candidature_id } = req.params;
    const client_id = req.user.id;

    const [candidature] = await db.query(
      `SELECT c.*, r.client_id FROM candidatures c
       JOIN reservations r ON c.reservation_id = r.id
       WHERE c.id = ?`,
      [candidature_id]
    );

    if (candidature.length === 0) {
      return res.status(404).json({ success: false, message: 'Candidature non trouvée' });
    }

    if (candidature[0].client_id !== client_id) {
      return res.status(403).json({ success: false, message: 'Non autorisé' });
    }

    await db.query('UPDATE candidatures SET statut = ? WHERE id = ?', ['refusee', candidature_id]);

    await createNotification(
      'nettoyeur', candidature[0].nettoyeur_id, 'candidature_refusee',
      'Candidature refusée',
      'Votre candidature n\'a pas été retenue pour cette mission.',
      '/reservations'
    );

    res.status(200).json({ success: true, message: 'Candidature refusée' });
  } catch (error) {
    console.error('Erreur refus candidature:', error);
    res.status(500).json({ success: false, message: 'Erreur serveur' });
  }
});

module.exports = router;
