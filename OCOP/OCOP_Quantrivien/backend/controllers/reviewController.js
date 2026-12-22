const db = require('../config/db');

function sendError(res, status, message) {
    return res.status(status).json({ success: false, message });
}

function isValidId(value) {
    return Number.isInteger(Number(value)) && Number(value) > 0;
}

function isValidStar(value) {
    const n = Number(value);
    return Number.isInteger(n) && n >= 1 && n <= 5;
}

function cleanText(value, max = 1000) {
    const text = String(value ?? '').trim();
    return text ? text.slice(0, max) : null;
}

// ==========================================
// 1. NGƯỜI MUA GỬI ĐÁNH GIÁ - POST /api/reviews
// ==========================================
exports.createReview = async (req, res) => {
    const userId = req.user?.id;
    const { MaDonHang, SanPham, CoSo } = req.body || {};
    const orderId = Number(MaDonHang);

    if (!userId) return sendError(res, 401, 'Vui lòng đăng nhập.');
    if (!isValidId(orderId)) return sendError(res, 400, 'Mã đơn hàng không hợp lệ.');

    if (!Array.isArray(SanPham) || SanPham.length === 0) {
        return sendError(res, 400, 'Vui lòng đánh giá sản phẩm trong đơn hàng.');
    }

    for (const item of SanPham) {
        if (!isValidId(item.MaSanPham) || !isValidStar(item.SoSao)) {
            return sendError(res, 400, 'Vui lòng chấm từ 1 đến 5 sao cho từng sản phẩm.');
        }
    }

    if (!CoSo || !isValidStar(CoSo.SoSao)) {
        return sendError(res, 400, 'Vui lòng chấm từ 1 đến 5 sao cho Nông dân/HTX.');
    }

    let connection;
    let transactionStarted = false;

    try {
        connection = await db.getConnection();
        await connection.beginTransaction();
        transactionStarted = true;

        const [orders] = await connection.execute(
            `SELECT MaDonHang, MaNguoiDung, MaCoSo, TrangThai
             FROM don_hang WHERE MaDonHang = ? FOR UPDATE`,
            [orderId]
        );

        if (orders.length === 0) throw new Error('Không tìm thấy đơn hàng.');

        const order = orders[0];

        if (Number(order.MaNguoiDung) !== Number(userId)) {
            throw new Error('Bạn không có quyền đánh giá đơn hàng này.');
        }

        if (order.TrangThai !== 'hoan_thanh') {
            throw new Error('Chỉ được đánh giá sau khi đã xác nhận nhận hàng.');
        }

        const [existing] = await connection.execute(
            `SELECT MaDanhGia FROM danh_gia_co_so WHERE MaDonHang = ?`,
            [orderId]
        );

        if (existing.length > 0) throw new Error('Đơn hàng này đã được đánh giá.');

        const [details] = await connection.execute(
            `SELECT DISTINCT MaSanPham FROM chi_tiet_don_hang WHERE MaDonHang = ?`,
            [orderId]
        );

        const orderProductIds = new Set(details.map(d => Number(d.MaSanPham)));
        const submittedIds = new Set();

        for (const item of SanPham) {
            const productId = Number(item.MaSanPham);

            if (!orderProductIds.has(productId)) {
                throw new Error(`Sản phẩm mã ${productId} không thuộc đơn hàng này.`);
            }
            if (submittedIds.has(productId)) {
                throw new Error('Mỗi sản phẩm chỉ được đánh giá một lần.');
            }
            submittedIds.add(productId);
        }

        if (submittedIds.size !== orderProductIds.size) {
            throw new Error('Vui lòng đánh giá đầy đủ các sản phẩm trong đơn hàng.');
        }

        for (const item of SanPham) {
            await connection.execute(
                `INSERT INTO danh_gia_san_pham
                    (MaDonHang, MaSanPham, MaNguoiDung, SoSao, NoiDung)
                 VALUES (?, ?, ?, ?, ?)`,
                [orderId, Number(item.MaSanPham), userId, Number(item.SoSao), cleanText(item.NoiDung)]
            );
        }

        await connection.execute(
            `INSERT INTO danh_gia_co_so
                (MaDonHang, MaCoSo, MaNguoiDung, SoSao, NoiDung)
             VALUES (?, ?, ?, ?, ?)`,
            [orderId, order.MaCoSo, userId, Number(CoSo.SoSao), cleanText(CoSo.NoiDung)]
        );

        await connection.commit();
        transactionStarted = false;

        return res.status(201).json({
            success: true,
            message: 'Cảm ơn bạn đã đánh giá!',
            data: { MaDonHang: orderId }
        });

    } catch (error) {
        if (connection && transactionStarted) await connection.rollback();

        console.error('Lỗi gửi đánh giá:', error);

        const message = error.code === 'ER_DUP_ENTRY'
            ? 'Đơn hàng này đã được đánh giá.'
            : (error.message || 'Không thể gửi đánh giá.');

        return sendError(res, 400, message);

    } finally {
        if (connection) connection.release();
    }
};

// ==========================================
// 2. XEM ĐÁNH GIÁ SẢN PHẨM - GET /api/reviews/product/:id
// ==========================================
exports.getProductReviews = async (req, res) => {
    const productId = Number(req.params.id);

    if (!isValidId(productId)) return sendError(res, 400, 'Mã sản phẩm không hợp lệ.');

    try {
        const [[productSummary]] = await db.execute(
            `SELECT COUNT(*) AS SoLuot, AVG(SoSao) AS TrungBinh
             FROM danh_gia_san_pham WHERE MaSanPham = ?`,
            [productId]
        );

        const [productReviews] = await db.execute(
            `SELECT dg.MaDanhGia, dg.SoSao, dg.NoiDung, dg.NgayDanhGia, nd.HoTen
             FROM danh_gia_san_pham dg
             LEFT JOIN nguoi_dung nd ON dg.MaNguoiDung = nd.MaNguoiDung
             WHERE dg.MaSanPham = ?
             ORDER BY dg.NgayDanhGia DESC
             LIMIT 50`,
            [productId]
        );

        const [products] = await db.execute(
            `SELECT sp.MaCoSo, cs.TenCoSo
             FROM san_pham_ocop sp
             LEFT JOIN co_so_san_xuat cs ON sp.MaCoSo = cs.MaCoSo
             WHERE sp.MaSanPham = ?`,
            [productId]
        );

        let facility = null;

        if (products.length > 0 && products[0].MaCoSo) {
            const [[facilitySummary]] = await db.execute(
                `SELECT COUNT(*) AS SoLuot, AVG(SoSao) AS TrungBinh
                 FROM danh_gia_co_so WHERE MaCoSo = ?`,
                [products[0].MaCoSo]
            );

            facility = {
                MaCoSo: products[0].MaCoSo,
                TenCoSo: products[0].TenCoSo,
                SoLuot: Number(facilitySummary.SoLuot || 0),
                TrungBinh: facilitySummary.TrungBinh === null ? null : Number(facilitySummary.TrungBinh)
            };
        }

        return res.json({
            success: true,
            data: {
                SanPham: {
                    SoLuot: Number(productSummary.SoLuot || 0),
                    TrungBinh: productSummary.TrungBinh === null ? null : Number(productSummary.TrungBinh),
                    DanhSach: productReviews
                },
                CoSo: facility
            }
        });

    } catch (error) {
        console.error('Lỗi tải đánh giá sản phẩm:', error);
        return sendError(res, 500, 'Không thể tải đánh giá.');
    }
};