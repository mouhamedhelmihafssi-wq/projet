const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middlewares/auth.middleware');
const db = require('../config/database');

// Récupérer les notifications de l'utilisateur connecté
router.get('/', authenticateToken, async (req, res) => {
  try {
    const { id, type } = req.user;
    const [notifications] = await db.query(
      `SELECT * FROM notifications
       WHERE destinataire_type = ? AND destinataire_id = ?
       ORDER BY date_creation DESC
       LIMIT 50`,
      [type, id]
    );
    res.status(200).json({ success: true, data: notifications });
  } catch (error) {
    console.error('Erreur récupération notifications:', error);
    res.status(500).json({ success: false, message: 'Erreur serveur' });
  }
});

// Compter les notifications non lues
router.get('/unread-count', authenticateToken, async (req, res) => {
  try {
    const { id, type } = req.user;
    const [result] = await db.query(
      `SELECT COUNT(*) as count FROM notifications
       WHERE destinataire_type = ? AND destinataire_id = ? AND lu = FALSE`,
      [type, id]
    );
    res.status(200).json({ success: true, count: result[0].count });
  } catch (error) {
    console.error('Erreur comptage notifications:', error);
    res.status(500).json({ success: false, message: 'Erreur serveur' });
  }
});

// Compter les nouvelles offres non lues (nettoyeur)
router.get('/new-offers-count', authenticateToken, async (req, res) => {
  try {
    const { id, type } = req.user;
    const [result] = await db.query(
      `SELECT COUNT(*) as count FROM notifications
       WHERE destinataire_type = ? AND destinataire_id = ? AND type_notification = 'nouvelle_offre' AND lu = FALSE`,
      [type, id]
    );
    res.status(200).json({ success: true, count: result[0].count });
  } catch (error) {
    console.error('Erreur comptage nouvelles offres:', error);
    res.status(500).json({ success: false, message: 'Erreur serveur' });
  }
});

// Marquer toutes les notifications d'un type comme lues
router.put('/read-type', authenticateToken, async (req, res) => {
  try {
    const { id, type } = req.user;
    const { type_notification } = req.body || {};
    if (!type_notification) return res.status(400).json({ success: false, message: 'type_notification requis' });
    await db.query(
      'UPDATE notifications SET lu = TRUE, date_lecture = NOW() WHERE destinataire_type = ? AND destinataire_id = ? AND type_notification = ? AND lu = FALSE',
      [type, id, type_notification]
    );
    res.status(200).json({ success: true });
  } catch (error) {
    console.error('Erreur marquage notifications par type:', error);
    res.status(500).json({ success: false, message: 'Erreur serveur' });
  }
});

// Marquer une notification comme lue
router.put('/:id/read', authenticateToken, async (req, res) => {
  try {
    await db.query(
      'UPDATE notifications SET lu = TRUE, date_lecture = NOW() WHERE id = ? AND destinataire_id = ?',
      [req.params.id, req.user.id]
    );
    res.status(200).json({ success: true });
  } catch (error) {
    console.error('Erreur marquage notification:', error);
    res.status(500).json({ success: false, message: 'Erreur serveur' });
  }
});

// Marquer toutes comme lues
router.put('/read-all', authenticateToken, async (req, res) => {
  try {
    const { id, type } = req.user;
    await db.query(
      'UPDATE notifications SET lu = TRUE, date_lecture = NOW() WHERE destinataire_type = ? AND destinataire_id = ? AND lu = FALSE',
      [type, id]
    );
    res.status(200).json({ success: true });
  } catch (error) {
    console.error('Erreur marquage notifications:', error);
    res.status(500).json({ success: false, message: 'Erreur serveur' });
  }
});

module.exports = router;
