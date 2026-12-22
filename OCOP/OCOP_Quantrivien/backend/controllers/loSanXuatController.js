
const db = require("../config/db");
const QRCode = require("qrcode");
const fs = require("fs");
const path = require("path");

const {
    getScope,
    canAccessLot,
    canAccessProduct,
    canAccessRegion
} = require("../utils/ownership");
// Kiểm tra ngày theo định dạng YYYY-MM-DD
function isValidDate(value) {
    if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(String(value))) {
        return false;
    }

    const date = new Date(value + "T00:00:00Z");

    return !Number.isNaN(date.getTime()) &&
        date.toISOString().slice(0, 10) === value;
}

// Các ngày của lô, xếp theo đúng thứ tự thời gian
// Nông sản tươi chỉ cần ngày gieo và ngày thu hoạch;
// ngày sản xuất, đóng gói, hạn sử dụng dành cho hàng chế biến, có thể để trống
const CAC_NGAY = [
    ['NgayGieoTrong', 'Ngày gieo trồng'],
    ['NgayThuHoach', 'Ngày thu hoạch'],
    ['NgaySanXuat', 'Ngày sản xuất'],
    ['NgayDongGoi', 'Ngày đóng gói'],
    ['HanSuDung', 'Hạn sử dụng']
];

// Lấy các ngày người dùng gửi lên, ô trống thì lưu NULL
function layCacNgay(body) {
    return Object.fromEntries(CAC_NGAY.map(([cot]) => [cot, body[cot] || null]));
}

// Trả về thông báo lỗi, hoặc null nếu hợp lệ
function validateLotDates(ngay) {
    if (!ngay.NgayGieoTrong || !ngay.NgayThuHoach) {
        return "Vui lòng nhập ngày gieo trồng và ngày thu hoạch.";
    }

    const daNhap = CAC_NGAY.filter(([cot]) => ngay[cot]);

    for (const [cot, ten] of daNhap) {
        if (!isValidDate(ngay[cot])) return `${ten} không hợp lệ.`;
    }

    for (let i = 1; i < daNhap.length; i++) {
        const [cotTruoc, tenTruoc] = daNhap[i - 1];
        const [cotSau, tenSau] = daNhap[i];

        if (ngay[cotSau] < ngay[cotTruoc]) {
            return `${tenSau} không được trước ${tenTruoc.toLowerCase()}.`;
        }
    }

    return null;
}
// 1. LẤY DANH SÁCH LÔ SẢN XUẤT
exports.getAll = async (req, res) => {
    try {
        const scope = await getScope(req);

        if (scope.restricted && !scope.maCoSo) {
            return res.json([]);
        }

        const [rows] = await db.query(
            `SELECT l.*,
                    p.TenSanPham,
                    p.MaCoSo,
                    cs.TenCoSo,
                    v.TenVung
             FROM lo_san_xuat l
             LEFT JOIN san_pham_ocop p
                ON l.MaSanPham = p.MaSanPham
             LEFT JOIN co_so_san_xuat cs
                ON p.MaCoSo = cs.MaCoSo
             LEFT JOIN vung_nguyen_lieu v
                ON l.MaVung = v.MaVung
             ${scope.restricted ? "WHERE p.MaCoSo = ?" : ""}
             ORDER BY l.MaLo DESC`,
            scope.restricted ? [scope.maCoSo] : []
        );

        res.json(rows);

    } catch (error) {
        console.error("Lỗi lấy danh sách lô sản xuất:", error);

        res.status(500).json({
            message: "Không thể lấy danh sách lô sản xuất"
        });
    }
};

