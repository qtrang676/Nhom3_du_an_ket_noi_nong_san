
const db = require('../config/db');
const { getScope } = require('../utils/ownership');

// ==========================================
// TIỆN ÍCH
// ==========================================

function sendError(res, status, message) {
    return res.status(status).json({
        success: false,
        message
    });
}

function isValidId(value) {
    return Number.isInteger(Number(value)) && Number(value) > 0;
}

// ==========================================
// 1. TẠO ĐƠN HÀNG
// POST /api/orders
// ==========================================

exports.createOrder = async (req, res) => {
    const userId = req.user?.id;
    const { GhiChu, CartItems } = req.body;

    if (!userId) {
        return sendError(res, 401, 'Vui lòng đăng nhập.');
    }

    if (!Array.isArray(CartItems) || CartItems.length === 0) {
        return sendError(res, 400, 'Giỏ hàng không được để trống.');
    }

    for (const item of CartItems) {
        if (
            !isValidId(item.MaSanPham) ||
            !Number.isFinite(Number(item.SoLuong)) ||
            Number(item.SoLuong) <= 0
        ) {
            return sendError(res, 400, 'Thông tin sản phẩm hoặc số lượng không hợp lệ.');
        }
    }

    let connection;
    let transactionStarted = false;

    try {
        connection = await db.getConnection();

        await connection.beginTransaction();
        transactionStarted = true;

        const orderItems = [];
        let facilityId = null;
        let total = 0;

        // Kiểm tra và khóa các sản phẩm trong giỏ hàng
        for (const item of CartItems) {
            const productId = Number(item.MaSanPham);
            const quantity = Number(item.SoLuong);

            const [products] = await connection.execute(
                `SELECT
                    MaSanPham,
                    MaCoSo,
                    TenSanPham,
                    GiaBan,
                    TrangThai,
                    HinhThucBan,
                    SanLuongDuKien,
                    SoLuongConLai,
                    NgayThuHoachDuKien,
                    MuaVu
                 FROM san_pham_ocop
                 WHERE MaSanPham = ?
                 FOR UPDATE`,
                [productId]
            );

            if (products.length === 0) {
                throw new Error(`Không tìm thấy sản phẩm có mã ${productId}.`);
            }

            const product = products[0];

            if (product.TrangThai !== 'da_duyet') {
                throw new Error(`Sản phẩm "${product.TenSanPham}" chưa được duyệt hoặc không còn kinh doanh.`);
            }

            const price = Number(product.GiaBan);

            if (!Number.isFinite(price) || price <= 0) {
                throw new Error(`Sản phẩm "${product.TenSanPham}" chưa có giá bán hợp lệ.`);
            }

            // Một đơn hàng chỉ thuộc một cơ sở sản xuất
            if (facilityId === null) {
                facilityId = product.MaCoSo;
            } else if (Number(facilityId) !== Number(product.MaCoSo)) {
                throw new Error('Vui lòng đặt sản phẩm thuộc cùng một cơ sở sản xuất trong một đơn hàng.');
            }

            // Kiểm tra sản phẩm đặt trước theo mùa vụ
            if (product.HinhThucBan === 'ban_truoc') {
                if (
                    !product.NgayThuHoachDuKien ||
                    !product.SanLuongDuKien ||
                    Number(product.SanLuongDuKien) <= 0
                ) {
                    throw new Error(
                        `Sản phẩm "${product.TenSanPham}" chưa cập nhật đầy đủ thông tin mùa vụ.`
                    );
                }

                if (product.SoLuongConLai === null || product.SoLuongConLai === undefined) {
                    throw new Error(
                        `Sản phẩm "${product.TenSanPham}" chưa cập nhật số lượng nhận đặt trước.`
                    );
                }

                if (quantity > Number(product.SoLuongConLai)) {
                    throw new Error(
                        `Sản phẩm "${product.TenSanPham}" không đủ số lượng nhận đặt trước. Còn lại: ${product.SoLuongConLai}.`
                    );
                }

                // Giữ số lượng đặt trước ngay khi tạo đơn.
                const [updateResult] = await connection.execute(
                    `UPDATE san_pham_ocop
                     SET SoLuongConLai = SoLuongConLai - ?
                     WHERE MaSanPham = ?
                       AND SoLuongConLai >= ?`,
                    [quantity, productId, quantity]
                );

                if (updateResult.affectedRows !== 1) {
                    throw new Error(
                        `Sản phẩm "${product.TenSanPham}" vừa hết số lượng có thể đặt trước.`
                    );
                }
            }

            const itemTotal = price * quantity;
            total += itemTotal;

            orderItems.push({
                MaSanPham: productId,
                SoLuong: quantity,
                DonGia: price
            });
        }

        // Tạo đơn hàng
        const [orderResult] = await connection.execute(
            `INSERT INTO don_hang
                (MaNguoiDung, MaCoSo, NgayDat, TrangThai, GhiChu)
             VALUES (?, ?, NOW(), 'cho_xac_nhan', ?)`,
            [userId, facilityId, GhiChu || null]
        );

        const orderId = orderResult.insertId;

        // Lưu chi tiết đơn hàng
        for (const item of orderItems) {
            await connection.execute(
                `INSERT INTO chi_tiet_don_hang
                    (MaDonHang, MaSanPham, SoLuong, DonGia)
                 VALUES (?, ?, ?, ?)`,
                [
                    orderId,
                    item.MaSanPham,
                    item.SoLuong,
                    item.DonGia
                ]
            );
        }

        await connection.commit();
        transactionStarted = false;

        return res.status(201).json({
            success: true,
            message: 'Đặt hàng thành công.',
            data: {
                MaDonHang: orderId,
                MaNguoiDung: userId,
                MaCoSo: facilityId,
                TrangThai: 'cho_xac_nhan',
                TongTien: total,
                DuocTinhDoanhThu: true
            }
        });

    } catch (error) {
        if (connection && transactionStarted) {
            await connection.rollback();
        }

        console.error('Lỗi tạo đơn hàng:', error);

        return sendError(
            res,
            400,
            error.message || 'Không thể tạo đơn hàng.'
        );

    } finally {
        if (connection) {
            connection.release();
        }
    }
};

