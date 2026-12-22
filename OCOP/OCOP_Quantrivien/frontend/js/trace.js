
/* =========================================
   JAVASCRIPT TRA CỨU SẢN PHẨM VÀ QUÉT QR
   File: js/trace.js
========================================= */

/* =========================================
   1. DỮ LIỆU SẢN PHẨM
========================================= */
const products = {
    "OCOP001": {
        code: "OCOP001",
        name: "Cam sành Hà Giang",
        image: "images/cam-sanh.jpg",
        location: "Hà Giang",
        rating: "OCOP 4 sao",
        producer: "Hợp tác xã Cam sành Hà Giang",
        address: "Hà Giang, Việt Nam",
        productionDate: "01/09/2026",
        expiryDate: "01/09/2027",
        certificate: "Chứng nhận OCOP 4 sao",
        description: "Cam sành có vị ngọt thanh, mọng nước, được trồng tại Hà Giang."
    },

    "OCOP002": {
        code: "OCOP002",
        name: "Mật ong Thái Nguyên",
        image: "images/mat-ong.jpg",
        location: "Thái Nguyên",
        rating: "OCOP 4 sao",
        producer: "Cơ sở sản xuất mật ong Thái Nguyên",
        address: "Thái Nguyên, Việt Nam",
        productionDate: "01/09/2026",
        expiryDate: "01/09/2028",
        certificate: "Chứng nhận OCOP 4 sao",
        description: "Mật ong có nguồn gốc từ Thái Nguyên."
    },

    "OCOP003": {
        code: "OCOP003",
        name: "Chè xanh Hà Nội",
        image: "images/che-xanh.jpg",
        location: "Hà Nội",
        rating: "OCOP 4 sao",
        producer: "Cơ sở sản xuất chè xanh Hà Nội",
        address: "Hà Nội, Việt Nam",
        productionDate: "01/09/2026",
        expiryDate: "01/09/2027",
        certificate: "Chứng nhận OCOP 4 sao",
        description: "Sản phẩm chè xanh dùng để pha trà."
    }
};

/* =========================================
   2. TÌM SẢN PHẨM
========================================= */
function findProduct(code) {
    if (!code) return null;

    return products[code.trim().toUpperCase()] || null;
}

/* =========================================
   3. TRA CỨU VÀ CHUYỂN TRANG KẾT QUẢ
========================================= */
function goToResult(code) {
    const maLo = String(code || "").replace(/^OCOP_TRACE:/i, "").trim();

    if (!maLo) {
        alert("Vui lòng nhập mã truy xuất!");
        return;
    }

    // Ba nút mẫu OCOP001–003 dùng danh sách có sẵn; mã khác tìm trong cơ sở dữ liệu
    const mau = findProduct(maLo);

    window.location.href =
        "trace-result.html?code=" + encodeURIComponent(mau ? mau.code : maLo);
}