// 2. LẤY CHI TIẾT LÔ SẢN XUẤT
exports.getById = async (req, res) => {
    try {
        const scope = await getScope(req);

        if (!(await canAccessLot(scope, req.params.id))) {
            return res.status(403).json({
                message: "Bạn chỉ được xem lô của cơ sở mình."
            });
        }

        const [rows] = await db.query(
            "SELECT * FROM lo_san_xuat WHERE MaLo = ?",
            [req.params.id]
        );

        if (rows.length === 0) {
            return res.status(404).json({
                message: "Không tìm thấy lô sản xuất"
            });
        }

        res.json(rows[0]);

    } catch (error) {
        console.error("Lỗi lấy chi tiết lô sản xuất:", error);

        res.status(500).json({
            message: "Không thể lấy chi tiết lô sản xuất"
        });
    }
};

// Kiểm tra dữ liệu lô, dùng chung cho thêm và sửa
async function kiemTraLo(req) {
    const { MaSanPham, MaVung, MaSoLo, SoLuong } = req.body;

    if (!MaSanPham || !MaVung || !MaSoLo) {
        return { status: 400, message: "Vui lòng nhập sản phẩm, vùng nguyên liệu và mã số lô" };
    }

    if (SoLuong != null && !(Number(SoLuong) > 0)) {
        return { status: 400, message: "Số lượng phải lớn hơn 0" };
    }

    const loiNgay = validateLotDates(layCacNgay(req.body));
    if (loiNgay) return { status: 400, message: loiNgay };

    const scope = await getScope(req);

    if (
        !(await canAccessProduct(scope, MaSanPham)) ||
        !(await canAccessRegion(scope, MaVung))
    ) {
        return {
            status: 403,
            message: "Sản phẩm hoặc vùng nguyên liệu không thuộc cơ sở của bạn."
        };
    }

    return null;
}

// Gom dữ liệu lô thành các cột cần lưu
function duLieuLo(body) {
    return {
        MaSanPham: body.MaSanPham,
        MaVung: body.MaVung,
        MaSoLo: String(body.MaSoLo).trim(),
        ...layCacNgay(body),
        SoLuong: body.SoLuong ?? null,
        DonViTinh: body.DonViTinh || null,
        TrangThai: body.TrangThai || "dang_san_xuat"
    };
}

// 3. THÊM LÔ SẢN XUẤT
exports.create = async (req, res) => {
    try {
        const loi = await kiemTraLo(req);
        if (loi) return res.status(loi.status).json({ message: loi.message });

        const [result] = await db.query(
            "INSERT INTO lo_san_xuat SET ?",
            [duLieuLo(req.body)]
        );

        res.status(201).json({
            message: "Tạo lô sản xuất thành công",
            MaLo: result.insertId
        });

    } catch (error) {
        console.error("Lỗi tạo lô sản xuất:", error);

        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).json({ message: "Mã số lô đã tồn tại" });
        }

        if (error.code === "ER_NO_REFERENCED_ROW_2") {
            return res.status(400).json({
                message: "Sản phẩm hoặc vùng nguyên liệu không tồn tại"
            });
        }

        res.status(500).json({ message: "Không thể tạo lô sản xuất" });
    }
};

// 4. CẬP NHẬT LÔ SẢN XUẤT
exports.update = async (req, res) => {
    try {
        const scope = await getScope(req);

        if (!(await canAccessLot(scope, req.params.id))) {
            return res.status(403).json({
                message: "Bạn chỉ được sửa lô của cơ sở mình."
            });
        }

        const loi = await kiemTraLo(req);
        if (loi) return res.status(loi.status).json({ message: loi.message });

        const [result] = await db.query(
            "UPDATE lo_san_xuat SET ? WHERE MaLo = ?",
            [duLieuLo(req.body), req.params.id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({ message: "Không tìm thấy lô sản xuất" });
        }

        res.json({ message: "Cập nhật lô sản xuất thành công" });

    } catch (error) {
        console.error("Lỗi cập nhật lô sản xuất:", error);

        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).json({ message: "Mã số lô đã tồn tại" });
        }

        res.status(500).json({ message: "Không thể cập nhật lô sản xuất" });
    }
};
// 5. XÓA LÔ SẢN XUẤT
exports.remove = async (req, res) => {
    try {
        const scope = await getScope(req);

        if (!(await canAccessLot(scope, req.params.id))) {
            return res.status(403).json({
                message: "Bạn chỉ được xóa lô của cơ sở mình."
            });
        }

        const [result] = await db.query(
            "DELETE FROM lo_san_xuat WHERE MaLo = ?",
            [req.params.id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: "Không tìm thấy lô sản xuất"
            });
        }

        res.json({
            message: "Xóa lô sản xuất thành công"
        });

    } catch (error) {
        console.error("Lỗi xóa lô sản xuất:", error);

        res.status(500).json({
            message: "Không thể xóa lô sản xuất. Lô có thể đang có mã QR, kiểm định hoặc nhật ký sản xuất."
        });
    }
};

