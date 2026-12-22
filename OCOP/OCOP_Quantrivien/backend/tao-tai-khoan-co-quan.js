require('dotenv').config();

const mysql = require('mysql2/promise');
const bcrypt = require('bcrypt');

async function main() {
    const db = await mysql.createConnection({
        host: process.env.DB_HOST || '127.0.0.1',
        port: Number(process.env.DB_PORT || 3306),
        user: process.env.DB_USER || 'root',
        password: process.env.DB_PASSWORD || '',
        database: process.env.DB_NAME || 'ocop_database_hoan_chinh'
    });

    const tenDangNhap = 'coquan';
    const matKhau = 'nhanuoc@2026';
    const hoTen = 'Co quan quan ly nha nuoc';

    const hash = await bcrypt.hash(matKhau, 10);

    const [users] = await db.execute(
        'SELECT MaNguoiDung FROM nguoi_dung WHERE MaVaiTro = 4'
    );

    if (users.length > 0) {
        await db.execute(
            `UPDATE nguoi_dung
             SET TenDangNhap = ?, MatKhau = ?, HoTen = ?, TrangThai = 'hoat_dong'
             WHERE MaVaiTro = 4`,
            [tenDangNhap, hash, hoTen]
        );

        console.log('Da cap nhat tai khoan co quan!');
    } else {
        await db.execute(
            `INSERT INTO nguoi_dung
             (MaVaiTro, MaCoSo, TenDangNhap, MatKhau, HoTen, TrangThai)
             VALUES (4, NULL, ?, ?, ?, 'hoat_dong')`,
            [tenDangNhap, hash, hoTen]
        );

        console.log('Da tao tai khoan co quan!');
    }

    await db.end();
}

main().catch(error => {
    console.error('Loi:', error.message);
    process.exitCode = 1;
});