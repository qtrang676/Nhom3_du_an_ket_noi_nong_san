
const bcrypt = require('bcrypt');
const db = require('../config/db');

function normalizeRole(value) {
  const role = String(value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');

  const aliases = {
    co_so_san_xuat: 'nong_dan_htx',
    nong_dan_hop_tac_xa: 'nong_dan_htx',
    nguoi_tieu_dung: 'nguoi_mua'
  };

  return aliases[role] || role;
}

// Danh sách vai trò
exports.roles = async (_req, res, next) => {
  try {
    const [rows] = await db.execute(
      `SELECT MaVaiTro AS id,
              TenVaiTro AS tenVaiTro,
              MoTa AS moTa
       FROM vai_tro
       WHERE TenVaiTro IN ('admin', 'nong_dan_htx', 'nguoi_mua')
       ORDER BY MaVaiTro`
    );

    return res.json({ roles: rows });
  } catch (error) {
    next(error);
  }
};

// Danh sách tài khoản
exports.list = async (req, res, next) => {
  try {
    const page = Math.max(
      1,
      Number.parseInt(req.query.page, 10) || 1
    );

    const limit = Math.min(
      100,
      Math.max(1, Number.parseInt(req.query.limit, 10) || 20)
    );

    const offset = (page - 1) * limit;

    const [rows] = await db.execute(
      `SELECT nd.MaNguoiDung AS id,
              nd.TenDangNhap AS tenDangNhap,
              nd.HoTen AS hoTen,
              nd.Email AS email,
              nd.SoDienThoai AS soDienThoai,
              nd.MaCoSo AS maCoSo,
              nd.TrangThai AS trangThai,
              nd.NgayTao AS ngayTao,
              vt.TenVaiTro AS vaiTro
       FROM nguoi_dung nd
       JOIN vai_tro vt ON vt.MaVaiTro = nd.MaVaiTro
       ORDER BY nd.MaNguoiDung DESC
       LIMIT ? OFFSET ?`,
      [limit, offset]
    );

    // Chuẩn hóa tên vai trò khi trả về frontend
    const users = rows.map(user => ({
      ...user,
      vaiTro: normalizeRole(user.vaiTro)
    }));

    const [[countRow]] = await db.execute(
      'SELECT COUNT(*) AS total FROM nguoi_dung'
    );

    return res.json({
      users,
      pagination: {
        page,
        limit,
        total: countRow.total
      }
    });

  } catch (error) {
    next(error);
  }
};

// Admin tạo tài khoản
exports.create = async (req, res, next) => {
  try {
    const {
      tenDangNhap,
      matKhau,
      hoTen,
      email,
      soDienThoai,
      vaiTro,
      maCoSo
    } = req.body || {};

    const username = typeof tenDangNhap === 'string'
      ? tenDangNhap.trim() : '';

    const fullName = typeof hoTen === 'string'
      ? hoTen.trim() : '';

    const cleanEmail = typeof email === 'string' && email.trim()
      ? email.trim().toLowerCase() : null;

    const phone = typeof soDienThoai === 'string' && soDienThoai.trim()
      ? soDienThoai.trim() : null;

    const roleName = normalizeRole(vaiTro);

    if (!/^[a-zA-Z0-9_.-]{4,100}$/.test(username)) {
      return res.status(400).json({
        message: 'Tên đăng nhập phải có 4–100 ký tự; dùng chữ, số, dấu chấm, gạch dưới hoặc gạch ngang.'
      });
    }

    if (typeof matKhau !== 'string' || matKhau.length < 8) {
      return res.status(400).json({
        message: 'Mật khẩu phải có ít nhất 8 ký tự.'
      });
    }

    if (!fullName || fullName.length > 100) {
      return res.status(400).json({
        message: 'Vui lòng nhập họ tên (không quá 100 ký tự).'
      });
    }

    const managedRoles = [
      'admin',
      'nong_dan_htx',
      'nguoi_mua'
    ];

    if (!managedRoles.includes(roleName)) {
      return res.status(400).json({
        message: 'Vai trò không hợp lệ. Chỉ hỗ trợ Admin, Nông dân/HTX và Người mua.'
      });
    }

    if (
      cleanEmail &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)
    ) {
      return res.status(400).json({
        message: 'Email không hợp lệ.'
      });
    }

    const [roleRows] = await db.execute(
      'SELECT MaVaiTro, TenVaiTro FROM vai_tro WHERE TenVaiTro = ? LIMIT 1',
      [roleName]
    );

    if (!roleRows.length) {
      return res.status(400).json({
        message: 'Vai trò không tồn tại trong CSDL.'
      });
    }

    let facilityId = null;

    if (maCoSo !== undefined && maCoSo !== null && maCoSo !== '') {
      facilityId = Number(maCoSo);

      if (!Number.isInteger(facilityId) || facilityId <= 0) {
        return res.status(400).json({
          message: 'Mã cơ sở không hợp lệ.'
        });
      }

      const [facilities] = await db.execute(
        `SELECT MaCoSo
         FROM co_so_san_xuat
         WHERE MaCoSo = ?
         AND TrangThai = 'hoat_dong'
         LIMIT 1`,
        [facilityId]
      );

      if (!facilities.length) {
        return res.status(400).json({
          message: 'Không tìm thấy cơ sở đang hoạt động với mã này.'
        });
      }
    }

    if (roleName === 'nong_dan_htx' && !facilityId) {
      return res.status(400).json({
        message: 'Tài khoản Nông dân/HTX cần được gán một cơ sở đang hoạt động.'
      });
    }

    // Không gán cơ sở cho Admin và Người mua
    if (roleName !== 'nong_dan_htx') {
      facilityId = null;
    }

    const [existing] = await db.execute(
      `SELECT MaNguoiDung
       FROM nguoi_dung
       WHERE TenDangNhap = ?
       OR (? IS NOT NULL AND Email = ?)
       LIMIT 1`,
      [username, cleanEmail, cleanEmail]
    );

    if (existing.length) {
      return res.status(409).json({
        message: 'Tên đăng nhập hoặc email đã được sử dụng.'
      });
    }

    const hash = await bcrypt.hash(matKhau, 12);

    const [result] = await db.execute(
      `INSERT INTO nguoi_dung
       (MaVaiTro, MaCoSo, TenDangNhap, MatKhau,
        HoTen, Email, SoDienThoai, TrangThai)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'hoat_dong')`,
      [
        roleRows[0].MaVaiTro,
        facilityId,
        username,
        hash,
        fullName,
        cleanEmail,
        phone
      ]
    );

    return res.status(201).json({
      message: 'Đã tạo tài khoản thành công.',
      user: {
        id: result.insertId,
        tenDangNhap: username,
        hoTen: fullName,
        email: cleanEmail,
        maCoSo: facilityId,
        vaiTro: roleName,
        trangThai: 'hoat_dong'
      }
    });

  } catch (error) {
    if (error && error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        message: 'Tên đăng nhập hoặc email đã được sử dụng.'
      });
    }

    next(error);
  }
};

