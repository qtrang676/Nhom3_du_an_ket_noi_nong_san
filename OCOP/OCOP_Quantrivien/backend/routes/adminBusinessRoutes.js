
const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const controller = require("../controllers/adminBusinessController");

// API thống kê quản trị kinh doanh
router.get(
    "/overview",
    authMiddleware,
    authMiddleware.checkRole("admin"),
    controller.overview
);

module.exports = router;
