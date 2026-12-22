const express = require('express');
const router = express.Router();

const reviewController = require('../controllers/reviewController');
const authMiddleware = require('../middleware/authMiddleware');

// Công khai: ai cũng xem được đánh giá sản phẩm
router.get('/product/:id', reviewController.getProductReviews);

// Chỉ người mua đã đăng nhập mới được gửi đánh giá
router.post(
    '/',
    authMiddleware,
    authMiddleware.checkRole('nguoi_mua'),
    reviewController.createReview
);

module.exports = router;