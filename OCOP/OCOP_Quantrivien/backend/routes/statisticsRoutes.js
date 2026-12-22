
const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const controller = require("../controllers/statisticsController");

// Xác thực đăng nhập
const auth = authMiddleware;

// Kiểm tra quyền Admin và cơ quan quản lý
const checkAdmin = authMiddleware.checkRole(
    "admin",
    "co_quan_quan_ly"
);

// API tổng quan thống kê
router.get(
    "/overview",
    auth,
    checkAdmin,
    controller.overview
);

module.exports = router;
