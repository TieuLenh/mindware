const express = require('express');
const router = express.Router();
const authController = require('../controllers/auth.controller');

router.use(express.json());

router.post('/api/auth/register', authController.register);
router.post('/api/auth/login', authController.login);
router.post('/api/auth/refresh', authController.refresh);
router.post('/api/auth/logout', authController.logout);
router.post('/api/auth/logout-all', authController.logoutAll);

module.exports = router;