// Khóa / mở khóa tài khoản
exports.updateStatus = async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const { trangThai } = req.body || {};

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        message: 'Mã tài khoản không hợp lệ.'
      });
    }

    if (id === req.user.id) {
      return res.status(400).json({
        message: 'Không thể tự khóa tài khoản đang đăng nhập.'
      });
    }

    if (!['hoat_dong', 'khoa'].includes(trangThai)) {
      return res.status(400).json({
        message: "Trạng thái chỉ được là 'hoat_dong' hoặc 'khoa'."
      });
    }

    if (trangThai === 'hoat_dong') {
      const [account] = await db.execute(
        'SELECT MaCoSo FROM nguoi_dung WHERE MaNguoiDung = ? LIMIT 1',
        [id]
      );

      if (!account.length) {
        return res.status(404).json({
          message: 'Không tìm thấy tài khoản.'
        });
      }

      if (account[0].MaCoSo) {
        const [facility] = await db.execute(
          `SELECT TrangThai
           FROM co_so_san_xuat
           WHERE MaCoSo = ?
           LIMIT 1`,
          [account[0].MaCoSo]
        );

        if (
          !facility.length ||
          facility[0].TrangThai !== 'hoat_dong'
        ) {
          return res.status(409).json({
            message: 'Hãy duyệt/kích hoạt cơ sở trước khi kích hoạt tài khoản.'
          });
        }
      }
    }

    const [result] = await db.execute(
      'UPDATE nguoi_dung SET TrangThai = ? WHERE MaNguoiDung = ?',
      [trangThai, id]
    );

    if (!result.affectedRows) {
      return res.status(404).json({
        message: 'Không tìm thấy tài khoản.'
      });
    }

    return res.json({
      message: trangThai === 'khoa'
        ? 'Đã khóa tài khoản.'
        : 'Đã mở khóa tài khoản.'
    });

  } catch (error) {
    next(error);
  }
};

