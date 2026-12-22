const db = require('../config/db');

// ======================================================
// HÀM KIỂM TRA VÀ XỬ LÝ DỮ LIỆU
// ======================================================

function validId(id) {
    return /^\d+$/.test(String(id)) && Number(id) > 0;
}

function validStars(value) {
    return value === undefined || value === null || value === '' ||
        (
            Number.isInteger(Number(value)) &&
            Number(value) >= 1 &&
            Number(value) <= 5
        );
}

// Mọi tên vai trò của nông dân/HTX đều quy về 'nong_dan_htx'
const ROLE_ALIAS = {
    co_so_san_xuat: 'nong_dan_htx',
    nong_dan_hop_tac_xa: 'nong_dan_htx'
};

function normalizeRole(role) {
    const r = String(role || '').trim().toLowerCase()
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '');
    return ROLE_ALIAS[r] || r;
}

// Các trường bán hàng nông dân nhập khi đăng sản phẩm
const EXTRA_FIELDS = [
    'GiaBan', 'DonViTinh', 'SanLuongDuKien', 'SoLuongConLai',
    'NgayThuHoachDuKien', 'MuaVu', 'HinhThucBan',
    // Thông tin truy xuất nguồn gốc do cơ sở nhập khi đăng sản phẩm
    'MaVung', 'NgayGieoTrong', 'QuyTrinhCanhTac'
];
const SELLING_TYPES = ['co_san', 'ban_truoc'];

function pickExtraFields(body) {
    const out = {};
    for (const field of EXTRA_FIELDS) {
        const value = body[field];
        if (value === undefined) continue;

        // HinhThucBan là cột NOT NULL: chỉ nhận giá trị hợp lệ, không bao giờ ghi null
        if (field === 'HinhThucBan') {
            if (SELLING_TYPES.includes(value)) out[field] = value;
            continue;
        }

        // Quy trình canh tác: lưu dạng JSON [{GiaiDoan, Ngay, MoTa}, ...]
        if (field === 'QuyTrinhCanhTac') {
            if (value === null || value === '') {
                out[field] = null;
            } else if (typeof value === 'string') {
                out[field] = value;
            } else {
                out[field] = JSON.stringify(value);
            }
            continue;
        }

        if (field === 'MaVung') {
            out[field] = value === '' || value === null ? null : Number(value);
            continue;
        }

        out[field] = value === '' ? null : value;
    }
    return out;
}

// Kiểm tra vùng nguyên liệu (vườn) thuộc đúng cơ sở của sản phẩm
async function regionBelongsTo(maVung, maCoSo) {
    if (maVung === undefined || maVung === null || maVung === '') return true;
    const [rows] = await db.query(
        'SELECT 1 FROM vung_nguyen_lieu WHERE MaVung = ? AND MaCoSo = ?',
        [maVung, maCoSo]
    );
    return rows.length > 0;
}

