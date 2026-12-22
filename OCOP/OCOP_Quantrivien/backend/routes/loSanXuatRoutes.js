
const express = require("express");
const router = express.Router();

const auth = require("../middleware/authMiddleware");
const allow = require("../middleware/roleMiddleware");
const controller = require("../controllers/loSanXuatController");

// Xem danh sách lô sản xuất
router.get(
    "/",
    auth,
    allow(
        "admin",
        "co_so_san_xuat",
        "can_bo_kiem_dinh",
        "co_quan_quan_ly"
    ),
    controller.getAll
);

// Xem chi tiết lô
router.get(
    "/:id",
    auth,
    allow(
        "admin",
        "co_so_san_xuat",
        "can_bo_kiem_dinh",
        "co_quan_quan_ly"
    ),
    controller.getById
);

// Thêm lô: chỉ Admin
router.post(
    "/",
    auth,
    allow("admin"),
    controller.create
);

// Sửa lô: chỉ Admin
router.put(
    "/:id",
    auth,
    allow("admin"),
    controller.update
);

// Xóa lô
router.delete(
    "/:id",
    auth,
    allow("admin"),
    controller.remove
);

// Tạo mã QR
router.post(
    "/:id/qr",
    auth,
    allow("admin"),
    controller.generateQR
);

module.exports = router;
