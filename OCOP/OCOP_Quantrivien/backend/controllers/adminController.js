
const db = require('../config/db');

// Lấy danh sách cơ sở Nông dân/HTX
exports.facilities = async (_req, res, next) => {
  try {
    const [rows] = await db.execute(
      `SELECT *
       FROM co_so_san_xuat
       ORDER BY MaCoSo DESC`
    );

    res.json({ facilities: rows });
  } catch (e) {
    next(e);
  }
};

// Cập nhật trạng thái cơ sở
exports.updateFacilityStatus = async (req, res, next) => {
  const conn = await db.getConnection();

  try {
    const id = Number(req.params.id);
    const { trangThai } = req.body || {};

    const allowedStatuses = [
      'hoat_dong',
      'tam_ngung',
      'ngung_hoat_dong'
    ];

    if (
      !Number.isInteger(id) ||
      id <= 0 ||
      !allowedStatuses.includes(trangThai)
    ) {
      return res.status(400).json({
        message: 'Thông tin trạng thái không hợp lệ.'
      });
    }

    await conn.beginTransaction();

    const [facility] = await conn.execute(
      'SELECT MaCoSo FROM co_so_san_xuat WHERE MaCoSo = ? FOR UPDATE',
      [id]
    );

    if (!facility.length) {
      await conn.rollback();

      return res.status(404).json({
        message: 'Không tìm thấy cơ sở.'
      });
    }

    await conn.execute(
      'UPDATE co_so_san_xuat SET TrangThai = ? WHERE MaCoSo = ?',
      [trangThai, id]
    );

    // Cơ sở không hoạt động:
    // khóa các tài khoản đang hoạt động thuộc cơ sở.
    if (trangThai !== 'hoat_dong') {
      await conn.execute(
        `UPDATE nguoi_dung
         SET TrangThai = 'khoa'
         WHERE MaCoSo = ?
         AND TrangThai = 'hoat_dong'`,
        [id]
      );
    }

    // Không tự động mở khóa tài khoản khi cơ sở hoạt động lại.
    // Admin cần kiểm tra và kích hoạt tài khoản riêng.

    await conn.commit();

    res.json({
      message: 'Đã cập nhật trạng thái cơ sở.'
    });

  } catch (e) {
    await conn.rollback();
    next(e);
  } finally {
    conn.release();
  }
};

// Lấy cấu hình hệ thống
exports.settings = async (_req, res, next) => {
  try {
    const [rows] = await db.execute(
      `SELECT MaCauHinh, Khoa, GiaTri, MoTa, NgayCapNhat
       FROM cau_hinh_he_thong
       ORDER BY Khoa`
    );

    res.json({ settings: rows });
  } catch (e) {
    next(e);
  }
};

// Cập nhật cấu hình hệ thống
exports.updateSetting = async (req, res, next) => {
  try {
    const key = String(req.params.key || '').trim();
    const { giaTri, moTa } = req.body || {};

    if (
      !/^[a-zA-Z0-9_.-]{2,100}$/.test(key) ||
      typeof giaTri !== 'string'
    ) {
      return res.status(400).json({
        message: 'Khóa hoặc giá trị cấu hình không hợp lệ.'
      });
    }

    await db.execute(
      `INSERT INTO cau_hinh_he_thong (Khoa, GiaTri, MoTa)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE
       GiaTri = VALUES(GiaTri),
       MoTa = VALUES(MoTa)`,
      [key, giaTri, moTa || null]
    );

    res.json({
      message: 'Đã lưu cấu hình hệ thống.'
    });

  } catch (e) {
    next(e);
  }
};
