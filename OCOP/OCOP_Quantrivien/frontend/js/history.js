const API_BASE = 'http://localhost:3000';
const ORDER_API = API_BASE + '/api/orders';
const REVIEW_API = API_BASE + '/api/reviews';

let historyOrders = [];
let reviewingOrder = null;

const STATUS = {
    cho_xac_nhan:   ['Chờ xác nhận',   '#fff3cd', '#856404'],
    da_xac_nhan:    ['Đã xác nhận',    '#cce5ff', '#004085'],
    dang_giao_hang: ['Đang giao hàng', '#d1ecf1', '#0c5460'],
    hoan_thanh:     ['Hoàn thành',     '#d4edda', '#155724'],
    da_huy:         ['Đã hủy',         '#f8d7da', '#721c24'],
    da_thanh_toan:  ['Đã thanh toán',  '#e2e3e5', '#383d41']
};

const STAR_TEXT = ['', 'Rất tệ', 'Tệ', 'Bình thường', 'Tốt', 'Rất tốt'];

// ================= TIỆN ÍCH =================

function getCurrentUser() {
    try {
        return JSON.parse(localStorage.getItem('ocopUser') || localStorage.getItem('user') || 'null');
    } catch (e) {
        return null;
    }
}

function getUserId(user) {
    if (!user) return null;
    return user.id ?? user.MaNguoiDung ?? user.maNguoiDung ?? null;
}

function authHeaders(extra = {}) {
    const token = localStorage.getItem('ocopToken') || localStorage.getItem('token');
    return token ? { ...extra, 'Authorization': 'Bearer ' + token } : { ...extra };
}

