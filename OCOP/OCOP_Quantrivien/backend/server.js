
const express = require("express");
const cors = require("cors");
const path = require("path");
const http = require("http");
require("dotenv").config();

const app = express();
const port = Number(process.env.PORT || 3000);

// ========================================
// MIDDLEWARE
// ========================================
app.use(cors({
    origin: true,
    credentials: true
}));

app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));

// ========================================
// IMPORT
// ========================================
const traceRoutes = require("./routes/traceRoutes");
const orderController = require("./controllers/orderController");
const addressController = require("./controllers/addressController");
const authMiddleware = require("./middleware/authMiddleware");
const aiRoutes = require("./routes/aiRoutes");

// ========================================
// KIỂM TRA SERVER
// ========================================
app.get("/api/health", function(req, res) {
    res.json({
        success: true,
        message: "OCOP API đang hoạt động."
    });
});

// ========================================
// ĐĂNG NHẬP VÀ QUẢN TRỊ
// ========================================
app.use("/api/auth", require("./routes/authRoutes"));
app.use("/api/admin", require("./routes/adminUsersRoutes"));
app.use("/api/admin-business", require("./routes/adminBusinessRoutes"));

// ========================================
// CƠ SỞ SẢN XUẤT
// ========================================
app.use("/api/co-so", require("./routes/coSoSanXuatRoutes"));
app.use("/api/products", require("./routes/productsRoutes"));
app.use("/api/vung-nguyen-lieu", require("./routes/vungNguyenLieuRoutes"));
app.use("/api/lo-san-xuat", require("./routes/loSanXuatRoutes"));
app.use("/api/lich-su-san-xuat", require("./routes/lichSuSanXuatRoutes"));
app.use("/api/kiem-dinh", require("./routes/kiemDinhRoutes"));
app.use("/api/chung-nhan", require("./routes/chungNhanRoutes"));
app.use("/api/trace", traceRoutes);

// ========================================
// API DỰ BÁO GIÁ AI
// ========================================
app.use("/api/ai", aiRoutes);

// ========================================
// THỐNG KÊ VÀ ĐÁNH GIÁ
// ========================================
app.use("/api/statistics", require("./routes/statisticsRoutes"));
app.use("/api/reviews", require("./routes/reviews"));

// ========================================
// API ĐƠN HÀNG NGƯỜI MUA
// ========================================
app.post(
    "/api/orders",
    authMiddleware,
    authMiddleware.checkRole("nguoi_mua"),
    orderController.createOrder
);

app.get(
    "/api/orders/history/:userId",
    authMiddleware,
    authMiddleware.checkRole("nguoi_mua"),
    orderController.getOrderHistory
);

app.put(
    "/api/orders/:id/cancel",
    authMiddleware,
    authMiddleware.checkRole("nguoi_mua"),
    orderController.cancelOrder
);

// ========================================
// API ĐƠN HÀNG ADMIN
// ========================================
app.get(
    "/api/orders/admin",
    authMiddleware,
    authMiddleware.checkRole("admin"),
    orderController.getAllOrdersForAdmin
);

app.put(
    "/api/orders/:id/status",
    authMiddleware,
    authMiddleware.checkRole("admin"),
    orderController.updateOrderStatus
);

// ========================================
// API SỔ ĐỊA CHỈ
// ========================================
app.get("/api/addresses/:userId", addressController.getAddresses);
app.post("/api/addresses", addressController.addAddress);
app.delete("/api/addresses/:id", addressController.deleteAddress);

// ========================================
// API ĐƠN HÀNG NÔNG DÂN/HTX
// ========================================
app.get(
    "/api/orders/farmer",
    authMiddleware,
    authMiddleware.checkRole("nong_dan_htx"),
    orderController.getOrdersForFarmer
);

app.put(
    "/api/orders/:id/confirm",
    authMiddleware,
    authMiddleware.checkRole("nong_dan_htx"),
    orderController.confirmOrder
);

app.put(
    "/api/orders/:id/ship",
    authMiddleware,
    authMiddleware.checkRole("nong_dan_htx"),
    orderController.confirmShipment
);

// ========================================
// NGƯỜI MUA XÁC NHẬN ĐÃ NHẬN HÀNG
// ========================================
app.put(
    "/api/orders/:id/received",
    authMiddleware,
    authMiddleware.checkRole("nguoi_mua"),
    orderController.confirmReceipt
);

const frontendPath = path.join(__dirname, "..", "frontend");

// Mở địa chỉ gốc thì vào trang đăng nhập
app.get("/", function(req, res) {
    res.redirect("/login.html");
});

app.use(express.static(frontendPath));

// ========================================
// API KHÔNG TỒN TẠI
// ========================================
app.use("/api", function(req, res) {
    res.status(404).json({
        success: false,
        message: "Không tìm thấy API: " +
            req.method + " " + req.originalUrl
    });
});

// ========================================
// XỬ LÝ LỖI
// ========================================
app.use(function(err, req, res, next) {
    console.error("LỖI SERVER:", err);

    res.status(err.status || 500).json({
        success: false,
        message: err.message || "Lỗi máy chủ."
    });
});

// ========================================
// KHỞI ĐỘNG SERVER
// ========================================
const server = http.createServer(app);

server.listen(port, "0.0.0.0", function() {
    console.log("======================================");
    console.log("       OCOP SERVER ĐANG HOẠT ĐỘNG");
    console.log("======================================");
    console.log("Địa chỉ: http://localhost:" + port);
    console.log("API kiểm tra: http://localhost:" + port + "/api/health");
    console.log("API AI: http://localhost:" + port + "/api/ai/san-pham");

    console.log(
        "AI ROUTES:",
        aiRoutes.stack
            .filter(route => route.route)
            .map(route => route.route.path)
    );
});

server.on("error", function(error) {
    if (error.code === "EADDRINUSE") {
        console.error(
            "CỔNG " + port +
            " ĐANG ĐƯỢC SỬ DỤNG. Hãy tắt server cũ trước."
        );
    } else {
        console.error("LỖI KHỞI ĐỘNG SERVER:", error);
    }
});

module.exports = app;
