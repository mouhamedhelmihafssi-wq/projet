const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middlewares/auth.middleware');
const db = require('../config/database');
const { createNotification } = require('../helpers/notification.helper');

// Créer un paiement (client paie après mission terminée)
router.post('/', authenticateToken, async (req, res) => {
  try {
    const client_id = req.user.id;
    const { reservation_id, methode_paiement, montant_total } = req.body;

    // Vérifier que la réservation existe, appartient au client et est terminée
    const [reservation] = await db.query(
      'SELECT * FROM reservations WHERE id = ? AND client_id = ? AND statut = "terminee"',
      [reservation_id, client_id]
    );

    if (reservation.length === 0) {
      return res.status(404).json({ success: false, message: 'Réservation non trouvée ou non terminée' });
    }

    // Vérifier qu'il n'y a pas déjà un paiement
    const [existing] = await db.query(
      'SELECT * FROM paiements WHERE reservation_id = ?',
      [reservation_id]
    );

    if (existing.length > 0) {
      return res.status(400).json({ success: false, message: 'Un paiement existe déjà pour cette réservation' });
    }

    // Récupérer le nettoyeur via affectations
    const [affectation] = await db.query(
      'SELECT nettoyeur_id FROM affectations WHERE reservation_id = ?',
      [reservation_id]
    );

    if (affectation.length === 0) {
      return res.status(400).json({ success: false, message: 'Aucun nettoyeur assigné' });
    }

    const nettoyeur_id = affectation[0].nettoyeur_id;
    const commission = Math.round(parseFloat(montant_total) * 0.10 * 100) / 100; // 10% commission
    const montant_nettoyeur = Math.round((parseFloat(montant_total) - commission) * 100) / 100;

    const [result] = await db.query(
      `INSERT INTO paiements (reservation_id, client_id, nettoyeur_id, montant_total, commission_plateforme, montant_nettoyeur, methode_paiement, statut)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [reservation_id, client_id, nettoyeur_id, montant_total, commission, montant_nettoyeur, methode_paiement, 'valide']
    );

    // Notifier le nettoyeur
    await createNotification(
      'nettoyeur', nettoyeur_id, 'paiement',
      'Paiement reçu',
      `Le client a confirmé le paiement de ${montant_total} DT via ${methode_paiement}`,
      '/reservations'
    );

    res.status(201).json({
      success: true,
      message: 'Paiement enregistré avec succès',
      data: { id: result.insertId, reservation_id, montant_total, methode_paiement, statut: 'valide' }
    });
  } catch (error) {
    console.error('Erreur création paiement:', error);
    res.status(500).json({ success: false, message: 'Erreur lors du paiement' });
  }
});

// Liste des paiements de l'utilisateur
router.get('/', authenticateToken, async (req, res) => {
  try {
    const { id, type } = req.user;
    const column = type === 'client' ? 'client_id' : 'nettoyeur_id';

    const [paiements] = await db.query(
      `SELECT p.*, r.commentaire_client, r.date_reservation, tl.nom as type_service
       FROM paiements p
       JOIN reservations r ON p.reservation_id = r.id
       LEFT JOIN types_lieu tl ON r.type_lieu_id = tl.id
       WHERE p.${column} = ?
       ORDER BY p.date_paiement DESC`,
      [id]
    );

    res.status(200).json({ success: true, data: paiements });
  } catch (error) {
    console.error('Erreur récupération paiements:', error);
    res.status(500).json({ success: false, message: 'Erreur serveur' });
  }
});

// Vérifier si un paiement existe pour une réservation
router.get('/reservation/:reservation_id', authenticateToken, async (req, res) => {
  try {
    const [paiement] = await db.query(
      'SELECT * FROM paiements WHERE reservation_id = ?',
      [req.params.reservation_id]
    );

    res.status(200).json({
      success: true,
      data: paiement.length > 0 ? paiement[0] : null
    });
  } catch (error) {
    console.error('Erreur vérification paiement:', error);
    res.status(500).json({ success: false, message: 'Erreur serveur' });
  }
});

module.exports = router;
