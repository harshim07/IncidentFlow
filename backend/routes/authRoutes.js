const express = require('express');
const { register, login, me, getMembers } = require('../controllers/authController');
const { validateRegister, validateLogin } = require('../validators/authValidator');
const { protect, requireAdmin } = require('../middleware/auth');

const router = express.Router();

router.post('/register', validateRegister, register);
router.post('/login', validateLogin, login);
router.get('/me', protect, me);
router.get('/members', protect, requireAdmin, getMembers);

module.exports = router;
