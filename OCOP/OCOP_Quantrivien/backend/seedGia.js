require('dotenv').config();
const mysql = require('mysql2/promise');

// Giá gốc (đồng/kg) theo từ khóa tên sản phẩm. Sản phẩm khác dùng 40000.
const GIA_GOC = [
    ['che', 180000], ['cam', 30000], ['gao', 22000],
    ['ca phe', 60000], ['mat ong', 150000], ['chuoi', 25000]
];

const bo = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd').toLowerCase();

function rand(seed) {              // số ngẫu nhiên lặp lại được
    let x = seed;
    return () => (x = (x * 16807) % 2147483647) / 2147483647;
}

(async () => {
    const db = await mysql.createConnection({
        host: process.env.DB_HOST || '127.0.0.1',
        port: Number(process.env.DB_PORT || 3306),
        user: process.env.DB_USER || 'root',
        password: process.env.DB_PASSWORD || '',
        database: process.env.DB_NAME || 'ocop_database_hoan_chinh'
    });

    const [products] = await db.query('SELECT MaSanPham, TenSanPham FROM san_pham_ocop');
    const SO_THANG = 48;

    for (const p of products) {
        const ten = bo(p.TenSanPham);
        const goc = (GIA_GOC.find(([k]) => ten.includes(k)) || [null, 40000])[1];
        const r = rand(p.MaSanPham * 7919);
        const pha = (p.MaSanPham % 12);     // mỗi sản phẩm có đỉnh giá ở tháng khác nhau

        for (let i = 0; i < SO_THANG; i++) {
            const d = new Date(Date.UTC(2022, i, 1));
            const thang = d.toISOString().slice(0, 10);
            const m = d.getUTCMonth();
            const xuHuong = 1 + 0.004 * i;                                   // tăng ~0,4%/tháng
            const muaVu = 1 + 0.15 * Math.sin(2 * Math.PI * (m - pha) / 12); // dao động ±15%
            const nhieu = 1 + (r() - 0.5) * 0.06;                            // nhiễu ±3%
            const gia = Math.round(goc * xuHuong * muaVu * nhieu / 100) * 100;
            const mua = Math.round((150 + 100 * Math.sin(2 * Math.PI * (m - 5) / 12) + (r() - 0.5) * 40) * 10) / 10;

            await db.query(
                `INSERT INTO lich_su_gia (MaSanPham, Thang, Gia, LuongMua, NguonDuLieu)
                 VALUES (?, ?, ?, ?, 'mo_phong')
                 ON DUPLICATE KEY UPDATE Gia = VALUES(Gia), LuongMua = VALUES(LuongMua)`,
                [p.MaSanPham, thang, gia, mua]
            );
        }
        // Giá bán hiện tại lấy theo tháng cuối
        await db.query(
            `UPDATE san_pham_ocop SET GiaBan =
               (SELECT Gia FROM lich_su_gia WHERE MaSanPham = ? ORDER BY Thang DESC LIMIT 1)
             WHERE MaSanPham = ?`, [p.MaSanPham, p.MaSanPham]);

        console.log(`Đã tạo ${SO_THANG} tháng giá cho: ${p.TenSanPham}`);
    }
    await db.end();
})().catch(e => { console.error('Lỗi:', e.message); process.exit(1); });