// Trả về thông báo lỗi nếu dữ liệu bán hàng không hợp lệ
function validateExtra(body) {
    const empty = v => v === undefined || v === null || v === '';
    const positive = v => empty(v) || Number(v) > 0;
    const nonNegative = v => empty(v) || Number(v) >= 0;

    if (!positive(body.GiaBan)) return 'Giá bán phải lớn hơn 0.';
    if (!positive(body.SanLuongDuKien)) return 'Sản lượng dự kiến phải lớn hơn 0.';
    if (!nonNegative(body.SoLuongConLai)) return 'Số lượng còn lại không được âm.';

    if (!empty(body.DonViTinh) && String(body.DonViTinh).length > 30) {
        return 'Đơn vị tính tối đa 30 ký tự.';
    }
    if (!empty(body.MuaVu) && String(body.MuaVu).length > 50) {
        return 'Mùa vụ tối đa 50 ký tự.';
    }

    const date = body.NgayThuHoachDuKien;
    if (!empty(date) && !/^\d{4}-\d{2}-\d{2}$/.test(String(date).slice(0, 10))) {
        return 'Ngày thu hoạch dự kiến không hợp lệ.';
    }

    if (body.HinhThucBan !== undefined && !SELLING_TYPES.includes(body.HinhThucBan)) {
        return 'Hình thức bán phải là co_san hoặc ban_truoc.';
    }
    if (body.HinhThucBan === 'ban_truoc' && empty(date)) {
        return 'Sản phẩm bán trước phải có ngày thu hoạch dự kiến.';
    }

    // Thông tin truy xuất nguồn gốc
    if (!empty(body.MaVung) && !validId(body.MaVung)) {
        return 'Vườn / vùng nguyên liệu không hợp lệ.';
    }

    const gieo = body.NgayGieoTrong;
    if (!empty(gieo) && !/^\d{4}-\d{2}-\d{2}$/.test(String(gieo).slice(0, 10))) {
        return 'Ngày gieo trồng không hợp lệ.';
    }
    if (!empty(gieo) && !empty(date) && String(gieo).slice(0, 10) > String(date).slice(0, 10)) {
        return 'Ngày gieo trồng không được sau ngày thu hoạch.';
    }

    const steps = body.QuyTrinhCanhTac;
    if (!empty(steps)) {
        let list = steps;
        if (typeof steps === 'string') {
            try { list = JSON.parse(steps); } catch (e) { return 'Quy trình canh tác không hợp lệ.'; }
        }
        if (!Array.isArray(list)) return 'Quy trình canh tác không hợp lệ.';
        if (list.length > 30) return 'Quy trình canh tác tối đa 30 bước.';
        for (const st of list) {
            if (!st || typeof st.GiaiDoan !== 'string' || !st.GiaiDoan.trim()) {
                return 'Mỗi bước quy trình phải có tên giai đoạn.';
            }
            if (st.GiaiDoan.length > 100) return 'Tên giai đoạn tối đa 100 ký tự.';
            if (st.MoTa && String(st.MoTa).length > 500) return 'Mô tả mỗi bước tối đa 500 ký tự.';
        }
    }

    return null;
}

async function getUserInfo(userId) {
    const [rows] = await db.query(
        `SELECT MaNguoiDung, MaCoSo
         FROM nguoi_dung
         WHERE MaNguoiDung = ?`,
        [userId]
    );

    return rows.length ? rows[0] : null;
}

// Lấy sản phẩm
async function getProduct(id) {
    const [rows] = await db.query(
        `SELECT MaSanPham, MaCoSo, TrangThai
         FROM san_pham_ocop
         WHERE MaSanPham = ?`,
        [id]
    );

    return rows.length ? rows[0] : null;
}

// Kiểm tra quyền sở hữu sản phẩm
async function checkProductPermission(req, product) {
    const role = normalizeRole(req.user?.role);

    if (role === 'admin') {
        return true;
    }

    if (role !== 'nong_dan_htx') {
        return false;
    }

    const user = await getUserInfo(req.user.id);

    return Boolean(
        user &&
        user.MaCoSo &&
        Number(user.MaCoSo) === Number(product.MaCoSo)
    );
}

// ======================================================
// 1. DANH SÁCH SẢN PHẨM CÔNG KHAI
// Chỉ hiển thị sản phẩm đã duyệt
// Một sản phẩm có thể thuộc nhiều địa phương
// ======================================================

exports.getProducts = async (req, res) => {
    try {
        const [rows] = await db.query(
            `SELECT
                sp.*,
                cs.TenCoSo,

                GROUP_CONCAT(
                    DISTINCT NULLIF(TRIM(v.TenVung), '')
                    ORDER BY v.TenVung
                    SEPARATOR ', '
                ) AS TenVung,

                GROUP_CONCAT(
                    DISTINCT NULLIF(TRIM(v.DiaChi), '')
                    ORDER BY v.DiaChi
                    SEPARATOR ' | '
                ) AS DiaPhuong,

                MAX(cs.DiaChi) AS DiaChiCoSo

            FROM san_pham_ocop sp

            INNER JOIN co_so_san_xuat cs
                ON sp.MaCoSo = cs.MaCoSo

            LEFT JOIN lo_san_xuat l
                ON sp.MaSanPham = l.MaSanPham

            LEFT JOIN vung_nguyen_lieu v
                ON l.MaVung = v.MaVung
                AND v.TrangThai = 'hoat_dong'

            WHERE sp.TrangThai = 'da_duyet'
                AND cs.TrangThai = 'hoat_dong'

            GROUP BY sp.MaSanPham

            ORDER BY sp.MaSanPham DESC`
        );

        const data = rows.map(product => ({
            ...product,
            DiaPhuong: product.DiaPhuong || product.DiaChiCoSo || ''
        }));

        return res.json({
            success: true,
            data
        });

    } catch (error) {
        console.error('Lỗi lấy danh sách sản phẩm:', error);

        return res.status(500).json({
            success: false,
            message: 'Không thể lấy danh sách sản phẩm.'
        });
    }
};