function escapeHTML(value) {
    return String(value ?? '').replace(/[&<>"']/g, c => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[c]);
}

function money(value) {
    return Number(value || 0).toLocaleString('vi-VN') + ' đ';
}

function statusBadge(status) {
    const [text, bg, color] = STATUS[status] || [status || 'Không xác định', '#eee', '#333'];
    return `<span class="order-status" style="background:${bg};color:${color};">${escapeHTML(text)}</span>`;
}

// ================= TẢI LỊCH SỬ =================

async function loadHistory() {
    const container = document.getElementById('history-list');
    const userId = getUserId(getCurrentUser());

    if (!userId) {
        container.innerHTML = `<p style="text-align:center;">
            Vui lòng <a href="login.html">đăng nhập</a> để xem lịch sử mua hàng.</p>`;
        return;
    }

    container.innerHTML = '<p style="text-align:center;">Đang tải đơn hàng...</p>';

    try {
        const response = await fetch(`${ORDER_API}/history/${encodeURIComponent(userId)}`, {
            headers: authHeaders()
        });

        const result = await response.json();

        if (!response.ok) throw new Error(result.message || 'Không thể tải lịch sử đơn hàng.');

        historyOrders = Array.isArray(result.data) ? result.data : [];
        renderHistory();

    } catch (error) {
        console.error('Lỗi tải lịch sử:', error);
        container.innerHTML = `
            <p style="color:#dc3545;text-align:center;">${escapeHTML(error.message)}</p>
            <div style="text-align:center;">
                <button class="btn btn-received" onclick="loadHistory()">Thử tải lại</button>
            </div>`;
    }
}

// ================= HIỂN THỊ ĐƠN =================

function renderHistory() {
    const container = document.getElementById('history-list');

    if (historyOrders.length === 0) {
        container.innerHTML = `<p style="text-align:center;color:#777;">
            Bạn chưa có đơn hàng nào. <a href="products.html">Mua sắm ngay</a></p>`;
        return;
    }

    container.innerHTML = historyOrders.map(order => {
        const id = Number(order.MaDonHang);
        const details = Array.isArray(order.ChiTiet) ? order.ChiTiet : [];
        const date = order.NgayDat ? new Date(order.NgayDat).toLocaleString('vi-VN') : 'Chưa cập nhật';

        const itemsHTML = details.length
            ? details.map(item => `
                <div class="order-item">
                    ${item.HinhAnh ? `<img src="${escapeHTML(item.HinhAnh)}" alt="${escapeHTML(item.TenSanPham)}">` : ''}
                    <div style="flex:1;">
                        <div style="font-weight:bold;">
                            <a href="product-detail.html?id=${Number(item.MaSanPham)}"
                               style="color:#333;text-decoration:none;">
                                ${escapeHTML(item.TenSanPham || 'Sản phẩm')}
                            </a>
                        </div>
                        <div style="font-size:13px;color:#777;">
                            Số lượng: ${Number(item.SoLuong || 0).toLocaleString('vi-VN')} × ${money(item.DonGia)}
                        </div>
                    </div>
                    <div style="font-weight:bold;color:#c62828;white-space:nowrap;">
                        ${money(item.ThanhTien ?? Number(item.SoLuong) * Number(item.DonGia))}
                    </div>
                </div>`).join('')
            : '<p>Không có thông tin chi tiết sản phẩm.</p>';

        return `
            <div class="order-card">
                <div class="order-header">
                    <div>
                        <strong style="font-size:17px;">Đơn hàng #${id}</strong>
                        <div style="font-size:13px;color:#777;margin-top:4px;">Ngày đặt: ${escapeHTML(date)}</div>
                        <div style="font-size:13px;color:#777;">Cơ sở: ${escapeHTML(order.TenCoSo || 'Chưa cập nhật')}</div>
                    </div>
                    <div>${statusBadge(order.TrangThai)}</div>
                </div>
                ${itemsHTML}
                <div class="order-total">Tổng tiền: ${money(order.TongTien)}</div>
                <div class="order-actions">${actionButtons(order)}</div>
            </div>`;
    }).join('');
}

function actionButtons(order) {
    const id = Number(order.MaDonHang);

    switch (order.TrangThai) {
        case 'cho_xac_nhan':
            return `<span style="color:#856404;">Đang chờ Nông dân/HTX xác nhận</span>
                <button class="btn btn-cancel" onclick="cancelOrder(${id}, this)">Hủy đơn</button>`;

        case 'da_xac_nhan':
            return `<span style="color:#004085;">Nông dân/HTX đã xác nhận, đang chuẩn bị hàng</span>`;

        case 'dang_giao_hang':
            return `<span style="color:#0c5460;">Hàng đang được giao đến bạn</span>
                <button class="btn btn-received" onclick="confirmReceived(${id}, this)">✔ Đã nhận được hàng</button>`;

        case 'hoan_thanh':
            return Number(order.DaDanhGia) > 0
                ? `<span class="done-text">✔ Bạn đã đánh giá đơn hàng này</span>`
                : `<button class="btn btn-review" onclick="openReview(${id})">★ Đánh giá sản phẩm & Nông dân</button>`;

        case 'da_huy':
            return `<span style="color:#dc3545;">Đơn hàng đã bị hủy</span>`;

        default:
            return '';
    }
}

// ================= HỦY ĐƠN / ĐÃ NHẬN HÀNG =================

async function callOrderAction(url, button, successText) {
    if (button) button.disabled = true;

    try {
        const response = await fetch(url, {
            method: 'PUT',
            headers: authHeaders({ 'Content-Type': 'application/json' })
        });

        const result = await response.json().catch(() => ({}));

        if (!response.ok) throw new Error(result.message || 'Thao tác thất bại.');

        alert(result.message || successText);
        await loadHistory();
        return true;

    } catch (error) {
        console.error(error);
        alert(error.message || 'Thao tác thất bại.');
        if (button) button.disabled = false;
        return false;
    }
}

function cancelOrder(id, button) {
    if (!confirm(`Bạn có chắc chắn muốn hủy đơn hàng #${id}?`)) return;
    callOrderAction(`${ORDER_API}/${id}/cancel`, button, 'Đã hủy đơn hàng.');
}

async function confirmReceived(id, button) {
    if (!confirm(`Bạn xác nhận đã nhận được đầy đủ hàng của đơn #${id}?`)) return;

    const ok = await callOrderAction(`${ORDER_API}/${id}/received`, button, 'Đã xác nhận nhận hàng.');

    if (ok && confirm('Cảm ơn bạn! Bạn có muốn đánh giá sản phẩm và Nông dân/HTX ngay bây giờ không?')) {
        openReview(id);
    }
}

// ================= HỘP ĐÁNH GIÁ =================

function starInput(key) {
    return `
        <div class="star-input" data-key="${key}" data-value="0">
            ${[1, 2, 3, 4, 5].map(n => `<span data-star="${n}">★</span>`).join('')}
            <span class="star-label">Chưa chọn</span>
        </div>`;
}

function openReview(orderId) {
    const order = historyOrders.find(o => Number(o.MaDonHang) === Number(orderId));

    if (!order) {
        alert('Không tìm thấy đơn hàng.');
        return;
    }

    reviewingOrder = order;

    const details = Array.isArray(order.ChiTiet) ? order.ChiTiet : [];
    const products = [...new Map(details.map(item => [Number(item.MaSanPham), item])).values()];

    document.getElementById('review-box').innerHTML = `
        <h3>Đánh giá đơn hàng #${Number(order.MaDonHang)}</h3>

        ${products.map(item => `
            <div class="review-block">
                <div class="review-block-title">🛒 ${escapeHTML(item.TenSanPham || 'Sản phẩm')}</div>
                ${starInput('sp_' + Number(item.MaSanPham))}
                <textarea data-comment="sp_${Number(item.MaSanPham)}" maxlength="1000"
                    placeholder="Chất lượng sản phẩm có đúng mô tả không? (không bắt buộc)"></textarea>
            </div>`).join('')}

        <div class="review-block" style="background:#f1f8e9;">
            <div class="review-block-title">👨‍🌾 Nông dân/HTX: ${escapeHTML(order.TenCoSo || 'Cơ sở sản xuất')}</div>
            ${starInput('coso')}
            <textarea data-comment="coso" maxlength="1000"
                placeholder="Thái độ phục vụ, đóng gói, giao hàng... (không bắt buộc)"></textarea>
        </div>

        <div class="order-actions">
            <button class="btn btn-gray" onclick="closeReview()">Để sau</button>
            <button class="btn btn-received" id="btn-submit-review" onclick="submitReview()">Gửi đánh giá</button>
        </div>`;

    document.getElementById('review-overlay').classList.add('show');
}

function closeReview() {
    document.getElementById('review-overlay').classList.remove('show');
    reviewingOrder = null;
}

document.addEventListener('click', function (event) {
    const star = event.target.closest('.star-input [data-star]');

    if (star) {
        const box = star.parentElement;
        const value = Number(star.dataset.star);

        box.dataset.value = value;
        box.querySelectorAll('[data-star]').forEach(s => {
            s.classList.toggle('on', Number(s.dataset.star) <= value);
        });

        const label = box.querySelector('.star-label');
        if (label) label.textContent = STAR_TEXT[value];
        return;
    }

    if (event.target.id === 'review-overlay') closeReview();
});

function getStar(key) {
    const box = document.querySelector(`.star-input[data-key="${key}"]`);
    return box ? Number(box.dataset.value) : 0;
}

function getComment(key) {
    const input = document.querySelector(`[data-comment="${key}"]`);
    return input ? input.value.trim() : '';
}

async function submitReview() {
    if (!reviewingOrder) return;

    const details = Array.isArray(reviewingOrder.ChiTiet) ? reviewingOrder.ChiTiet : [];
    const productIds = [...new Set(details.map(item => Number(item.MaSanPham)))];

    const SanPham = productIds.map(id => ({
        MaSanPham: id,
        SoSao: getStar('sp_' + id),
        NoiDung: getComment('sp_' + id)
    }));

    if (SanPham.some(item => item.SoSao < 1)) {
        alert('Vui lòng chấm sao cho tất cả sản phẩm.');
        return;
    }

    const CoSo = { SoSao: getStar('coso'), NoiDung: getComment('coso') };

    if (CoSo.SoSao < 1) {
        alert('Vui lòng chấm sao cho Nông dân/HTX.');
        return;
    }

    const button = document.getElementById('btn-submit-review');
    if (button) button.disabled = true;

    try {
        const response = await fetch(REVIEW_API, {
            method: 'POST',
            headers: authHeaders({ 'Content-Type': 'application/json' }),
            body: JSON.stringify({ MaDonHang: Number(reviewingOrder.MaDonHang), SanPham, CoSo })
        });

        const result = await response.json().catch(() => ({}));

        if (!response.ok) throw new Error(result.message || 'Gửi đánh giá thất bại.');

        alert(result.message || 'Cảm ơn bạn đã đánh giá!');
        closeReview();
        await loadHistory();

    } catch (error) {
        console.error('Lỗi gửi đánh giá:', error);
        alert(error.message || 'Gửi đánh giá thất bại.');
        if (button) button.disabled = false;
    }
}

document.addEventListener('DOMContentLoaded', loadHistory);