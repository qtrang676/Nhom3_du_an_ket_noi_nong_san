
require('dotenv').config();
const mysql = require('mysql2/promise');
const bcrypt = require('bcrypt');

async function resetAdminPassword() {
    let db;

    try {
        db = await mysql.createConnection({
            host: process.env.DB_HOST || '127.0.0.1',
            port: Number(process.env.DB_PORT || 3306),
            user: process.env.DB_USER || 'root',
            password: process.env.DB_PASSWORD || '',
            database: process.env.DB_NAME || 'ocop_database_hoan_chinh'
        });

        const newPassword = 'Admin@2026!';
        const hashedPassword = await bcrypt.hash(newPassword, 12);

        const [result] = await db.execute(
            `UPDATE nguoi_dung
             SET MatKhau = ?, TrangThai = 'hoat_dong'
             WHERE TenDangNhap = 'admin'`,
            [hashedPassword]
        );

        if (result.affectedRows > 0) {
            console.log('Đã đặt lại mật khẩu Admin thành công!');
            console.log('Tên đăng nhập: admin');
            console.log('Mật khẩu mới: Admin@2026!');
        } else {
            console.log('Không tìm thấy tài khoản admin!');
        }

    } catch (error) {
        console.error('Lỗi:', error.message);
    } finally {
        if (db) await db.end();
    }
}

resetAdminPassword();
