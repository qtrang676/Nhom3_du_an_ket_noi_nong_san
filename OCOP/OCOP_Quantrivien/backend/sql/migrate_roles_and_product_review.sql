-- MIGRATION AN TOAN: khong xoa bang/tai khoan/du lieu cu.
-- Chay tren dung database OCOP truoc khi dung trang duyet san pham.
SET @db_name = DATABASE();
SET @has_reason = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA=@db_name AND TABLE_NAME='san_pham_ocop' AND COLUMN_NAME='LyDoTuChoi');
SET @ddl = IF(@has_reason=0, 'ALTER TABLE san_pham_ocop ADD COLUMN LyDoTuChoi TEXT NULL AFTER TrangThai', 'SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- Chuyen tai khoan hai nhom cu sang Admin, giu nguyen dong vai_tro cu va toan bo thong tin nguoi_dung.
-- Hay sao luu database truoc khi chay. Cac tai khoan co_so_san_xuat duoc giu nguyen.
START TRANSACTION;
UPDATE nguoi_dung nd
JOIN vai_tro old_role ON old_role.MaVaiTro = nd.MaVaiTro
JOIN vai_tro admin_role ON admin_role.TenVaiTro = 'admin'
SET nd.MaVaiTro = admin_role.MaVaiTro
WHERE old_role.TenVaiTro IN ('can_bo_kiem_dinh','co_quan_quan_ly');
UPDATE vai_tro SET MoTa='Nong dan / Hop tac xa quan ly san pham va lo san xuat' WHERE TenVaiTro='co_so_san_xuat';
UPDATE vai_tro SET MoTa='Nguoi mua hang tren san nong san' WHERE TenVaiTro='nguoi_tieu_dung';
COMMIT;

-- Khong xoa vai_tro cu: giu lai de bao toan lich su va quan he du lieu.
