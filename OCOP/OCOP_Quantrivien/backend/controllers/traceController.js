const db = require("../config/db");

// API truy xuất nguồn gốc theo mã QR hoặc mã số lô
exports.getTrace = async (req, res) => {
    try {
        const code = decodeURIComponent(req.params.code).trim();

        if (!code) {
            return res.status(400).json({
                success: false,
                message: "Vui lòng cung cấp mã truy xuất"
            });
        }

        // Tìm mã QR đang hoạt động và lô sản xuất tương ứng
        const [rows] = await db.query(
            `
            SELECT
                l.MaLo,
                l.MaSoLo,
                l.NgayThuHoach,
                l.NgaySanXuat,
                l.HanSuDung,
                l.SoLuong,
                l.DonViTinh,
                l.TrangThai AS TrangThaiLo,

                p.MaSanPham,
                p.TenSanPham,
                p.MaSanPhamOCOP,
                p.NhomSanPham,
                p.SoSaoOCOP,
                p.MoTa,
                p.HinhAnh,
                COALESCE(l.NgayGieoTrong, p.NgayGieoTrong) AS NgayGieoTrong,
                l.NgayDongGoi,
                p.NgayThuHoachDuKien,
                p.QuyTrinhCanhTac,

                cs.TenCoSo,

                -- Vườn: ưu tiên vùng của lô, nếu không có thì lấy vùng khai báo ở sản phẩm
                COALESCE(v.MaVung, vp.MaVung) AS MaVung,
                COALESCE(v.TenVung, vp.TenVung) AS TenVung,
                COALESCE(v.DiaChi, vp.DiaChi) AS DiaChiVung,
                COALESCE(v.DienTich, vp.DienTich) AS DienTich,
                COALESCE(v.DonViDienTich, vp.DonViDienTich) AS DonViDienTich,
                COALESCE(v.MoTa, vp.MoTa) AS MoTaVung,

                q.NoiDungQR,
                q.NgayTao AS NgayTaoQR

            FROM lo_san_xuat l
            JOIN san_pham_ocop p
                ON l.MaSanPham = p.MaSanPham

            LEFT JOIN vung_nguyen_lieu v
                ON l.MaVung = v.MaVung

            LEFT JOIN vung_nguyen_lieu vp
                ON p.MaVung = vp.MaVung

            LEFT JOIN ma_qr q
                ON l.MaLo = q.MaLo
            JOIN co_so_san_xuat cs ON p.MaCoSo = cs.MaCoSo

            WHERE
                (l.MaSoLo = ? OR (q.NoiDungQR = ? AND q.TrangThai = 'hoat_dong'))
                AND p.TrangThai = 'da_duyet'
                AND cs.TrangThai = 'hoat_dong'

            LIMIT 1
            `,
            [code, code]
        );

        if (rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Không tìm thấy thông tin truy xuất nguồn gốc"
            });
        }

        const lo = rows[0];

        // Quy trình sản xuất ghi theo lô (nhật ký lô)
        const [loSteps] = await db.query(
            `
            SELECT TenGiaiDoan, NgayBatDau, NgayKetThuc, DiaDiem, MoTa
            FROM qua_trinh_san_xuat
            WHERE MaLo = ?
            ORDER BY NgayBatDau IS NULL, NgayBatDau, MaQuaTrinh
            `,
            [lo.MaLo]
        );

        // Quy trình canh tác cơ sở khai báo khi đăng sản phẩm
        let productSteps = [];
        try {
            productSteps = lo.QuyTrinhCanhTac ? JSON.parse(lo.QuyTrinhCanhTac) : [];
            if (!Array.isArray(productSteps)) productSteps = [];
        } catch (e) {
            productSteps = [];
        }

        // Ưu tiên nhật ký lô; nếu lô chưa có nhật ký thì dùng quy trình của sản phẩm
        const quyTrinh = loSteps.length
            ? loSteps.map(st => ({
                GiaiDoan: st.TenGiaiDoan,
                Ngay: st.NgayBatDau,
                NgayKetThuc: st.NgayKetThuc,
                DiaDiem: st.DiaDiem,
                MoTa: st.MoTa
            }))
            : productSteps.map(st => ({
                GiaiDoan: st.GiaiDoan,
                Ngay: st.Ngay || null,
                NgayKetThuc: null,
                DiaDiem: null,
                MoTa: st.MoTa || null
            }));

        // Lấy lịch sử truy xuất nếu có
        const [history] = await db.query(
            `
            SELECT ThoiGianTruyXuat
            FROM lich_su_truy_xuat
            WHERE MaLo = ?
            ORDER BY ThoiGianTruyXuat DESC
            `,
            [lo.MaLo]
        );

        return res.json({
            success: true,
            message: "Truy xuất nguồn gốc thành công",
            sanPham: {
                MaSanPham: lo.MaSanPham,
                TenSanPham: lo.TenSanPham,
                MaSanPhamOCOP: lo.MaSanPhamOCOP,
                NhomSanPham: lo.NhomSanPham,
                SoSaoOCOP: lo.SoSaoOCOP,
                MoTa: lo.MoTa,
                HinhAnh: lo.HinhAnh
            },
            loSanXuat: {
                MaLo: lo.MaLo,
                MaSoLo: lo.MaSoLo,
                NgayThuHoach: lo.NgayThuHoach,
                NgaySanXuat: lo.NgaySanXuat,
                NgayDongGoi: lo.NgayDongGoi,
                HanSuDung: lo.HanSuDung,
                SoLuong: lo.SoLuong,
                DonViTinh: lo.DonViTinh,
                TrangThai: lo.TrangThaiLo
            },
            vungNguyenLieu: {
                MaVung: lo.MaVung,
                TenVung: lo.TenVung,
                DiaChi: lo.DiaChiVung,
                DienTich: lo.DienTich,
                DonViDienTich: lo.DonViDienTich,
                MoTa: lo.MoTaVung
            },
            // Thông tin truy xuất chính: vườn, ngày gieo, ngày thu hoạch, quy trình
            truyXuat: {
                TenCoSo: lo.TenCoSo,
                NgayGieoTrong: lo.NgayGieoTrong,
                NgayThuHoach: lo.NgayThuHoach || lo.NgayThuHoachDuKien,
                QuyTrinh: quyTrinh
            },
            maQR: {
                NoiDungQR: lo.NoiDungQR,
                NgayTaoQR: lo.NgayTaoQR
            },
            lichSuTruyXuat: history
        });

    } catch (error) {
        console.error("Lỗi truy xuất nguồn gốc:", error);

        return res.status(500).json({
            success: false,
            message: "Lỗi máy chủ khi truy xuất nguồn gốc"
        });
    }
};