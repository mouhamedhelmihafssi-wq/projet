const db = require('../config/database');

async function createNotification(destinataire_type, destinataire_id, type_notification, titre, message, lien = null) {
  try {
    await db.query(
      `INSERT INTO notifications (destinataire_type, destinataire_id, type_notification, titre, message, lien)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [destinataire_type, destinataire_id, type_notification, titre, message, lien]
    );
  } catch (error) {
    console.error('Erreur création notification:', error);
  }
}

module.exports = { createNotification };
