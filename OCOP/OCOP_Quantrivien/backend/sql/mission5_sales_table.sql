
USE ocop_database_hoan_chinh;

-- =====================================
-- 1. BẢNG ĐƠN HÀNG
-- =====================================

CREATE TABLE IF NOT EXISTS don_hang (
    MaDonHang BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,

    MaNguoiDung INT UNSIGNED NULL,

    MaKhachHang VARCHAR(150) NULL,

    NgayDat DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    TrangThai ENUM(
        'cho_xac_nhan',
        'dang_giao',
        'da_hoan_thanh',
        'da_huy'
    ) NOT NULL DEFAULT 'cho_xac_nhan',

    GhiChu TEXT NULL,

    NgayTao DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    INDEX idx_don_hang_ngay (NgayDat),

    INDEX idx_don_hang_trang_thai (TrangThai),

    CONSTRAINT fk_don_hang_nguoi_dung
        FOREIGN KEY (MaNguoiDung)
        REFERENCES nguoi_dung(MaNguoiDung)
        ON UPDATE CASCADE
        ON DELETE SET NULL

) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;


-- =====================================
-- 2. BẢNG CHI TIẾT ĐƠN HÀNG
-- =====================================

CREATE TABLE IF NOT EXISTS chi_tiet_don_hang (
    MaChiTiet BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,

    MaDonHang BIGINT UNSIGNED NOT NULL,

    MaSanPham INT UNSIGNED NOT NULL,

    SoLuong DECIMAL(12,2) NOT NULL,

    DonGia DECIMAL(15,2) NOT NULL,

    INDEX idx_ct_don_hang (MaDonHang),

    INDEX idx_ct_san_pham (MaSanPham),

    CONSTRAINT chk_ct_so_luong
        CHECK (SoLuong > 0),

    CONSTRAINT chk_ct_don_gia
        CHECK (DonGia >= 0),

    CONSTRAINT fk_ct_don_hang
        FOREIGN KEY (MaDonHang)
        REFERENCES don_hang(MaDonHang)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT fk_ct_san_pham
        FOREIGN KEY (MaSanPham)
        REFERENCES san_pham_ocop(MaSanPham)
        ON UPDATE CASCADE
        ON DELETE RESTRICT

) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
