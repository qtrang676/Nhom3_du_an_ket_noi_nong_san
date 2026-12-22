
require('dotenv').config();

const mysql = require('mysql2/promise');
const bcrypt = require('bcrypt');

async function createDemoUsers() {
    let db;

    try {
        db = await mysql.createConnection({
            host: process.env.DB_HOST || '127.0.0.1',
            port: Number(process.env.DB_PORT || 3306),
            user: process.env.DB_USER || 'root',
            password: process.env.DB_PASSWORD || '',
            database: process.env.DB_NAME || 'ocop_database_hoan_chinh'
        });

        const users = [
            {
                role: 'co_so_san_xuat',
                facilityId: 1,
                username: 'coso01',
                password: 'Ocop@2026!',
                fullName: 'Nguyen Van A',
                email: 'coso01@example.com',
                phone: '0912345678'
            },
            {
                role: 'co_so_san_xuat',
                facilityId: 2,
                username: 'coso02',
                password: 'Ocop@2026!',
                fullName: 'Tran Thi B',
                email: 'coso02@example.com',
                phone: '0987654321'
            },
            {
                role: 'can_bo_kiem_dinh',
                facilityId: null,
                username: 'kiemdinh01',
                password: 'Ocop@2026!',
                fullName: 'Can bo kiem dinh',
                email: 'kiemdinh01@example.com',
                phone: '0900000003'
            },
            {
                role: 'co_quan_quan_ly',
                facilityId: null,
                username: 'coquan01',
                password: 'Ocop@2026!',
                fullName: 'Can bo co quan quan ly',
                email: 'coquan01@example.com',
                phone: '0900000004'
            }
        ];

        for (const user of users) {
            // Kiểm tra vai trò
            const [roles] = await db.execute(
                'SELECT MaVaiTro FROM vai_tro WHERE TenVaiTro = ? LIMIT 1',
                [user.role]
            );

            if (roles.length === 0) {
                throw new Error('Không tìm thấy vai trò: ' + user.role);
            }

            // Kiểm tra cơ sở sản xuất
            if (user.facilityId !== null) {
                const [facilities] = await db.execute(
                    'SELECT MaCoSo FROM co_so_san_xuat WHERE MaCoSo = ?',
                    [user.facilityId]
                );

                if (facilities.length === 0) {
                    throw new Error(
                        'Không tìm thấy cơ sở có mã: ' + user.facilityId
                    );
                }
            }

            // Kiểm tra tài khoản đã tồn tại
            const [existing] = await db.execute(
                'SELECT MaNguoiDung FROM nguoi_dung WHERE TenDangNhap = ?',
                [user.username]
            );

            if (existing.length > 0) {
                console.log('Tài khoản đã tồn tại:', user.username);
                continue;
            }

            // Mã hóa mật khẩu bằng bcrypt
            const hashedPassword = await bcrypt.hash(user.password, 12);

            // Thêm tài khoản
            await db.execute(
                `INSERT INTO nguoi_dung
                (MaVaiTro, MaCoSo, TenDangNhap, MatKhau,
                 HoTen, Email, SoDienThoai, TrangThai)
                VALUES (?, ?, ?, ?, ?, ?, ?, 'hoat_dong')`,
                [
                    roles[0].MaVaiTro,
                    user.facilityId,
                    user.username,
                    hashedPassword,
                    user.fullName,
                    user.email,
                    user.phone
                ]
            );

            console.log('Đã tạo tài khoản:', user.username);
        }

        console.log('Hoàn tất tạo tài khoản mẫu!');

    } catch (error) {
        console.error('Lỗi:', error.message);
        process.exitCode = 1;
    } finally {
        if (db) {
            await db.end();
        }
    }
}

createDemoUsers();
