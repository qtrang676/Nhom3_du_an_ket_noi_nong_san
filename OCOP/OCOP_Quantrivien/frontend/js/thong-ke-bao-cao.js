
const API_URL = "/api/statistics";

let revenueChart = null;
let currentStatistics = null;
let isLoadingStatistics = false;
let statisticsRefreshTimer = null;

const formatNumber = (value) => {
    return new Intl.NumberFormat("vi-VN").format(Number(value) || 0);
};

const formatCurrency = (value) => {
    return new Intl.NumberFormat("vi-VN", {
        style: "currency",
        currency: "VND",
        maximumFractionDigits: 0
    }).format(Number(value) || 0);
};

function showMessage(message, type = "error") {
    const element = document.getElementById("message");
    if (!element) return;

    element.textContent = message;
    element.className = "message " + type;
}

function clearMessage() {
    const element = document.getElementById("message");
    if (!element) return;

    element.textContent = "";
    element.className = "message";
}

function getToken() {
    return localStorage.getItem("ocopToken");
}

async function loadStatistics() {
    if (isLoadingStatistics) return;

    isLoadingStatistics = true;
    clearMessage();

    const token = getToken();

    if (!token) {
        showMessage("Bạn chưa đăng nhập. Vui lòng đăng nhập tài khoản Admin.");
        isLoadingStatistics = false;
        return;
    }

    try {
        const response = await fetch(`${API_URL}/overview`, {
            method: "GET",
            headers: {
                "Authorization": `Bearer ${token}`,
                "Content-Type": "application/json"
            },
            cache: "no-store"
        });

        const result = await response.json();

        if (!response.ok || result.success === false) {
            throw new Error(
                result.message || "Không thể tải dữ liệu thống kê."
            );
        }

        currentStatistics = result;

        displayOverview(result);
        displayTopProducts(result.topProducts || []);
        displayRevenueChart(result.monthly || []);

    } catch (error) {
        console.error("Lỗi tải thống kê:", error);
        showMessage("Không tải được dữ liệu: " + error.message);
    } finally {
        isLoadingStatistics = false;
    }
}

function setText(id, value) {
    const element = document.getElementById(id);
    if (element) {
        element.textContent = value;
    }
}

function displayOverview(data) {
    const overview = data.overview || {};
    const counts = data.counts || {};
    const products = data.topProducts || [];

    setText("totalProducts", formatNumber(counts.tongSanPham));
    setText("totalFacilities", formatNumber(counts.tongCoSo));
    setText("totalLots", formatNumber(counts.tongLo));

    setText("totalRevenue", formatCurrency(overview.tongDoanhThu));
    setText("totalSold", formatNumber(overview.soLuongDaBan));
    setText("totalOrders", formatNumber(overview.tongDonHang));
    setText("averagePrice", formatCurrency(overview.giaBanTrungBinh));

    setText(
        "bestProduct",
        products.length > 0
            ? products[0].TenSanPham
            : "Chưa có dữ liệu"
    );

    setText("sellingProducts", formatNumber(products.length));
}

