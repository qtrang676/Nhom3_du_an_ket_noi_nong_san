const bcrypt = require('bcrypt');
const db = require('./config/db');

async function fixPassword() {
    try {
        const password = 'Ocop@2026!';
        const hash = await bcrypt.hash(password, 12);

        // Cập nhật mật khẩu mới cho tài khoản kiemduyet01
        await db.execute(
            'UPDATE nguoi_dung SET MatKhau = ? WHERE TenDangNhap = ?',
            [hash, 'kiemduyet01']
        );

        console.log('✅ Đã cấp lại mật khẩu thành công!');
        console.log('👉 Tài khoản: kiemduyet01');
        console.log('👉 Mật khẩu: ' + password);
    } catch (error) {
        console.error('❌ Lỗi:', error);
    } finally {
        process.exit(0);
    }
}

fixPassword();