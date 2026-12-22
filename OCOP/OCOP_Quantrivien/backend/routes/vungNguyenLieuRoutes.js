
const express = require("express");
const router = express.Router();

const auth = require("../middleware/authMiddleware");
const allow = require("../middleware/roleMiddleware");
const controller = require("../controllers/vungNguyenLieuController");

// Xem danh sách vùng nguyên liệu
router.get(
    "/",
    auth,
    allow("admin", "co_so_san_xuat", "co_quan_quan_ly"),
    controller.getAll
);

// Xem chi tiết vùng nguyên liệu
router.get(
    "/:id",
    auth,
    allow("admin", "co_so_san_xuat", "co_quan_quan_ly"),
    controller.getById
);

// Thêm vùng nguyên liệu
router.post(
    "/",
    auth,
    allow("co_so_san_xuat"),
    controller.create
);

// Sửa vùng nguyên liệu
router.put(
    "/:id",
    auth,
    allow("co_so_san_xuat"),
    controller.update
);

// Xóa vùng nguyên liệu
router.delete(
    "/:id",
    auth,
    allow("co_so_san_xuat"),
    controller.remove
);

module.exports = router;