// Thay đổi vai trò tài khoản
exports.updateRole = async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const role = normalizeRole(req.body && req.body.vaiTro);

    const allowed = [
      'admin',
      'nong_dan_htx',
      'nguoi_mua'
    ];

    if (
      !Number.isInteger(id) ||
      id <= 0 ||
      !allowed.includes(role)
    ) {
      return res.status(400).json({
        message: 'Mã tài khoản hoặc vai trò không hợp lệ.'
      });
    }

    if (id === req.user.id) {
      return res.status(400).json({
        message: 'Không thể tự thay đổi vai trò tài khoản đang đăng nhập.'
      });
    }

    const [account] = await db.execute(
      'SELECT MaCoSo FROM nguoi_dung WHERE MaNguoiDung = ? LIMIT 1',
      [id]
    );

    if (!account.length) {
      return res.status(404).json({
        message: 'Không tìm thấy tài khoản.'
      });
    }

    // Nếu chuyển thành Nông dân/HTX,
    // tài khoản phải có cơ sở đang hoạt động.
    if (role === 'nong_dan_htx') {
      if (!account[0].MaCoSo) {
        return res.status(400).json({
          message: 'Tài khoản cần được gán mã cơ sở trước khi chuyển thành Nông dân/HTX.'
        });
      }

      const [facility] = await db.execute(
        `SELECT MaCoSo
         FROM co_so_san_xuat
         WHERE MaCoSo = ?
         AND TrangThai = 'hoat_dong'
         LIMIT 1`,
        [account[0].MaCoSo]
      );

      if (!facility.length) {
        return res.status(400).json({
          message: 'Cơ sở chưa được Admin phê duyệt hoặc không còn hoạt động.'
        });
      }
    }

    const [roles] = await db.execute(
      'SELECT MaVaiTro FROM vai_tro WHERE TenVaiTro = ? LIMIT 1',
      [role]
    );

    if (!roles.length) {
      return res.status(400).json({
        message: 'Vai trò không tồn tại.'
      });
    }

    // Người mua và Admin không sử dụng mã cơ sở.
    if (role !== 'nong_dan_htx') {
      await db.execute(
        'UPDATE nguoi_dung SET MaVaiTro = ?, MaCoSo = NULL WHERE MaNguoiDung = ?',
        [roles[0].MaVaiTro, id]
      );
    } else {
      await db.execute(
        'UPDATE nguoi_dung SET MaVaiTro = ? WHERE MaNguoiDung = ?',
        [roles[0].MaVaiTro, id]
      );
    }

    return res.json({
      message: 'Đã cập nhật vai trò tài khoản.'
    });

  } catch (error) {
    next(error);
  }
};
