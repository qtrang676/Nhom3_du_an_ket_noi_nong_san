require('dotenv').config();
const mysql = require('mysql2/promise');
const bcrypt = require('bcrypt'); // nếu báo thiếu module, đổi thành require('bcryptjs')

// Đổi mật khẩu theo ý bạn
const DANH_SACH = [
    { user: 'coso1', pass: 'Coso1@2026' },
    { user: 'coso2', pass: 'Coso2@2026' }
];

(async () => {
    let db;
    try {
        db = await mysql.createConnection({
            host: process.env.DB_HOST || '127.0.0.1',
            port: Number(process.env.DB_PORT || 3306),
            user: process.env.DB_USER || 'root',
            password: process.env.DB_PASSWORD || '',
            database: process.env.DB_NAME || 'ocop_database_hoan_chinh'
        });

        for (const { user, pass } of DANH_SACH) {
            const hash = await bcrypt.hash(pass, 12);
            const [r] = await db.execute(
                `UPDATE nguoi_dung SET MatKhau = ?, TrangThai = 'hoat_dong'
                 WHERE TenDangNhap = ? AND MaVaiTro = 2`,
                [hash, user]
            );
            console.log(r.affectedRows
                ? `Đã đặt lại: ${user} / ${pass}`
                : `Không tìm thấy tài khoản cơ sở: ${user}`);
        }
    } catch (e) {
        console.error('Lỗi:', e.message);
    } finally {
        if (db) await db.end();
    }
})();