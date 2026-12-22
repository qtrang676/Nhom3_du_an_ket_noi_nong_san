const db = require("../config/db");

// Hàm hỗ trợ cập nhật trạng thái bảng lô sản xuất
const updateTrangThaiLo = async (connection, MaLo, trangThai, MaSoLo = null) => {
  if (MaSoLo) {
    await connection.query("UPDATE lo_san_xuat SET TrangThai = ?, MaSoLo = ? WHERE MaLo = ?", [trangThai, MaSoLo, MaLo]);
  } else {
    await connection.query("UPDATE lo_san_xuat SET TrangThai = ? WHERE MaLo = ?", [trangThai, MaLo]);
  }
};

// Đồng bộ trạng thái sản phẩm theo kết quả kiểm định của lô
const updateTrangThaiSanPham = async (connection, MaLo, ketQua) => {
  const map = { dat: 'da_duyet', khong_dat: 'tu_choi', cho_kiem_dinh: 'cho_duyet' };
  await connection.query(
    `UPDATE san_pham_ocop sp
       JOIN lo_san_xuat l ON l.MaSanPham = sp.MaSanPham
        SET sp.TrangThai = ?
      WHERE l.MaLo = ? AND sp.TrangThai <> 'ngung_kinh_doanh'`,
    [map[ketQua], MaLo]
  );
};

// Kết quả kiểm định -> trạng thái lô
const mapLo = { dat: 'da_duyet', khong_dat: 'khong_dat', cho_kiem_dinh: 'cho_kiem_dinh' };

// 1. Lấy danh sách phiếu kiểm định
exports.getAll = async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT k.*, l.MaSoLo, l.TrangThai as TrangThaiLo, p.TenSanPham
             FROM kiem_dinh k
             LEFT JOIN lo_san_xuat l ON k.MaLo = l.MaLo
             LEFT JOIN san_pham_ocop p ON l.MaSanPham = p.MaSanPham
             ORDER BY k.MaKiemDinh DESC`
    );
    return res.json(rows);
  } catch (error) {
    console.error("Lỗi lấy danh sách kiểm định:", error);
    return res.status(500).json({ message: "Không thể lấy danh sách kiểm định" });
  }
};

// 2. Lấy chi tiết 1 phiếu
exports.getById = async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT k.*, l.MaSoLo, l.TrangThai as TrangThaiLo, p.TenSanPham
             FROM kiem_dinh k
             LEFT JOIN lo_san_xuat l ON k.MaLo = l.MaLo
             LEFT JOIN san_pham_ocop p ON l.MaSanPham = p.MaSanPham
             WHERE k.MaKiemDinh = ?`,
      [req.params.id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ message: "Không tìm thấy kết quả kiểm định" });
    }
    return res.json(rows[0]);
  } catch (error) {
    console.error("Lỗi lấy chi tiết kiểm định:", error);
    return res.status(500).json({ message: "Không thể lấy chi tiết kiểm định" });
  }
};