function displayTopProducts(products) {
    const tbody = document.getElementById("topProductsBody");

    if (!tbody) return;

    if (!products.length) {
        tbody.innerHTML = `
            <tr>
                <td colspan="5" class="empty-cell">
                    Chưa có dữ liệu bán hàng.
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = products.map((product, index) => {
        const quantity = Number(product.soLuongBan) || 0;
        const revenue = Number(product.doanhThu) || 0;

        const average = Number(product.giaBanTrungBinh) ||
            (quantity > 0 ? revenue / quantity : 0);

        return `
            <tr>
                <td>${index + 1}</td>
                <td>${escapeHTML(product.TenSanPham || "Chưa có tên")}</td>
                <td>${formatNumber(quantity)}</td>
                <td>${formatCurrency(revenue)}</td>
                <td>${formatCurrency(average)}</td>
            </tr>
        `;
    }).join("");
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

function displayRevenueChart(monthlyData) {
    const canvas = document.getElementById("revenueChart");
    const empty = document.getElementById("chartEmpty");

    if (!canvas || !empty) return;

    if (revenueChart) {
        revenueChart.destroy();
        revenueChart = null;
    }

    if (!monthlyData.length) {
        canvas.style.display = "none";
        empty.hidden = false;
        return;
    }

    if (typeof Chart === "undefined") {
        showMessage("Không tìm thấy thư viện Chart.js.");
        return;
    }

    canvas.style.display = "block";
    empty.hidden = true;

    revenueChart = new Chart(canvas, {
        type: "bar",
        data: {
            labels: monthlyData.map(item => item.thang),
            datasets: [{
                label: "Doanh thu (VNĐ)",
                data: monthlyData.map(
                    item => Number(item.doanhThu) || 0
                ),
                backgroundColor: "#3973cb",
                borderRadius: 6,
                maxBarThickness: 45
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: true,
                    position: "bottom"
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            return formatCurrency(context.raw);
                        }
                    }
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        callback: value => formatNumber(value)
                    }
                }
            }
        }
    });
}

// ==========================================
// XUẤT CSV
// ==========================================

function exportCSV() {
    if (!currentStatistics) {
        showMessage("Chưa có dữ liệu để xuất. Hãy làm mới thống kê trước.");
        return;
    }

    const overview = currentStatistics.overview || {};
    const products = currentStatistics.topProducts || [];

    const rows = [
        ["BAO CAO THONG KE KINH DOANH OCOP"],
        ["Tong doanh thu", overview.tongDoanhThu || 0],
        ["So luong da ban", overview.soLuongDaBan || 0],
        ["Tong don hang", overview.tongDonHang || 0],
        ["Gia ban trung binh", overview.giaBanTrungBinh || 0],
        [],
        ["STT", "Ten san pham", "So luong ban", "Doanh thu", "Gia trung binh"]
    ];

    products.forEach((item, index) => {
        rows.push([
            index + 1,
            item.TenSanPham || "",
            item.soLuongBan || 0,
            item.doanhThu || 0,
            item.giaBanTrungBinh || 0
        ]);
    });

    const csvContent = "\uFEFF" + rows.map(row =>
        row.map(value =>
            `"${String(value ?? "").replace(/"/g, '""')}"`
        ).join(",")
    ).join("\r\n");

    const blob = new Blob([csvContent], {
        type: "text/csv;charset=utf-8;"
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "bao-cao-doanh-thu-ocop.csv";

    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);

    showMessage("Đã xuất báo cáo CSV thành công.", "success");
}

// ==========================================
// TỰ ĐỘNG CẬP NHẬT THỐNG KÊ
// ==========================================

function startStatisticsAutoRefresh() {
    if (statisticsRefreshTimer) {
        clearInterval(statisticsRefreshTimer);
    }

    // Cứ 10 giây tải lại dữ liệu một lần
    statisticsRefreshTimer = setInterval(function() {
        // Không tải khi người dùng đang chuyển sang tab khác
        if (document.visibilityState === "visible") {
            loadStatistics();
        }
    }, 10000);
}

// ==========================================
// GẮN SỰ KIỆN
// ==========================================

document.addEventListener("DOMContentLoaded", function() {
    const refreshBtn = document.getElementById("refreshBtn");
    const csvBtn = document.getElementById("csvBtn");
    const printBtn = document.getElementById("printBtn");

    if (refreshBtn) {
        refreshBtn.addEventListener("click", loadStatistics);
    }

    if (csvBtn) {
        csvBtn.addEventListener("click", exportCSV);
    }

    if (printBtn) {
        printBtn.addEventListener("click", function() {
            window.print();
        });
    }

    // Tải dữ liệu lần đầu
    loadStatistics();

    // Bật tự động cập nhật
    startStatisticsAutoRefresh();
});

// Khi quay lại tab, tải dữ liệu mới ngay
document.addEventListener("visibilitychange", function() {
    if (document.visibilityState === "visible") {
        loadStatistics();
    }
});
