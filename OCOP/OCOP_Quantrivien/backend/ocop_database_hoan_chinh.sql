-- MySQL dump 10.13  Distrib 8.0.46, for Win64 (x86_64)
--
-- Host: localhost    Database: ocop_database_hoan_chinh
-- ------------------------------------------------------
-- Server version	8.0.46
USE ocop_database_hoan_chinh;
/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!50503 SET NAMES utf8 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Table structure for table `cau_hinh_he_thong`
--

DROP TABLE IF EXISTS `cau_hinh_he_thong`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `cau_hinh_he_thong` (
  `MaCauHinh` int unsigned NOT NULL AUTO_INCREMENT,
  `Khoa` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `GiaTri` text COLLATE utf8mb4_unicode_ci NOT NULL,
  `MoTa` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `NgayCapNhat` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`MaCauHinh`),
  UNIQUE KEY `Khoa` (`Khoa`)
) ENGINE=InnoDB AUTO_INCREMENT=14 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `cau_hinh_he_thong`
--

LOCK TABLES `cau_hinh_he_thong` WRITE;
/*!40000 ALTER TABLE `cau_hinh_he_thong` DISABLE KEYS */;
INSERT INTO `cau_hinh_he_thong` VALUES (1,'ten_he_thong','Hệ thống truy xuất nguồn gốc OCOP','Tên hiển thị của hệ thống','2026-11-15 22:38:21'),(2,'so_sao_toi_da','5','Số sao OCOP tối đa','2026-11-15 22:38:21'),(3,'email_lien_he','ocop@example.com','Email liên hệ quản trị','2026-11-15 22:38:21');
/*!40000 ALTER TABLE `cau_hinh_he_thong` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `chung_nhan`
--

DROP TABLE IF EXISTS `chung_nhan`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `chung_nhan` (
  `MaChungNhan` int unsigned NOT NULL AUTO_INCREMENT,
  `MaSanPham` int unsigned NOT NULL,
  `SoChungNhan` varchar(100) NOT NULL,
  `TenChungNhan` varchar(200) NOT NULL,
  `DonViCap` varchar(200) NOT NULL,
  `NgayCap` date DEFAULT NULL,
  `NgayHetHan` date DEFAULT NULL,
  `TepChungNhan` varchar(255) DEFAULT NULL,
  `TrangThai` enum('con_hieu_luc','het_hieu_luc','bi_thu_hoi','cho_duyet') NOT NULL DEFAULT 'cho_duyet',
  `GhiChu` text,
  `NgayTao` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`MaChungNhan`),
  UNIQUE KEY `SoChungNhan` (`SoChungNhan`),
  KEY `idx_chung_nhan_san_pham` (`MaSanPham`),
  KEY `idx_chung_nhan_trang_thai` (`TrangThai`),
  CONSTRAINT `fk_chung_nhan_san_pham` FOREIGN KEY (`MaSanPham`) REFERENCES `san_pham_ocop` (`MaSanPham`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `chk_chung_nhan_ngay` CHECK (((`NgayCap` is null) or (`NgayHetHan` is null) or (`NgayHetHan` >= `NgayCap`)))
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `chung_nhan`
--

LOCK TABLES `chung_nhan` WRITE;
/*!40000 ALTER TABLE `chung_nhan` DISABLE KEYS */;
INSERT INTO `chung_nhan` VALUES (1,1,'CN-OCOP001-DEMO','Chứng nhận OCOP minh họa','Cơ quan cấp chứng nhận minh họa','2026-01-01','2027-12-31',NULL,'con_hieu_luc','Dữ liệu demo, không phải chứng nhận thật','2026-11-15 21:13:11'),(2,2,'CN-OCOP002-DEMO','Chứng nhận OCOP minh họa','Cơ quan cấp chứng nhận minh họa','2026-01-01','2027-12-31',NULL,'con_hieu_luc','Dữ liệu demo, không phải chứng nhận thật','2026-11-15 21:13:11');
/*!40000 ALTER TABLE `chung_nhan` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `co_so_san_xuat`
--

DROP TABLE IF EXISTS `co_so_san_xuat`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `co_so_san_xuat` (
  `MaCoSo` int unsigned NOT NULL AUTO_INCREMENT,
  `TenCoSo` varchar(200) NOT NULL,
  `TenChuCoSo` varchar(100) NOT NULL,
  `DiaChi` varchar(255) NOT NULL,
  `SoDienThoai` varchar(20) DEFAULT NULL,
  `Email` varchar(100) DEFAULT NULL,
  `MoTa` text,
  `TrangThai` enum('cho_duyet','hoat_dong','tam_ngung','ngung_hoat_dong') NOT NULL DEFAULT 'cho_duyet',
  `NgayTao` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `NgayCapNhat` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`MaCoSo`),
  UNIQUE KEY `uq_co_so_email` (`Email`),
  KEY `idx_co_so_ten` (`TenCoSo`),
  KEY `idx_co_so_trang_thai` (`TrangThai`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `co_so_san_xuat`
--

LOCK TABLES `co_so_san_xuat` WRITE;
/*!40000 ALTER TABLE `co_so_san_xuat` DISABLE KEYS */;
INSERT INTO `co_so_san_xuat` VALUES (1,'HTX Chè Tân Cương','Nguyễn Văn A','Tân Cương, Thái Nguyên','0912345678','chetancuong@example.com','Hợp tác xã sản xuất chè đặc sản','hoat_dong','2026-11-15 21:13:11','2026-11-15 21:13:11'),(2,'HTX Mật ong Mèo Vạc','Trần Thị B','Mèo Vạc, Hà Giang','0987654321','matongmeovac@example.com','Cơ sở nuôi ong lấy mật tự nhiên','hoat_dong','2026-11-15 21:13:11','2026-11-15 21:13:11');
/*!40000 ALTER TABLE `co_so_san_xuat` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `kiem_dinh`
--

DROP TABLE IF EXISTS `kiem_dinh`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `kiem_dinh` (
  `MaKiemDinh` int unsigned NOT NULL AUTO_INCREMENT,
  `MaLo` int unsigned NOT NULL,
  `DonViKiemDinh` varchar(200) NOT NULL,
  `NguoiKiemDinh` int unsigned DEFAULT NULL,
  `NgayGuiMau` date DEFAULT NULL,
  `NgayKiemDinh` date DEFAULT NULL,
  `KetQua` enum('cho_kiem_dinh','dat','khong_dat') NOT NULL DEFAULT 'cho_kiem_dinh',
  `ChiTieuKiemDinh` text,
  `NoiDungKetQua` text,
  `TepKetQua` varchar(255) DEFAULT NULL,
  `GhiChu` text,
  `NgayTao` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `NgayCapNhat` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`MaKiemDinh`),
  KEY `idx_kiem_dinh_lo` (`MaLo`),
  KEY `idx_kiem_dinh_nguoi` (`NguoiKiemDinh`),
  KEY `idx_kiem_dinh_ket_qua` (`KetQua`),
  CONSTRAINT `fk_kiem_dinh_lo` FOREIGN KEY (`MaLo`) REFERENCES `lo_san_xuat` (`MaLo`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_kiem_dinh_nguoi_dung` FOREIGN KEY (`NguoiKiemDinh`) REFERENCES `nguoi_dung` (`MaNguoiDung`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `kiem_dinh`
--

LOCK TABLES `kiem_dinh` WRITE;
/*!40000 ALTER TABLE `kiem_dinh` DISABLE KEYS */;
INSERT INTO `kiem_dinh` VALUES (1,1,'Đơn vị kiểm định mẫu',NULL,'2026-09-12','2026-09-14','dat','Độ ẩm, tạp chất','Dữ liệu minh họa, cần thay bằng kết quả thực tế',NULL,NULL,'2026-11-15 21:13:11','2026-11-15 21:13:11'),(2,2,'Đơn vị kiểm định mẫu',NULL,'2026-09-17','2026-09-19','cho_kiem_dinh','Chất lượng và an toàn thực phẩm','Đang chờ cập nhật kết quả thực tế',NULL,NULL,'2026-11-15 21:13:11','2026-11-15 21:13:11');
/*!40000 ALTER TABLE `kiem_dinh` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `lich_su_gia`
--

DROP TABLE IF EXISTS `lich_su_gia`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `lich_su_gia` (
  `MaGia` int NOT NULL AUTO_INCREMENT,
  `MaSanPham` int NOT NULL,
  `Thang` date NOT NULL,
  `Gia` decimal(12,0) NOT NULL,
  `LuongMua` decimal(7,1) DEFAULT NULL,
  `NguonDuLieu` varchar(150) NOT NULL DEFAULT 'mo_phong',
  PRIMARY KEY (`MaGia`),
  UNIQUE KEY `uq_sp_thang` (`MaSanPham`,`Thang`)
) ENGINE=InnoDB AUTO_INCREMENT=97 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `lich_su_gia`
--

LOCK TABLES `lich_su_gia` WRITE;
/*!40000 ALTER TABLE `lich_su_gia` DISABLE KEYS */;
INSERT INTO `lich_su_gia` VALUES (1,1,'2022-01-01',162100,105.9,'mo_phong'),(2,1,'2022-02-01',182200,45.4,'mo_phong'),(3,1,'2022-03-01',200700,67.5,'mo_phong'),(4,1,'2022-04-01',206400,80.6,'mo_phong'),(5,1,'2022-05-01',208400,113.3,'mo_phong'),(6,1,'2022-06-01',213100,140.3,'mo_phong'),(7,1,'2022-07-01',197100,211.1,'mo_phong'),(8,1,'2022-08-01',183500,244.4,'mo_phong'),(9,1,'2022-09-01',175300,268.5,'mo_phong'),(10,1,'2022-10-01',160000,229.5,'mo_phong'),(11,1,'2022-11-01',155000,202.1,'mo_phong'),(12,1,'2022-12-01',159600,135.1,'mo_phong'),(13,1,'2023-01-01',177600,110.0,'mo_phong'),(14,1,'2023-02-01',186700,58.8,'mo_phong'),(15,1,'2023-03-01',201900,59.1,'mo_phong'),(16,1,'2023-04-01',219900,77.2,'mo_phong'),(17,1,'2023-05-01',218500,114.9,'mo_phong'),(18,1,'2023-06-01',211100,141.5,'mo_phong'),(19,1,'2023-07-01',212000,180.6,'mo_phong'),(20,1,'2023-08-01',188200,221.3,'mo_phong'),(21,1,'2023-09-01',177700,262.6,'mo_phong'),(22,1,'2023-10-01',172300,249.6,'mo_phong'),(23,1,'2023-11-01',165200,204.0,'mo_phong'),(24,1,'2023-12-01',175300,169.8,'mo_phong'),(25,1,'2024-01-01',183500,117.7,'mo_phong'),(26,1,'2024-02-01',202400,49.7,'mo_phong'),(27,1,'2024-03-01',219200,69.5,'mo_phong'),(28,1,'2024-04-01',218800,66.2,'mo_phong'),(29,1,'2024-05-01',233400,101.6,'mo_phong'),(30,1,'2024-06-01',220400,154.4,'mo_phong'),(31,1,'2024-07-01',222500,192.7,'mo_phong'),(32,1,'2024-08-01',202500,233.5,'mo_phong'),(33,1,'2024-09-01',184600,262.1,'mo_phong'),(34,1,'2024-10-01',178300,237.2,'mo_phong'),(35,1,'2024-11-01',172200,180.8,'mo_phong'),(36,1,'2024-12-01',174300,130.9,'mo_phong'),(37,1,'2025-01-01',187200,100.8,'mo_phong'),(38,1,'2025-02-01',201300,81.3,'mo_phong'),(39,1,'2025-03-01',224500,54.6,'mo_phong'),(40,1,'2025-04-01',234100,53.4,'mo_phong'),(41,1,'2025-05-01',239900,110.7,'mo_phong'),(42,1,'2025-06-01',239000,165.1,'mo_phong'),(43,1,'2025-07-01',228000,194.2,'mo_phong'),(44,1,'2025-08-01',206700,238.1,'mo_phong'),(45,1,'2025-09-01',198200,254.1,'mo_phong'),(46,1,'2025-10-01',186700,247.1,'mo_phong'),(47,1,'2025-11-01',183200,204.6,'mo_phong'),(48,1,'2025-12-01',180800,143.1,'mo_phong'),(49,2,'2022-01-01',127600,91.8,'mo_phong'),(50,2,'2022-02-01',137400,47.4,'mo_phong'),(51,2,'2022-03-01',155400,65.0,'mo_phong'),(52,2,'2022-04-01',159200,77.8,'mo_phong'),(53,2,'2022-05-01',174200,106.6,'mo_phong'),(54,2,'2022-06-01',180200,150.7,'mo_phong'),(55,2,'2022-07-01',177000,202.1,'mo_phong'),(56,2,'2022-08-01',168000,232.3,'mo_phong'),(57,2,'2022-09-01',156300,267.0,'mo_phong'),(58,2,'2022-10-01',144100,242.5,'mo_phong'),(59,2,'2022-11-01',132800,184.2,'mo_phong'),(60,2,'2022-12-01',130800,140.1,'mo_phong'),(61,2,'2023-01-01',137500,99.9,'mo_phong'),(62,2,'2023-02-01',146300,74.1,'mo_phong'),(63,2,'2023-03-01',159300,48.3,'mo_phong'),(64,2,'2023-04-01',172600,71.1,'mo_phong'),(65,2,'2023-05-01',182800,109.7,'mo_phong'),(66,2,'2023-06-01',179400,152.9,'mo_phong'),(67,2,'2023-07-01',184200,181.2,'mo_phong'),(68,2,'2023-08-01',168800,226.0,'mo_phong'),(69,2,'2023-09-01',163000,255.3,'mo_phong'),(70,2,'2023-10-01',150400,242.6,'mo_phong'),(71,2,'2023-11-01',144100,188.0,'mo_phong'),(72,2,'2023-12-01',142000,169.7,'mo_phong'),(73,2,'2024-01-01',140300,115.4,'mo_phong'),(74,2,'2024-02-01',154900,56.0,'mo_phong'),(75,2,'2024-03-01',169300,69.0,'mo_phong'),(76,2,'2024-04-01',173700,49.0,'mo_phong'),(77,2,'2024-05-01',188000,83.2,'mo_phong'),(78,2,'2024-06-01',187200,138.7,'mo_phong'),(79,2,'2024-07-01',194300,205.3,'mo_phong'),(80,2,'2024-08-01',176200,250.4,'mo_phong'),(81,2,'2024-09-01',168600,254.1,'mo_phong'),(82,2,'2024-10-01',154200,217.7,'mo_phong'),(83,2,'2024-11-01',150000,181.5,'mo_phong'),(84,2,'2024-12-01',142700,131.7,'mo_phong'),(85,2,'2025-01-01',148600,81.6,'mo_phong'),(86,2,'2025-02-01',155800,79.1,'mo_phong'),(87,2,'2025-03-01',170100,39.2,'mo_phong'),(88,2,'2025-04-01',190500,63.4,'mo_phong'),(89,2,'2025-05-01',202200,101.5,'mo_phong'),(90,2,'2025-06-01',198500,160.2,'mo_phong'),(91,2,'2025-07-01',195600,208.3,'mo_phong'),(92,2,'2025-08-01',187000,219.6,'mo_phong'),(93,2,'2025-09-01',175500,238.3,'mo_phong'),(94,2,'2025-10-01',162200,237.6,'mo_phong'),(95,2,'2025-11-01',153400,189.2,'mo_phong'),(96,2,'2025-12-01',147400,156.2,'mo_phong');
/*!40000 ALTER TABLE `lich_su_gia` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `lich_su_truy_xuat`
--

DROP TABLE IF EXISTS `lich_su_truy_xuat`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `lich_su_truy_xuat` (
  `MaLichSu` bigint unsigned NOT NULL AUTO_INCREMENT,
  `MaLo` int unsigned NOT NULL,
  `ThoiGianTruyXuat` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `ThietBi` varchar(100) DEFAULT NULL,
  `TrinhDuyet` varchar(255) DEFAULT NULL,
  `DiaChiIP` varchar(45) DEFAULT NULL,
  PRIMARY KEY (`MaLichSu`),
  KEY `idx_truy_xuat_lo` (`MaLo`),
  KEY `idx_truy_xuat_thoi_gian` (`ThoiGianTruyXuat`),
  CONSTRAINT `fk_truy_xuat_lo` FOREIGN KEY (`MaLo`) REFERENCES `lo_san_xuat` (`MaLo`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `lich_su_truy_xuat`
--

LOCK TABLES `lich_su_truy_xuat` WRITE;
/*!40000 ALTER TABLE `lich_su_truy_xuat` DISABLE KEYS */;
INSERT INTO `lich_su_truy_xuat` VALUES (1,1,'2026-11-15 21:13:11','Điện thoại','Chrome Mobile',NULL),(2,1,'2026-11-15 21:13:11','Máy tính','Chrome Desktop',NULL),(3,2,'2026-11-15 21:13:11','Điện thoại','Safari Mobile',NULL);
/*!40000 ALTER TABLE `lich_su_truy_xuat` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `lo_san_xuat`
--

DROP TABLE IF EXISTS `lo_san_xuat`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `lo_san_xuat` (
  `MaLo` int unsigned NOT NULL AUTO_INCREMENT,
  `MaSanPham` int unsigned NOT NULL,
  `MaVung` int unsigned NOT NULL,
  `MaSoLo` varchar(50) NOT NULL,
  `NgayThuHoach` date DEFAULT NULL,
  `NgaySanXuat` date NOT NULL,
  `HanSuDung` date DEFAULT NULL,
  `SoLuong` decimal(12,2) DEFAULT NULL,
  `DonViTinh` varchar(20) DEFAULT NULL,
  `TrangThai` enum('dang_san_xuat','hoan_thanh','tam_dung','thu_hoi') NOT NULL DEFAULT 'dang_san_xuat',
  `NgayTao` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`MaLo`),
  UNIQUE KEY `MaSoLo` (`MaSoLo`),
  KEY `idx_lo_san_pham` (`MaSanPham`),
  KEY `idx_lo_vung` (`MaVung`),
  KEY `idx_lo_ngay_san_xuat` (`NgaySanXuat`),
  CONSTRAINT `fk_lo_san_pham` FOREIGN KEY (`MaSanPham`) REFERENCES `san_pham_ocop` (`MaSanPham`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_lo_vung` FOREIGN KEY (`MaVung`) REFERENCES `vung_nguyen_lieu` (`MaVung`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `chk_lo_so_luong` CHECK (((`SoLuong` is null) or (`SoLuong` >= 0)))
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `lo_san_xuat`
--

LOCK TABLES `lo_san_xuat` WRITE;
/*!40000 ALTER TABLE `lo_san_xuat` DISABLE KEYS */;
INSERT INTO `lo_san_xuat` VALUES (1,1,1,'LO-OCOP001-2026-001','2026-09-10','2026-09-11','2027-09-11',250.00,'kg','hoan_thanh','2026-11-15 21:13:11'),(2,2,2,'LO-OCOP002-2026-001','2026-09-15','2026-09-16','2028-09-16',120.00,'lit','hoan_thanh','2026-11-15 21:13:11');
/*!40000 ALTER TABLE `lo_san_xuat` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `ma_qr`
--

DROP TABLE IF EXISTS `ma_qr`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `ma_qr` (
  `MaQR` int unsigned NOT NULL AUTO_INCREMENT,
  `MaLo` int unsigned NOT NULL,
  `NoiDungQR` varchar(500) NOT NULL,
  `HinhAnhQR` varchar(255) DEFAULT NULL,
  `NgayTao` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `TrangThai` enum('hoat_dong','vo_hieu') NOT NULL DEFAULT 'hoat_dong',
  PRIMARY KEY (`MaQR`),
  UNIQUE KEY `MaLo` (`MaLo`),
  UNIQUE KEY `NoiDungQR` (`NoiDungQR`),
  CONSTRAINT `fk_qr_lo` FOREIGN KEY (`MaLo`) REFERENCES `lo_san_xuat` (`MaLo`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `ma_qr`
--

LOCK TABLES `ma_qr` WRITE;
/*!40000 ALTER TABLE `ma_qr` DISABLE KEYS */;
INSERT INTO `ma_qr` VALUES (1,1,'OCOP_TRACE:LO-OCOP001-2026-001',NULL,'2026-11-15 21:13:11','hoat_dong'),(2,2,'OCOP_TRACE:LO-OCOP002-2026-001',NULL,'2026-11-15 21:13:11','hoat_dong');
/*!40000 ALTER TABLE `ma_qr` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `mua_vu_san_pham`
--

DROP TABLE IF EXISTS `mua_vu_san_pham`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `mua_vu_san_pham` (
  `MaMuaVu` int NOT NULL AUTO_INCREMENT,
  `MaSanPham` int NOT NULL,
  `ThangBatDau` tinyint NOT NULL,
  `ThangKetThuc` tinyint NOT NULL,
  `GhiChu` varchar(255) DEFAULT NULL,
  PRIMARY KEY (`MaMuaVu`),
  UNIQUE KEY `uq_sp_mua_vu` (`MaSanPham`,`ThangBatDau`,`ThangKetThuc`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `mua_vu_san_pham`
--

LOCK TABLES `mua_vu_san_pham` WRITE;
/*!40000 ALTER TABLE `mua_vu_san_pham` DISABLE KEYS */;
INSERT INTO `mua_vu_san_pham` VALUES (1,1,3,11,'Chè thu hái nhiều đợt, chè xuân đầu vụ chất lượng cao nhất (cần xác nhận với cơ sở)'),(2,2,10,12,'Mật ong bạc hà theo mùa hoa cuối năm (cần xác nhận với cơ sở)');
/*!40000 ALTER TABLE `mua_vu_san_pham` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `nguoi_dung`
--

DROP TABLE IF EXISTS `nguoi_dung`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `nguoi_dung` (
  `MaNguoiDung` int unsigned NOT NULL AUTO_INCREMENT,
  `MaVaiTro` int unsigned NOT NULL,
  `MaCoSo` int unsigned DEFAULT NULL,
  `TenDangNhap` varchar(100) NOT NULL,
  `MatKhau` varchar(255) NOT NULL,
  `HoTen` varchar(100) NOT NULL,
  `Email` varchar(100) DEFAULT NULL,
  `SoDienThoai` varchar(20) DEFAULT NULL,
  `TrangThai` enum('cho_duyet','hoat_dong','khoa') NOT NULL DEFAULT 'cho_duyet',
  `LanDangNhapCuoi` datetime DEFAULT NULL,
  `NgayTao` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `NgayCapNhat` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`MaNguoiDung`),
  UNIQUE KEY `TenDangNhap` (`TenDangNhap`),
  UNIQUE KEY `Email` (`Email`),
  KEY `idx_nguoi_dung_vai_tro` (`MaVaiTro`),
  KEY `idx_nguoi_dung_co_so` (`MaCoSo`),
  CONSTRAINT `fk_nguoi_dung_co_so` FOREIGN KEY (`MaCoSo`) REFERENCES `co_so_san_xuat` (`MaCoSo`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_nguoi_dung_vai_tro` FOREIGN KEY (`MaVaiTro`) REFERENCES `vai_tro` (`MaVaiTro`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=8 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `nguoi_dung`
--

LOCK TABLES `nguoi_dung` WRITE;
/*!40000 ALTER TABLE `nguoi_dung` DISABLE KEYS */;
INSERT INTO `nguoi_dung` VALUES (1,1,NULL,'admin','$2b$12$C7ej5WbwsrLZQSEUxuYsF.ZgGhUaTShL.y965Nmz7EI398fGTEKtC','Quan tri vien OCOP','admin@gmail.com',NULL,'hoat_dong','2026-12-02 08:34:40','2026-11-15 21:13:34','2026-12-02 08:34:40'),(2,8,1,'coso01','$2b$12$ryZxWB5SAxbtbVGYB33xE.pa.ChwYSPVAPrnxAmhIarCFVjQD7vVO','Nguyen Van A','coso01@example.com','0912345678','cho_duyet','2026-11-16 00:17:39','2026-11-15 23:07:06','2026-11-30 20:09:49'),(3,7,2,'coso02','$2b$12$Z.RT.hEmM0hj7F6ejcVzD.dlcByIYeCo0Z3pQRL5aA5TiU3PznnYW','Tran Thi B','coso02@example.com','0987654321','hoat_dong',NULL,'2026-11-15 23:07:06','2026-11-30 20:09:49'),(4,8,NULL,'kiemdinh01','$2b$12$nHis7VTg/VGUlvMCtRFRYO061eUx7cfqUVteurWBgGpM1vBP3dD8C','Can bo kiem dinh','kiemdinh01@example.com','0900000003','cho_duyet',NULL,'2026-11-15 23:07:06','2026-11-30 20:09:49'),(5,8,NULL,'coquan01','$2b$12$VQa5lYZZCEd8fB3EZBXhr.Q0t/XW45OBd/nlgNRMTYPICvjBZQBhW','Can bo co quan quan ly','coquan01@example.com','0900000004','cho_duyet',NULL,'2026-11-15 23:07:06','2026-11-30 20:09:49'),(6,7,1,'nongdan01','$2b$12$4J15tAvQiha65amHQ9FJkeSIb69EDSYEIcwazC.5VCvvdZ6Z.ctv.','Nông dân Demo','nongdan01@example.com',NULL,'hoat_dong','2026-12-01 22:49:19','2026-11-30 20:09:50','2026-12-01 22:49:19'),(7,8,NULL,'nguoimua01','$2b$12$/8fD8L6zzPG5oAyG4FIhvek.m6Jvba5ygt13hx2ItmO334f5UkfNi','Người mua Demo','nguoimua01@example.com',NULL,'hoat_dong',NULL,'2026-11-30 20:09:50','2026-11-30 20:09:50');
/*!40000 ALTER TABLE `nguoi_dung` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `qua_trinh_san_xuat`
--

DROP TABLE IF EXISTS `qua_trinh_san_xuat`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `qua_trinh_san_xuat` (
  `MaQuaTrinh` int unsigned NOT NULL AUTO_INCREMENT,
  `MaLo` int unsigned NOT NULL,
  `TenGiaiDoan` varchar(100) NOT NULL,
  `MoTa` text,
  `NgayBatDau` date DEFAULT NULL,
  `NgayKetThuc` date DEFAULT NULL,
  `DiaDiem` varchar(255) DEFAULT NULL,
  `HinhAnh` varchar(255) DEFAULT NULL,
  `NguoiCapNhat` int unsigned DEFAULT NULL,
  `NgayTao` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`MaQuaTrinh`),
  KEY `idx_qua_trinh_lo` (`MaLo`),
  KEY `idx_qua_trinh_nguoi_cap_nhat` (`NguoiCapNhat`),
  CONSTRAINT `fk_qua_trinh_lo` FOREIGN KEY (`MaLo`) REFERENCES `lo_san_xuat` (`MaLo`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_qua_trinh_nguoi_dung` FOREIGN KEY (`NguoiCapNhat`) REFERENCES `nguoi_dung` (`MaNguoiDung`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `chk_qua_trinh_ngay` CHECK (((`NgayBatDau` is null) or (`NgayKetThuc` is null) or (`NgayKetThuc` >= `NgayBatDau`)))
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `qua_trinh_san_xuat`
--

LOCK TABLES `qua_trinh_san_xuat` WRITE;
/*!40000 ALTER TABLE `qua_trinh_san_xuat` DISABLE KEYS */;
INSERT INTO `qua_trinh_san_xuat` VALUES (1,1,'Thu hoạch','Thu hoạch chè từ vùng nguyên liệu','2026-09-10','2026-09-10','Tân Cương, Thái Nguyên',NULL,NULL,'2026-11-15 21:13:11'),(2,1,'Chế biến và đóng gói','Chế biến, đóng gói và kiểm tra sản phẩm','2026-09-11','2026-09-11','Cơ sở HTX Chè Tân Cương',NULL,NULL,'2026-11-15 21:13:11'),(3,2,'Thu hoạch','Thu hoạch mật ong','2026-09-15','2026-09-15','Mèo Vạc, Hà Giang',NULL,NULL,'2026-11-15 21:13:11'),(4,2,'Lọc và đóng chai','Lọc, đóng chai và dán nhãn','2026-09-16','2026-09-16','Cơ sở HTX Mật ong Mèo Vạc',NULL,NULL,'2026-11-15 21:13:11');
/*!40000 ALTER TABLE `qua_trinh_san_xuat` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `san_pham_ocop`
--

DROP TABLE IF EXISTS `san_pham_ocop`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `san_pham_ocop` (
  `MaSanPham` int unsigned NOT NULL AUTO_INCREMENT,
  `MaCoSo` int unsigned NOT NULL,
  `TenSanPham` varchar(200) NOT NULL,
  `MaSanPhamOCOP` varchar(50) DEFAULT NULL,
  `NhomSanPham` varchar(100) DEFAULT NULL,
  `SoSaoOCOP` tinyint unsigned DEFAULT NULL,
  `MoTa` text,
  `ThanhPhan` text,
  `HuongDanSuDung` text,
  `BaoQuan` text,
  `HinhAnh` varchar(255) DEFAULT NULL,
  `TrangThai` enum('cho_duyet','da_duyet','tu_choi','ngung_kinh_doanh') NOT NULL DEFAULT 'cho_duyet',
  `LyDoTuChoi` text,
  `NgayTao` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `NgayCapNhat` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`MaSanPham`),
  UNIQUE KEY `MaSanPhamOCOP` (`MaSanPhamOCOP`),
  KEY `idx_san_pham_co_so` (`MaCoSo`),
  KEY `idx_san_pham_ten` (`TenSanPham`),
  KEY `idx_san_pham_trang_thai` (`TrangThai`),
  CONSTRAINT `fk_san_pham_co_so` FOREIGN KEY (`MaCoSo`) REFERENCES `co_so_san_xuat` (`MaCoSo`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `chk_san_pham_so_sao` CHECK (((`SoSaoOCOP` is null) or (`SoSaoOCOP` between 1 and 5)))
) ENGINE=InnoDB AUTO_INCREMENT=7 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `san_pham_ocop`
--

LOCK TABLES `san_pham_ocop` WRITE;
/*!40000 ALTER TABLE `san_pham_ocop` DISABLE KEYS */;
INSERT INTO `san_pham_ocop` VALUES (1,1,'Chè xanh Tân Cương','OCOP001','Đồ uống',4,'Chè búp sao thủ công, hương cốm đặc trưng',NULL,NULL,NULL,'images/che-xanh.jpg','da_duyet',NULL,'2026-11-15 21:13:11','2026-11-15 21:13:11'),(2,2,'Mật ong bạc hà','OCOP002','Thực phẩm',3,'Mật ong nguyên chất từ hoa bạc hà',NULL,NULL,NULL,'images/mat-ong.jpg','da_duyet',NULL,'2026-11-15 21:13:11','2026-11-15 21:13:11'),(3,1,'Cà phê đặc sản','OCOP003','Đồ uống',4,'Cà phê rang xay nguyên chất, hương thơm đậm đà',NULL,NULL,NULL,'images/ca-phe.jpg','da_duyet',NULL,'2026-11-15 21:13:11','2026-11-15 21:13:11'),(4,2,'Cam sành đặc sản','OCOP004','Nông sản',3,'Cam sành tươi, vị ngọt thanh, mọng nước',NULL,NULL,NULL,'images/cam-sanh.jpg','da_duyet',NULL,'2026-11-15 21:13:11','2026-11-15 21:13:11'),(5,1,'Chuối sấy dẻo','OCOP005','Thực phẩm',3,'Chuối sấy dẻo tự nhiên, không chất bảo quản',NULL,NULL,NULL,'images/chuoi-say.jpg','da_duyet',NULL,'2026-11-15 21:13:11','2026-11-15 21:13:11'),(6,2,'Gạo ST25','OCOP006','Nông sản',5,'Gạo ST25 thơm dẻo, đạt chuẩn OCOP',NULL,NULL,NULL,'images/gao-st25.jpg','da_duyet',NULL,'2026-11-15 21:13:11','2026-11-15 21:13:11');
/*!40000 ALTER TABLE `san_pham_ocop` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `vai_tro`
--

DROP TABLE IF EXISTS `vai_tro`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `vai_tro` (
  `MaVaiTro` int unsigned NOT NULL AUTO_INCREMENT,
  `TenVaiTro` varchar(50) NOT NULL,
  `MoTa` varchar(255) DEFAULT NULL,
  `NgayTao` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`MaVaiTro`),
  UNIQUE KEY `TenVaiTro` (`TenVaiTro`)
) ENGINE=InnoDB AUTO_INCREMENT=9 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `vai_tro`
--

LOCK TABLES `vai_tro` WRITE;
/*!40000 ALTER TABLE `vai_tro` DISABLE KEYS */;
INSERT INTO `vai_tro` VALUES (1,'admin','Quản trị toàn bộ sàn nông sản','2026-11-15 21:13:11'),(7,'nong_dan_htx','Nông dân / Hợp tác xã','2026-11-30 20:09:49'),(8,'nguoi_mua','Người mua','2026-11-30 20:09:49');
/*!40000 ALTER TABLE `vai_tro` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `vung_nguyen_lieu`
--

DROP TABLE IF EXISTS `vung_nguyen_lieu`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `vung_nguyen_lieu` (
  `MaVung` int unsigned NOT NULL AUTO_INCREMENT,
  `MaCoSo` int unsigned NOT NULL,
  `TenVung` varchar(200) NOT NULL,
  `DiaChi` varchar(255) NOT NULL,
  `DienTich` decimal(10,2) DEFAULT NULL,
  `DonViDienTich` varchar(20) NOT NULL DEFAULT 'ha',
  `MoTa` text,
  `TrangThai` enum('hoat_dong','tam_ngung') NOT NULL DEFAULT 'hoat_dong',
  `NgayTao` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`MaVung`),
  KEY `idx_vung_co_so` (`MaCoSo`),
  CONSTRAINT `fk_vung_co_so` FOREIGN KEY (`MaCoSo`) REFERENCES `co_so_san_xuat` (`MaCoSo`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=6 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `vung_nguyen_lieu`
--

LOCK TABLES `vung_nguyen_lieu` WRITE;
/*!40000 ALTER TABLE `vung_nguyen_lieu` DISABLE KEYS */;
INSERT INTO `vung_nguyen_lieu` VALUES (1,1,'Vùng chè Tân Cương','Tân Cương, Thái Nguyên',12.50,'ha','Vùng trồng chè nguyên liệu','hoat_dong','2026-11-15 21:13:11'),(2,1,'Vùng cà phê Sơn La','Mai Sơn, Sơn La',5.00,'ha','Vùng trồng cà phê','hoat_dong','2026-11-15 21:13:11'),(3,1,'Vùng cam sành Hà Giang','Bắc Quang, Hà Giang',6.50,'ha','Vùng trồng cam sành','hoat_dong','2026-11-15 21:13:11'),(4,2,'Vùng chuối Phú Thọ','Vĩnh Yên, Phú Thọ',3.00,'ha','Vùng trồng chuối','hoat_dong','2026-11-15 21:13:11'),(5,2,'Vùng nuôi ong Mèo Vạc','Mèo Vạc, Hà Giang',8.00,'ha','Khu vực nuôi ong lấy mật','hoat_dong','2026-11-15 21:13:11');
/*!40000 ALTER TABLE `vung_nguyen_lieu` ENABLE KEYS */;
UNLOCK TABLES;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-12-09 12:35:43
ocop_database_hoan_chinh