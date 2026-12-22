
const db = require('./config/db');
const BANG = {
    don_hang: `CREATE TABLE don_hang (
        MaDonHang BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        MaNguoiDung INT UNSIGNED NULL,
        MaCoSo INT UNSIGNED NULL,
        NgayDat DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        TrangThai ENUM('cho_xac_nhan','da_xac_nhan','da_thanh_toan','dang_giao_hang','hoan_thanh','da_huy')
            NOT NULL DEFAULT 'cho_xac_nhan',
        GhiChu TEXT NULL,
        INDEX (MaNguoiDung), INDEX (MaCoSo), INDEX (NgayDat)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

    chi_tiet_don_hang: `CREATE TABLE chi_tiet_don_hang (
        MaChiTiet BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        MaDonHang BIGINT UNSIGNED NOT NULL,
        MaSanPham INT UNSIGNED NOT NULL,
        SoLuong DECIMAL(12,2) NOT NULL,
        DonGia DECIMAL(15,2) NOT NULL,
        ThanhTien DECIMAL(15,2) NULL,
        INDEX (MaDonHang), INDEX (MaSanPham)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

    so_dia_chi: `CREATE TABLE so_dia_chi (
        MaDiaChi INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        MaNguoiDung INT UNSIGNED NOT NULL,
        TenNguoiNhan VARCHAR(100) NOT NULL,
        SoDienThoai VARCHAR(20) NOT NULL,
        DiaChi VARCHAR(255) NOT NULL,
        INDEX (MaNguoiDung)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

    danh_gia_san_pham: `CREATE TABLE danh_gia_san_pham (
        MaDanhGia INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        MaDonHang BIGINT UNSIGNED NOT NULL,
        MaSanPham INT UNSIGNED NOT NULL,
        MaNguoiDung INT UNSIGNED NOT NULL,
        SoSao TINYINT UNSIGNED NOT NULL,
        NoiDung TEXT NULL,
        NgayDanhGia DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY uq_dgsp (MaDonHang, MaSanPham),
        INDEX (MaSanPham)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,

    danh_gia_co_so: `CREATE TABLE danh_gia_co_so (
        MaDanhGia INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        MaDonHang BIGINT UNSIGNED NOT NULL,
        MaCoSo INT UNSIGNED NOT NULL,
        MaNguoiDung INT UNSIGNED NOT NULL,
        SoSao TINYINT UNSIGNED NOT NULL,
        NoiDung TEXT NULL,
        NgayDanhGia DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY uq_dgcs (MaDonHang),
        INDEX (MaCoSo)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`
};

const COT = {
    san_pham_ocop: {
        GiaBan: 'DECIMAL(15,2) NULL',
        DonViTinh: 'VARCHAR(30) NULL',
        SanLuongDuKien: 'DECIMAL(12,2) NULL',
        SoLuongConLai: 'DECIMAL(12,2) NULL',
        NgayThuHoachDuKien: 'DATE NULL',
        MuaVu: 'VARCHAR(50) NULL',
        HinhThucBan: "ENUM('co_san','ban_truoc') NOT NULL DEFAULT 'co_san'",
        MaVung: 'INT UNSIGNED NULL',
        NgayGieoTrong: 'DATE NULL',
        QuyTrinhCanhTac: 'TEXT NULL',
        LyDoTuChoi: 'TEXT NULL'
    },
        lo_san_xuat: { NgayGieoTrong: 'DATE NULL', NgayDongGoi: 'DATE NULL' },
    don_hang: { MaCoSo: 'INT UNSIGNED NULL', GhiChu: 'TEXT NULL' },
    chi_tiet_don_hang: { ThanhTien: 'DECIMAL(15,2) NULL' }
};

const TRANG_THAI_DON = ['cho_xac_nhan', 'da_xac_nhan', 'da_thanh_toan',
    'dang_giao_hang', 'hoan_thanh', 'da_huy'];

async function layCot(bang) {
    const [rows] = await db.query(
        `SELECT COLUMN_NAME AS ten, COLUMN_TYPE AS kieu
         FROM information_schema.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?`,
        [bang]
    );
    return new Map(rows.map(r => [r.ten.toLowerCase(), String(r.kieu)]));
}

async function main() {
    let soThayDoi = 0;

    for (const [bang, sql] of Object.entries(BANG)) {
        if ((await layCot(bang)).size) continue;
        await db.query(sql);
        console.log(`+ Đã tạo bảng ${bang}`);
        soThayDoi++;
    }

    for (const [bang, dsCot] of Object.entries(COT)) {
        const dangCo = await layCot(bang);
        if (!dangCo.size) throw new Error(`Không tìm thấy bảng ${bang}. Hãy import file SQL trước.`);

        for (const [cot, kieu] of Object.entries(dsCot)) {
            if (dangCo.has(cot.toLowerCase())) continue;
            await db.query(`ALTER TABLE ${bang} ADD COLUMN ${cot} ${kieu}`);
            console.log(`+ Đã thêm cột ${bang}.${cot}`);
            soThayDoi++;
        }
    }
    // Nông sản tươi không có ngày sản xuất: cho phép để trống
    const [[ngaySX]] = await db.query(
        `SELECT IS_NULLABLE AS choTrong
         FROM information_schema.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE()
           AND TABLE_NAME = 'lo_san_xuat' AND COLUMN_NAME = 'NgaySanXuat'`
    );
    if (ngaySX && ngaySX.choTrong === 'NO') {
        await db.query('ALTER TABLE lo_san_xuat MODIFY NgaySanXuat DATE NULL');
        console.log('+ Đã cho phép để trống lo_san_xuat.NgaySanXuat');
        soThayDoi++;
    }
    // Trạng thái đơn hàng: thêm giá trị còn thiếu, giữ giá trị cũ
    const kieu = (await layCot('don_hang')).get('trangthai') || '';
    if (/^enum/i.test(kieu)) {
        const cu = [...kieu.matchAll(/'([^']*)'/g)].map(m => m[1]);
        const thieu = TRANG_THAI_DON.filter(x => !cu.includes(x));

        if (thieu.length) {
            const ds = [...cu, ...thieu].map(x => `'${x}'`).join(',');
            await db.query(
                `ALTER TABLE don_hang MODIFY TrangThai ENUM(${ds}) NOT NULL DEFAULT 'cho_xac_nhan'`
            );
            console.log(`+ Đã thêm trạng thái đơn: ${thieu.join(', ')}`);
            soThayDoi++;
        }
    }

    console.log(soThayDoi
        ? `XONG: đã bổ sung ${soThayDoi} mục.`
        : 'XONG: CSDL đã đủ, không cần thay đổi.');
}

main()
    .catch(e => { console.error('LỖI:', e.code || '', e.message); process.exitCode = 1; })
    .finally(() => db.end());