// ==========================================
// 2. LỊCH SỬ ĐƠN HÀNG CỦA NGƯỜI MUA
// GET /api/orders/history/:userId
// ==========================================

exports.getOrderHistory = async (req, res) => {
    try {
        const userId = req.user?.id;
        const requestedUserId = Number(req.params.userId);

        if (!userId) {
            return sendError(res, 401, 'Vui lòng đăng nhập.');
        }

        // Không cho phép xem lịch sử của tài khoản khác
        if (Number(userId) !== requestedUserId) {
            return sendError(res, 403, 'Bạn không có quyền xem đơn hàng của người khác.');
        }

        const [orders] = await db.execute(
            `SELECT
                d.MaDonHang,
                d.MaNguoiDung,
                d.MaCoSo,
                d.NgayDat,
                d.TrangThai,
                d.GhiChu,
                cs.TenCoSo,
                COALESCE(SUM(ct.SoLuong * ct.DonGia), 0) AS TongTien,
                              COUNT(ct.MaChiTiet) AS SoLoaiSanPham,
                (
                    SELECT COUNT(*)
                    FROM danh_gia_co_so dg
                    WHERE dg.MaDonHang = d.MaDonHang
                ) AS DaDanhGia
             FROM don_hang d
             LEFT JOIN chi_tiet_don_hang ct
                ON d.MaDonHang = ct.MaDonHang
             LEFT JOIN co_so_san_xuat cs
                ON d.MaCoSo = cs.MaCoSo
             WHERE d.MaNguoiDung = ?
             GROUP BY
                d.MaDonHang,
                d.MaNguoiDung,
                d.MaCoSo,
                d.NgayDat,
                d.TrangThai,
                d.GhiChu,
                cs.TenCoSo
             ORDER BY d.NgayDat DESC`,
            [userId]
        );

        for (const order of orders) {
            const [details] = await db.execute(
                `SELECT
                    ct.MaChiTiet,
                    ct.MaSanPham,
                    sp.TenSanPham,
                    sp.HinhAnh,
                    sp.HinhThucBan,
                    sp.MuaVu,
                    sp.NgayThuHoachDuKien,
                    ct.SoLuong,
                    ct.DonGia,
                    (ct.SoLuong * ct.DonGia) AS ThanhTien
                 FROM chi_tiet_don_hang ct
                 JOIN san_pham_ocop sp
                    ON ct.MaSanPham = sp.MaSanPham
                 WHERE ct.MaDonHang = ?`,
                [order.MaDonHang]
            );

            order.ChiTiet = details;
        }

        return res.json({
            success: true,
            data: orders
        });

    } catch (error) {
        console.error('Lỗi lấy lịch sử đơn hàng:', error);
        return sendError(res, 500, 'Không thể tải lịch sử đơn hàng.');
    }
};

