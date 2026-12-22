const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const multer = require('multer');

const productsController = require('../controllers/productsController');
const authMiddleware = require('../middleware/authMiddleware');
const roleMiddleware = require('../middleware/roleMiddleware');

// ==========================================
// CẤU HÌNH TẢI ẢNH SẢN PHẨM
// Ảnh lưu vào frontend/uploads/products
// ==========================================
const uploadDir = path.join(__dirname, '../../frontend/uploads/products');
fs.mkdirSync(uploadDir, { recursive: true });

const uploadImage = multer({
    storage: multer.diskStorage({
        destination: (req, file, cb) => cb(null, uploadDir),
        filename: (req, file, cb) => {
            const ext = path.extname(file.originalname).toLowerCase();
            cb(null, 'sp-' + Date.now() + '-' + Math.round(Math.random() * 1e9) + ext);
        }
    }),
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        const ok = ['.jpg', '.jpeg', '.png', '.webp'].includes(
            path.extname(file.originalname).toLowerCase()
        );
        cb(null, ok);
    }
});

// Danh sách sản phẩm của nông dân/HTX hoặc Admin (Admin chỉ xem)
router.get(
    '/mine',
    authMiddleware,
    roleMiddleware('admin', 'nong_dan_htx'),
    productsController.getMyProducts
);

// Admin xem danh sách sản phẩm chờ duyệt
router.get(
    '/admin/review',
    authMiddleware,
    roleMiddleware('admin'),
    productsController.getProductsForAdminReview
);

// Danh sách và chi tiết sản phẩm công khai
router.get('/', productsController.getProducts);
router.get('/:id', productsController.getProductById);

// Tải ảnh sản phẩm: chỉ Nông dân/HTX
router.post(
    '/upload-image',
    authMiddleware,
    roleMiddleware('nong_dan_htx'),
    function (req, res, next) {
        uploadImage.single('HinhAnh')(req, res, function (err) {
            if (err) {
                return res.status(400).json({
                    success: false,
                    message: err.code === 'LIMIT_FILE_SIZE'
                        ? 'Ảnh tối đa 5 MB.'
                        : 'Không tải được ảnh.'
                });
            }
            next();
        });
    },
    productsController.uploadImage
);

// Thêm sản phẩm: chỉ Nông dân/HTX
router.post(
    '/',
    authMiddleware,
    roleMiddleware('nong_dan_htx'),
    productsController.createProduct
);

// Sửa sản phẩm: chỉ Nông dân/HTX
router.put(
    '/:id',
    authMiddleware,
    roleMiddleware('nong_dan_htx'),
    productsController.updateProduct
);

// Admin duyệt hoặc từ chối sản phẩm
router.put(
    '/:id/duyet',
    authMiddleware,
    roleMiddleware('admin'),
    productsController.reviewProduct
);

// Xóa sản phẩm: chỉ Nông dân/HTX
router.delete(
    '/:id',
    authMiddleware,
    roleMiddleware('nong_dan_htx'),
    productsController.deleteProduct
);

module.exports = router;
