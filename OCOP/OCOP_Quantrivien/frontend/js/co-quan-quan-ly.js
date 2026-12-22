
"use strict";

// ======================================================
// 1. CẤU HÌNH
// ======================================================

const API_BASE = "https://localhost:3000";
const AUTO_REFRESH_TIME = 30000;

const token = localStorage.getItem("ocopToken");

let user = null;

let currentLots = [];
let currentRegions = [];
let currentChecks = [];
let currentCerts = [];

let monthlyChartInstance = null;
let regionChartInstance = null;
let facilityChartInstance = null;
let inspectionChartInstance = null;
let inspectionOverviewInstance = null;

let dashboardLoading = false;
let refreshTimer = null;


// ======================================================
// 2. KIỂM TRA ĐĂNG NHẬP
// ======================================================

try {
    user = JSON.parse(localStorage.getItem("ocopUser") || "null");
} catch (error) {
    user = null;
}

if (!token || !user) {
    alert("Vui lòng đăng nhập để sử dụng hệ thống!");
    window.location.href = "login.html";
}

function getElement(id) {
    return document.getElementById(id);
}

function setText(id, value) {
    const element = getElement(id);
    if (element) element.textContent = value;
}

if (user) {
    setText(
        "userName",
        user.hoTen ||
        user.HoTen ||
        user.tenDangNhap ||
        "Cơ quan quản lý"
    );
}


// ======================================================
// 3. GỌI API
// ======================================================

async function callAPI(endpoint) {
    const response = await fetch(API_BASE + endpoint, {
        method: "GET",
        headers: {
            "Authorization": "Bearer " + token,
            "Content-Type": "application/json"
        }
    });

    let data;

    try {
        data = await response.json();
    } catch (error) {
        throw new Error("Không đọc được dữ liệu từ máy chủ.");
    }

    if (!response.ok) {
        throw new Error(
            data.message ||
            data.error ||
            `Lỗi máy chủ: ${response.status}`
        );
    }

    if (!Array.isArray(data)) {
        if (Array.isArray(data.data)) {
            data = data.data;
        } else if (Array.isArray(data.rows)) {
            data = data.rows;
        } else if (Array.isArray(data.result)) {
            data = data.result;
        }
    }

    if (!Array.isArray(data)) {
        throw new Error("API không trả về danh sách dữ liệu.");
    }

    return data;
}


// ======================================================
// 4. HÀM HỖ TRỢ
// ======================================================