// 3. Tạo phiếu mới (Cấp mã lô & Chuyển trạng thái)
exports.create = async (req, res) => {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();

    const {
      MaLo, DonViKiemDinh, NguoiKiemDinh, NgayGuiMau,
      NgayKiemDinh, KetQua, ChiTieuKiemDinh, NoiDungKetQua,
      GhiChu, MaSoLo_Moi
    } = req.body;

    if (!MaLo || !DonViKiemDinh || !String(DonViKiemDinh).trim()) {
      await connection.rollback();
      return res.status(400).json({ message: "Cần nhập mã lô và đơn vị kiểm định" });
    }

    const ketQua = KetQua || "cho_kiem_dinh";
    const ketQuaHopLe = ["cho_kiem_dinh", "dat", "khong_dat"];
    if (!ketQuaHopLe.includes(ketQua)) {
      await connection.rollback();
      return res.status(400).json({ message: "Kết quả kiểm định không hợp lệ" });
    }

    // Xử lý file đính kèm
    let finalTepKetQua = null;
    if (req.file) {
      finalTepKetQua = `/uploads/${req.file.filename}`;
    }

    // 3.1. Thêm vào bảng kiem_dinh
    const [result] = await connection.query(
      `INSERT INTO kiem_dinh
              (MaLo, DonViKiemDinh, NguoiKiemDinh, NgayGuiMau, NgayKiemDinh, KetQua, ChiTieuKiemDinh, NoiDungKetQua, TepKetQua, GhiChu)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        Number(MaLo), String(DonViKiemDinh).trim(), NguoiKiemDinh || null,
        NgayGuiMau || null, NgayKiemDinh || null, ketQua,
        ChiTieuKiemDinh || null, NoiDungKetQua || null, finalTepKetQua, GhiChu || null
      ]
    );

    // 3.2. Cập nhật mã lô, trạng thái lô và trạng thái sản phẩm
    await updateTrangThaiLo(connection, MaLo, mapLo[ketQua], MaSoLo_Moi);
    await updateTrangThaiSanPham(connection, MaLo, ketQua);

    await connection.commit();
    return res.status(201).json({
      message: "Tạo phiếu và cấp mã lô thành công",
      MaKiemDinh: result.insertId
    });
  } catch (error) {
    await connection.rollback();
    console.error("Lỗi thêm kiểm định:", error);
    if (error.code === "ER_DUP_ENTRY") {
      return res.status(400).json({ message: "Mã lô này đã tồn tại, hãy nhập mã khác" });
    }
    if (error.code === "ER_NO_REFERENCED_ROW_2") {
      return res.status(400).json({ message: "Lô sản xuất hoặc người kiểm định không tồn tại" });
    }
    return res.status(500).json({ message: "Không thể thêm kết quả kiểm định" });
  } finally {
    connection.release();
  }
};

// 4. Cập nhật thông tin (Duyệt Đạt/Không đạt)
exports.update = async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    const [existing] = await db.query("SELECT * FROM kiem_dinh WHERE MaKiemDinh = ?", [id]);
    if (existing.length === 0) {
      return res.status(404).json({ message: "Không tìm thấy kết quả kiểm định" });
    }

    if (updateData.KetQua) {
      const ketQuaHopLe = ["cho_kiem_dinh", "dat", "khong_dat"];
      if (!ketQuaHopLe.includes(updateData.KetQua)) {
        return res.status(400).json({ message: "Kết quả kiểm định không hợp lệ" });
      }
    }

    let updateFields = [];
    let values = [];
    const allowedFields = [
      "MaLo", "DonViKiemDinh", "NguoiKiemDinh", "NgayGuiMau", "NgayKiemDinh",
      "KetQua", "ChiTieuKiemDinh", "NoiDungKetQua", "TepKetQua", "GhiChu"
    ];

    if (req.file) {
      updateData.TepKetQua = `/uploads/${req.file.filename}`;
    }

    for (const field of allowedFields) {
      if (updateData[field] !== undefined) {
        updateFields.push(`${field} = ?`);
        values.push(updateData[field] === '' ? null : updateData[field]);
      }
    }

    if (updateFields.length === 0) {
      return res.status(400).json({ message: "Không có dữ liệu nào để cập nhật" });
    }

    values.push(id);
    const query = `UPDATE kiem_dinh SET ${updateFields.join(', ')} WHERE MaKiemDinh = ?`;
    await db.query(query, values);

    // Đồng bộ trạng thái lô và sản phẩm (dùng giá trị cũ nếu không gửi lên)
    const ketQuaCuoi = updateData.KetQua || existing[0].KetQua;
    const maLoCuoi = updateData.MaLo || existing[0].MaLo;
    await updateTrangThaiLo(db, maLoCuoi, mapLo[ketQuaCuoi]);
    await updateTrangThaiSanPham(db, maLoCuoi, ketQuaCuoi);

    return res.json({ message: "Cập nhật kết quả kiểm định thành công" });
  } catch (error) {
    console.error("Lỗi cập nhật kiểm định:", error);
    return res.status(500).json({ message: "Không thể cập nhật kết quả kiểm định" });
  }
};

// 5. Xóa phiếu
exports.remove = async (req, res) => {
  try {
    const [result] = await db.query("DELETE FROM kiem_dinh WHERE MaKiemDinh = ?", [req.params.id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Không tìm thấy kết quả kiểm định" });
    }
    return res.json({ message: "Xóa kết quả kiểm định thành công" });
  } catch (error) {
    console.error("Lỗi xóa kiểm định:", error);
    return res.status(500).json({ message: "Không thể xóa kết quả kiểm định" });
  }
};