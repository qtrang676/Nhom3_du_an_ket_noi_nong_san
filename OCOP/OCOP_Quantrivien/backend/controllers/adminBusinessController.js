
const db = require("../config/db");

async function query(sql, params = []) {
    const [rows] = await db.query(sql, params);
    return rows;
}

exports.overview = async function(req, res) {
    try {
        const from = req.query.from || null;
        const to = req.query.to || null;

        let dieuKienNgay = "";
        const params = [];

        if (from) {
            dieuKienNgay += " AND DATE(d.NgayDat) >= ?";
            params.push(from);
        }

        if (to) {
            dieuKienNgay += " AND DATE(d.NgayDat) <= ?";
            params.push(to);
        }

        // 1. TỔNG QUAN ĐƠN HÀNG VÀ DOANH THU
        const tongQuan = await query(
            `
            SELECT
                COUNT(DISTINCT d.MaDonHang) AS tongDonHang,

                COUNT(DISTINCT CASE
                    WHEN d.TrangThai = 'cho_xac_nhan'
                    THEN d.MaDonHang END
                ) AS donChoXacNhan,

                COUNT(DISTINCT CASE
                    WHEN d.TrangThai = 'da_xac_nhan'
                    THEN d.MaDonHang END
                ) AS donDaXacNhan,

                COUNT(DISTINCT CASE
                    WHEN d.TrangThai = 'da_thanh_toan'
                    THEN d.MaDonHang END
                ) AS donDaThanhToan,

                COUNT(DISTINCT CASE
                    WHEN d.TrangThai = 'hoan_thanh'
                    THEN d.MaDonHang END
                ) AS donHoanThanh,

                COALESCE(SUM(
                    CASE
                        WHEN d.TrangThai IN ('da_thanh_toan', 'hoan_thanh')
                        THEN ct.SoLuong
                        ELSE 0
                    END
                ), 0) AS soLuongDaBan,

                COALESCE(SUM(
                    CASE
                        WHEN d.TrangThai IN ('da_thanh_toan', 'hoan_thanh')
                        THEN ct.SoLuong * ct.DonGia
                        ELSE 0
                    END
                ), 0) AS tongDoanhThu,

                CASE
                    WHEN SUM(
                        CASE
                            WHEN d.TrangThai IN ('da_thanh_toan', 'hoan_thanh')
                            THEN ct.SoLuong
                            ELSE 0
                        END
                    ) > 0
                    THEN
                        SUM(
                            CASE
                                WHEN d.TrangThai IN ('da_thanh_toan', 'hoan_thanh')
                                THEN ct.SoLuong * ct.DonGia
                                ELSE 0
                            END
                        ) /
                        SUM(
                            CASE
                                WHEN d.TrangThai IN ('da_thanh_toan', 'hoan_thanh')
                                THEN ct.SoLuong
                                ELSE 0
                            END
                        )
                    ELSE 0
                END AS giaBanTrungBinh

            FROM don_hang d
            LEFT JOIN chi_tiet_don_hang ct
                ON d.MaDonHang = ct.MaDonHang
            WHERE 1 = 1
            ${dieuKienNgay}
            `,
            params
        );

        // 2. DOANH THU THEO THÁNG
        const monthly = await query(
            `
            SELECT
                DATE_FORMAT(d.NgayDat, '%Y-%m') AS thang,
                COALESCE(
                    SUM(ct.SoLuong * ct.DonGia), 0
                ) AS doanhThu
            FROM don_hang d
            INNER JOIN chi_tiet_don_hang ct
                ON d.MaDonHang = ct.MaDonHang
            WHERE d.TrangThai IN ('da_thanh_toan', 'hoan_thanh')
            ${dieuKienNgay}
            GROUP BY DATE_FORMAT(d.NgayDat, '%Y-%m')
            ORDER BY thang ASC
            `,
            params
        );

        // 3. TOP SẢN PHẨM BÁN CHẠY
        const topProducts = await query(
            `
            SELECT
                sp.MaSanPham,
                sp.TenSanPham,
                COALESCE(SUM(ct.SoLuong), 0) AS soLuongBan,
                COALESCE(
                    SUM(ct.SoLuong * ct.DonGia), 0
                ) AS doanhThu
            FROM chi_tiet_don_hang ct
            INNER JOIN don_hang d
                ON ct.MaDonHang = d.MaDonHang
            INNER JOIN san_pham_ocop sp
                ON ct.MaSanPham = sp.MaSanPham
            WHERE d.TrangThai IN ('da_thanh_toan', 'hoan_thanh')
            ${dieuKienNgay}
            GROUP BY sp.MaSanPham, sp.TenSanPham
            ORDER BY soLuongBan DESC, doanhThu DESC
            LIMIT 10
            `,
            params
        );

        // 4. THỐNG KÊ CƠ SỞ SẢN XUẤT
        const facilities = await query(
            `
            SELECT
                cs.MaCoSo,
                cs.TenCoSo,
                COALESCE(SUM(ct.SoLuong), 0) AS soLuongBan,
                COALESCE(
                    SUM(ct.SoLuong * ct.DonGia), 0
                ) AS doanhThu
            FROM co_so_san_xuat cs
            LEFT JOIN don_hang d
                ON cs.MaCoSo = d.MaCoSo
                AND d.TrangThai IN ('da_thanh_toan', 'hoan_thanh')
                ${dieuKienNgay}
            LEFT JOIN chi_tiet_don_hang ct
                ON d.MaDonHang = ct.MaDonHang
            GROUP BY cs.MaCoSo, cs.TenCoSo
            ORDER BY doanhThu DESC
            `,
            params
        );

        // 5. VÙNG NGUYÊN LIỆU
        const regions = await query(
            `
            SELECT
                v.MaVung,
                v.TenVung,
                cs.TenCoSo,
                COUNT(DISTINCT l.MaLo) AS soLoSanXuat,
                COALESCE(SUM(l.SoLuong), 0) AS tongSanLuong,
                MAX(l.DonViTinh) AS DonViTinh
            FROM vung_nguyen_lieu v
            LEFT JOIN lo_san_xuat l
                ON v.MaVung = l.MaVung
            LEFT JOIN co_so_san_xuat cs
                ON v.MaCoSo = cs.MaCoSo
            GROUP BY
                v.MaVung,
                v.TenVung,
                cs.TenCoSo
            ORDER BY v.MaVung DESC
            `,
            []
        );

        // 6. KIỂM ĐỊNH CHẤT LƯỢNG
        const qualityRows = await query(
            `
            SELECT
                COUNT(*) AS tongKiemDinh,
                SUM(
                    CASE
                        WHEN LOWER(KetQua) IN ('dat', 'đạt', 'pass')
                        THEN 1 ELSE 0
                    END
                ) AS soDat,
                SUM(
                    CASE
                        WHEN LOWER(KetQua) IN (
                            'khong dat', 'không đạt', 'fail'
                        )
                        THEN 1 ELSE 0
                    END
                ) AS soKhongDat
            FROM kiem_dinh
            `,
            []
        );

        const qualityData = qualityRows[0] || {};

        // 7. LỊCH SỬ SẢN XUẤT
        let productionHistory = [];

        try {
            productionHistory = await query(
                `
                SELECT
                    l.MaLo,
                    l.MaLo AS MaSoLo,
                    sp.TenSanPham,
                    cs.TenCoSo,
                    qt.TenGiaiDoan,
                    qt.NgayBatDau,
                    qt.NgayTao,
                    qt.DiaDiem
                FROM qua_trinh_san_xuat qt
                INNER JOIN lo_san_xuat l
                    ON qt.MaLo = l.MaLo
                LEFT JOIN san_pham_ocop sp
                    ON l.MaSanPham = sp.MaSanPham
                LEFT JOIN vung_nguyen_lieu v
                    ON l.MaVung = v.MaVung
                LEFT JOIN co_so_san_xuat cs
                    ON v.MaCoSo = cs.MaCoSo
                ORDER BY qt.NgayTao DESC
                LIMIT 20
                `,
                []
            );
        } catch (error) {
            console.error(
                "Không tải được lịch sử sản xuất:",
                error.message
            );
        }

        // 8. TRẢ DỮ LIỆU
        const overviewData = tongQuan[0] || {};

        return res.json({
            success: true,
            message: "Lấy thống kê kinh doanh thành công",

            overview: {
                tongDoanhThu: Number(overviewData.tongDoanhThu || 0),
                soLuongDaBan: Number(overviewData.soLuongDaBan || 0),
                tongDonHang: Number(overviewData.tongDonHang || 0),
                giaBanTrungBinh: Number(
                    overviewData.giaBanTrungBinh || 0
                ),
                donChoXacNhan: Number(
                    overviewData.donChoXacNhan || 0
                ),
                donDaXacNhan: Number(
                    overviewData.donDaXacNhan || 0
                ),
                donDaThanhToan: Number(
                    overviewData.donDaThanhToan || 0
                ),
                donHoanThanh: Number(
                    overviewData.donHoanThanh || 0
                )
            },

            monthly: monthly.map(item => ({
                thang: item.thang,
                doanhThu: Number(item.doanhThu || 0)
            })),

            topProducts: topProducts.map(item => ({
                MaSanPham: item.MaSanPham,
                TenSanPham: item.TenSanPham,
                soLuongBan: Number(item.soLuongBan || 0),
                doanhThu: Number(item.doanhThu || 0),
                giaBanTrungBinh:
                    Number(item.soLuongBan) > 0
                        ? Number(item.doanhThu) / Number(item.soLuongBan)
                        : 0
            })),

            facilities: facilities.map(item => ({
                MaCoSo: item.MaCoSo,
                TenCoSo: item.TenCoSo,
                soLuongBan: Number(item.soLuongBan || 0),
                doanhThu: Number(item.doanhThu || 0)
            })),

            regions,

            quality: {
                tongKiemDinh: Number(
                    qualityData.tongKiemDinh || 0
                ),
                soDat: Number(qualityData.soDat || 0),
                soKhongDat: Number(qualityData.soKhongDat || 0),
                soCho: Math.max(
                    0,
                    Number(qualityData.tongKiemDinh || 0) -
                    Number(qualityData.soDat || 0) -
                    Number(qualityData.soKhongDat || 0)
                )
            },

            productionHistory
        });

    } catch (error) {
        console.error("LỖI ADMIN BUSINESS:", error);

        return res.status(500).json({
            success: false,
            message: "Không thể tải thống kê kinh doanh.",
            error: error.message
        });
    }
};
