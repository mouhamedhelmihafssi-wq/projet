const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middlewares/auth.middleware');
const { getNettoyeurs, getClients } = require('../controllers/userController');

// Client sees all cleaners
router.get('/nettoyeurs', authenticateToken, getNettoyeurs);

// Cleaner sees all clients
router.get('/clients', authenticateToken, getClients);

module.exports = router;
