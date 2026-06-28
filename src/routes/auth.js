const express = require('express');
const router = express.Router();
const { register, login, refresh, logout } = require('../controllers/authController');
const validate = require('../middleware/validate');
const { registerSchema, loginSchema, refreshSchema } = require('../validators/authValidator');

router.post('/register', validate(registerSchema), register);
router.post('/login', validate(loginSchema), login);
router.post('/refresh', validate(refreshSchema, 'cookies'), refresh);
router.post('/logout', validate(refreshSchema, 'cookies'), logout);

module.exports = router;