// ======================================================
// 2. CHI TIẾT SẢN PHẨM
// ======================================================

exports.getProductById = async (req, res) => {
    try {
        const { id } = req.params;

        if (!validId(id)) {
            return res.status(400).json({
                success: false,
                message: 'Mã sản phẩm không hợp lệ.'
            });
        }

        const [products] = await db.query(
            `SELECT
                sp.*,
                cs.TenCoSo,
                cs.DiaChi AS DiaChiCoSo
             FROM san_pham_ocop sp
             INNER JOIN co_so_san_xuat cs
                ON sp.MaCoSo = cs.MaCoSo
             WHERE sp.MaSanPham = ?
               AND sp.TrangThai = 'da_duyet'
               AND cs.TrangThai = 'hoat_dong'`,
            [id]
        );

        if (!products.length) {
            return res.status(404).json({
                success: false,
                message: 'Không tìm thấy sản phẩm.'
            });
        }

        const product = products[0];

        const [lots] = await db.query(
            `SELECT
                l.MaLo,
                l.MaSanPham,
                l.MaVung,
                l.MaSoLo,
                l.NgayThuHoach,
                l.NgaySanXuat,
                l.HanSuDung,
                l.SoLuong,
                l.DonViTinh,
                l.TrangThai,
                v.TenVung,
                v.DiaChi AS DiaChiVung,
                v.DienTich,
                v.DonViDienTich
             FROM lo_san_xuat l
             INNER JOIN vung_nguyen_lieu v
                ON l.MaVung = v.MaVung
             WHERE l.MaSanPham = ?
             ORDER BY COALESCE(l.NgaySanXuat, l.NgayThuHoach) DESC, l.MaLo DESC`,
            [id]
        );

        const [processes] = await db.query(
            `SELECT
                qt.*,
                l.MaSoLo
             FROM qua_trinh_san_xuat qt
             INNER JOIN lo_san_xuat l
                ON qt.MaLo = l.MaLo
             WHERE l.MaSanPham = ?
             ORDER BY qt.MaQuaTrinh ASC`,
            [id]
        );

       const [certificates] = await db.query(
    `SELECT
        MaChungNhan,
        MaSanPham,
        SoChungNhan,
        TenChungNhan,
        DonViCap,
        NgayCap,
        NgayHetHan,
        TepChungNhan,
        TrangThai,
        GhiChu
     FROM chung_nhan
     WHERE MaSanPham = ?
     ORDER BY MaChungNhan DESC`,
    [id]
);

        const regions = [
            ...new Map(
                lots.map(lot => [
                    lot.MaVung,
                    {
                        MaVung: lot.MaVung,
                        TenVung: lot.TenVung,
                        DiaChi: lot.DiaChiVung,
                        DienTich: lot.DienTich,
                        DonViDienTich: lot.DonViDienTich
                    }
                ])
            ).values()
        ];

        return res.json({
            success: true,
            data: {
                ...product,
                LoSanXuat: lots,
                VungNguyenLieu: regions,
                QuaTrinh: processes,
                ChungNhan: certificates
            }
        });

    } catch (error) {
        console.error('Lỗi lấy chi tiết sản phẩm:', error);

        return res.status(500).json({
            success: false,
            message: 'Không thể lấy chi tiết sản phẩm.'
        });
    }
};

// ======================================================
// 3. THÊM SẢN PHẨM
// ======================================================

