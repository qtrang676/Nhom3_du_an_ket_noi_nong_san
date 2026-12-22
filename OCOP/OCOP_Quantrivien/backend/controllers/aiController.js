'use strict';

const db = require('../config/db');

// ==========================================
// 1. CÁC PHƯƠNG PHÁP DỰ BÁO
// Mỗi điểm dữ liệu: { t: số thứ tự tháng, gia: giá }
// Mỗi hàm nhận dữ liệu lịch sử và tháng cần dự báo, trả về giá
// ==========================================

// Trung bình trượt: lấy trung bình 3 tháng gần nhất
function trungBinhTruot(ds) {
    const cuoi = ds.slice(-3);
    return cuoi.reduce((tong, d) => tong + d.gia, 0) / cuoi.length;
}

// Tìm đường thẳng: giá = a + b * t (bình phương tối thiểu)
function timDuongThang(ds) {
    const n = ds.length;
    const tbT = ds.reduce((s, d) => s + d.t, 0) / n;
    const tbGia = ds.reduce((s, d) => s + d.gia, 0) / n;
    let tu = 0;
    let mau = 0;

    for (const d of ds) {
        tu += (d.t - tbT) * (d.gia - tbGia);
        mau += (d.t - tbT) ** 2;
    }

    const b = mau ? tu / mau : 0;
    return { a: tbGia - b * tbT, b };
}

// Hồi quy tuyến tính: chỉ xét xu hướng chung
function hoiQuy(ds, t) {
    const { a, b } = timDuongThang(ds);
    return a + b * t;
}

// Hồi quy + mùa vụ: xu hướng nhân với hệ số của tháng đó trong năm
// Hệ số = trung bình của (giá thực tế / giá theo xu hướng)
function hoiQuyMuaVu(ds, t) {
    const { a, b } = timDuongThang(ds);
    const xuHuong = a + b * t;
    const cungThang = ds.filter(d => d.t % 12 === t % 12 && a + b * d.t > 0);

    if (!cungThang.length) return xuHuong;

    const heSo = cungThang.reduce(
        (s, d) => s + d.gia / (a + b * d.t), 0
    ) / cungThang.length;

    return xuHuong * heSo;
}

const PHUONG_PHAP = {
    trung_binh_truot: { ten: 'Trung bình trượt 3 tháng', ham: trungBinhTruot, toiThieu: 4 },
    hoi_quy: { ten: 'Hồi quy tuyến tính', ham: hoiQuy, toiThieu: 4 },
    hoi_quy_mua_vu: { ten: 'Hồi quy + mùa vụ', ham: hoiQuyMuaVu, toiThieu: 27 }
};

// ==========================================
// 2. SO SÁNH SAI SỐ (MAE, RMSE)
// Giả lập dự báo trước 1 tháng cho các tháng cuối:
// chỉ dùng dữ liệu trước tháng đó, rồi so với giá thật
// ==========================================

function soSanhPhuongPhap(ds) {
    const n = ds.length;
    const soThangHoc = n >= 27 ? 24 : 3;
    const soMoc = Math.min(12, n - soThangHoc);
    const ketQua = [];

    if (soMoc < 1) return ketQua;

    for (const [ma, pp] of Object.entries(PHUONG_PHAP)) {
        if (n < pp.toiThieu) continue;

        let tongTuyetDoi = 0;
        let tongBinhPhuong = 0;

        for (let i = n - soMoc; i < n; i++) {
            const saiSo = ds[i].gia - pp.ham(ds.slice(0, i), ds[i].t);
            tongTuyetDoi += Math.abs(saiSo);
            tongBinhPhuong += saiSo ** 2;
        }

        ketQua.push({
            ma,
            ten: pp.ten,
            mae: Math.round(tongTuyetDoi / soMoc),
            rmse: Math.round(Math.sqrt(tongBinhPhuong / soMoc)),
            soMoc
        });
    }

    return ketQua.sort((x, y) => x.mae - y.mae);
}

// ==========================================
// 3. TIỆN ÍCH
// ==========================================

const tenThang = t => `${String(t % 12 + 1).padStart(2, '0')}/${Math.floor(t / 12)}`;

// Dự báo sau "soBuoc" tháng; 15 ngày = 0,5 tháng thì nội suy
function duBaoSau(ds, ham, soBuoc) {
    const cuoi = ds[ds.length - 1];
    const duoi = Math.floor(soBuoc);
    const phanLe = soBuoc - duoi;
    const gia = k => k === 0 ? cuoi.gia : ham(ds, cuoi.t + k);

    return phanLe === 0
        ? gia(duoi)
        : gia(duoi) * (1 - phanLe) + gia(duoi + 1) * phanLe;
}

