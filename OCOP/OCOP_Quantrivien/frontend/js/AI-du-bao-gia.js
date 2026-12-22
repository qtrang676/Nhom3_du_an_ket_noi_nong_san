'use strict';

const API_URL = '/api/ai';
let bieuDoGia = null;

const $ = id => document.getElementById(id);
const tien = so => Number(so).toLocaleString('vi-VN') + ' VNĐ';

function gan(id, noiDung) {
    const o = $(id);
    if (o) o.textContent = noiDung;
}

function thongBao(noiDung, loai) {
    const o = $('thongBao');
    o.textContent = noiDung;
    o.className = 'notification ' + loai;
    o.style.cssText = 'display:block; position:static; margin:0 0 20px; padding:12px 16px; border-radius:8px; ' +
        (loai === 'success' ? 'background:#e8f6ec; color:#17663a;'
            : loai === 'error' ? 'background:#fdecea; color:#a12622;'
                : 'background:#fff6df; color:#7a5200;');
}

async function goiAPI(duongDan) {
    const res = await fetch(API_URL + duongDan);
    const kq = await res.json();
    if (!res.ok || !kq.success) throw new Error(kq.message || 'Không thể kết nối API.');
    return kq.data;
}

// ==========================================
// TẢI DANH SÁCH SẢN PHẨM
// ==========================================
async function taiSanPham() {
    const o = $('maSanPham');

    try {
        const ds = await goiAPI('/san-pham');
        o.replaceChildren(new Option('-- Chọn sản phẩm --', ''));

        ds.forEach(sp => {
            const gia = Number(sp.GiaBan) > 0 ? ' - ' + tien(sp.GiaBan) : '';
            o.add(new Option(sp.TenSanPham + gia, sp.MaSanPham));
        });

        gan('trangThaiDuLieu', `Đã tải ${ds.length} sản phẩm`);
    } catch (e) {
        thongBao('Không thể tải danh sách sản phẩm: ' + e.message, 'error');
    }
}

// ==========================================
// BIỂU ĐỒ
// ==========================================
function veBieuDo(d) {
    if (typeof Chart === 'undefined') return;
    if (bieuDoGia) bieuDoGia.destroy();

    const ls = d.lichSuGia;
    const trong = Array(ls.length - 1).fill(null);

    bieuDoGia = new Chart($('bieuDoGia'), {
        type: 'line',
        data: {
            labels: [...ls.map(x => x.thang), `+${d.soNgayDuBao} ngày`],
            datasets: [
                {
                    label: 'Giá lịch sử',
                    data: [...ls.map(x => x.gia), null],
                    borderColor: '#16a34a',
                    borderWidth: 3,
                    tension: 0.3,
                    pointRadius: 2
                },
                {
                    label: 'Giá dự báo',
                    data: [...trong, d.giaHienTai, d.giaDuBao],
                    borderColor: '#f59e0b',
                    borderWidth: 3,
                    borderDash: [7, 5],
                    pointRadius: 5
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: { callbacks: { label: c => `${c.dataset.label}: ${tien(c.parsed.y)}` } }
            },
            scales: { y: { ticks: { callback: v => Number(v).toLocaleString('vi-VN') } } }
        }
    });
}

// ==========================================
// BẢNG SO SÁNH PHƯƠNG PHÁP
// ==========================================
function veBangSoSanh(d) {
    const than = $('bangSoSanh');
    than.replaceChildren();

    d.soSanh.forEach((x, i) => {
        const dong = than.insertRow();
        if (x.ma === d.maPhuongPhap) dong.className = 'dang-dung';

        [
            x.ten + (i === 0 ? ' ⭐' : ''),
            tien(x.mae),
            tien(x.rmse),
            x.ma === d.maPhuongPhap ? 'Đang dùng' : ''
        ].forEach(chu => { dong.insertCell().textContent = chu; });
    });

    gan('ghiChuSoSanh',
        `⭐ Sai số thấp nhất. Thử dự báo trước 1 tháng cho ${d.soMocKiemTra} tháng gần nhất ` +
        'rồi so với giá thật. MAE và RMSE càng nhỏ càng tốt.');
}

// ==========================================
// XEM DỰ BÁO
// ==========================================
async function xemDuBao() {
    const ma = $('maSanPham').value;
    if (!ma) return thongBao('Vui lòng chọn sản phẩm nông sản.', 'warning');

    const nut = $('btnDuBao');
    nut.disabled = true;
    nut.textContent = 'Đang phân tích...';

    try {
        const d = await goiAPI(
            `/du-bao-gia/${ma}?ngay=${$('thoiGianDuBao').value}&phuongPhap=${$('phuongPhap').value}`
        );
        const dau = d.chenhLech > 0 ? '+' : '';

        gan('giaHienTai', tien(d.giaHienTai));
        gan('thangHienTai', `Giá tháng ${d.thangGanNhat}`);
        gan('giaDuBao', tien(d.giaDuBao));
        gan('ngayDuBao', `Sau ${d.soNgayDuBao} ngày kể từ tháng ${d.thangGanNhat}`);
        gan('mucThayDoi', dau + tien(d.chenhLech));
        gan('phanTramThayDoi', `${dau}${d.phanTramThayDoi.toLocaleString('vi-VN')}% so với giá hiện tại`);
        gan('xuHuong', d.xuHuong);
        gan('moTaXuHuong', `Dựa trên ${d.soMocDuLieu} tháng giá lịch sử`);

        gan('tieuDeGoiY', d.goiY.tieuDe);
        gan('noiDungGoiY', d.goiY.noiDung);
        gan('doTinCay', `Giá dự báo tính bằng: ${d.phuongPhap}` +
            (d.tuDong ? ' (tự động chọn). ' : '. ') +
            'Thời điểm bán tính bằng: Hồi quy + mùa vụ.');
        gan('giaCaoNhat', `${tien(d.giaThap)} – ${tien(d.giaCao)}`);
        gan('ngayCaoNhat', `${tien(d.mae)} / ${tien(d.rmse)}`);
        gan('thoiDiemBan', d.goiY.thangNenBan ? 'Tháng ' + d.goiY.thangNenBan : 'Chưa đủ dữ liệu');
        gan('nguonDuLieu', d.nguonDuLieu);

        veBangSoSanh(d);
        veBieuDo(d);

        thongBao(
            `Đã dự báo giá ${d.sanPham.TenSanPham}. ${d.canhBao}`,
            d.canhBao ? 'warning' : 'success'
        );
    } catch (e) {
        thongBao('Không thể dự báo giá: ' + e.message, 'error');
    } finally {
        nut.disabled = false;
        nut.textContent = '🔍 Xem dự báo';
    }
}

// Đưa thông báo lên ngay dưới ô chọn cho dễ thấy
document.querySelector('.filter-box').after($('thongBao'));

$('btnDuBao').addEventListener('click', xemDuBao);
taiSanPham();