exports.createProduct = async (req, res) => {
    try {
        const {
            TenSanPham,
            MaSanPhamOCOP,
            NhomSanPham,
            SoSaoOCOP,
            MoTa,
            ThanhPhan,
            HuongDanSuDung,
            BaoQuan,
            HinhAnh,
            MaCoSo
        } = req.body;

        const role = normalizeRole(req.user?.role);

        if (typeof TenSanPham !== 'string' || !TenSanPham.trim()) {
            return res.status(400).json({
                success: false,
                message: 'Tên sản phẩm không được để trống.'
            });
        }

        if (!validStars(SoSaoOCOP)) {
            return res.status(400).json({
                success: false,
                message: 'Số sao OCOP phải từ 1 đến 5 hoặc để trống.'
            });
        }

        const extraError = validateExtra(req.body);
        if (extraError) {
            return res.status(400).json({
                success: false,
                message: extraError
            });
        }

        const extra = pickExtraFields(req.body);
        const extraKeys = Object.keys(extra);

        let maCoSo = MaCoSo;

        // Nông dân/HTX chỉ được đăng sản phẩm cho cơ sở của mình
        if (role === 'nong_dan_htx') {
            const user = await getUserInfo(req.user.id);

            if (!user || !user.MaCoSo) {
                return res.status(403).json({
                    success: false,
                    message: 'Tài khoản chưa được liên kết với cơ sở sản xuất.'
                });
            }

            maCoSo = user.MaCoSo;
        }

        if (!maCoSo || !validId(maCoSo)) {
            return res.status(400).json({
                success: false,
                message: 'Mã cơ sở sản xuất không hợp lệ.'
            });
        }

        const [facilities] = await db.query(
            `SELECT MaCoSo
             FROM co_so_san_xuat
             WHERE MaCoSo = ?
               AND TrangThai = 'hoat_dong'`,
            [maCoSo]
        );

        if (!facilities.length) {
            return res.status(400).json({
                success: false,
                message: 'Cơ sở sản xuất không tồn tại hoặc đã ngừng hoạt động.'
            });
        }

        if (!(await regionBelongsTo(extra.MaVung, maCoSo))) {
            return res.status(400).json({
                success: false,
                message: 'Vườn / vùng nguyên liệu không thuộc cơ sở của bạn.'
            });
        }

        const [result] = await db.query(
            `INSERT INTO san_pham_ocop (
                MaCoSo,
                TenSanPham,
                MaSanPhamOCOP,
                NhomSanPham,
                SoSaoOCOP,
                MoTa,
                ThanhPhan,
                HuongDanSuDung,
                BaoQuan,
                HinhAnh,
                TrangThai
                ${extraKeys.map(k => ', ' + k).join('')}
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'cho_duyet'
                ${extraKeys.map(() => ', ?').join('')}
            )`,
            [
                maCoSo,
                TenSanPham.trim(),
                MaSanPhamOCOP || null,
                NhomSanPham || null,
                SoSaoOCOP === '' || SoSaoOCOP == null
                    ? null
                    : Number(SoSaoOCOP),
                MoTa || null,
                ThanhPhan || null,
                HuongDanSuDung || null,
                BaoQuan || null,
                HinhAnh || null,
                ...extraKeys.map(k => extra[k])
            ]
        );

        return res.status(201).json({
            success: true,
            message: 'Đã gửi sản phẩm lên quản trị viên để duyệt.',
            MaSanPham: result.insertId
        });

    } catch (error) {
        console.error('Lỗi thêm sản phẩm:', error);

        return res.status(
            error.code === 'ER_DUP_ENTRY' ? 409 : 500
        ).json({
            success: false,
            message: error.code === 'ER_DUP_ENTRY'
                ? 'Mã sản phẩm OCOP đã tồn tại.'
                : 'Không thể thêm sản phẩm.'
        });
    }
};

// ======================================================
// 4. CẬP NHẬT SẢN PHẨM
// ======================================================

