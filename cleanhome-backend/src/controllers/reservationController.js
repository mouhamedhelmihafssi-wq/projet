const db = require('../config/database');
const { createNotification } = require('../helpers/notification.helper');

// Mapper type_service string vers type_lieu_id
const TYPE_SERVICE_MAP = {
  'maison': 1,
  'voiture': 2,
  'batiment': 3,
  'bureau': 4,
  'jardin': 5,
};

const TYPE_ID_MAP = {
  1: 'maison',
  2: 'voiture',
  3: 'batiment',
  4: 'bureau',
  5: 'jardin',
};

// S'assurer que les types_lieu existent
const ensureTypesLieu = async () => {
  const types = [
    [1, 'maison', 'Nettoyage de maison'],
    [2, 'voiture', 'Nettoyage de voiture'],
    [3, 'batiment', 'Nettoyage de bâtiment'],
    [4, 'bureau', 'Nettoyage de bureau'],
    [5, 'jardin', 'Entretien de jardin'],
  ];
  for (const [id, nom, desc] of types) {
    await db.query(
      'INSERT IGNORE INTO types_lieu (id, nom, description) VALUES (?, ?, ?)',
      [id, nom, desc]
    );
  }
};
ensureTypesLieu().catch(console.error);

// Créer une réservation (CLIENT uniquement)
exports.createReservation = async (req, res) => {
  try {
    if (req.user.type !== 'client') {
      return res.status(403).json({ success: false, message: 'Seuls les clients peuvent créer des réservations' });
    }

    const { type_service, description, adresse_service, ville, code_postal, date_service, heure_debut, duree_estimee, prix_propose, titre, latitude, longitude, details } = req.body;

    const client_id = req.user.id;
    const type_lieu_id = TYPE_SERVICE_MAP[type_service] || 1;

    const [result] = await db.query(
      `INSERT INTO reservations (client_id, type_lieu_id, date_reservation, heure_debut, heure_fin, adresse, ville, code_postal, latitude, longitude, prix_propose_client, commentaire_client, statut)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [client_id, type_lieu_id, date_service, heure_debut, null, adresse_service, ville, code_postal, latitude || null, longitude || null, prix_propose, description || titre, 'en_attente']
    );

    const reservationId = result.insertId;

    // Insérer les détails spécifiques
    if (details && type_service) {
      try {
        switch (type_service) {
          case 'maison':
            await db.query(
              'INSERT INTO details_maison (reservation_id, nombre_chambres, nombre_etages, nombre_salles_bain, type_service) VALUES (?, ?, ?, ?, ?)',
              [reservationId, details.nombre_chambres, details.nombre_etages, details.nombre_salles_bain, details.type_service_detail]
            );
            break;
          case 'voiture':
            await db.query(
              'INSERT INTO details_voiture (reservation_id, nom_voiture, type_voiture, zone_nettoyage) VALUES (?, ?, ?, ?)',
              [reservationId, details.nom_voiture, details.type_voiture, details.zone_nettoyage]
            );
            break;
          case 'batiment':
            await db.query(
              'INSERT INTO details_batiment (reservation_id, nombre_etages, avec_ascenseur) VALUES (?, ?, ?)',
              [reservationId, details.nombre_etages, details.avec_ascenseur ? 1 : 0]
            );
            break;
          case 'bureau':
            await db.query(
              'INSERT INTO details_bureau (reservation_id, surface, avec_cuisine, avec_toilette, type_service) VALUES (?, ?, ?, ?, ?)',
              [reservationId, details.surface, details.avec_cuisine ? 1 : 0, details.avec_toilette ? 1 : 0, details.type_service_detail]
            );
            break;
          case 'jardin':
            await db.query(
              'INSERT INTO details_jardin (reservation_id, surface, avec_gazon, avec_arbres, avec_piscine, type_service) VALUES (?, ?, ?, ?, ?, ?)',
              [reservationId, details.surface, details.avec_gazon ? 1 : 0, details.avec_arbres ? 1 : 0, details.avec_piscine ? 1 : 0, details.type_service_detail]
            );
            break;
        }
      } catch (detailError) {
        console.error('Erreur insertion détails:', detailError);
      }
    }

    // Créer l'offre correspondante dans la table offres
    await db.query(
      `INSERT INTO offres (reservation_id, client_id, type_service, titre, description, ville, adresse, date_service, heure_debut, prix_propose, statut)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')`,
      [reservationId, client_id, type_service, titre || description, description, ville, adresse_service, date_service, heure_debut, prix_propose]
    );

    res.status(201).json({
      success: true,
      message: 'Réservation créée avec succès',
      data: { id: reservationId, type_service, statut: 'en_attente' }
    });

    // Notifier tous les nettoyeurs (en arrière-plan, sans bloquer la réponse)
    (async () => {
      try {
        const [nettoyeurs] = await db.query('SELECT id FROM nettoyeurs');
        const typeLabel = type_service ? type_service.charAt(0).toUpperCase() + type_service.slice(1) : 'Nettoyage';
        await Promise.all(nettoyeurs.map(n =>
          createNotification(
            'nettoyeur', n.id, 'nouvelle_offre',
            'Nouvelle offre disponible',
            `Un client cherche un service de nettoyage (${typeLabel}). Consultez les offres !`,
            '/offres'
          )
        ));
      } catch (e) { console.error('Erreur envoi notifications nettoyeurs:', e); }
    })();

  } catch (error) {
    console.error('Erreur création réservation:', error);
    res.status(500).json({ success: false, message: 'Erreur lors de la création de la réservation', error: error.message });
  }
};

