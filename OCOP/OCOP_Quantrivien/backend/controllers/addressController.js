const db = require('../config/db');

// Lấy danh sách địa chỉ của user
exports.getAddresses = async (req, res) => {
    try {
        const { userId } = req.params;
        const [rows] = await db.query('SELECT * FROM so_dia_chi WHERE MaNguoiDung = ?', [userId]);
        res.json({ success: true, data: rows });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Lỗi server' });
    }
};

// Thêm địa chỉ mới
exports.addAddress = async (req, res) => {
    try {
        const { MaNguoiDung, TenNguoiNhan, SoDienThoai, DiaChi } = req.body;
        const [result] = await db.query(
            'INSERT INTO so_dia_chi (MaNguoiDung, TenNguoiNhan, SoDienThoai, DiaChi) VALUES (?, ?, ?, ?)',
            [MaNguoiDung, TenNguoiNhan, SoDienThoai, DiaChi]
        );
        res.json({ success: true, message: 'Thêm địa chỉ thành công', MaDiaChi: result.insertId });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Lỗi server' });
    }
};

// Xóa địa chỉ
exports.deleteAddress = async (req, res) => {
    try {
        const { id } = req.params;
        await db.query('DELETE FROM so_dia_chi WHERE MaDiaChi = ?', [id]);
        res.json({ success: true, message: 'Đã xóa địa chỉ' });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Lỗi server' });
    }
};