/* =========================================
   4. HIỂN THỊ KẾT QUẢ SẢN PHẨM
   Dùng khi trang có vùng #resultContainer
========================================= */
async function displayResult() {
    const container = document.getElementById("resultContainer");
    if (!container) return;

    const params = new URLSearchParams(window.location.search);
    const code = params.get("code");

    if (!code) {
        container.innerHTML = "<p>Không tìm thấy mã truy xuất.</p>";
        return;
    }

    container.innerHTML = "<p>Đang tải thông tin truy xuất...</p>";

    try {
       const response = await fetch(
    `http://localhost:3000/api/trace/${encodeURIComponent(code)}`
);
        const result = await response.json();

        if (!response.ok || !result.success) {
            throw new Error(result.message || "Không tìm thấy thông tin truy xuất.");
        }

        const product = result.sanPham;
        const lot = result.loSanXuat;
        const region = result.vungNguyenLieu || {};
        const trace = result.truyXuat || {};
        const steps = Array.isArray(trace.QuyTrinh) ? trace.QuyTrinh : [];

        const dienTich = region.DienTich
            ? `${esc(region.DienTich)} ${esc(region.DonViDienTich || '')}`
            : 'Chưa có thông tin';

        // Quy trình canh tác hiển thị dạng dòng thời gian
        const stepsHtml = steps.length
            ? `<ol class="trace-steps" style="padding-left:20px;margin:8px 0;">
                ${steps.map(st => `
                    <li style="margin-bottom:10px;">
                        <strong>${esc(st.GiaiDoan)}</strong>
                        ${st.Ngay ? ` – ${formatDate(st.Ngay)}` : ''}
                        ${st.NgayKetThuc ? ` đến ${formatDate(st.NgayKetThuc)}` : ''}
                        ${st.DiaDiem ? `<br><small>Địa điểm: ${esc(st.DiaDiem)}</small>` : ''}
                        ${st.MoTa ? `<br><small>${esc(st.MoTa)}</small>` : ''}
                    </li>
                `).join('')}
               </ol>`
            : '<p>Chưa có thông tin quy trình.</p>';

        container.innerHTML = `
            <div class="trace-result-card">
                <img
                    src="${esc(product.HinhAnh || '')}"
                    alt="${esc(product.TenSanPham || 'Sản phẩm OCOP')}"
                    onerror="this.style.display='none'"
                >

                <div class="trace-result-info">
                    <h2>${esc(product.TenSanPham || '')}</h2>
                    <p><strong>Cơ sở sản xuất:</strong> ${esc(trace.TenCoSo || 'Chưa có thông tin')}</p>
                    <p><strong>Mã sản phẩm OCOP:</strong> ${esc(product.MaSanPhamOCOP || '')}</p>
                    <p><strong>Nhóm sản phẩm:</strong> ${esc(product.NhomSanPham || '')}</p>
                    <p><strong>Xếp hạng:</strong> ${product.SoSaoOCOP ? 'OCOP ' + esc(product.SoSaoOCOP) + ' sao' : 'Chưa xếp hạng'}</p>
                    <p><strong>Mô tả:</strong> ${esc(product.MoTa || '')}</p>

                    <hr>

                    <h3>🌳 Vườn / vùng trồng</h3>
                    <p><strong>Tên vườn:</strong> ${esc(region.TenVung || 'Chưa có thông tin')}</p>
                    <p><strong>Địa chỉ:</strong> ${esc(region.DiaChi || 'Chưa có thông tin')}</p>
                    <p><strong>Diện tích:</strong> ${dienTich}</p>

                    <hr>

                    <h3>📅 Thời gian canh tác</h3>
                    <p><strong>Ngày gieo trồng:</strong> ${formatDate(trace.NgayGieoTrong)}</p>
                    <p><strong>Ngày thu hoạch:</strong> ${formatDate(trace.NgayThuHoach)}</p>

                    <hr>

                    <h3>🌱 Quy trình canh tác</h3>
                    ${stepsHtml}

                    <hr>

                    <h3>📦 Thông tin lô sản xuất</h3>
                    <p><strong>Mã số lô:</strong> ${esc(lot.MaSoLo || '')}</p>
                    <p><strong>Số lượng:</strong> ${esc(lot.SoLuong || '')} ${esc(lot.DonViTinh || '')}</p>
                    <p><strong>Ngày sản xuất:</strong> ${formatDate(lot.NgaySanXuat)}</p>
                    <p><strong>Hạn sử dụng:</strong> ${formatDate(lot.HanSuDung)}</p>
                    <p><strong>Trạng thái:</strong> ${esc(lot.TrangThai || '')}</p>
                </div>
            </div>
        `;

    } catch (error) {
        console.error(error);
        container.innerHTML = `
            <div class="trace-error">
                <h2>Không tìm thấy thông tin truy xuất</h2>
                <p>${error.message}</p>
            </div>
        `;
    }
}

