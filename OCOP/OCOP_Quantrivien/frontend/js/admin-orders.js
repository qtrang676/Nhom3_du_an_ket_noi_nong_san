
const ORDERS_API = "http://localhost:3000/api/orders";
const STATISTICS_API = "http://localhost:3000/api/admin-business/overview";

const formatCurrency = (value) => {
    return new Intl.NumberFormat("vi-VN", {
        style: "currency",
        currency: "VND",
        maximumFractionDigits: 0
    }).format(Number(value) || 0);
};

const formatNumber = (value) => {
    return new Intl.NumberFormat("vi-VN").format(Number(value) || 0);
};

function getToken() {
    return localStorage.getItem("ocopToken");
}

function showMessage(message, type = "error") {
    const element = document.getElementById("message");
    element.textContent = message;
    element.className = "message " + type;
}

function getStatusName(status) {
    const names = {
        cho_xac_nhan: "Chờ xác nhận",
        da_xac_nhan: "Đã xác nhận",
        da_thanh_toan: "Đã thanh toán",
        hoan_thanh: "Hoàn thành",
        da_huy: "Đã hủy"
    };

    return names[status] || status;
}

async function requestAPI(url, options = {}) {
    const token = getToken();

    if (!token) {
        throw new Error("Bạn chưa đăng nhập.");
    }

    const response = await fetch(url, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            "Authorization": "Bearer " + token,
            ...(options.headers || {})
        }
    });

    const result = await response.json();

    if (!response.ok || result.success === false) {
        throw new Error(
            result.message || "Không thể thực hiện yêu cầu."
        );
    }

    return result;
}

async function loadOrders() {
    const container = document.getElementById("ordersContainer");
    const filter = document.getElementById("statusFilter").value;

    container.innerHTML = '<p class="loading">Đang tải đơn hàng...</p>';

    try {
        const url = filter
            ? `${ORDERS_API}/admin?trangThai=${encodeURIComponent(filter)}`
            : `${ORDERS_API}/admin`;

        const result = await requestAPI(url);
        const orders = result.data || [];

        displayOrders(orders);
        <p>Người mua: ${escapeHTML(order.HoTen || "Không rõ")} – ${escapeHTML(order.SoDienThoai || "")}</p>

    } catch (error) {
        console.error(error);
        container.innerHTML = `
            <p class="empty">${escapeHTML(error.message)}</p>
        `;
        showMessage(error.message);
    }
}

function displayOrders(orders) {
    const container = document.getElementById("ordersContainer");

    if (!orders.length) {
        container.innerHTML = `
            <p class="empty">Chưa có đơn hàng phù hợp.</p>
        `;
        return;
    }

    container.innerHTML = orders.map(order => {
        const details = (order.ChiTiet || []).map(item => `
            <div class="order-item">
                <span>
                    ${escapeHTML(item.TenSanPham || "Sản phẩm")}
                    × ${formatNumber(item.SoLuong)}
                </span>
                <strong>${formatCurrency(item.ThanhTien)}</strong>
            </div>
        `).join("");

        return `
            <article class="order-card">
                <div class="order-header">
                    <div>
                        <h3>Đơn hàng #${order.MaDonHang}</h3>
                        <p>Người mua: ${escapeHTML(order.TenNguoiMua || order.TenDangNhap || "Không rõ")}</p>
                        <p>Cơ sở: ${escapeHTML(order.TenCoSo || "Không rõ")}</p>
                        <p>Ngày đặt: ${escapeHTML(order.NgayDat || "")}</p>
                        <p>Ghi chú: ${escapeHTML(order.GhiChu || "Không có")}</p>
                    </div>

                    <span class="status ${escapeHTML(order.TrangThai)}">
                        ${getStatusName(order.TrangThai)}
                    </span>
                </div>

                <div class="order-items">
                    ${details || '<p>Không có chi tiết sản phẩm.</p>'}
                </div>

                <div class="order-total">
                    <span>
                        Tổng số lượng: ${formatNumber(order.TongSoLuong)}
                    </span>
                    <strong>${formatCurrency(order.TongTien)}</strong>
                </div>

                <div class="order-actions">
                    ${renderActions(order)}
                </div>
            </article>
        `;
    }).join("");

    container.querySelectorAll("[data-action]").forEach(button => {
        button.addEventListener("click", async function() {
            const id = this.dataset.id;
            const status = this.dataset.action;
            await updateOrderStatus(id, status, this);
        });
    });
}

function renderActions(order) {
    if (order.TrangThai === "cho_xac_nhan") {
        return `
            <button
                class="btn-confirm"
                data-id="${order.MaDonHang}"
                data-action="da_xac_nhan">
                Xác nhận đơn
            </button>
        `;
    }

    if (order.TrangThai === "da_xac_nhan") {
        return `
            <button
                class="btn-paid"
                data-id="${order.MaDonHang}"
                data-action="da_thanh_toan">
                Xác nhận đã thanh toán
            </button>
        `;
    }

    if (order.TrangThai === "da_thanh_toan") {
        return `
            <button
                class="btn-complete"
                data-id="${order.MaDonHang}"
                data-action="hoan_thanh">
                Xác nhận hoàn thành
            </button>
        `;
    }

    return '<span>Không có thao tác</span>';
}

async function updateOrderStatus(id, status, button) {
    const confirmText = {
        da_xac_nhan: "Bạn xác nhận tiếp nhận đơn hàng này?",
        da_thanh_toan: "Bạn xác nhận đơn hàng đã thanh toán?",
        hoan_thanh: "Bạn xác nhận đơn hàng đã hoàn thành?"
    };

    if (!window.confirm(confirmText[status] || "Bạn có chắc chắn?")) {
        return;
    }

    button.disabled = true;

    try {
        const result = await requestAPI(`${ORDERS_API}/${id}/status`, {
            method: "PUT",
            body: JSON.stringify({
                TrangThai: status
            })
        });

        showMessage(result.message, "success");

        // Tải lại đơn hàng và doanh thu sau khi cập nhật
        await loadOrders();

    } catch (error) {
        showMessage(error.message);
        button.disabled = false;
    }
}

async function loadRevenueSummary() {
    try {
        const result = await requestAPI(STATISTICS_API);
        const overview = result.overview || {};

        document.getElementById("totalOrders").textContent =
            formatNumber(overview.tongDonHang);

        document.getElementById("waitingOrders").textContent =
            formatNumber(overview.donChoXacNhan);

        document.getElementById("paidOrders").textContent =
            formatNumber(overview.donDaThanhToan);

        document.getElementById("completedOrders").textContent =
            formatNumber(overview.donHoanThanh);

        document.getElementById("totalRevenue").textContent =
            formatCurrency(overview.tongDoanhThu);

    } catch (error) {
        console.error("Không tải được tổng quan:", error);
    }
}

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}

document.addEventListener("DOMContentLoaded", function() {
    document.getElementById("refreshBtn")
        .addEventListener("click", loadOrders);

    document.getElementById("statusFilter")
        .addEventListener("change", loadOrders);

    loadOrders();
});
