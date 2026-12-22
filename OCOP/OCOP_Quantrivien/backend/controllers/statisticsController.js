
const db = require("../config/db");

// ==========================================
// 1. KIỂM TRA NGÀY THÁNG
// ==========================================

function isValidDate(value) {
    return typeof value === "string" &&
        /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function getDateRange(req) {
    const year = new Date().getFullYear();

    const from = isValidDate(req.query.from)
        ? req.query.from
        : `${year}-01-01`;

    const to = isValidDate(req.query.to)
        ? req.query.to
        : `${year}-12-31`;

    if (from > to) {
        throw new Error("Ngày bắt đầu không được lớn hơn ngày kết thúc.");
    }

    return { from, to };
}

// ==========================================
// 2. KIỂM TRA BẢNG
// ==========================================

async function tableExists(tableName) {
    const [rows] = await db.query(
        `SELECT COUNT(*) AS total
         FROM information_schema.tables
         WHERE table_schema = DATABASE()
         AND table_name = ?`,
        [tableName]
    );

    return Number(rows[0].total) > 0;
}

// ==========================================
// 3. TẠO ĐỦ 12 THÁNG
// ==========================================

function createMonthList(year, rows) {
    const values = new Map();

    rows.forEach(function(item) {
        const key = String(item.thang || "").slice(0, 7);

        values.set(key, {
            doanhThu: Number(item.doanhThu || 0),
            soLuongBan: Number(item.soLuongBan || 0)
        });
    });

    const result = [];

    for (let month = 1; month <= 12; month++) {
        const key = `${year}-${String(month).padStart(2, "0")}`;

        const item = values.get(key) || {
            doanhThu: 0,
            soLuongBan: 0
        };

        result.push({
            thang: key,
            doanhThu: item.doanhThu,
            soLuongBan: item.soLuongBan
        });
    }

    return result;
}

// ==========================================
// 4. API THỐNG KÊ
// ==========================================

exports.overview = async function(req, res) {
    try {
        const { from, to } = getDateRange(req);

        const selectedYear = Number(from.substring(0, 4));

        const yearFrom = `${selectedYear}-01-01`;
        const yearTo = `${selectedYear}-12-31`;

        const hasOrders = await tableExists("don_hang");
        const hasDetails = await tableExists("chi_tiet_don_hang");

        const hasSalesTables = hasOrders && hasDetails;

        let summary = {
            doanhThu: 0,
            soLuongBan: 0,
            soDonHang: 0,
            giaTrungBinh: 0
        };

        let monthlyRaw = [];
        let topProducts = [];
        let facilities = [];

        // ======================================
        // 5. DOANH THU VÀ BÁN HÀNG
        // ======================================

        if (hasSalesTables) {

            // Tổng quan:
            // Tính doanh thu ngay khi đặt hàng thành công.
            // Chỉ loại trừ đơn đã hủy.

            const [summaryRows] = await db.query(`
                SELECT
                    COUNT(DISTINCT d.MaDonHang) AS soDonHang,

                    COALESCE(SUM(ct.SoLuong), 0) AS soLuongBan,

                    COALESCE(
                        SUM(COALESCE(ct.ThanhTien, ct.SoLuong * ct.DonGia)),
                        0
                    ) AS doanhThu,

                    CASE
                        WHEN COALESCE(SUM(ct.SoLuong), 0) > 0
                        THEN
                            SUM(COALESCE(ct.ThanhTien, ct.SoLuong * ct.DonGia))
                            / SUM(ct.SoLuong)
                        ELSE 0
                    END AS giaTrungBinh

                FROM don_hang d

                INNER JOIN chi_tiet_don_hang ct
                    ON ct.MaDonHang = d.MaDonHang

                WHERE d.TrangThai <> 'da_huy'

                AND DATE(d.NgayDat) BETWEEN ? AND ?
            `, [from, to]);

            summary = summaryRows[0] || summary;

            // Doanh thu biểu đồ 12 tháng của năm được chọn

            const [monthlyRows] = await db.query(`
                SELECT
                    DATE_FORMAT(d.NgayDat, '%Y-%m') AS thang,

                    COALESCE(
                        SUM(COALESCE(ct.ThanhTien, ct.SoLuong * ct.DonGia)),
                        0
                    ) AS doanhThu,

                    COALESCE(
                        SUM(ct.SoLuong),
                        0
                    ) AS soLuongBan

                FROM don_hang d

                INNER JOIN chi_tiet_don_hang ct
                    ON ct.MaDonHang = d.MaDonHang

                WHERE d.TrangThai <> 'da_huy'

                AND DATE(d.NgayDat) BETWEEN ? AND ?

                GROUP BY DATE_FORMAT(d.NgayDat, '%Y-%m')

                ORDER BY thang
            `, [yearFrom, yearTo]);

            monthlyRaw = monthlyRows;

            // Top 10 sản phẩm bán chạy

            const [productRows] = await db.query(`
                SELECT
                    sp.MaSanPham,
                    sp.TenSanPham,

                    COALESCE(SUM(ct.SoLuong), 0) AS soLuongBan,

                    COALESCE(
                        SUM(COALESCE(ct.ThanhTien, ct.SoLuong * ct.DonGia)),
                        0
                    ) AS doanhThu,

                    CASE
                        WHEN COALESCE(SUM(ct.SoLuong), 0) > 0
                        THEN
                            SUM(COALESCE(ct.ThanhTien, ct.SoLuong * ct.DonGia))
                            / SUM(ct.SoLuong)
                        ELSE 0
                    END AS giaBanTrungBinh

                FROM don_hang d

                INNER JOIN chi_tiet_don_hang ct
                    ON ct.MaDonHang = d.MaDonHang

                INNER JOIN san_pham_ocop sp
                    ON sp.MaSanPham = ct.MaSanPham

                WHERE d.TrangThai <> 'da_huy'

                AND DATE(d.NgayDat) BETWEEN ? AND ?

                GROUP BY sp.MaSanPham, sp.TenSanPham

                ORDER BY doanhThu DESC, soLuongBan DESC

                LIMIT 10
            `, [from, to]);

            topProducts = productRows;

            // Doanh thu theo cơ sở sản xuất

            const [facilityRows] = await db.query(`
                SELECT
                    cs.MaCoSo,
                    cs.TenCoSo,

                    COALESCE(SUM(
                        CASE
                            WHEN d.MaDonHang IS NOT NULL
                            THEN ct.SoLuong
                            ELSE 0
                        END
                    ), 0) AS soLuongBan,

                    COALESCE(SUM(
                        CASE
                            WHEN d.MaDonHang IS NOT NULL
                            THEN COALESCE(ct.ThanhTien, ct.SoLuong * ct.DonGia)
                            ELSE 0
                        END
                    ), 0) AS doanhThu

                FROM co_so_san_xuat cs

                LEFT JOIN san_pham_ocop sp
                    ON sp.MaCoSo = cs.MaCoSo

                LEFT JOIN chi_tiet_don_hang ct
                    ON ct.MaSanPham = sp.MaSanPham

                LEFT JOIN don_hang d
                    ON d.MaDonHang = ct.MaDonHang
                    AND d.TrangThai <> 'da_huy'
                    AND DATE(d.NgayDat) BETWEEN ? AND ?

                GROUP BY cs.MaCoSo, cs.TenCoSo

                ORDER BY doanhThu DESC
            `, [from, to]);

            facilities = facilityRows;

        } else {

            const [facilityRows] = await db.query(`
                SELECT
                    MaCoSo,
                    TenCoSo,
                    0 AS soLuongBan,
                    0 AS doanhThu
                FROM co_so_san_xuat
                ORDER BY TenCoSo
            `);

            facilities = facilityRows;
        }

        // ======================================
        // 6. VÙNG NGUYÊN LIỆU
        // ======================================

        const [regions] = await db.query(`
            SELECT
                v.MaVung,
                v.TenVung,
                v.DiaChi,
                v.DienTich,
                v.DonViDienTich,
                cs.TenCoSo,

                COUNT(DISTINCT l.MaLo) AS soLoSanXuat,

                COALESCE(SUM(l.SoLuong), 0) AS tongSanLuong

            FROM vung_nguyen_lieu v

            LEFT JOIN co_so_san_xuat cs
                ON cs.MaCoSo = v.MaCoSo

            LEFT JOIN lo_san_xuat l
                ON l.MaVung = v.MaVung

            GROUP BY
                v.MaVung,
                v.TenVung,
                v.DiaChi,
                v.DienTich,
                v.DonViDienTich,
                cs.TenCoSo

            ORDER BY v.TenVung
        `);

        // ======================================
        // 7. SẢN LƯỢNG SẢN XUẤT
        // ======================================

        const [production] = await db.query(`
            SELECT
                             DATE_FORMAT(COALESCE(l.NgaySanXuat, l.NgayThuHoach), '%Y-%m') AS thang,
                cs.TenCoSo,
                v.TenVung,

                COUNT(DISTINCT l.MaLo) AS soLo,

                COALESCE(SUM(l.SoLuong), 0) AS sanLuong

            FROM lo_san_xuat l

            INNER JOIN san_pham_ocop sp
                ON sp.MaSanPham = l.MaSanPham

            INNER JOIN co_so_san_xuat cs
                ON cs.MaCoSo = sp.MaCoSo

            LEFT JOIN vung_nguyen_lieu v
                ON v.MaVung = l.MaVung

                        WHERE DATE(COALESCE(l.NgaySanXuat, l.NgayThuHoach)) BETWEEN ? AND ?

            GROUP BY
                               DATE_FORMAT(COALESCE(l.NgaySanXuat, l.NgayThuHoach), '%Y-%m'),
                cs.TenCoSo,
                v.TenVung

            ORDER BY thang DESC
        `, [from, to]);

        // ======================================
        // 8. KIỂM ĐỊNH
        // ======================================

        const [qualityRows] = await db.query(`
            SELECT
                KetQua,
                COUNT(*) AS soLuong

            FROM kiem_dinh

            WHERE DATE(
                COALESCE(NgayKiemDinh, NgayTao)
            ) BETWEEN ? AND ?

            GROUP BY KetQua
        `, [from, to]);

        const quality = {
            soDat: 0,
            soKhongDat: 0,
            soCho: 0,
            tongKiemDinh: 0
        };

        qualityRows.forEach(function(item) {
            const count = Number(item.soLuong || 0);

            quality.tongKiemDinh += count;

            if (item.KetQua === "dat") {
                quality.soDat = count;
            } else if (item.KetQua === "khong_dat") {
                quality.soKhongDat = count;
            } else {
                quality.soCho += count;
            }
        });

        // ======================================
        // 9. LỊCH SỬ SẢN XUẤT
        // ======================================

        const [productionHistory] = await db.query(`
            SELECT
                q.MaQuaTrinh,
                q.TenGiaiDoan,
                q.MoTa,
                q.NgayBatDau,
                q.NgayKetThuc,
                q.DiaDiem,
                q.NgayTao,

                l.MaSoLo,
                sp.TenSanPham,
                cs.TenCoSo

            FROM qua_trinh_san_xuat q

            INNER JOIN lo_san_xuat l
                ON l.MaLo = q.MaLo

            INNER JOIN san_pham_ocop sp
                ON sp.MaSanPham = l.MaSanPham

            INNER JOIN co_so_san_xuat cs
                ON cs.MaCoSo = sp.MaCoSo

            WHERE DATE(
                COALESCE(q.NgayBatDau, q.NgayTao)
            ) BETWEEN ? AND ?

            ORDER BY
                COALESCE(q.NgayBatDau, q.NgayTao) DESC

            LIMIT 100
        `, [from, to]);

        // ======================================
        // 10. ĐẾM DỮ LIỆU TOÀN HỆ THỐNG
        // ======================================

        const [[counts]] = await db.query(`
            SELECT
                (SELECT COUNT(*) FROM co_so_san_xuat)
                    AS tongCoSo,

                (SELECT COUNT(*) FROM san_pham_ocop)
                    AS tongSanPham,

                (SELECT COUNT(*) FROM lo_san_xuat)
                    AS tongLo,

                (SELECT COUNT(*) FROM kiem_dinh)
                    AS tongKiemDinh,

                (SELECT COUNT(*) FROM qua_trinh_san_xuat)
                    AS tongBuocSanXuat
        `);

        // ======================================
        // 11. TẠO ĐỦ 12 THÁNG
        // ======================================

        const monthly = createMonthList(selectedYear, monthlyRaw);

        // ======================================
        // 12. CHUẨN HÓA DỮ LIỆU
        // ======================================

        const overview = {
            tongDoanhThu: Number(summary.doanhThu || 0),
            soLuongDaBan: Number(summary.soLuongBan || 0),
            tongDonHang: Number(summary.soDonHang || 0),
            giaBanTrungBinh: Number(summary.giaTrungBinh || 0)
        };

        return res.json({
            success: true,

            range: {
                from,
                to,
                year: selectedYear
            },

            overview,

            summary: {
                doanhThu: overview.tongDoanhThu,
                soLuongBan: overview.soLuongDaBan,
                soDonHang: overview.tongDonHang,
                giaTrungBinh: overview.giaBanTrungBinh
            },

            counts,
            monthly,
            topProducts,
            facilities,
            regions,
            production,
            quality,
            productionHistory
        });

    } catch (error) {
        console.error("LỖI THỐNG KÊ OCOP:", error);

        return res.status(500).json({
            success: false,
            message: error.message ||
                "Không thể tải dữ liệu thống kê."
        });
    }
};