// ==========================================
// 3. NGƯỜI MUA HỦY ĐƠN
// PUT /api/orders/:id/cancel
// ==========================================

exports.cancelOrder = async (req, res) => {
    const userId = req.user?.id;
    const orderId = Number(req.params.id);

    if (!userId) {
        return sendError(res, 401, 'Vui lòng đăng nhập.');
    }

    if (!isValidId(orderId)) {
        return sendError(res, 400, 'Mã đơn hàng không hợp lệ.');
    }

    let connection;
    let transactionStarted = false;

    try {
        connection = await db.getConnection();

        await connection.beginTransaction();
        transactionStarted = true;

        const [orders] = await connection.execute(
            `SELECT MaDonHang, MaNguoiDung, TrangThai
             FROM don_hang
             WHERE MaDonHang = ?
             FOR UPDATE`,
            [orderId]
        );

        if (orders.length === 0) {
            throw new Error('Không tìm thấy đơn hàng.');
        }

        const order = orders[0];

        if (Number(order.MaNguoiDung) !== Number(userId)) {
            throw new Error('Bạn không có quyền hủy đơn hàng này.');
        }

        if (order.TrangThai !== 'cho_xac_nhan') {
            throw new Error('Chỉ có thể hủy đơn hàng đang chờ xác nhận.');
        }

        // Lấy chi tiết đơn hàng để hoàn lại số lượng đặt trước
        const [details] = await connection.execute(
            `SELECT
                ct.MaSanPham,
                ct.SoLuong,
                sp.HinhThucBan
             FROM chi_tiet_don_hang ct
             JOIN san_pham_ocop sp
                ON ct.MaSanPham = sp.MaSanPham
             WHERE ct.MaDonHang = ?`,
            [orderId]
        );

        for (const item of details) {
            if (item.HinhThucBan === 'ban_truoc') {
                await connection.execute(
                    `UPDATE san_pham_ocop
                     SET SoLuongConLai = SoLuongConLai + ?
                     WHERE MaSanPham = ?`,
                    [item.SoLuong, item.MaSanPham]
                );
            }
        }

        await connection.execute(
            `UPDATE don_hang
             SET TrangThai = 'da_huy'
             WHERE MaDonHang = ?`,
            [orderId]
        );

        await connection.commit();
        transactionStarted = false;

        return res.json({
            success: true,
            message: 'Hủy đơn hàng thành công. Số lượng đặt trước đã được hoàn lại.',
            data: {
                MaDonHang: orderId,
                TrangThai: 'da_huy',
                DuocTinhDoanhThu: false
            }
        });

    } catch (error) {
        if (connection && transactionStarted) {
            await connection.rollback();
        }

        console.error('Lỗi hủy đơn hàng:', error);

        return sendError(res, 400, error.message || 'Không thể hủy đơn hàng.');

    } finally {
        if (connection) {
            connection.release();
        }
    }
};

// ==========================================
// 4. ADMIN XEM TẤT CẢ ĐƠN HÀNG
// GET /api/orders/admin
// ==========================================

