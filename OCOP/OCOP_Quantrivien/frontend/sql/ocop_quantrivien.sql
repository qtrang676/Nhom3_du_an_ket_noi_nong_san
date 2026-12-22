-- Chạy SAU khi đã import ocop_database_hoan_chinh.sql
USE ocop_database_hoan_chinh;

-- Tài khoản mới đăng ký phải chờ Admin duyệt.
ALTER TABLE nguoi_dung
  MODIFY TrangThai ENUM('cho_duyet','hoat_dong','khoa') NOT NULL DEFAULT 'cho_duyet';

-- Cơ sở đăng ký mới cũng chờ Admin duyệt.
ALTER TABLE co_so_san_xuat
  MODIFY TrangThai ENUM('cho_duyet','hoat_dong','tam_ngung','ngung_hoat_dong') NOT NULL DEFAULT 'cho_duyet';

CREATE TABLE IF NOT EXISTS cau_hinh_he_thong (
  MaCauHinh INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  Khoa VARCHAR(100) NOT NULL UNIQUE,
  GiaTri TEXT NOT NULL,
  MoTa VARCHAR(255) NULL,
  NgayCapNhat DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO cau_hinh_he_thong (Khoa,GiaTri,MoTa) VALUES
('ten_he_thong','Hệ thống truy xuất nguồn gốc OCOP','Tên hiển thị của hệ thống'),
('so_sao_toi_da','5','Số sao OCOP tối đa'),
('email_lien_he','ocop@example.com','Email liên hệ quản trị')
ON DUPLICATE KEY UPDATE Khoa=VALUES(Khoa);