exports.updateProduct = async (req, res) => {
    try {
        const { id } = req.params;

        if (!validId(id)) {
            return res.status(400).json({
                success: false,
                message: 'Mã sản phẩm không hợp lệ.'
            });
        }

        const product = await getProduct(id);

        if (!product) {
            return res.status(404).json({
                success: false,
                message: 'Không tìm thấy sản phẩm.'
            });
        }

        const role = normalizeRole(req.user?.role);

        if (!(await checkProductPermission(req, product))) {
            return res.status(403).json({
                success: false,
                message: 'Bạn không có quyền sửa sản phẩm này.'
            });
        }

        const {
            TenSanPham,
            MaSanPhamOCOP,
            NhomSanPham,
            SoSaoOCOP,
            MoTa,
            ThanhPhan,
            HuongDanSuDung,
            BaoQuan,
            HinhAnh,
            TrangThai
        } = req.body;

        if (
            TenSanPham !== undefined &&
            (typeof TenSanPham !== 'string' || !TenSanPham.trim())
        ) {
            return res.status(400).json({
                success: false,
                message: 'Tên sản phẩm không được để trống.'
            });
        }

        if (!validStars(SoSaoOCOP)) {
            return res.status(400).json({
                success: false,
                message: 'Số sao OCOP phải từ 1 đến 5 hoặc để trống.'
            });
        }

        const extraError = validateExtra(req.body);
        if (extraError) {
            return res.status(400).json({
                success: false,
                message: extraError
            });
        }

        const fields = {
            TenSanPham,
            MaSanPhamOCOP,
            NhomSanPham,
            SoSaoOCOP,
            MoTa,
            ThanhPhan,
            HuongDanSuDung,
            BaoQuan,
            HinhAnh
        };

        const updates = [];
        const values = [];

        for (const [column, value] of Object.entries(fields)) {
            if (value === undefined) continue;

            let newValue = value;

            if (column === 'TenSanPham') {
                newValue = value.trim();
            } else if (column === 'SoSaoOCOP') {
                newValue = value === '' || value === null
                    ? null
                    : Number(value);
            } else if (value === '') {
                newValue = null;
            }

            updates.push(`${column} = ?`);
            values.push(newValue);
        }

        // Các trường bán hàng: giá, số lượng, ngày thu hoạch dự kiến...
        const extra = pickExtraFields(req.body);

        if (!(await regionBelongsTo(extra.MaVung, product.MaCoSo))) {
            return res.status(400).json({
                success: false,
                message: 'Vườn / vùng nguyên liệu không thuộc cơ sở của sản phẩm.'
            });
        }

        for (const [column, value] of Object.entries(extra)) {
            updates.push(`${column} = ?`);
            values.push(value);
        }

        if (role === 'admin' && TrangThai !== undefined) {
            const validStatuses = [
                'cho_duyet',
                'da_duyet',
                'tu_choi',
                'ngung_kinh_doanh'
            ];

            if (!validStatuses.includes(TrangThai)) {
                return res.status(400).json({
                    success: false,
                    message: 'Trạng thái sản phẩm không hợp lệ.'
                });
            }

            updates.push('TrangThai = ?');
            values.push(TrangThai);
        }

        // Sản phẩm bị từ chối được sửa xong thì tự gửi duyệt lại
        if (
            role === 'nong_dan_htx' &&
            product.TrangThai === 'tu_choi' &&
            updates.length > 0
        ) {
            updates.push("TrangThai = 'cho_duyet'");
        }

        if (!updates.length) {
            return res.status(400).json({
                success: false,
                message: 'Bạn chưa gửi trường nào cần cập nhật.'
            });
        }

        values.push(id);

        await db.query(
            `UPDATE san_pham_ocop
             SET ${updates.join(', ')}
             WHERE MaSanPham = ?`,
            values
        );

        return res.json({
            success: true,
            message: 'Cập nhật sản phẩm thành công.'
        });

    } catch (error) {
        console.error('Lỗi cập nhật sản phẩm:', error);

        return res.status(
            error.code === 'ER_DUP_ENTRY' ? 409 : 500
        ).json({
            success: false,
            message: error.code === 'ER_DUP_ENTRY'
                ? 'Mã sản phẩm OCOP đã tồn tại.'
                : 'Không thể cập nhật sản phẩm.'
        });
    }
};