exports.getAllOrdersForAdmin = async (req, res) => {
    try {
        const { TrangThai } = req.query;

        const allowedStatuses = [
    'cho_xac_nhan',
    'da_xac_nhan',
    'da_thanh_toan',
    'dang_giao_hang',
    'hoan_thanh',
    'da_huy'
];

        if (TrangThai && !allowedStatuses.includes(TrangThai)) {
            return sendError(res, 400, 'Trạng thái đơn hàng không hợp lệ.');
        }

        let sql = `
            SELECT
                d.MaDonHang,
                d.MaNguoiDung,
                nd.HoTen,
                nd.SoDienThoai,
                d.MaCoSo,
                cs.TenCoSo,
                d.NgayDat,
                d.TrangThai,
                d.GhiChu,
                COALESCE(SUM(ct.SoLuong * ct.DonGia), 0) AS TongTien,
                COUNT(ct.MaChiTiet) AS SoLoaiSanPham
            FROM don_hang d
            LEFT JOIN nguoi_dung nd
                ON d.MaNguoiDung = nd.MaNguoiDung
            LEFT JOIN co_so_san_xuat cs
                ON d.MaCoSo = cs.MaCoSo
            LEFT JOIN chi_tiet_don_hang ct
                ON d.MaDonHang = ct.MaDonHang
        `;

        const params = [];

        if (TrangThai) {
            sql += ' WHERE d.TrangThai = ?';
            params.push(TrangThai);
        }

        sql += `
            GROUP BY
                d.MaDonHang,
                d.MaNguoiDung,
                nd.HoTen,
                nd.SoDienThoai,
                d.MaCoSo,
                cs.TenCoSo,
                d.NgayDat,
                d.TrangThai,
                d.GhiChu
            ORDER BY d.NgayDat DESC
        `;

        const [orders] = await db.execute(sql, params);

        return res.json({
            success: true,
            data: orders
        });

    } catch (error) {
        console.error('Lỗi lấy danh sách đơn hàng:', error);
        return sendError(res, 500, 'Không thể tải danh sách đơn hàng.');
    }
};

// ==========================================
// 5. ADMIN CẬP NHẬT TRẠNG THÁI ĐƠN HÀNG
// PUT /api/orders/:id/status
// ==========================================

exports.updateOrderStatus = async (req, res) => {
    const orderId = Number(req.params.id);
    const { TrangThai } = req.body;

    if (!isValidId(orderId)) {
        return sendError(res, 400, 'Mã đơn hàng không hợp lệ.');
    }

    const transitions = {
    cho_xac_nhan: ['da_xac_nhan', 'da_huy'],
    da_xac_nhan: ['dang_giao_hang', 'da_huy'],
    dang_giao_hang: ['hoan_thanh'],
    da_thanh_toan: ['hoan_thanh'],
    hoan_thanh: [],
    da_huy: []
};
    let connection;
    let transactionStarted = false;

    try {
        connection = await db.getConnection();

        await connection.beginTransaction();
        transactionStarted = true;

        const [orders] = await connection.execute(
            `SELECT MaDonHang, TrangThai
             FROM don_hang
             WHERE MaDonHang = ?
             FOR UPDATE`,
            [orderId]
        );

        if (orders.length === 0) {
            throw new Error('Không tìm thấy đơn hàng.');
        }

        const currentStatus = orders[0].TrangThai;
        const allowedNext = transitions[currentStatus] || [];

        if (!allowedNext.includes(TrangThai)) {
            throw new Error(
                `Không thể chuyển trạng thái từ "${currentStatus}" sang "${TrangThai}".`
            );
        }

        // Nếu admin hủy đơn đặt trước đang chờ xác nhận,
        // hoàn lại số lượng đã giữ.
        if (TrangThai === 'da_huy' && currentStatus === 'cho_xac_nhan') {
            const [details] = await connection.execute(
                `SELECT
                    ct.MaSanPham,
                    ct.SoLuong,
                    sp.HinhThucBan
                 FROM chi_tiet_don_hang ct
                 JOIN san_pham_ocop sp
                    ON ct.MaSanPham = sp.MaSanPham
                 WHERE ct.MaDonHang = ?`,
                [orderId]
            );

            for (const item of details) {
                if (item.HinhThucBan === 'ban_truoc') {
                    await connection.execute(
                        `UPDATE san_pham_ocop
                         SET SoLuongConLai = SoLuongConLai + ?
                         WHERE MaSanPham = ?`,
                        [item.SoLuong, item.MaSanPham]
                    );
                }
            }
        }

        await connection.execute(
            `UPDATE don_hang
             SET TrangThai = ?
             WHERE MaDonHang = ?`,
            [TrangThai, orderId]
        );

        await connection.commit();
        transactionStarted = false;

        return res.json({
            success: true,
            message: 'Cập nhật trạng thái đơn hàng thành công.',
            data: {
                MaDonHang: orderId,
                TrangThai,
                DuocTinhDoanhThu: TrangThai !== 'da_huy'
            }
        });

    } catch (error) {
        if (connection && transactionStarted) {
            await connection.rollback();
        }

        console.error('Lỗi cập nhật đơn hàng:', error);

        return sendError(res, 400, error.message || 'Không thể cập nhật đơn hàng.');

    } finally {
        if (connection) {
            connection.release();
        }
    }
};

