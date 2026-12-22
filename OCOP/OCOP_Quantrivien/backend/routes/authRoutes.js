
const express = require('express');
const router = express.Router();

const auth = require('../middleware/authMiddleware');
const controller = require('../controllers/authController');

// Đăng ký
router.post('/register', controller.register);

// Đăng nhập
router.post('/login', controller.login);

// Lấy thông tin người đang đăng nhập
router.get('/me', auth, controller.me);

// Đổi mật khẩu: bắt buộc có token
router.post('/change-password', auth, controller.changePassword);

// Đăng xuất
router.post('/logout', auth, controller.logout);

module.exports = router;