function escapeHTML(value) {
    if (value === null || value === undefined) return "";

    return String(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

function showValue(value, defaultValue = "Chưa cập nhật") {
    if (value === null || value === undefined || value === "") {
        return defaultValue;
    }

    return escapeHTML(value);
}

function formatNumber(value) {
    const number = Number(value);

    return Number.isFinite(number)
        ? number.toLocaleString("vi-VN")
        : "0";
}

function normalizeText(value) {
    return String(value ?? "")
        .trim()
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/đ/g, "d")
        .replace(/[\s-]+/g, "_");
}

function parseLocalDate(value) {
    if (!value) return null;

    const text = String(value);
    const match = text.match(/^(\d{4})-(\d{2})-(\d{2})/);

    if (match) {
        const date = new Date(
            Number(match[1]),
            Number(match[2]) - 1,
            Number(match[3])
        );

        return Number.isNaN(date.getTime()) ? null : date;
    }

    const date = new Date(value);

    return Number.isNaN(date.getTime()) ? null : date;
}

function formatDate(value) {
    const date = parseLocalDate(value);

    return date
        ? date.toLocaleDateString("vi-VN")
        : "Chưa cập nhật";
}

function getMonth(value) {
    const date = parseLocalDate(value);

    if (!date) return "Không xác định";

    return (
        String(date.getMonth() + 1).padStart(2, "0") +
        "/" +
        date.getFullYear()
    );
}

function getResultType(value) {
    const result = normalizeText(value);

    if (
        ["dat", "pass", "passed", "approved", "1"].includes(result)
    ) {
        return "dat";
    }

    if (
        [
            "khong_dat",
            "khongdat",
            "fail",
            "failed",
            "not_passed",
            "0"
        ].includes(result)
    ) {
        return "khong_dat";
    }

    return "cho_kiem_dinh";
}

function statusText(value) {
    const result = getResultType(value);

    if (result === "dat") {
        return '<span class="status success">Đạt</span>';
    }

    if (result === "khong_dat") {
        return '<span class="status danger">Không đạt</span>';
    }

    return '<span class="status warning">Đang chờ</span>';
}

function showError(message) {
    const box = getElement("errorBox");

    if (!box) return;

    box.style.display = "block";
    box.textContent = message;
}

function hideError() {
    const box = getElement("errorBox");

    if (!box) return;

    box.style.display = "none";
    box.textContent = "";
}

function setTableMessage(id, message, columns) {
    const body = getElement(id);

    if (!body) return;

    body.innerHTML = `
        <tr>
            <td colspan="${columns}"
                style="text-align:center;padding:20px;">
                ${escapeHTML(message)}
            </td>
        </tr>
    `;
}


// ======================================================
// 5. BỘ LỌC THỜI GIAN
// ======================================================

function getSelectedFilters() {
    return {
        month: getElement("filterMonth")?.value || "",
        quarter: getElement("filterQuarter")?.value || "",
        year: getElement("filterYear")?.value || ""
    };
}

function matchDateFilter(value) {
    const filters = getSelectedFilters();
    const date = parseLocalDate(value);

    if (!date) {
        return !filters.month && !filters.quarter && !filters.year;
    }

    const month = date.getMonth() + 1;
    const quarter = Math.ceil(month / 3);
    const year = date.getFullYear();

    if (filters.month && month !== Number(filters.month)) {
        return false;
    }

    if (filters.quarter && quarter !== Number(filters.quarter)) {
        return false;
    }

    if (filters.year && year !== Number(filters.year)) {
        return false;
    }

    return true;
}

function getFilteredLots() {
    return currentLots.filter(lot =>
        matchDateFilter(lot.NgaySanXuat)
    );
}

function getFilteredChecks() {
    return currentChecks.filter(item =>
        matchDateFilter(item.NgayKiemDinh)
    );
}


// Giữ nguyên lựa chọn bộ lọc khi tự động cập nhật dữ liệu
function setupReportFilters() {
    const yearSelect = getElement("filterYear");
    const monthSelect = getElement("filterMonth");

    if (!yearSelect || !monthSelect) return;

    const oldYear = yearSelect.value;
    const oldMonth = monthSelect.value;

    const years = [
        ...new Set(
            currentLots
                .map(lot => {
                    const date = parseLocalDate(lot.NgaySanXuat);
                    return date ? date.getFullYear() : null;
                })
                .filter(Boolean)
        )
    ].sort((a, b) => b - a);

    yearSelect.innerHTML =
        '<option value="">Tất cả các năm</option>' +
        years.map(year =>
            `<option value="${year}">${year}</option>`
        ).join("");

    if (years.includes(Number(oldYear))) {
        yearSelect.value = oldYear;
    }

    monthSelect.innerHTML =
        '<option value="">Tất cả các tháng</option>' +
        Array.from({ length: 12 }, (_, index) => {
            const month = index + 1;

            return `
                <option value="${month}">
                    Tháng ${String(month).padStart(2, "0")}
                </option>
            `;
        }).join("");

    monthSelect.value = oldMonth;
}


// ======================================================
// 6. TÌM KIẾM KẾT HỢP BỘ LỌC
// ======================================================

function matchesKeyword(values, keyword) {
    const normalizedKeyword = normalizeText(keyword);

    if (!normalizedKeyword) return true;

    const content = normalizeText(values.join(" "));

    return content.includes(normalizedKeyword);
}

function getFilteredRegionsBySearch() {
    const keyword = getElement("regionSearch")?.value || "";

    return currentRegions.filter(item =>
        matchesKeyword([
            item.TenVung,
            item.DiaChi,
            item.MaCoSo,
            item.TrangThai
        ], keyword)
    );
}

function getFilteredLotsBySearch() {
    const keyword = getElement("lotSearch")?.value || "";

    return getFilteredLots().filter(item =>
        matchesKeyword([
            item.MaSoLo,
            item.TenSanPham,
            item.TenVung,
            item.TenCoSo,
            item.TrangThai
        ], keyword)
    );
}

function getFilteredChecksBySearch() {
    const keyword = getElement("checkSearch")?.value || "";

    return getFilteredChecks().filter(item =>
        matchesKeyword([
            item.MaKiemDinh,
            item.MaSoLo,
            item.TenSanPham,
            item.DonViKiemDinh,
            item.KetQua
        ], keyword)
    );
}

function getFilteredCertsBySearch() {
    const keyword = getElement("certSearch")?.value || "";

    return currentCerts.filter(item =>
        matchesKeyword([
            item.TenSanPham,
            item.SoChungNhan,
            item.TenChungNhan,
            item.DonViCap,
            item.TrangThai
        ], keyword)
    );
}


// ======================================================
// 7. THỐNG KÊ TỔNG QUAN
// ======================================================

function renderStats() {
    const totalLots = currentLots.length;
    const totalChecks = currentChecks.length;

    const passed = currentChecks.filter(item =>
        getResultType(item.KetQua) === "dat"
    ).length;

    const failed = currentChecks.filter(item =>
        getResultType(item.KetQua) === "khong_dat"
    ).length;

    const rate = totalChecks
        ? Math.round(passed / totalChecks * 100)
        : 0;

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const validCerts = currentCerts.filter(cert => {
        const status = normalizeText(cert.TrangThai);

        if (
            status.includes("thu_hoi") ||
            status.includes("da_huy") ||
            status.includes("het_han")
        ) {
            return false;
        }

        const expiry = parseLocalDate(cert.NgayHetHan);

        if (!expiry) {
            return (
                status.includes("hieu_luc") ||
                status.includes("con_han")
            );
        }

        expiry.setHours(0, 0, 0, 0);

        return expiry >= today;
    }).length;

    setText("totalLots", formatNumber(totalLots));
    setText("totalChecks", formatNumber(totalChecks));
    setText("passedLots", formatNumber(passed));
    setText("failedLots", formatNumber(failed));
    setText("passRate", rate + "%");
    setText("validCerts", formatNumber(validCerts));

    let producing = 0;
    let completed = 0;

    currentLots.forEach(lot => {
        const status = normalizeText(lot.TrangThai);

        if (
            status.includes("dang_san_xuat") ||
            status.includes("dang_thuc_hien") ||
            status.includes("dang_tien_hanh") ||
            status === "dang_lam"
        ) {
            producing++;
        }

        if (
            status.includes("hoan_thanh") ||
            status.includes("completed") ||
            status === "da_xong"
        ) {
            completed++;
        }
    });

    setText("producingLots", formatNumber(producing));
    setText("completedLots", formatNumber(completed));
}


// ======================================================
// 8. BIỂU ĐỒ
// ======================================================

function createChart(canvasId, oldChart, config) {
    const canvas = getElement(canvasId);

    if (!canvas || typeof Chart === "undefined") {
        return oldChart;
    }

    if (oldChart) oldChart.destroy();

    return new Chart(canvas, config);
}


// ======================================================
// 9. BIỂU ĐỒ SẢN LƯỢNG THEO THÁNG
// ======================================================

function renderMonthlyReport() {
    const data = {};

    getFilteredLots().forEach(lot => {
        const month = getMonth(lot.NgaySanXuat);

        if (month === "Không xác định") return;

        data[month] = (data[month] || 0) +
            (Number(lot.SoLuong) || 0);
    });

    const labels = Object.keys(data).sort((a, b) => {
        const [ma, ya] = a.split("/").map(Number);
        const [mb, yb] = b.split("/").map(Number);

        return ya - yb || ma - mb;
    });

    monthlyChartInstance = createChart(
        "monthlyChart",
        monthlyChartInstance,
        {
            type: "line",
            data: {
                labels,
                datasets: [{
                    label: "Sản lượng",
                    data: labels.map(label => data[label]),
                    borderColor: "#16a34a",
                    backgroundColor: "rgba(22,163,74,0.13)",
                    borderWidth: 3,
                    fill: true,
                    tension: 0.35
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    y: {
                        beginAtZero: true,
                        title: {
                            display: true,
                            text: "Sản lượng"
                        }
                    }
                }
            }
        }
    );
}


// ======================================================
// 10. BIỂU ĐỒ VÙNG NGUYÊN LIỆU
// ======================================================

function renderRegionChart() {
    const data = {};

    getFilteredLots().forEach(lot => {
        const name = lot.TenVung || "Chưa xác định";

        data[name] = (data[name] || 0) +
            (Number(lot.SoLuong) || 0);
    });

    const labels = Object.keys(data);

    regionChartInstance = createChart(
        "regionChart",
        regionChartInstance,
        {
            type: "bar",
            data: {
                labels,
                datasets: [{
                    label: "Sản lượng",
                    data: labels.map(name => data[name]),
                    backgroundColor: "#22c55e",
                    borderRadius: 7
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false }
                },
                scales: {
                    y: { beginAtZero: true }
                }
            }
        }
    );
}


// ======================================================
// 11. BIỂU ĐỒ CƠ SỞ SẢN XUẤT
// ======================================================

function renderFacilityChart() {
    const data = {};

    getFilteredLots().forEach(lot => {
        const name = lot.TenCoSo || "Chưa xác định";

        data[name] = (data[name] || 0) +
            (Number(lot.SoLuong) || 0);
    });

    const labels = Object.keys(data);

    facilityChartInstance = createChart(
        "facilityChart",
        facilityChartInstance,
        {
            type: "bar",
            data: {
                labels,
                datasets: [{
                    label: "Sản lượng",
                    data: labels.map(name => data[name]),
                    backgroundColor: "#0d9488",
                    borderRadius: 7
                }]
            },
            options: {
                indexAxis: "y",
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false }
                },
                scales: {
                    x: { beginAtZero: true }
                }
            }
        }
    );
}