// ==========================================
// 6. NÔNG DÂN/HTX XEM ĐƠN HÀNG CỦA CƠ SỞ
// GET /api/orders/farmer
// ==========================================

exports.getOrdersForFarmer = async (req, res) => {
    try {
        const scope = await getScope(req);

        if (!scope.restricted || !scope.maCoSo) {
           return sendError(res, 403, 'Tài khoản chưa được liên kết với cơ sở sản xuất.');
        }

        const [orders] = await db.execute(
            `SELECT
                d.MaDonHang,
                d.MaNguoiDung,
                nd.HoTen,
                nd.SoDienThoai,
                d.MaCoSo,
                d.NgayDat,
                d.TrangThai,
                d.GhiChu,
                COALESCE(SUM(ct.SoLuong * ct.DonGia), 0) AS TongTien,
                COUNT(ct.MaChiTiet) AS SoLoaiSanPham
             FROM don_hang d
             JOIN nguoi_dung nd
                ON d.MaNguoiDung = nd.MaNguoiDung
             LEFT JOIN chi_tiet_don_hang ct
                ON d.MaDonHang = ct.MaDonHang
             WHERE d.MaCoSo = ?
             GROUP BY
                d.MaDonHang,
                d.MaNguoiDung,
                nd.HoTen,
                nd.SoDienThoai,
                d.MaCoSo,
                d.NgayDat,
                d.TrangThai,
                d.GhiChu
             ORDER BY d.NgayDat DESC`,
            [scope.maCoSo]
        );

        for (const order of orders) {
            const [details] = await db.execute(
                `SELECT
                    ct.MaChiTiet,
                    ct.MaSanPham,
                    sp.TenSanPham,
                    sp.HinhAnh,
                    ct.SoLuong,
                    ct.DonGia,
                    ct.SoLuong * ct.DonGia AS ThanhTien
                 FROM chi_tiet_don_hang ct
                 JOIN san_pham_ocop sp
                    ON ct.MaSanPham = sp.MaSanPham
                 WHERE ct.MaDonHang = ?`,
                [order.MaDonHang]
            );

            order.ChiTiet = details;
        }

        return res.json({
            success: true,
            data: orders
        });

    } catch (error) {
        console.error('Lỗi lấy đơn hàng của cơ sở:', error);
        return sendError(res, 500, 'Không thể tải đơn hàng.');
    }
};


// ==========================================
// 7. NÔNG DÂN/HTX XÁC NHẬN ĐƠN HÀNG
// PUT /api/orders/:id/confirm
// ==========================================

exports.confirmOrder = async (req, res) => {
    const orderId = Number(req.params.id);

    if (!isValidId(orderId)) {
        return sendError(res, 400, 'Mã đơn hàng không hợp lệ.');
    }

    let connection;
    let transactionStarted = false;

    try {
        const scope = await getScope(req);

        if (!scope.restricted || !scope.maCoSo) {
            return sendError(res, 403, 'Tài khoản chưa được liên kết với cơ sở sản xuất.');
        }

        connection = await db.getConnection();
        await connection.beginTransaction();
        transactionStarted = true;

        const [orders] = await connection.execute(
            `SELECT MaDonHang, MaCoSo, TrangThai
             FROM don_hang
             WHERE MaDonHang = ?
             FOR UPDATE`,
            [orderId]
        );

        if (orders.length === 0) {
            throw new Error('Không tìm thấy đơn hàng.');
        }

        const order = orders[0];

        if (Number(order.MaCoSo) !== Number(scope.maCoSo)) {
            throw new Error('Bạn không có quyền xử lý đơn hàng của cơ sở khác.');
        }

        if (order.TrangThai !== 'cho_xac_nhan') {
            throw new Error('Đơn hàng không ở trạng thái chờ xác nhận.');
        }

        await connection.execute(
            `UPDATE don_hang
             SET TrangThai = 'da_xac_nhan'
             WHERE MaDonHang = ?`,
            [orderId]
        );

        await connection.commit();
        transactionStarted = false;

        return res.json({
            success: true,
            message: 'Đã xác nhận đơn hàng.',
            data: {
                MaDonHang: orderId,
                TrangThai: 'da_xac_nhan'
            }
        });

    } catch (error) {
        if (connection && transactionStarted) {
            await connection.rollback();
        }

        console.error('Lỗi xác nhận đơn:', error);
        return sendError(res, 400, error.message || 'Không thể xác nhận đơn hàng.');

    } finally {
        if (connection) connection.release();
    }
};


