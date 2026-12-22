const db = require("../config/db");

// Cơ sở thêm sản phẩm -> tự tạo lô chờ kiểm định
exports.create = async (req, res) => {
  const { TenSanPham, MoTa /* thêm các cột khác của san_pham_ocop */ } = req.body;
  if (!TenSanPham || !String(TenSanPham).trim()) {
    return res.status(400).json({ message: "Cần nhập tên sản phẩm" });
  }

  // Cơ sở lấy từ tài khoản đăng nhập, không nhận từ client
  const maCoSo = req.user.MaCoSo;
  if (!maCoSo) {
    return res.status(403).json({ message: "Tài khoản chưa gắn với cơ sở sản xuất" });
  }

  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();

    const [sp] = await connection.query(
      `INSERT INTO san_pham_ocop (TenSanPham, MoTa, MaCoSo) VALUES (?, ?, ?)`,
      [String(TenSanPham).trim(), MoTa || null, maCoSo]
    );

    await connection.query(
      `INSERT INTO lo_san_xuat (MaSanPham, MaSoLo, TrangThai) VALUES (?, ?, 'cho_kiem_dinh')`,
      [sp.insertId, `CHO-${sp.insertId}`]
    );

    await connection.commit();
    return res.status(201).json({
      message: "Đã gửi sản phẩm lên cán bộ kiểm định để duyệt",
      MaSanPham: sp.insertId
    });
  } catch (error) {
    await connection.rollback();
    console.error("Lỗi thêm sản phẩm:", error);
    return res.status(500).json({ message: "Không thể thêm sản phẩm" });
  } finally {
    connection.release();
  }
};

// Cơ sở xem sản phẩm của chính mình kèm trạng thái duyệt
exports.getMine = async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT p.MaSanPham, p.TenSanPham, l.MaLo, l.MaSoLo, l.TrangThai
         FROM san_pham_ocop p
         LEFT JOIN lo_san_xuat l ON l.MaSanPham = p.MaSanPham
        WHERE p.MaCoSo = ?
        ORDER BY p.MaSanPham DESC`,
      [req.user.MaCoSo]
    );
    return res.json(rows);
  } catch (error) {
    console.error("Lỗi lấy sản phẩm của cơ sở:", error);
    return res.status(500).json({ message: "Không thể lấy danh sách sản phẩm" });
  }
};