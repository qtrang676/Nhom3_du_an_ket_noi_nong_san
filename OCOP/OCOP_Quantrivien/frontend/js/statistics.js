
/* =====================================================
   OCOP - THỐNG KÊ VÀ BÁO CÁO
   File: frontend/js/statistics.js
   ===================================================== */

const API_BASE = "http://localhost:3000";
const API_URL = API_BASE + "/api/statistics/overview";

let monthlyChart = null;
let qualityChart = null;
let statisticsData = null;

/* =====================================================
   1. HÀM HỖ TRỢ
   ===================================================== */

function getToken() {
    return localStorage.getItem("ocopToken") ||
           localStorage.getItem("token") ||
           "";
}

function getElement(id) {
    return document.getElementById(id);
}

function setText(id, value) {
    const element = getElement(id);

    if (element) {
        element.textContent = value;
    }
}

function formatMoney(value) {
    return Number(value || 0).toLocaleString("vi-VN") + " đ";
}

function formatNumber(value) {
    return Number(value || 0).toLocaleString("vi-VN");
}

function escapeHTML(value) {
    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

function getValue(object, keys, defaultValue = 0) {
    if (!object) return defaultValue;

    for (const key of keys) {
        if (object[key] !== undefined && object[key] !== null) {
            return object[key];
        }
    }

    return defaultValue;
}

function getArray(object, keys) {
    for (const key of keys) {
        if (Array.isArray(object?.[key])) {
            return object[key];
        }
    }

    return [];
}

function formatDate(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function showNotice(message, isError = false) {
    const notice = getElement("notice");

    if (!notice) return;

    notice.textContent = message;
    notice.style.color = isError ? "#dc2626" : "#15803d";
}

/* =====================================================
   2. KHỞI TẠO BỘ LỌC NGÀY
   ===================================================== */

function initializeDates() {
    const today = new Date();

    const fromDate = getElement("fromDate");
    const toDate = getElement("toDate");

    if (!fromDate || !toDate) return;

    // Mặc định xem toàn bộ năm hiện tại
    fromDate.value = `${today.getFullYear()}-01-01`;
    toDate.value = `${today.getFullYear()}-12-31`;
}

function getDateRange() {
    const today = new Date();
    const year = today.getFullYear();

    return {
        from: getElement("fromDate")?.value || `${year}-01-01`,
        to: getElement("toDate")?.value || `${year}-12-31`
    };
}

/* =====================================================
   3. TẢI DỮ LIỆU THỐNG KÊ
   ===================================================== */

async function loadStatistics() {
    const token = getToken();

    if (!token) {
        showNotice("Bạn chưa đăng nhập hoặc phiên đăng nhập đã hết hạn.", true);
        return;
    }

    const range = getDateRange();

    if (range.from > range.to) {
        showNotice("Ngày bắt đầu không được lớn hơn ngày kết thúc.", true);
        return;
    }

    try {
        showNotice("Đang tải dữ liệu...");

        const url = new URL(API_URL);

        url.searchParams.set("from", range.from);
        url.searchParams.set("to", range.to);

        const response = await fetch(url.toString(), {
            method: "GET",
            headers: {
                "Authorization": "Bearer " + token,
                "Content-Type": "application/json"
            }
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(
                result.message ||
                result.error ||
                "Không thể tải dữ liệu thống kê."
            );
        }

        if (result.success === false) {
            throw new Error(result.message || "Lỗi thống kê.");
        }

        statisticsData = result;

        // Hiển thị dữ liệu
        renderOverview(result);
        renderCounts(result);

        renderMonthly(
            getArray(result, ["monthly", "monthlyRevenue", "doanhThuTheoThang"])
        );

        renderQuality(
            getArray(result, ["quality", "qualityStats", "kiemDinh"])
        );

        renderTopProducts(
            getArray(result, ["topProducts", "top_products", "sanPhamBanChay"])
        );

        renderFacilities(
            getArray(result, ["facilities", "facilityStats", "coSo"])
        );

        renderProduction(
            getArray(result, ["production", "productionStats", "sanLuongSanXuat"])
        );

        renderHistory(
            getArray(result, ["productionHistory", "history", "lichSuSanXuat"])
        );

        setText(
            "updatedAt",
            "Cập nhật lúc: " + new Date().toLocaleTimeString("vi-VN")
        );

        setText(
            "rangeText",
            "Thời gian: " + range.from + " đến " + range.to
        );

        showNotice("Tải dữ liệu thành công.");

        console.log("DỮ LIỆU THỐNG KÊ:", result);

    } catch (error) {
        console.error("LỖI THỐNG KÊ:", error);
        showNotice("Lỗi tải thống kê: " + error.message, true);
    }
}

/* =====================================================
   4. TỔNG QUAN KINH DOANH
   ===================================================== */

function renderOverview(data) {
    const overview = data.overview || data.summary || data;

    const revenue = getValue(overview, [
        "tongDoanhThu",
        "doanhThu",
        "totalRevenue",
        "revenue"
    ]);

    const quantity = getValue(overview, [
        "soLuongDaBan",
        "soLuongBan",
        "tongSoLuong",
        "totalQuantity",
        "quantity"
    ]);

    const average = getValue(overview, [
        "giaBanTrungBinh",
        "giaTrungBinh",
        "averagePrice",
        "average"
    ]);

    const orders = getValue(overview, [
        "tongDonHang",
        "soDonHang",
        "totalOrders",
        "orders"
    ]);

    setText("revenue", formatMoney(revenue));
    setText("quantity", formatNumber(quantity));
    setText("average", formatMoney(average));
    setText("orders", formatNumber(orders));
}

/* =====================================================
   5. THỐNG KÊ HỆ THỐNG
   ===================================================== */

function renderCounts(data) {
    const counts = data.counts || data;

    setText("countFacilities", formatNumber(
        getValue(counts, ["tongCoSo", "totalFacilities"])
    ));

    setText("countProducts", formatNumber(
        getValue(counts, ["tongSanPham", "totalProducts"])
    ));

    setText("countLots", formatNumber(
        getValue(counts, ["tongLo", "totalLots"])
    ));

    setText("countInspections", formatNumber(
        getValue(counts, ["tongKiemDinh", "totalInspections"])
    ));

    setText("countStages", formatNumber(
        getValue(counts, ["tongBuocSanXuat", "totalProductionSteps"])
    ));
}

/* =====================================================
   6. BIỂU ĐỒ DOANH THU - LUÔN HIỆN ĐỦ T1 ĐẾN T12
   ===================================================== */

function renderMonthly(monthlyData) {
    const canvas = getElement("monthlyChart");
    const empty = getElement("monthlyEmpty");

    if (!canvas) {
        console.error("Không tìm thấy monthlyChart.");
        return;
    }

    if (typeof Chart === "undefined") {
        console.error("Chart.js chưa được tải.");
        return;
    }

    // 12 nhãn cố định
    const labels = [
        "T1", "T2", "T3", "T4",
        "T5", "T6", "T7", "T8",
        "T9", "T10", "T11", "T12"
    ];

    // 12 giá trị mặc định bằng 0
    const revenues = new Array(12).fill(0);

    // Lấy doanh thu thật từ backend
    if (Array.isArray(monthlyData)) {
        monthlyData.forEach(item => {
            const monthText = String(
                getValue(item, ["thang", "month", "thangNam"], "")
            );

            let month = 0;

            // Dạng YYYY-MM hoặc YYYY-M
            if (/^\d{4}-\d{1,2}$/.test(monthText)) {
                month = Number(monthText.split("-")[1]);
            }

            // Dạng YYYY-MM-DD
            else if (/^\d{4}-\d{1,2}-\d{1,2}$/.test(monthText)) {
                month = Number(monthText.split("-")[1]);
            }

            // Dạng 1, 2, 3...12
            else if (/^\d{1,2}$/.test(monthText)) {
                month = Number(monthText);
            }

            if (month >= 1 && month <= 12) {
                revenues[month - 1] = Number(
                    getValue(item, ["doanhThu", "revenue", "totalRevenue"], 0)
                );
            }
        });
    }

    // Xóa biểu đồ cũ
    if (monthlyChart) {
        monthlyChart.destroy();
    }

    // Vẽ biểu đồ mới
    monthlyChart = new Chart(canvas, {
        type: "line",

        data: {
            labels: labels,

            datasets: [{
                label: "Doanh thu",
                data: revenues,

                borderColor: "#16a34a",
                backgroundColor: "rgba(22, 163, 74, 0.12)",

                borderWidth: 3,
                fill: true,
                tension: 0.35,

                pointRadius: 5,
                pointHoverRadius: 7,
                pointBackgroundColor: "#16a34a"
            }]
        },

        options: {
            responsive: true,
            maintainAspectRatio: false,

            interaction: {
                intersect: false,
                mode: "index"
            },

            plugins: {
                legend: {
                    display: true,
                    position: "top"
                },

                tooltip: {
                    callbacks: {
                        label: function(context) {
                            return "Doanh thu: " +
                                formatMoney(context.raw);
                        }
                    }
                }
            },

            scales: {
                x: {
                    type: "category",

                    offset: true,

                    ticks: {
                        autoSkip: false,
                        minRotation: 0,
                        maxRotation: 0
                    }
                },

                y: {
                    beginAtZero: true,

                    ticks: {
                        callback: function(value) {
                            return Number(value).toLocaleString("vi-VN") + " đ";
                        }
                    }
                }
            }
        }
    });

    if (empty) {
        empty.hidden = revenues.every(value => value === 0);
    }

    console.log("BIỂU ĐỒ DOANH THU T1-T12:", revenues);
}

/* =====================================================
   7. BIỂU ĐỒ KIỂM ĐỊNH
   ===================================================== */

function renderQuality(qualityData) {
    const canvas = getElement("qualityChart");
    const empty = getElement("qualityEmpty");

    if (!canvas || typeof Chart === "undefined") return;

    if (qualityChart) {
        qualityChart.destroy();
    }

    if (!qualityData.length) {
        if (empty) empty.hidden = false;
        return;
    }

    const labels = qualityData.map(item =>
        String(getValue(item, [
            "trangThai", "tenTrangThai", "status", "label"
        ], "Khác"))
    );

    const values = qualityData.map(item =>
        Number(getValue(item, [
            "soLuong", "tongSo", "count", "total"
        ], 0))
    );

    if (empty) {
        empty.hidden = values.every(value => value === 0);
    }

    qualityChart = new Chart(canvas, {
        type: "doughnut",

        data: {
            labels: labels,

            datasets: [{
                data: values,

                backgroundColor: [
                    "#16a34a",
                    "#3b82f6",
                    "#f59e0b",
                    "#ef4444",
                    "#8b5cf6",
                    "#64748b"
                ],

                borderWidth: 2
            }]
        },

        options: {
            responsive: true,
            maintainAspectRatio: false,

            plugins: {
                legend: {
                    position: "bottom"
                }
            }
        }
    });
}

/* =====================================================
   8. SẢN PHẨM BÁN CHẠY
   ===================================================== */

function renderTopProducts(products) {
    const tbody = getElement("topProductRows");

    if (!tbody) return;

    if (!products.length) {
        tbody.innerHTML = `
            <tr>
                <td colspan="5" class="empty">
                    Chưa có dữ liệu bán hàng.
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = products.map((item, index) => {
        const name = getValue(item, [
            "TenSanPham", "tenSanPham", "ten_san_pham"
        ], "Chưa có tên");

        const facility = getValue(item, [
            "TenCoSo", "tenCoSo", "coSo"
        ], "—");

        const quantity = getValue(item, [
            "soLuongBan", "SoLuong", "soLuong", "quantity"
        ], 0);

        const revenue = getValue(item, [
            "doanhThu", "ThanhTien", "revenue"
        ], 0);

        return `
            <tr>
                <td>${index + 1}</td>
                <td>${escapeHTML(name)}</td>
                <td>${escapeHTML(facility)}</td>
                <td>${formatNumber(quantity)}</td>
                <td>${formatMoney(revenue)}</td>
            </tr>
        `;
    }).join("");
}

/* =====================================================
   9. HIỆU QUẢ THEO CƠ SỞ
   ===================================================== */

function renderFacilities(facilities) {
    const tbody = getElement("facilityRows");

    if (!tbody) return;

    if (!facilities.length) {
        tbody.innerHTML = `
            <tr>
                <td colspan="3" class="empty">
                    Chưa có dữ liệu cơ sở.
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = facilities.map(item => {
        const name = getValue(item, [
            "TenCoSo", "tenCoSo", "ten_co_so", "name"
        ], "Chưa có tên");

        const quantity = getValue(item, [
            "soLuongBan", "tongSoLuong", "quantity"
        ], 0);

        const revenue = getValue(item, [
            "doanhThu", "tongDoanhThu", "revenue"
        ], 0);

        return `
            <tr>
                <td>${escapeHTML(name)}</td>
                <td>${formatNumber(quantity)}</td>
                <td>${formatMoney(revenue)}</td>
            </tr>
        `;
    }).join("");
}

/* =====================================================
   10. SẢN LƯỢNG SẢN XUẤT
   ===================================================== */

function renderProduction(production) {
    const tbody = getElement("productionRows");

    if (!tbody) return;

    if (!production.length) {
        tbody.innerHTML = `
            <tr>
                <td colspan="5" class="empty">
                    Chưa có dữ liệu sản xuất.
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = production.map(item => {
        const month = getValue(item, [
            "thang", "Thang", "ngaySanXuat"
        ], "—");

        const facility = getValue(item, [
            "TenCoSo", "tenCoSo", "coSo"
        ], "—");

        const region = getValue(item, [
            "TenVung", "tenVung", "vungNguyenLieu"
        ], "—");

        const lots = getValue(item, [
            "soLo", "tongSoLo", "countLots"
        ], 0);

        const quantity = getValue(item, [
            "sanLuong", "SoLuong", "soLuong", "quantity"
        ], 0);

        return `
            <tr>
                <td>${escapeHTML(month)}</td>
                <td>${escapeHTML(facility)}</td>
                <td>${escapeHTML(region)}</td>
                <td>${formatNumber(lots)}</td>
                <td>${formatNumber(quantity)}</td>
            </tr>
        `;
    }).join("");
}

/* =====================================================
   11. LỊCH SỬ SẢN XUẤT
   ===================================================== */

function renderHistory(history) {
    const tbody = getElement("historyRows");

    if (!tbody) return;

    if (!history.length) {
        tbody.innerHTML = `
            <tr>
                <td colspan="6" class="empty">
                    Chưa có lịch sử sản xuất.
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = history.map(item => {
        const date = getValue(item, [
            "NgayThucHien", "ngayThucHien", "NgaySanXuat", "ngay"
        ], "—");

        const product = getValue(item, [
            "TenSanPham", "tenSanPham", "sanPham"
        ], "—");

        const lot = getValue(item, [
            "MaLo", "maLo", "ma_lo"
        ], "—");

        const facility = getValue(item, [
            "TenCoSo", "tenCoSo", "coSo"
        ], "—");

        const stage = getValue(item, [
            "GiaiDoan", "giaiDoan", "NoiDung", "noiDung"
        ], "—");

        const location = getValue(item, [
            "DiaDiem", "diaDiem", "diaDiemThucHien"
        ], "—");

        return `
            <tr>
                <td>${escapeHTML(date)}</td>
                <td>${escapeHTML(product)}</td>
                <td>${escapeHTML(lot)}</td>
                <td>${escapeHTML(facility)}</td>
                <td>${escapeHTML(stage)}</td>
                <td>${escapeHTML(location)}</td>
            </tr>
        `;
    }).join("");
}

/* =====================================================
   12. XUẤT EXCEL
   ===================================================== */

function exportExcel() {
    if (!statisticsData) {
        showNotice("Chưa có dữ liệu để xuất Excel.", true);
        return;
    }

    if (typeof XLSX === "undefined") {
        showNotice("Thư viện Excel chưa được tải.", true);
        return;
    }

    const workbook = XLSX.utils.book_new();

    const tableIds = [
        { id: "topProductRows", name: "San pham ban chay" },
        { id: "facilityRows", name: "Hieu qua co so" },
        { id: "productionRows", name: "San luong san xuat" },
        { id: "historyRows", name: "Lich su san xuat" }
    ];

    tableIds.forEach(item => {
        const tbody = getElement(item.id);

        if (tbody) {
            const table = tbody.closest("table");
            const worksheet = XLSX.utils.table_to_sheet(table);

            XLSX.utils.book_append_sheet(
                workbook,
                worksheet,
                item.name
            );
        }
    });

    const range = getDateRange();

    XLSX.writeFile(
        workbook,
        `Bao_cao_OCOP_${range.from}_${range.to}.xlsx`
    );
}

/* =====================================================
   13. XUẤT PDF
   ===================================================== */

function exportPDF() {
    window.print();
}

/* =====================================================
   14. LỌC 30 NGÀY GẦN NHẤT
   ===================================================== */

function resetTo30Days() {
    const today = new Date();
    const from = new Date();

    from.setDate(today.getDate() - 29);

    const fromDate = getElement("fromDate");
    const toDate = getElement("toDate");

    if (fromDate) fromDate.value = formatDate(from);
    if (toDate) toDate.value = formatDate(today);

    loadStatistics();
}

/* =====================================================
   15. ĐĂNG XUẤT
   ===================================================== */

function logout() {
    localStorage.removeItem("ocopToken");
    localStorage.removeItem("token");
    localStorage.removeItem("user");

    window.location.href = "login.html";
}

/* =====================================================
   16. KHỞI CHẠY
   ===================================================== */

document.addEventListener("DOMContentLoaded", function() {
    initializeDates();

    const applyButton = getElement("applyFilter");
    const resetButton = getElement("resetFilter");
    const refreshButton = getElement("refreshBtn");
    const excelButton = getElement("exportExcel");
    const pdfButton = getElement("exportPdf");
    const logoutButton = getElement("logout");

    if (applyButton) {
        applyButton.addEventListener("click", loadStatistics);
    }

    if (resetButton) {
        resetButton.addEventListener("click", resetTo30Days);
    }

    if (refreshButton) {
        refreshButton.addEventListener("click", loadStatistics);
    }

    if (excelButton) {
        excelButton.addEventListener("click", exportExcel);
    }

    if (pdfButton) {
        pdfButton.addEventListener("click", exportPDF);
    }

    if (logoutButton) {
        logoutButton.addEventListener("click", logout);
    }

    loadStatistics();
});