// ==========================================
// 8. NÔNG DÂN/HTX XÁC NHẬN ĐÃ GIAO HÀNG
// PUT /api/orders/:id/ship
// ==========================================

exports.confirmShipment = async (req, res) => {
    const orderId = Number(req.params.id);

    if (!isValidId(orderId)) {
        return sendError(res, 400, 'Mã đơn hàng không hợp lệ.');
    }

    let connection;
    let transactionStarted = false;

    try {
        const scope = await getScope(req);

        if (!scope.restricted || !scope.maCoSo) {
            return sendError(res, 403, 'Tài khoản chưa được liên kết với cơ sở sản xuất.');
        }

        connection = await db.getConnection();
        await connection.beginTransaction();
        transactionStarted = true;

        const [orders] = await connection.execute(
            `SELECT MaDonHang, MaCoSo, TrangThai
             FROM don_hang
             WHERE MaDonHang = ?
             FOR UPDATE`,
            [orderId]
        );

        if (orders.length === 0) {
            throw new Error('Không tìm thấy đơn hàng.');
        }

        const order = orders[0];

        if (Number(order.MaCoSo) !== Number(scope.maCoSo)) {
            throw new Error('Bạn không có quyền xử lý đơn hàng của cơ sở khác.');
        }

        if (order.TrangThai !== 'da_xac_nhan') {
            throw new Error('Chỉ được xác nhận giao hàng sau khi đã xác nhận đơn.');
        }

        await connection.execute(
            `UPDATE don_hang
             SET TrangThai = 'dang_giao_hang'
             WHERE MaDonHang = ?`,
            [orderId]
        );

        await connection.commit();
        transactionStarted = false;

        return res.json({
            success: true,
            message: 'Đã xác nhận giao hàng.',
            data: {
                MaDonHang: orderId,
                TrangThai: 'dang_giao_hang'
            }
        });

    } catch (error) {
        if (connection && transactionStarted) {
            await connection.rollback();
        }

        console.error('Lỗi xác nhận giao hàng:', error);
        return sendError(res, 400, error.message || 'Không thể xác nhận giao hàng.');

    } finally {
        if (connection) connection.release();
    }
};


// ==========================================
// 9. NGƯỜI MUA XÁC NHẬN ĐÃ NHẬN HÀNG
// PUT /api/orders/:id/received
// ==========================================

exports.confirmReceipt = async (req, res) => {
    const userId = req.user?.id;
    const orderId = Number(req.params.id);

    if (!userId) {
        return sendError(res, 401, 'Vui lòng đăng nhập.');
    }

    if (!isValidId(orderId)) {
        return sendError(res, 400, 'Mã đơn hàng không hợp lệ.');
    }

    let connection;
    let transactionStarted = false;

    try {
        connection = await db.getConnection();
        await connection.beginTransaction();
        transactionStarted = true;

        const [orders] = await connection.execute(
            `SELECT MaDonHang, MaNguoiDung, TrangThai
             FROM don_hang
             WHERE MaDonHang = ?
             FOR UPDATE`,
            [orderId]
        );

        if (orders.length === 0) {
            throw new Error('Không tìm thấy đơn hàng.');
        }

        const order = orders[0];

        if (Number(order.MaNguoiDung) !== Number(userId)) {
            throw new Error('Bạn không có quyền xác nhận đơn hàng này.');
        }

        if (order.TrangThai !== 'dang_giao_hang') {
            throw new Error('Chỉ được xác nhận nhận hàng khi đơn đang giao.');
        }

        await connection.execute(
            `UPDATE don_hang
             SET TrangThai = 'hoan_thanh'
             WHERE MaDonHang = ?`,
            [orderId]
        );

        await connection.commit();
        transactionStarted = false;

        return res.json({
            success: true,
            message: 'Xác nhận đã nhận hàng thành công.',
            data: {
                MaDonHang: orderId,
                TrangThai: 'hoan_thanh'
            }
        });

    } catch (error) {
        if (connection && transactionStarted) {
            await connection.rollback();
        }

        console.error('Lỗi xác nhận nhận hàng:', error);
        return sendError(res, 400, error.message || 'Không thể xác nhận nhận hàng.');

    } finally {
        if (connection) connection.release();
    }
};
