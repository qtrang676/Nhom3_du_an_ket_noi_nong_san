require('dotenv').config();
const fs = require('fs');
const mysql = require('mysql2/promise');

const file = process.argv[2];
const nguon = process.argv[3] || 'du_lieu_thuc';

(async () => {
    if (!file) { console.log('Cách dùng: node importGia.js gia.csv "Tên nguồn"'); process.exit(1); }

    const db = await mysql.createConnection({
        host: process.env.DB_HOST || '127.0.0.1',
        port: Number(process.env.DB_PORT || 3306),
        user: process.env.DB_USER || 'root',
        password: process.env.DB_PASSWORD || '',
        database: process.env.DB_NAME || 'ocop_database_hoan_chinh'
    });

    const lines = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '').trim().split(/\r?\n/).slice(1);
    let ok = 0, loi = 0;

    for (const [i, line] of lines.entries()) {
        const [ma, thang, gia, mua] = line.split(',').map(s => s.trim());
        const hopLe = /^\d+$/.test(ma) && /^\d{4}-\d{2}-01$/.test(thang) && Number(gia) > 0;
        if (!hopLe) { console.log(`Dòng ${i + 2} sai định dạng: ${line}`); loi++; continue; }
        try {
            await db.query(
                `INSERT INTO lich_su_gia (MaSanPham, Thang, Gia, LuongMua, NguonDuLieu)
                 VALUES (?, ?, ?, ?, ?)
                 ON DUPLICATE KEY UPDATE Gia = VALUES(Gia), LuongMua = VALUES(LuongMua),
                                         NguonDuLieu = VALUES(NguonDuLieu)`,
                [ma, thang, gia, mua === '' || mua === undefined ? null : mua, nguon]);
            ok++;
        } catch (e) { console.log(`Dòng ${i + 2} lỗi: ${e.message}`); loi++; }
    }
    console.log(`Xong: ${ok} dòng thành công, ${loi} dòng lỗi.`);
    await db.end();
})();