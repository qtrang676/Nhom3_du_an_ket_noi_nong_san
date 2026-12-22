
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const db = require('../config/db');

// ==================================================
// CHUẨN HÓA TÊN VAI TRÒ
// ==================================================
function normalizeRole(role) {
    const value = String(role || '')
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
        nguoi_tieu_dung: 'nguoi_mua',
        nguoi_mua: 'nguoi_mua',
        nong_dan_htx: 'nong_dan_htx',
        quan_tri_vien: 'admin',
        quan_tri: 'admin'
    };

    return aliases[value] || value;
}

// ==================================================
// THÔNG TIN NGƯỜI DÙNG AN TOÀN
// Không trả mật khẩu ra frontend
// ==================================================
function safeUser(row) {
    return {
        id: row.MaNguoiDung,
        tenDangNhap: row.TenDangNhap,
        hoTen: row.HoTen,
        email: row.Email || null,
        soDienThoai: row.SoDienThoai || null,
        maCoSo: row.MaCoSo || null,
        vaiTro: normalizeRole(row.TenVaiTro)
    };
}

// ==================================================
// ĐĂNG KÝ TÀI KHOẢN
// POST /api/auth/register
// ==================================================
exports.register = async (req, res, next) => {
    let conn;
    let transactionStarted = false;

    try {
        conn = await db.getConnection();

        const {
            tenDangNhap,
            matKhau,
            hoTen,
            email,
            soDienThoai,
            vaiTro,
            coSo
        } = req.body || {};

        const username =
            typeof tenDangNhap === 'string'
                ? tenDangNhap.trim()
                : '';

        const password = matKhau;

        const fullName =
            typeof hoTen === 'string'
                ? hoTen.trim()
                : '';

        const cleanEmail =
            typeof email === 'string'
                ? email.trim().toLowerCase()
                : '';

        const phone =
            typeof soDienThoai === 'string'
                ? soDienThoai.trim()
                : '';

        const role = normalizeRole(vaiTro);

        // Chỉ cho phép đăng ký hai nhóm tài khoản công khai
        const allowedRoles = [
            'nguoi_mua',
            'nong_dan_htx'
        ];

        if (!allowedRoles.includes(role)) {
            return res.status(400).json({
                success: false,
                message: 'Vai trò đăng ký không hợp lệ.'
            });
        }

        if (!/^[a-zA-Z0-9_.-]{4,100}$/.test(username)) {
            return res.status(400).json({
                success: false,
                message: 'Tên đăng nhập phải từ 4 đến 100 ký tự, chỉ gồm chữ, số, dấu chấm, gạch ngang hoặc gạch dưới.'
            });
        }

        if (
            typeof password !== 'string' ||
            password.length < 8
        ) {
            return res.status(400).json({
                success: false,
                message: 'Mật khẩu phải có ít nhất 8 ký tự.'
            });
        }

        if (!fullName || fullName.length > 100) {
            return res.status(400).json({
                success: false,
                message: 'Vui lòng nhập họ tên hợp lệ.'
            });
        }

        if (
            !cleanEmail ||
            cleanEmail.length > 100 ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)
        ) {
            return res.status(400).json({
                success: false,
                message: 'Vui lòng nhập địa chỉ email hợp lệ.'
            });
        }

        if (phone.length > 20) {
            return res.status(400).json({
                success: false,
                message: 'Số điện thoại không hợp lệ.'
            });
        }

        // Bắt đầu giao dịch
        await conn.beginTransaction();
        transactionStarted = true;

        // Kiểm tra tài khoản đã tồn tại
        const [duplicateUsers] = await conn.execute(
            `SELECT MaNguoiDung
             FROM nguoi_dung
             WHERE TenDangNhap = ?
                OR Email = ?
             LIMIT 1`,
            [username, cleanEmail]
        );

        if (duplicateUsers.length > 0) {
            await conn.rollback();
            transactionStarted = false;

            return res.status(409).json({
                success: false,
                message: 'Tên đăng nhập hoặc email đã được sử dụng.'
            });
        }

        // Lấy tất cả vai trò và tìm bằng tên đã chuẩn hóa
        const [allRoles] = await conn.execute(
            `SELECT MaVaiTro, TenVaiTro
             FROM vai_tro`
        );

        const selectedRole = allRoles.find(function(item) {
            return normalizeRole(item.TenVaiTro) === role;
        });

        if (!selectedRole) {
            await conn.rollback();
            transactionStarted = false;

            return res.status(500).json({
                success: false,
                message: 'Không tìm thấy vai trò trong cơ sở dữ liệu. Hãy kiểm tra bảng vai_tro.'
            });
        }

        let facilityId = null;

        // Nếu đăng ký Nông dân/HTX thì tạo cơ sở sản xuất
        if (role === 'nong_dan_htx') {
            const facility = coSo || {};

            const facilityName =
                typeof facility.tenCoSo === 'string'
                    ? facility.tenCoSo.trim()
                    : '';

            const ownerName =
                typeof facility.tenChuCoSo === 'string'
                    ? facility.tenChuCoSo.trim()
                    : '';

            const address =
                typeof facility.diaChi === 'string'
                    ? facility.diaChi.trim()
                    : '';

            const description =
                typeof facility.moTa === 'string'
                    ? facility.moTa.trim()
                    : '';

            if (
                !facilityName ||
                !ownerName ||
                !address
            ) {
                await conn.rollback();
                transactionStarted = false;

                return res.status(400).json({
                    success: false,
                    message: 'Vui lòng nhập tên cơ sở, người đại diện và địa chỉ.'
                });
            }

            const [facilityResult] = await conn.execute(
                `INSERT INTO co_so_san_xuat
                (
                    TenCoSo,
                    TenChuCoSo,
                    DiaChi,
                    SoDienThoai,
                    Email,
                    MoTa,
                    TrangThai
                )
                VALUES (?, ?, ?, ?, ?, ?, 'cho_duyet')`,
                [
                    facilityName,
                    ownerName,
                    address,
                    phone || null,
                    cleanEmail,
                    description || null
                ]
            );

            facilityId = facilityResult.insertId;
        }

        // Mã hóa mật khẩu
        const hashedPassword = await bcrypt.hash(password, 12);

        // Người mua được hoạt động ngay.
        // Nông dân/HTX phải chờ Admin duyệt.
        const accountStatus =
            role === 'nguoi_mua'
                ? 'hoat_dong'
                : 'cho_duyet';

        // Tạo tài khoản
        const [created] = await conn.execute(
            `INSERT INTO nguoi_dung
            (
                MaVaiTro,
                MaCoSo,
                TenDangNhap,
                MatKhau,
                HoTen,
                Email,
                SoDienThoai,
                TrangThai
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                selectedRole.MaVaiTro,
                facilityId,
                username,
                hashedPassword,
                fullName,
                cleanEmail,
                phone || null,
                accountStatus
            ]
        );

        await conn.commit();
        transactionStarted = false;

        return res.status(201).json({
            success: true,
            message:
                role === 'nguoi_mua'
                    ? 'Đăng ký tài khoản Người mua thành công. Bạn có thể đăng nhập.'
                    : 'Đăng ký thành công. Tài khoản đang chờ Admin duyệt.',
            user: {
                id: created.insertId,
                tenDangNhap: username,
                hoTen: fullName,
                email: cleanEmail,
                vaiTro: role,
                trangThai: accountStatus
            }
        });

    } catch (error) {
        if (conn && transactionStarted) {
            await conn.rollback();
        }

        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                success: false,
                message: 'Tên đăng nhập hoặc email đã tồn tại.'
            });
        }

        console.error('LỖI ĐĂNG KÝ:', error);

        return next(error);

    } finally {
        if (conn) {
            conn.release();
        }
    }
};

// ==================================================
// ĐĂNG NHẬP
// POST /api/auth/login
// ==================================================
exports.login = async (req, res, next) => {
    try {
        const {
            tenDangNhap,
            matKhau,
            vaiTro
        } = req.body || {};

        if (
            typeof tenDangNhap !== 'string' ||
            !tenDangNhap.trim() ||
            typeof matKhau !== 'string' ||
            !matKhau
        ) {
            return res.status(400).json({
                success: false,
                message: 'Vui lòng nhập tên đăng nhập và mật khẩu.'
            });
        }

        // Lấy tài khoản và tên vai trò thực tế từ database
        const [rows] = await db.execute(
            `SELECT
                nd.MaNguoiDung,
                nd.TenDangNhap,
                nd.MatKhau,
                nd.HoTen,
                nd.Email,
                nd.SoDienThoai,
                nd.MaCoSo,
                nd.TrangThai,
                vt.TenVaiTro
             FROM nguoi_dung nd
             INNER JOIN vai_tro vt
                ON vt.MaVaiTro = nd.MaVaiTro
             WHERE nd.TenDangNhap = ?
             LIMIT 1`,
            [tenDangNhap.trim()]
        );

        if (rows.length === 0) {
            return res.status(401).json({
                success: false,
                message: 'Tên đăng nhập hoặc mật khẩu không đúng.'
            });
        }

        const user = rows[0];

        // Kiểm tra mật khẩu
        const passwordCorrect = await bcrypt.compare(
            matKhau,
            user.MatKhau
        );

        if (!passwordCorrect) {
            return res.status(401).json({
                success: false,
                message: 'Tên đăng nhập hoặc mật khẩu không đúng.'
            });
        }

        // Kiểm tra trạng thái tài khoản
        if (user.TrangThai !== 'hoat_dong') {
            return res.status(403).json({
                success: false,
                message:
                    user.TrangThai === 'cho_duyet'
                        ? 'Tài khoản đang chờ Admin duyệt.'
                        : 'Tài khoản đã bị khóa hoặc ngừng hoạt động.'
            });
        }

        // Kiểm tra vai trò được chọn trên giao diện
        const actualRole = normalizeRole(user.TenVaiTro);

        if (
            vaiTro &&
            normalizeRole(vaiTro) !== actualRole
        ) {
            return res.status(403).json({
                success: false,
                message: 'Tài khoản không thuộc nhóm đăng nhập đã chọn.'
            });
        }

        // Kiểm tra JWT_SECRET
        if (
            !process.env.JWT_SECRET ||
            process.env.JWT_SECRET.length < 32
        ) {
            return res.status(500).json({
                success: false,
                message: 'JWT_SECRET chưa được cấu hình hợp lệ trong file .env.'
            });
        }

        const publicUser = safeUser(user);

        // Tạo token
        const token = jwt.sign(
            {
                role: publicUser.vaiTro
            },
            process.env.JWT_SECRET,
            {
                subject: String(publicUser.id),
                expiresIn: process.env.JWT_EXPIRES_IN || '2h'
            }
        );

        // Cập nhật thời gian đăng nhập cuối
        await db.execute(
            `UPDATE nguoi_dung
             SET LanDangNhapCuoi = NOW()
             WHERE MaNguoiDung = ?`,
            [user.MaNguoiDung]
        );

        return res.json({
            success: true,
            message: 'Đăng nhập thành công.',
            token,
            user: publicUser
        });

    } catch (error) {
        console.error('LỖI ĐĂNG NHẬP:', error);
        return next(error);
    }
};

// ==================================================
// LẤY THÔNG TIN TÀI KHOẢN ĐANG ĐĂNG NHẬP
// GET /api/auth/me
// ==================================================
exports.me = async (req, res, next) => {
    try {
        if (!req.user || !req.user.id) {
            return res.status(401).json({
                success: false,
                message: 'Vui lòng đăng nhập.'
            });
        }

        const [rows] = await db.execute(
            `SELECT
                nd.MaNguoiDung,
                nd.TenDangNhap,
                nd.HoTen,
                nd.Email,
                nd.SoDienThoai,
                nd.MaCoSo,
                nd.TrangThai,
                vt.TenVaiTro
             FROM nguoi_dung nd
             INNER JOIN vai_tro vt
                ON vt.MaVaiTro = nd.MaVaiTro
             WHERE nd.MaNguoiDung = ?
             LIMIT 1`,
            [req.user.id]
        );

        if (
            rows.length === 0 ||
            rows[0].TrangThai !== 'hoat_dong'
        ) {
            return res.status(401).json({
                success: false,
                message: 'Tài khoản không còn hợp lệ.'
            });
        }

        return res.json({
            success: true,
            user: safeUser(rows[0])
        });

    } catch (error) {
        console.error('LỖI LẤY THÔNG TIN TÀI KHOẢN:', error);
        return next(error);
    }
};

// ==================================================
// ĐỔI MẬT KHẨU
// POST /api/auth/change-password
// Yêu cầu đăng nhập và token hợp lệ
// ==================================================
exports.changePassword = async (req, res, next) => {
    try {
        const {
            oldPassword,
            newPassword
        } = req.body || {};

        // Lấy ID từ token, không lấy userId từ frontend
        const userId = req.user && req.user.id;

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: 'Vui lòng đăng nhập để đổi mật khẩu.'
            });
        }

        if (
            typeof oldPassword !== 'string' ||
            typeof newPassword !== 'string' ||
            !oldPassword ||
            !newPassword
        ) {
            return res.status(400).json({
                success: false,
                message: 'Vui lòng nhập đầy đủ mật khẩu cũ và mật khẩu mới.'
            });
        }

        if (newPassword.length < 8) {
            return res.status(400).json({
                success: false,
                message: 'Mật khẩu mới phải có ít nhất 8 ký tự.'
            });
        }

        if (oldPassword === newPassword) {
            return res.status(400).json({
                success: false,
                message: 'Mật khẩu mới phải khác mật khẩu hiện tại.'
            });
        }

        const [rows] = await db.execute(
            `SELECT MatKhau
             FROM nguoi_dung
             WHERE MaNguoiDung = ?
             LIMIT 1`,
            [userId]
        );

        if (rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Không tìm thấy tài khoản.'
            });
        }

        const passwordCorrect = await bcrypt.compare(
            oldPassword,
            rows[0].MatKhau
        );

        if (!passwordCorrect) {
            return res.status(401).json({
                success: false,
                message: 'Mật khẩu hiện tại không đúng.'
            });
        }

        const newHash = await bcrypt.hash(newPassword, 12);

        await db.execute(
            `UPDATE nguoi_dung
             SET MatKhau = ?
             WHERE MaNguoiDung = ?`,
            [newHash, userId]
        );

        return res.json({
            success: true,
            message: 'Đổi mật khẩu thành công.'
        });

    } catch (error) {
        console.error('LỖI ĐỔI MẬT KHẨU:', error);
        return next(error);
    }
};

// ==================================================
// ĐĂNG XUẤT
// POST /api/auth/logout
// ==================================================
exports.logout = (_req, res) => {
    return res.json({
        success: true,
        message: 'Đăng xuất thành công.'
    });
};
