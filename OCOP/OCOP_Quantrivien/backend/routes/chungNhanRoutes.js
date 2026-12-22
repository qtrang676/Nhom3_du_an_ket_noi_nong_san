
const express = require("express");
const router = express.Router();

const controller = require("../controllers/chungNhanController");
const auth = require("../middleware/authMiddleware");
const allow = require("../middleware/roleMiddleware");

// 1. Khách hàng xem chứng nhận còn hiệu lực của sản phẩm
router.get("/san-pham/:maSanPham", controller.getByProduct);

// 2. Các chức năng quản lý yêu cầu đăng nhập
router.get(
    "/",
    auth,
    allow("admin", "can_bo_kiem_dinh", "co_quan_quan_ly"),
    controller.getAll
);

router.get(
    "/:id",
    auth,
    allow("admin", "can_bo_kiem_dinh", "co_quan_quan_ly"),
    controller.getById
);

// 3. Thêm chứng nhận
router.post(
    "/",
    auth,
    allow("admin", "can_bo_kiem_dinh"),
    controller.create
);

// 4. Sửa chứng nhận
router.put(
    "/:id",
    auth,
    allow("admin", "can_bo_kiem_dinh"),
    controller.update
);

// 5. Xóa chứng nhận
router.delete(
    "/:id",
    auth,
    allow("admin"),
    controller.remove
);

module.exports = router;