// ======================================================
// 5. XÓA SẢN PHẨM
// ======================================================

exports.deleteProduct = async (req, res) => {
    try {
        const { id } = req.params;

        if (!validId(id)) {
            return res.status(400).json({
                success: false,
                message: 'Mã sản phẩm không hợp lệ.'
            });
        }

        const product = await getProduct(id);

        if (!product) {
            return res.status(404).json({
                success: false,
                message: 'Không tìm thấy sản phẩm.'
            });
        }

        if (!(await checkProductPermission(req, product))) {
            return res.status(403).json({
                success: false,
                message: 'Bạn không có quyền xóa sản phẩm này.'
            });
        }

        await db.query(
            'DELETE FROM san_pham_ocop WHERE MaSanPham = ?',
            [id]
        );

        return res.json({
            success: true,
            message: 'Xóa sản phẩm thành công.'
        });

    } catch (error) {
        console.error('Lỗi xóa sản phẩm:', error);

        if (error.code === 'ER_ROW_IS_REFERENCED_2') {
            return res.status(409).json({
                success: false,
                message: 'Không thể xóa sản phẩm vì đang có lô sản xuất, chứng nhận hoặc dữ liệu truy xuất liên quan.'
            });
        }

        return res.status(500).json({
            success: false,
            message: 'Không thể xóa sản phẩm.'
        });
    }
};

// ======================================================
// 6. DANH SÁCH SẢN PHẨM QUẢN LÝ
// ======================================================

exports.getMyProducts = async (req, res) => {
    try {
        const role = normalizeRole(req.user?.role);
        const params = [];
        let where = '';

        if (role === 'nong_dan_htx') {
            const user = await getUserInfo(req.user.id);

            if (!user || !user.MaCoSo) {
                return res.status(403).json({
                    success: false,
                    message: 'Tài khoản chưa được liên kết với cơ sở sản xuất.'
                });
            }

            where = 'WHERE sp.MaCoSo = ?';
            params.push(user.MaCoSo);

        } else if (role !== 'admin') {
            return res.status(403).json({
                success: false,
                message: 'Bạn không có quyền xem danh sách quản lý sản phẩm.'
            });
        }

        const [rows] = await db.query(
            `SELECT
                sp.*,
                cs.TenCoSo,

                GROUP_CONCAT(
                    DISTINCT NULLIF(TRIM(v.TenVung), '')
                    ORDER BY v.TenVung
                    SEPARATOR ', '
                ) AS TenVung,

                GROUP_CONCAT(
                    DISTINCT NULLIF(TRIM(v.DiaChi), '')
                    ORDER BY v.DiaChi
                    SEPARATOR ' | '
                ) AS DiaPhuong,

                MAX(cs.DiaChi) AS DiaChiCoSo,

                GROUP_CONCAT(
                    DISTINCT l.MaLo
                    ORDER BY l.MaLo
                    SEPARATOR ', '
                ) AS DanhSachMaLo,

                COUNT(DISTINCT l.MaLo) AS SoLuongLo

            FROM san_pham_ocop sp

            INNER JOIN co_so_san_xuat cs
                ON sp.MaCoSo = cs.MaCoSo

            LEFT JOIN lo_san_xuat l
                ON sp.MaSanPham = l.MaSanPham

            LEFT JOIN vung_nguyen_lieu v
                ON l.MaVung = v.MaVung
                AND v.TrangThai = 'hoat_dong'

            ${where}

            GROUP BY sp.MaSanPham

            ORDER BY sp.MaSanPham DESC`,
            params
        );

        const data = rows.map(product => ({
            ...product,
            DiaPhuong: product.DiaPhuong || product.DiaChiCoSo || ''
        }));

        return res.json({
            success: true,
            data
        });

    } catch (error) {
        console.error('Lỗi lấy danh sách sản phẩm quản lý:', error);

        return res.status(500).json({
            success: false,
            message: 'Không thể lấy danh sách sản phẩm.'
        });
    }
};

// ======================================================
// 6B. DANH SÁCH DUYỆT SẢN PHẨM DÀNH RIÊNG CHO ADMIN
// ======================================================