function thangNay() {
    const nay = new Date();
    return nay.getFullYear() * 12 + nay.getMonth();
}

// Gợi ý thời điểm bán: tìm tháng có giá dự báo cao nhất trong 6 tháng tới,
// tính từ tháng hiện tại (không gợi ý tháng đã qua)
function goiYThoiDiemBan(ds) {
    if (ds.length < PHUONG_PHAP.hoi_quy_mua_vu.toiThieu) {
        return {
            tieuDe: 'Chưa đủ dữ liệu để gợi ý thời điểm bán',
            noiDung: `Hiện có ${ds.length} tháng giá, cần ít nhất 27 tháng để xét mùa vụ.`,
            thangNenBan: null,
            cacThang: []
        };
    }

    const cuoi = ds[ds.length - 1];
    const moc = Math.max(cuoi.t, thangNay());

    // Dữ liệu cũ thì ước tính giá tháng này để so sánh
    const giaMoc = moc === cuoi.t ? cuoi.gia : hoiQuyMuaVu(ds, moc);
    const cacThang = [];

    for (let k = 1; k <= 6; k++) {
        cacThang.push({
            thang: tenThang(moc + k),
            gia: Math.round(hoiQuyMuaVu(ds, moc + k))
        });
    }

    const caoNhat = cacThang.reduce((x, y) => y.gia > x.gia ? y : x);
    const tang = (caoNhat.gia - giaMoc) / giaMoc * 100;
    const giaVN = caoNhat.gia.toLocaleString('vi-VN');

    if (tang > 3) {
        return {
            tieuDe: `Nên cân nhắc bán vào tháng ${caoNhat.thang}`,
            noiDung: `Trong 6 tháng tới, tháng ${caoNhat.thang} có giá dự báo cao nhất, ` +
                `khoảng ${giaVN} VNĐ, cao hơn giá tháng ${tenThang(moc)} khoảng ${tang.toFixed(1).replace('.', ',')}%. ` +
                'Chỉ nên chờ nếu nông sản bảo quản được và chi phí lưu kho thấp hơn phần giá tăng.',
            thangNenBan: caoNhat.thang,
            cacThang
        };
    }

    return {
        tieuDe: 'Nên cân nhắc bán sớm',
        noiDung: 'Trong 6 tháng tới, giá dự báo không cao hơn đáng kể so với hiện nay, ' +
            'nên chờ thêm khó có lợi sau khi trừ chi phí bảo quản.',
        thangNenBan: tenThang(moc),
        cacThang
    };
}

function loi(res, ma, message) {
    return res.status(ma).json({ success: false, message });
}

// ==========================================
// 4. DANH SÁCH VÀ THÔNG TIN SẢN PHẨM
// ==========================================

const COT_SAN_PHAM = 'MaSanPham, TenSanPham, MaSanPhamOCOP, NhomSanPham, GiaBan';

async function timSanPham(ma) {
    const [rows] = await db.query(
        `SELECT ${COT_SAN_PHAM} FROM san_pham_ocop WHERE MaSanPham = ? LIMIT 1`,
        [ma]
    );
    return rows[0] || null;
}

exports.layDanhSachSanPham = async (req, res) => {
    try {
        const [rows] = await db.query(
            `SELECT ${COT_SAN_PHAM} FROM san_pham_ocop ORDER BY MaSanPham ASC`
        );
        return res.json({
            success: true,
            message: 'Lấy danh sách sản phẩm thành công',
            data: rows
        });
    } catch (error) {
        console.error('LỖI LẤY DANH SÁCH:', error);
        return loi(res, 500, 'Không thể lấy danh sách sản phẩm');
    }
};

exports.layThongTinSanPham = async (req, res) => {
    try {
        const ma = Number(req.params.maSanPham);
        if (!Number.isInteger(ma) || ma <= 0) return loi(res, 400, 'Mã sản phẩm không hợp lệ');

        const sanPham = await timSanPham(ma);
        if (!sanPham) return loi(res, 404, 'Không tìm thấy sản phẩm');

        return res.json({
            success: true,
            message: 'Lấy thông tin sản phẩm thành công',
            data: sanPham
        });
    } catch (error) {
        console.error('LỖI LẤY THÔNG TIN:', error);
        return loi(res, 500, 'Không thể lấy thông tin sản phẩm');
    }
};

// ==========================================
// 5. DỰ BÁO GIÁ
// GET /api/ai/du-bao-gia/:maSanPham?ngay=30&phuongPhap=tu_dong
// ==========================================