// Récupérer les réservations du client connecté
exports.getMyReservations = async (req, res) => {
  try {
    if (req.user.type !== 'client') {
      return res.status(403).json({ success: false, message: 'Accès refusé' });
    }

    const [reservations] = await db.query(
      `SELECT r.*, tl.nom as type_service
       FROM reservations r
       LEFT JOIN types_lieu tl ON r.type_lieu_id = tl.id
       WHERE r.client_id = ?
       ORDER BY r.created_at DESC`,
      [req.user.id]
    );

    // Mapper les champs pour le frontend
    const mapped = reservations.map(r => ({
      ...r,
      titre: r.commentaire_client || r.type_service || 'Réservation',
      date_service: r.date_reservation,
      adresse_service: r.adresse,
      prix_propose: r.prix_propose_client,
    }));

    res.json({ success: true, data: mapped });

  } catch (error) {
    console.error('Erreur récupération réservations:', error);
    res.status(500).json({ success: false, message: 'Erreur lors de la récupération des réservations', error: error.message });
  }
};

// Récupérer une réservation spécifique
exports.getReservationById = async (req, res) => {
  try {
    const { id } = req.params;

    const [reservations] = await db.query(
      `SELECT r.*, tl.nom as type_service,
              c.nom as client_nom, c.prenom as client_prenom, c.telephone as client_telephone
       FROM reservations r
       LEFT JOIN types_lieu tl ON r.type_lieu_id = tl.id
       LEFT JOIN clients c ON r.client_id = c.id
       WHERE r.id = ?`,
      [id]
    );

    if (reservations.length === 0) {
      return res.status(404).json({ success: false, message: 'Réservation non trouvée' });
    }

    res.json({ success: true, data: reservations[0] });

  } catch (error) {
    console.error('Erreur récupération réservation:', error);
    res.status(500).json({ success: false, message: 'Erreur', error: error.message });
  }
};

// Annuler une réservation (CLIENT uniquement)
exports.cancelReservation = async (req, res) => {
  try {
    if (req.user.type !== 'client') {
      return res.status(403).json({ success: false, message: 'Seuls les clients peuvent annuler des réservations' });
    }

    const { id } = req.params;
    const [reservations] = await db.query('SELECT * FROM reservations WHERE id = ? AND client_id = ?', [id, req.user.id]);

    if (reservations.length === 0) {
      return res.status(404).json({ success: false, message: 'Réservation non trouvée' });
    }

    if (reservations[0].statut === 'terminee' || reservations[0].statut === 'annulee') {
      return res.status(400).json({ success: false, message: `Impossible d'annuler une réservation ${reservations[0].statut}` });
    }

    await db.query('UPDATE reservations SET statut = ? WHERE id = ?', ['annulee', id]);
    await db.query("UPDATE offres SET statut = 'annulee' WHERE reservation_id = ?", [id]);
    res.json({ success: true, message: 'Réservation annulée avec succès' });

  } catch (error) {
    console.error('Erreur annulation réservation:', error);
    res.status(500).json({ success: false, message: 'Erreur', error: error.message });
  }
};

// Récupérer les réservations disponibles (NETTOYEURS)
exports.getAvailableReservations = async (req, res) => {
  try {
    if (req.user.type !== 'nettoyeur') {
      return res.status(403).json({ success: false, message: 'Accès refusé' });
    }

    const [reservations] = await db.query(
      `SELECT r.*, tl.nom as type_service,
              c.nom as client_nom, c.prenom as client_prenom
       FROM reservations r
       JOIN clients c ON r.client_id = c.id
       LEFT JOIN types_lieu tl ON r.type_lieu_id = tl.id
       WHERE r.statut = 'en_attente'
       AND r.date_reservation >= CURDATE()
       ORDER BY r.created_at DESC`
    );

    const mapped = reservations.map(r => ({
      ...r,
      titre: r.commentaire_client || r.type_service || 'Mission',
      date_service: r.date_reservation,
      adresse_service: r.adresse,
      prix_propose: r.prix_propose_client,
    }));

    res.json({ success: true, data: mapped });

  } catch (error) {
    console.error('Erreur récupération réservations disponibles:', error);
    res.status(500).json({ success: false, message: 'Erreur', error: error.message });
  }
};

// Récupérer les réservations attribuées au nettoyeur
exports.getMyAssignedReservations = async (req, res) => {
  try {
    if (req.user.type !== 'nettoyeur') {
      return res.status(403).json({ success: false, message: 'Accès refusé' });
    }

    const [reservations] = await db.query(
      `SELECT r.*, tl.nom as type_service,
              c.nom as client_nom, c.prenom as client_prenom, c.telephone as client_telephone
       FROM reservations r
       JOIN clients c ON r.client_id = c.id
       LEFT JOIN types_lieu tl ON r.type_lieu_id = tl.id
       JOIN affectations a ON r.id = a.reservation_id
       WHERE a.nettoyeur_id = ?
       ORDER BY r.date_reservation ASC`,
      [req.user.id]
    );

    const mapped = reservations.map(r => ({
      ...r,
      titre: r.commentaire_client || r.type_service || 'Mission',
      date_service: r.date_reservation,
      adresse_service: r.adresse,
      prix_propose: r.prix_propose_client,
    }));

    res.json({ success: true, data: mapped });

  } catch (error) {
    console.error('Erreur récupération réservations attribuées:', error);
    res.status(500).json({ success: false, message: 'Erreur', error: error.message });
  }
};