// 6. TẠO MÃ QR CHO LÔ SẢN XUẤT
exports.generateQR = async (req, res) => {
    try {
        const maLo = Number(req.params.id);

        if (!Number.isInteger(maLo) || maLo <= 0) {
            return res.status(400).json({
                success: false,
                message: "Mã lô sản xuất không hợp lệ"
            });
        }

        const scope = await getScope(req);

        if (!(await canAccessLot(scope, maLo))) {
            return res.status(403).json({
                success: false,
                message: "Bạn chỉ được thao tác lô của cơ sở mình."
            });
        }

        const [lots] = await db.query(
            `SELECT MaLo, MaSoLo
             FROM lo_san_xuat
             WHERE MaLo = ?`,
            [maLo]
        );

        if (lots.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Không tìm thấy lô sản xuất"
            });
        }

        const lo = lots[0];

        const noiDungQR = `OCOP_TRACE:${lo.MaSoLo}`;

        const qrDir = path.join(
            __dirname,
            "../../frontend/uploads/qr"
        );

        await fs.promises.mkdir(qrDir, {
            recursive: true
        });

        const tenFile =
            `qr-${String(lo.MaSoLo).replace(/[^a-zA-Z0-9_-]/g, "_")}.png`;

        const duongDanFile = path.join(qrDir, tenFile);
        const duongDanQR = `uploads/qr/${tenFile}`;

        const [existing] = await db.query(
            "SELECT * FROM ma_qr WHERE MaLo = ?",
            [maLo]
        );

        if (
            existing.length === 0 ||
            !fs.existsSync(duongDanFile)
        ) {
            await QRCode.toFile(
                duongDanFile,
                noiDungQR,
                {
                    type: "png",
                    width: 400,
                    margin: 2,
                    errorCorrectionLevel: "H"
                }
            );
        }

        if (existing.length > 0) {
            return res.json({
                success: true,
                message: "Lô sản xuất đã có mã QR",
                MaQR: existing[0].MaQR,
                MaLo: maLo,
                NoiDungQR: existing[0].NoiDungQR,
                HinhAnhQR:
                    existing[0].HinhAnhQR || duongDanQR,
                TrangThai: existing[0].TrangThai
            });
        }

        const [result] = await db.query(
            `INSERT INTO ma_qr
             (MaLo, NoiDungQR, HinhAnhQR, TrangThai)
             VALUES (?, ?, ?, ?)`,
            [
                maLo,
                noiDungQR,
                duongDanQR,
                "hoat_dong"
            ]
        );

        return res.status(201).json({
            success: true,
            message: "Tạo mã QR thành công",
            MaQR: result.insertId,
            MaLo: maLo,
            MaSoLo: lo.MaSoLo,
            NoiDungQR: noiDungQR,
            HinhAnhQR: duongDanQR,
            TrangThai: "hoat_dong"
        });

    } catch (error) {
        console.error("Lỗi tạo mã QR:", error);

        return res.status(500).json({
            success: false,
            message: "Không thể tạo mã QR"
        });
    }
};