// ======================================================
// 12. BIỂU ĐỒ KIỂM ĐỊNH
// ======================================================

function renderInspectionChart() {
    let passed = 0;
    let failed = 0;
    let waiting = 0;

    getFilteredChecks().forEach(item => {
        const result = getResultType(item.KetQua);

        if (result === "dat") passed++;
        else if (result === "khong_dat") failed++;
        else waiting++;
    });

    function makeConfig() {
        return {
            type: "doughnut",
            data: {
                labels: ["Đạt", "Không đạt", "Đang chờ"],
                datasets: [{
                    data: [passed, failed, waiting],
                    backgroundColor: [
                        "#16a34a",
                        "#ef4444",
                        "#f59e0b"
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
                },
                cutout: "65%"
            }
        };
    }

    inspectionChartInstance = createChart(
        "inspectionChartReport",
        inspectionChartInstance,
        makeConfig()
    );

    inspectionOverviewInstance = createChart(
        "inspectionChart",
        inspectionOverviewInstance,
        makeConfig()
    );
}


// ======================================================
// 13. HIỂN THỊ VÙNG NGUYÊN LIỆU
// ======================================================

function renderRegions(data = getFilteredRegionsBySearch()) {
    const body = getElement("regionsBody");

    if (!body) return;

    if (!data.length) {
        setTableMessage(
            "regionsBody",
            "Không có dữ liệu vùng nguyên liệu.",
            5
        );
        return;
    }

    body.innerHTML = data.map(item => `
        <tr>
            <td><strong>${showValue(item.TenVung)}</strong></td>
            <td>${showValue(item.DiaChi)}</td>
            <td>
                ${showValue(item.DienTich)}
                ${showValue(item.DonViDienTich, "")}
            </td>
            <td>${showValue(item.MaCoSo)}</td>
            <td>${showValue(item.TrangThai)}</td>
        </tr>
    `).join("");
}


// ======================================================
// 14. HIỂN THỊ LÔ SẢN XUẤT
// ======================================================

function renderLots(data = getFilteredLotsBySearch()) {
    const body = getElement("lotsBody");

    if (!body) return;

    if (!data.length) {
        setTableMessage(
            "lotsBody",
            "Không có lô sản xuất phù hợp với bộ lọc.",
            9
        );
        return;
    }

    body.innerHTML = data.map(lot => `
        <tr>
            <td><strong>${showValue(lot.MaSoLo)}</strong></td>
            <td>${showValue(lot.TenSanPham)}</td>
            <td>${showValue(lot.TenVung)}</td>
            <td>${showValue(lot.TenCoSo)}</td>
            <td>${formatDate(lot.NgaySanXuat)}</td>
            <td>${formatDate(lot.NgayThuHoach)}</td>
            <td>
                ${formatNumber(lot.SoLuong)}
                ${showValue(lot.DonViTinh, "")}
            </td>
            <td>${showValue(lot.TrangThai)}</td>
            <td>
                <button
                    type="button"
                    class="view-btn"
                    data-lot-id="${escapeHTML(lot.MaLo)}">
                    Xem hành trình
                </button>
            </td>
        </tr>
    `).join("");
}


// ======================================================
// 15. XEM LỊCH SỬ SẢN XUẤT
// ======================================================

async function showProductionHistory(lotId) {
    const box = getElement("historyBox");

    if (!box) return;

    box.textContent = "Đang tải lịch sử sản xuất...";

    try {
        const history = await callAPI(
            "/api/lich-su-san-xuat/lo/" +
            encodeURIComponent(lotId)
        );

        if (!history.length) {
            box.textContent = "Lô sản xuất chưa có lịch sử.";
            return;
        }

        box.innerHTML = `
            <h3>Hành trình sản xuất</h3>
            <div class="history-list">
                ${history.map(item => `
                    <div class="history-item">
                        <strong>${showValue(item.TenGiaiDoan)}</strong>
                        <p>${showValue(item.MoTa)}</p>
                        <small>
                            Bắt đầu: ${formatDate(item.NgayBatDau)}
                            |
                            Kết thúc: ${formatDate(item.NgayKetThuc)}
                        </small>
                    </div>
                `).join("")}
            </div>
        `;
    } catch (error) {
        box.textContent =
            "Không thể tải lịch sử: " + error.message;
    }
}


// ======================================================
// 16. HIỂN THỊ KIỂM ĐỊNH
// ======================================================

function renderChecks(data = getFilteredChecksBySearch()) {
    const body = getElement("checksBody");

    if (!body) return;

    if (!data.length) {
        setTableMessage(
            "checksBody",
            "Không có kết quả kiểm định phù hợp.",
            8
        );
        return;
    }

    body.innerHTML = data.map(item => `
        <tr>
            <td>${showValue(item.MaKiemDinh)}</td>
            <td>${showValue(item.MaSoLo)}</td>
            <td>${showValue(item.TenSanPham)}</td>
            <td>${showValue(item.DonViKiemDinh)}</td>
            <td>${formatDate(item.NgayKiemDinh)}</td>
            <td>${statusText(item.KetQua)}</td>
            <td>${showValue(item.ChiTieuKiemDinh)}</td>
            <td>${showValue(item.NoiDungKetQua)}</td>
        </tr>
    `).join("");
}


// ======================================================
// 17. HIỂN THỊ CHỨNG NHẬN
// ======================================================

function renderCertificates(data = getFilteredCertsBySearch()) {
    const body = getElement("certsBody");

    if (!body) return;

    if (!data.length) {
        setTableMessage(
            "certsBody",
            "Không có dữ liệu chứng nhận.",
            7
        );
        return;
    }

    body.innerHTML = data.map(item => `
        <tr>
            <td>${showValue(item.TenSanPham)}</td>
            <td>${showValue(item.SoChungNhan)}</td>
            <td>${showValue(item.TenChungNhan)}</td>
            <td>${showValue(item.DonViCap)}</td>
            <td>${formatDate(item.NgayCap)}</td>
            <td>${formatDate(item.NgayHetHan)}</td>
            <td>${showValue(item.TrangThai)}</td>
        </tr>
    `).join("");
}


// ======================================================
// 18. CẢNH BÁO CHỨNG NHẬN
// ======================================================

function renderCertificateWarnings() {
    const body = getElement("certWarningBody");

    if (!body) return;

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const warningDate = new Date(today);
    warningDate.setDate(warningDate.getDate() + 30);

    const warnings = currentCerts.filter(cert => {
        const status = normalizeText(cert.TrangThai);

        if (
            status.includes("thu_hoi") ||
            status.includes("da_huy")
        ) {
            return false;
        }

        const expiry = parseLocalDate(cert.NgayHetHan);

        if (!expiry) return false;

        expiry.setHours(0, 0, 0, 0);

        return expiry <= warningDate;
    });

    if (!warnings.length) {
        setTableMessage(
            "certWarningBody",
            "Không có chứng nhận hết hạn hoặc sắp hết hạn trong 30 ngày.",
            4
        );
        return;
    }

    body.innerHTML = warnings.map(cert => {
        const expiry = parseLocalDate(cert.NgayHetHan);
        expiry.setHours(0, 0, 0, 0);

        const expired = expiry < today;

        return `
            <tr>
                <td>${showValue(cert.TenSanPham)}</td>
                <td>${showValue(cert.SoChungNhan)}</td>
                <td>${formatDate(cert.NgayHetHan)}</td>
                <td>
                    ${
                        expired
                            ? '<span class="status danger">Đã hết hạn</span>'
                            : '<span class="status warning">Sắp hết hạn</span>'
                    }
                </td>
            </tr>
        `;
    }).join("");
}


// ======================================================
// 19. BÁO CÁO TỔNG HỢP
// ======================================================

function getReportData() {
    const data = {};

    getFilteredLots().forEach(lot => {
        const month = getMonth(lot.NgaySanXuat);
        const region = lot.TenVung || "Chưa xác định";
        const facility = lot.TenCoSo || "Chưa xác định";

        const key = `${month}|${region}|${facility}`;

        if (!data[key]) {
            data[key] = {
                month,
                region,
                facility,
                totalLots: 0,
                totalQuantity: 0
            };
        }

        data[key].totalLots++;
        data[key].totalQuantity += Number(lot.SoLuong) || 0;
    });

    return Object.values(data);
}

function renderReport() {
    const body = getElement("reportBody");

    if (!body) return;

    const data = getReportData();

    if (!data.length) {
        setTableMessage(
            "reportBody",
            "Không có dữ liệu phù hợp với bộ lọc.",
            5
        );
        return;
    }

    body.innerHTML = data.map(item => `
        <tr>
            <td>${showValue(item.month)}</td>
            <td>${showValue(item.region)}</td>
            <td>${showValue(item.facility)}</td>
            <td>${formatNumber(item.totalLots)}</td>
            <td><strong>${formatNumber(item.totalQuantity)}</strong></td>
        </tr>
    `).join("");
}


// ======================================================
// 20. XUẤT EXCEL
// ======================================================

function exportReportExcel() {
    if (typeof XLSX === "undefined") {
        alert(
            "Không tải được thư viện Excel XLSX. " +
            "Hãy kiểm tra kết nối Internet và thẻ script trong HTML."
        );
        return;
    }

    const lots = getFilteredLotsBySearch();
    const checks = getFilteredChecksBySearch();
    const regions = getFilteredRegionsBySearch();
    const certs = getFilteredCertsBySearch();
    const report = getReportData();

    if (
        !lots.length &&
        !checks.length &&
        !regions.length &&
        !certs.length
    ) {
        alert("Không có dữ liệu phù hợp để xuất Excel.");
        return;
    }

    const workbook = XLSX.utils.book_new();

    function addSheet(sheetName, rows, headers) {
        const worksheet = XLSX.utils.json_to_sheet(
            rows,
            { header: headers }
        );

        XLSX.utils.book_append_sheet(
            workbook,
            worksheet,
            sheetName
        );
    }

    // Trang 1: Lô sản xuất
    addSheet("Lo san xuat", lots.map(lot => ({
        "Mã lô": lot.MaSoLo || "",
        "Tên sản phẩm": lot.TenSanPham || "",
        "Vùng nguyên liệu": lot.TenVung || "",
        "Cơ sở sản xuất": lot.TenCoSo || "",
        "Ngày sản xuất": lot.NgaySanXuat || "",
        "Ngày thu hoạch": lot.NgayThuHoach || "",
        "Hạn sử dụng": lot.HanSuDung || "",
        "Sản lượng": Number(lot.SoLuong) || 0,
        "Đơn vị tính": lot.DonViTinh || "",
        "Trạng thái": lot.TrangThai || ""
    })), [
        "Mã lô",
        "Tên sản phẩm",
        "Vùng nguyên liệu",
        "Cơ sở sản xuất",
        "Ngày sản xuất",
        "Ngày thu hoạch",
        "Hạn sử dụng",
        "Sản lượng",
        "Đơn vị tính",
        "Trạng thái"
    ]);

    // Trang 2: Kiểm định
    addSheet("Kiem dinh", checks.map(item => ({
        "Mã kiểm định": item.MaKiemDinh || "",
        "Mã số lô": item.MaSoLo || "",
        "Tên sản phẩm": item.TenSanPham || "",
        "Đơn vị kiểm định": item.DonViKiemDinh || "",
        "Ngày kiểm định": item.NgayKiemDinh || "",
        "Kết quả": item.KetQua || "",
        "Chỉ tiêu kiểm định": item.ChiTieuKiemDinh || "",
        "Nội dung kết quả": item.NoiDungKetQua || ""
    })), [
        "Mã kiểm định",
        "Mã số lô",
        "Tên sản phẩm",
        "Đơn vị kiểm định",
        "Ngày kiểm định",
        "Kết quả",
        "Chỉ tiêu kiểm định",
        "Nội dung kết quả"
    ]);

    // Trang 3: Vùng nguyên liệu
    addSheet("Vung nguyen lieu", regions.map(item => ({
        "Tên vùng": item.TenVung || "",
        "Địa chỉ": item.DiaChi || "",
        "Diện tích": item.DienTich || "",
        "Đơn vị diện tích": item.DonViDienTich || "",
        "Mã cơ sở": item.MaCoSo || "",
        "Trạng thái": item.TrangThai || ""
    })), [
        "Tên vùng",
        "Địa chỉ",
        "Diện tích",
        "Đơn vị diện tích",
        "Mã cơ sở",
        "Trạng thái"
    ]);

    // Trang 4: Chứng nhận
    addSheet("Chung nhan", certs.map(item => ({
        "Tên sản phẩm": item.TenSanPham || "",
        "Số chứng nhận": item.SoChungNhan || "",
        "Tên chứng nhận": item.TenChungNhan || "",
        "Đơn vị cấp": item.DonViCap || "",
        "Ngày cấp": item.NgayCap || "",
        "Ngày hết hạn": item.NgayHetHan || "",
        "Trạng thái": item.TrangThai || ""
    })), [
        "Tên sản phẩm",
        "Số chứng nhận",
        "Tên chứng nhận",
        "Đơn vị cấp",
        "Ngày cấp",
        "Ngày hết hạn",
        "Trạng thái"
    ]);

    // Trang 5: Báo cáo tổng hợp
    addSheet("Bao cao tong hop", report.map(item => ({
        "Tháng sản xuất": item.month,
        "Vùng nguyên liệu": item.region,
        "Cơ sở sản xuất": item.facility,
        "Số lô": item.totalLots,
        "Tổng sản lượng": item.totalQuantity
    })), [
        "Tháng sản xuất",
        "Vùng nguyên liệu",
        "Cơ sở sản xuất",
        "Số lô",
        "Tổng sản lượng"
    ]);

    // Tên file theo ngày giờ địa phương
    const now = new Date();

    const datePart =
        now.getFullYear() + "-" +
        String(now.getMonth() + 1).padStart(2, "0") + "-" +
        String(now.getDate()).padStart(2, "0");

    const timePart =
        String(now.getHours()).padStart(2, "0") +
        String(now.getMinutes()).padStart(2, "0");

    const fileName =
        `Bao_cao_OCOP_${datePart}_${timePart}.xlsx`;

    try {
        XLSX.writeFile(workbook, fileName);
    } catch (error) {
        console.error("Lỗi xuất Excel:", error);
        alert("Không thể tạo file Excel: " + error.message);
    }
}


// ======================================================
// 21. CẬP NHẬT TẤT CẢ BẢNG KHI LỌC
// ======================================================

function refreshFilteredViews() {
    // Bảng dữ liệu
    renderLots();
    renderChecks();
    renderRegions();
    renderCertificates();

    // Báo cáo
    renderReport();

    // Biểu đồ
    renderMonthlyReport();
    renderRegionChart();
    renderFacilityChart();
    renderInspectionChart();
}


// ======================================================
// 22. CÀI ĐẶT BỘ LỌC VÀ NÚT XUẤT EXCEL
// ======================================================

function setupAdvancedDashboard() {
    ["filterMonth", "filterQuarter", "filterYear"].forEach(id => {
        const element = getElement(id);

        if (element) {
            element.addEventListener("change", refreshFilteredViews);
        }
    });

    const resetButton = getElement("resetFilterBtn");

    if (resetButton) {
        resetButton.addEventListener("click", () => {
            const month = getElement("filterMonth");
            const quarter = getElement("filterQuarter");
            const year = getElement("filterYear");

            if (month) month.value = "";
            if (quarter) quarter.value = "";
            if (year) year.value = "";

            refreshFilteredViews();
        });
    }

    const exportButton = getElement("exportExcelBtn");

    if (exportButton) {
        exportButton.addEventListener("click", exportReportExcel);
    }
}


// ======================================================
// 23. TÌM KIẾM
// ======================================================

function setupSearch() {
    const searchConfigs = [
        ["regionSearch", renderRegions],
        ["lotSearch", renderLots],
        ["checkSearch", renderChecks],
        ["certSearch", renderCertificates]
    ];

    searchConfigs.forEach(([id, renderFunction]) => {
        const input = getElement(id);

        if (input) {
            input.addEventListener("input", renderFunction);
        }
    });
}


// ======================================================
// 24. XEM HÀNH TRÌNH SẢN XUẤT
// ======================================================

const lotsBody = getElement("lotsBody");

if (lotsBody) {
    lotsBody.addEventListener("click", event => {
        const button = event.target.closest("[data-lot-id]");

        if (!button) return;

        const lotId = button.getAttribute("data-lot-id");

        if (lotId) showProductionHistory(lotId);
    });
}


// ======================================================
// 25. ĐĂNG XUẤT
// ======================================================

function logout() {
    localStorage.removeItem("ocopToken");
    localStorage.removeItem("ocopUser");

    window.location.href = "login.html";
}

const logoutButton = getElement("logoutBtn");

if (logoutButton) {
    logoutButton.addEventListener("click", logout);
}


// ======================================================
// 26. THỜI GIAN CẬP NHẬT
// ======================================================

function updateLastUpdated() {
    setText(
        "lastUpdated",
        "Cập nhật lần cuối: " +
        new Date().toLocaleTimeString("vi-VN")
    );
}


// ======================================================
// 27. TẢI DỮ LIỆU DASHBOARD
// ======================================================

async function loadDashboard() {
    if (dashboardLoading) return;

    dashboardLoading = true;

    try {
        hideError();

        const endpoints = [
            {
                name: "Vùng nguyên liệu",
                url: "/api/vung-nguyen-lieu",
                key: "regions"
            },
            {
                name: "Lô sản xuất",
                url: "/api/lo-san-xuat",
                key: "lots"
            },
            {
                name: "Kiểm định",
                url: "/api/kiem-dinh",
                key: "checks"
            },
            {
                name: "Chứng nhận",
                url: "/api/chung-nhan",
                key: "certs"
            }
        ];

        const results = await Promise.allSettled(
            endpoints.map(item => callAPI(item.url))
        );

        const errors = [];

        results.forEach((result, index) => {
            const endpoint = endpoints[index];

            if (result.status === "fulfilled") {
                if (endpoint.key === "regions") {
                    currentRegions = result.value;
                }

                if (endpoint.key === "lots") {
                    currentLots = result.value;
                }

                if (endpoint.key === "checks") {
                    currentChecks = result.value;
                }

                if (endpoint.key === "certs") {
                    currentCerts = result.value;
                }
            } else {
                errors.push(
                    endpoint.name + ": " +
                    result.reason.message
                );

                console.error(
                    "Lỗi tải " + endpoint.name,
                    result.reason
                );
            }
        });

        setupReportFilters();

        renderStats();
        renderRegions();
        renderLots();
        renderChecks();
        renderCertificates();
        renderCertificateWarnings();
        refreshFilteredViews();

        updateLastUpdated();

        if (errors.length) {
            showError(
                "Một số dữ liệu chưa tải được:\n" +
                errors.join("\n")
            );
        } else {
            hideError();
        }

    } catch (error) {
        console.error("Lỗi dashboard:", error);
        showError("Không thể tải dashboard: " + error.message);

    } finally {
        dashboardLoading = false;
    }
}


// ======================================================
// 28. KHỞI ĐỘNG
// ======================================================

function initDashboard() {
    setupSearch();
    setupAdvancedDashboard();

    loadDashboard();

    // Không tạo nhiều bộ hẹn giờ trùng nhau
    if (refreshTimer) {
        clearInterval(refreshTimer);
    }

    refreshTimer = setInterval(() => {
        loadDashboard();
    }, AUTO_REFRESH_TIME);
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initDashboard);
} else {
    initDashboard();
}
