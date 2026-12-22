const express = require("express");
const router = express.Router();

const aiController = require("../controllers/aiController");

router.get("/san-pham", aiController.layDanhSachSanPham);

router.get(
    "/san-pham/:maSanPham",
    aiController.layThongTinSanPham
);

router.get(
    "/du-bao-gia/:maSanPham",
    aiController.duBaoGia
);

module.exports = router;