exports.getProductsForAdminReview = async (req, res) => {
    try {
        const allowedStatuses = ['cho_duyet', 'da_duyet', 'tu_choi', 'ngung_kinh_doanh'];
        const status = String(req.query.status || 'cho_duyet');
        const keyword = String(req.query.q || '').trim();

        if (status !== 'all' && !allowedStatuses.includes(status)) {
            return res.status(400).json({
                success: false,
                message: 'Trạng thái lọc không hợp lệ.'
            });
        }

        const conditions = [];
        const params = [];

        if (status !== 'all') {
            conditions.push('sp.TrangThai = ?');
            params.push(status);
        }

        if (keyword) {
            conditions.push('(sp.TenSanPham LIKE ? OR sp.MaSanPhamOCOP LIKE ? OR CAST(sp.MaSanPham AS CHAR) LIKE ?)');
            params.push(`%${keyword}%`, `%${keyword}%`, `%${keyword}%`);
        }

        const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

        const [rows] = await db.query(
            `SELECT sp.*, cs.TenCoSo, cs.TenChuCoSo, cs.DiaChi AS DiaChiCoSo
             FROM san_pham_ocop sp
             INNER JOIN co_so_san_xuat cs ON cs.MaCoSo = sp.MaCoSo
             ${where}
             ORDER BY CASE sp.TrangThai WHEN 'cho_duyet' THEN 0 WHEN 'tu_choi' THEN 1 WHEN 'da_duyet' THEN 2 ELSE 3 END, sp.NgayTao DESC`,
            params
        );

        return res.json({
            success: true,
            data: rows,
            total: rows.length
        });

    } catch (error) {
        console.error('Lỗi lấy danh sách duyệt sản phẩm:', error);

        return res.status(500).json({
            success: false,
            message: 'Không thể tải danh sách sản phẩm cần quản lý.'
        });
    }
};

// ======================================================
// 7. DUYỆT HOẶC TỪ CHỐI SẢN PHẨM
// ======================================================

exports.reviewProduct = async (req, res) => {
    try {
        const { id } = req.params;

        if (!validId(id)) {
            return res.status(400).json({
                success: false,
                message: 'Mã sản phẩm không hợp lệ.'
            });
        }

        const { TrangThai, LyDoTuChoi } = req.body;

        if (!['da_duyet', 'tu_choi'].includes(TrangThai)) {
            return res.status(400).json({
                success: false,
                message: 'Trạng thái phải là da_duyet hoặc tu_choi.'
            });
        }

        const reason = String(LyDoTuChoi || '').trim();

        if (TrangThai === 'tu_choi' && !reason) {
            return res.status(400).json({
                success: false,
                message: 'Vui lòng nhập lý do từ chối.'
            });
        }

        const product = await getProduct(id);

        if (!product) {
            return res.status(404).json({
                success: false,
                message: 'Không tìm thấy sản phẩm.'
            });
        }

        await db.query(
            `UPDATE san_pham_ocop
             SET TrangThai = ?, LyDoTuChoi = ?
             WHERE MaSanPham = ?`,
            [TrangThai, TrangThai === 'tu_choi' ? reason : null, id]
        );

        return res.json({
            success: true,
            message: TrangThai === 'da_duyet'
                ? 'Đã duyệt sản phẩm.'
                                : 'Đã từ chối sản phẩm.',
            LyDoTuChoi: TrangThai === 'tu_choi' ? reason : null
        });

    } catch (error) {
        console.error('Lỗi duyệt sản phẩm:', error);

        return res.status(500).json({
            success: false,
            message: 'Không thể cập nhật trạng thái sản phẩm.'
        });
    }
};

// ======================================================
// TẢI ẢNH SẢN PHẨM (Nông dân/HTX)
// ======================================================

exports.uploadImage = (req, res) => {
    if (!req.file) {
        return res.status(400).json({
            success: false,
            message: 'Vui lòng chọn ảnh (JPG, PNG, WEBP, tối đa 5 MB).'
        });
    }

    return res.status(201).json({
        success: true,
        message: 'Tải ảnh thành công.',
        HinhAnh: 'uploads/products/' + req.file.filename
    });
};