// Chống chèn mã HTML khi hiển thị dữ liệu
function esc(value) {
    return String(value ?? '').replace(/[&<>"']/g, c => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[c]);
}

function formatDate(value) {
    if (!value) return "Chưa có thông tin";

    return new Date(value).toLocaleDateString("vi-VN");
}

/* =========================================
   5. XỬ LÝ Ô NHẬP MÃ
========================================= */
document.addEventListener("DOMContentLoaded", function () {
    const input =
        document.getElementById("traceCode") ||
        document.getElementById("productCode") ||
        document.getElementById("searchCode");

    const button =
        document.getElementById("traceButton") ||
        document.getElementById("searchButton");

    if (button && input) {
        button.addEventListener("click", function () {
            goToResult(input.value);
        });
    }

    if (input) {
        input.addEventListener("keydown", function (event) {
            if (event.key === "Enter") {
                event.preventDefault();
                goToResult(input.value);
            }
        });
    }

    document.querySelectorAll(".demo-btn[data-code]").forEach(function (btn) {
        btn.addEventListener("click", function () {
            goToResult(btn.dataset.code);
        });
    });

    displayResult();
});

/* =========================================
   6. QUÉT MÃ QR BẰNG CAMERA
========================================= */
let cameraStream = null;
let scanning = false;
let animationId = null;
let qrDetector = null;

const video = document.getElementById("qrVideo");
const placeholder = document.getElementById("cameraPlaceholder");
const startCameraBtn = document.getElementById("startCameraBtn");
const stopCameraBtn = document.getElementById("stopCameraBtn");
const cameraMessage = document.getElementById("cameraMessage");
const capturePhotoBtn = document.getElementById("capturePhotoBtn");

const canvas = document.createElement("canvas");
const canvasContext = canvas.getContext("2d", {
    willReadFrequently: true
});

if ("BarcodeDetector" in window) {
    try {
        qrDetector = new BarcodeDetector({
            formats: ["qr_code"]
        });
    } catch (error) {
        console.warn("Không thể khởi tạo BarcodeDetector:", error);
    }
}

if (startCameraBtn) {
    startCameraBtn.addEventListener("click", startCamera);
}

if (stopCameraBtn) {
    stopCameraBtn.addEventListener("click", stopCamera);
}

async function startCamera() {
    if (!video || !startCameraBtn) {
        showCameraMessage("Không tìm thấy phần tử camera.");
        return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
        showCameraMessage("Hãy mở trang bằng Live Server hoặc HTTPS để dùng camera.");
        return;
    }

    try {
        showCameraMessage("Đang mở camera...");

        // Máy tính ưu tiên webcam phía trước; điện thoại ưu tiên camera sau.
        const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

        cameraStream = await navigator.mediaDevices.getUserMedia({
            video: {
                facingMode: { ideal: isMobile ? "environment" : "user" },
                width: { ideal: 1280 },
                height: { ideal: 720 }
            },
            audio: false
        });

        video.srcObject = cameraStream;
        video.style.display = "block";

        if (placeholder) placeholder.style.display = "none";
        startCameraBtn.style.display = "none";

        if (stopCameraBtn) stopCameraBtn.style.display = "inline-block";
        if (capturePhotoBtn) capturePhotoBtn.disabled = false;

        await video.play();

        scanning = true;
        showCameraMessage("Đưa mã QR vào trước camera để quét.");
        scanQRCode();
    } catch (error) {
        console.error("Lỗi mở camera:", error);
        stopCamera();
        showCameraMessage("Không thể mở camera. Hãy kiểm tra quyền truy cập camera.");
    }
}

function extractProductCode(qrValue) {
    if (!qrValue) return "";

    let value = qrValue.trim();

    // QR chứa mã truy xuất OCOP
    if (value.startsWith("OCOP_TRACE:")) {
        return value.replace("OCOP_TRACE:", "").trim();
    }

    // QR chứa đường dẫn có mã truy xuất
    try {
        const url = new URL(value);

        const code = url.searchParams.get("code");
        if (code) return code.trim();

        const lastPart = url.pathname.split("/").filter(Boolean).pop();
        if (lastPart) return decodeURIComponent(lastPart).trim();

    } catch (error) {
        // QR chứa trực tiếp mã sản phẩm hoặc mã lô
    }

    return value;
}
async function scanQRCode() {
    if (!scanning || !video || video.readyState < 2) {
        if (scanning) animationId = requestAnimationFrame(scanQRCode);
        return;
    }

    try {
        let qrValue = "";

        if (qrDetector) {
            const barcodes = await qrDetector.detect(video);

            if (barcodes.length > 0) {
                qrValue = barcodes[0].rawValue;
            }
        }

        if (!qrValue && typeof window.jsQR === "function") {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;

            canvasContext.drawImage(video, 0, 0, canvas.width, canvas.height);

            const imageData = canvasContext.getImageData(
                0, 0, canvas.width, canvas.height
            );

            const result = window.jsQR(
                imageData.data,
                imageData.width,
                imageData.height
            );

            if (result) qrValue = result.data;
        }

        if (qrValue) {
            const code = extractProductCode(qrValue);
            stopCamera();

          if (code) {
    window.location.href =
        "trace-result.html?code=" + encodeURIComponent(code);
    } else {
    showCameraMessage("Mã QR không hợp lệ.");
    }

            return;
        }
    } catch (error) {
        console.debug("Đang tìm mã QR...", error);
    }

    if (scanning) animationId = requestAnimationFrame(scanQRCode);
}

function stopCamera() {
    scanning = false;

    if (animationId !== null) {
        cancelAnimationFrame(animationId);
        animationId = null;
    }

    if (cameraStream) {
        cameraStream.getTracks().forEach(function (track) {
            track.stop();
        });
        cameraStream = null;
    }

    if (video) {
        video.pause();
        video.srcObject = null;
        video.style.display = "none";
    }

    if (placeholder) placeholder.style.display = "flex";
    if (startCameraBtn) startCameraBtn.style.display = "inline-block";
    if (stopCameraBtn) stopCameraBtn.style.display = "none";
    if (capturePhotoBtn) capturePhotoBtn.disabled = true;
}

function showCameraMessage(message) {
    if (cameraMessage) cameraMessage.textContent = message;
}

window.addEventListener("pagehide", stopCamera);