exports.duBaoGia = async (req, res) => {
    try {
        const ma = Number(req.params.maSanPham);
        const soNgay = Number(req.query.ngay || 30);
        const yeuCau = String(req.query.phuongPhap || 'tu_dong');

        if (!Number.isInteger(ma) || ma <= 0) return loi(res, 400, 'Mã sản phẩm không hợp lệ');
        if (![7, 15, 30, 60, 90].includes(soNgay)) {
            return loi(res, 400, 'Khoảng dự báo chỉ được chọn 7, 15, 30, 60 hoặc 90 ngày');
        }
        if (yeuCau !== 'tu_dong' && !Object.hasOwn(PHUONG_PHAP, yeuCau)) {
            return loi(res, 400, 'Phương pháp dự báo không hợp lệ');
        }

        const sanPham = await timSanPham(ma);
        if (!sanPham) return loi(res, 404, 'Không tìm thấy sản phẩm');

        // Lấy tháng dạng chữ "2025-12" để không bị lệch múi giờ
        const [rows] = await db.query(
            `SELECT DATE_FORMAT(Thang, '%Y-%m') AS ThangGia,
                    AVG(Gia) AS GiaTB,
                    MIN(NguonDuLieu) AS Nguon
             FROM lich_su_gia
             WHERE MaSanPham = ? AND Gia > 0
             GROUP BY ThangGia
             ORDER BY ThangGia ASC`,
            [ma]
        );

        const ds = rows.map(r => {
            const [nam, thang] = r.ThangGia.split('-').map(Number);
            return { t: nam * 12 + thang - 1, gia: Number(r.GiaTB) };
        });

        if (ds.length < 4) {
            return loi(res, 400, `Sản phẩm mới có ${ds.length} tháng giá, cần ít nhất 4 tháng để dự báo`);
        }

        const soSanh = soSanhPhuongPhap(ds);

        // "Tự động" = phương pháp có MAE thấp nhất
        const maPP = yeuCau === 'tu_dong' ? soSanh[0].ma : yeuCau;
        const pp = PHUONG_PHAP[maPP];

        if (ds.length < pp.toiThieu) {
            return loi(res, 400,
                `"${pp.ten}" cần ít nhất ${pp.toiThieu} tháng giá, sản phẩm này mới có ${ds.length} tháng`);
        }

        const saiSo = soSanh.find(x => x.ma === maPP);
        const cuoi = ds[ds.length - 1];
        const soBuoc = soNgay / 30;

        const giaHienTai = Math.round(cuoi.gia);
        const giaDuBao = Math.max(0, Math.round(duBaoSau(ds, pp.ham, soBuoc)));
        const chenhLech = giaDuBao - giaHienTai;
        const phanTram = chenhLech / giaHienTai * 100;

        // Khoảng tham khảo: ±1,96 x RMSE, dự báo càng xa thì khoảng càng rộng
        const bienDo = 1.96 * saiSo.rmse * Math.sqrt(Math.max(1, soBuoc));

        // Cảnh báo khi dữ liệu giá đã cũ
        const soThangCu = thangNay() - cuoi.t;
        const moPhong = rows.some(r => r.Nguon === 'mo_phong');

        return res.json({
            success: true,
            message: 'Dự báo giá thành công',
            data: {
                sanPham,
                giaHienTai,
                giaDuBao,
                soNgayDuBao: soNgay,
                chenhLech,
                phanTramThayDoi: Number(phanTram.toFixed(2)),
                xuHuong: phanTram > 1 ? 'Tăng' : phanTram < -1 ? 'Giảm' : 'Ổn định',
                giaThap: Math.max(0, Math.round(giaDuBao - bienDo)),
                giaCao: Math.round(giaDuBao + bienDo),
                maPhuongPhap: maPP,
                phuongPhap: pp.ten,
                tuDong: yeuCau === 'tu_dong',
                mae: saiSo.mae,
                rmse: saiSo.rmse,
                soMocKiemTra: saiSo.soMoc,
                soSanh,
                goiY: goiYThoiDiemBan(ds),
                thangGanNhat: tenThang(cuoi.t),
                soMocDuLieu: ds.length,
                canhBao: soThangCu > 1
                    ? `Dữ liệu giá mới có đến tháng ${tenThang(cuoi.t)}, dự báo được tính từ mốc này.`
                    : '',
                nguonDuLieu: moPhong
                    ? 'Dữ liệu giá mô phỏng (bảng lich_su_gia)'
                    : 'Bảng lich_su_gia',
                lichSuGia: ds.map(d => ({ thang: tenThang(d.t), gia: Math.round(d.gia) }))
            }
        });
    } catch (error) {
        console.error('LỖI DỰ BÁO GIÁ:', error);
        return loi(res, 500, 'Không thể dự báo giá sản phẩm');
    }
};