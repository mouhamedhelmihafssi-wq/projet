const db = require('../config/database');

// GET /api/users/nettoyeurs — List all active cleaners (for clients)
exports.getNettoyeurs = async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT id, nom, prenom, email, telephone, photo_profil, ville, region,
              latitude, longitude, specialites, experience_annees,
              note_moyenne, nombre_avis, description_profil, date_inscription
       FROM nettoyeurs
       WHERE statut = 'actif'
       ORDER BY note_moyenne DESC, nombre_avis DESC`
    );
    res.json({ success: true, data: rows });
  } catch (error) {
    console.error('Erreur getNettoyeurs:', error);
    res.status(500).json({ success: false, message: 'Erreur serveur' });
  }
};

// GET /api/users/clients — List all active clients (for cleaners)
exports.getClients = async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT id, nom, prenom, email, telephone, photo_profil, ville, region,
              latitude, longitude, date_inscription
       FROM clients
       WHERE statut = 'actif'
       ORDER BY date_inscription DESC`
    );
    res.json({ success: true, data: rows });
  } catch (error) {
    console.error('Erreur getClients:', error);
    res.status(500).json({ success: false, message: 'Erreur serveur' });
  }
};
