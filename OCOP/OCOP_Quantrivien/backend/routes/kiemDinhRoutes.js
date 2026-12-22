const express = require("express");
const router = express.Router();
const multer = require('multer');
const path = require('path');

const kiemDinhController = require("../controllers/kiemDinhController");
const auth = require("../middleware/authMiddleware");
const allow = require("../middleware/roleMiddleware");

const staff = allow("admin", "can_bo_kiem_dinh", "co_quan_quan_ly");
router.use(auth, staff);

// Cấu hình Multer để upload file kết quả
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, path.join(__dirname, '../../frontend/uploads'));
    },
    filename: function (req, file, cb) {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, 'ket-qua-' + uniqueSuffix + path.extname(file.originalname));
    }
});
const upload = multer({ storage: storage });

// --- CÁC ROUTE ---
router.get("/", kiemDinhController.getAll);
router.get("/:id", kiemDinhController.getById);

// Chèn middleware upload.single('fileKetQua') vào trước Controller create và update
router.post("/", allow("admin", "can_bo_kiem_dinh"), upload.single('fileKetQua'), kiemDinhController.create);
router.put("/:id", allow("admin", "can_bo_kiem_dinh"), upload.single('fileKetQua'), kiemDinhController.update);

router.delete("/:id", allow("admin"), kiemDinhController.remove);

module.exports = router;
