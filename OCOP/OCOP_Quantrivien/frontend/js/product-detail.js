
const API_URL = window.location.origin + '/api/products/';
const NO_DATA = 'Chưa cập nhật';

// ==========================================
// TIỆN ÍCH
// ==========================================

function getElement(id) {
    return document.getElementById(id);
}

function setText(id, value) {
    const element = getElement(id);
    if (!element) return;

    element.textContent =
        value !== null &&
        value !== undefined &&
        String(value).trim() !== ''
            ? value
            : NO_DATA;
}

function formatDate(value) {
    if (!value) return NO_DATA;

    const date = String(value).slice(0, 10);
    const parts = date.split('-');

    if (parts.length !== 3) return date;

    return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function showState(message) {
    const state = getElement('detailState');
    const body = getElement('detailBody');

    if (state) {
        state.textContent = message;
        state.style.display = 'block';
    }

    if (body) body.style.display = 'none';
}

function createElement(tag, content, className) {
    const element = document.createElement(tag);

    if (content !== undefined && content !== null) {
        element.textContent = content;
    }

    if (className) element.className = className;

    return element;
}

// ==========================================
// CHUYỂN TAB CHI TIẾT
// ==========================================

function showDetail(id, button) {
    document.querySelectorAll('.detail-panel').forEach(panel => {
        panel.classList.remove('active');
    });

    document.querySelectorAll('.detail-tab').forEach(tab => {
        tab.classList.remove('active');
    });

    const panel = getElement(id);

    if (panel) panel.classList.add('active');
    if (button) button.classList.add('active');
}

// Cho phép HTML gọi hàm onclick
window.showDetail = showDetail;

// ==========================================
// HIỂN THỊ QUY TRÌNH SẢN XUẤT
// ==========================================

function renderProcess(processes) {
    const list = getElement('processList');
    if (!list) return;

    list.innerHTML = '';

    if (!Array.isArray(processes) || processes.length === 0) {
        list.appendChild(
            createElement('p', 'Chưa có dữ liệu quy trình sản xuất.')
        );
        return;
    }

    processes.forEach((step, index) => {
        const item = createElement('div', '', 'process-item');

        item.appendChild(
            createElement('span', String(index + 1).padStart(2, '0'))
        );

        const content = document.createElement('div');

        content.appendChild(
            createElement('h3', step.TenGiaiDoan || NO_DATA)
        );

        content.appendChild(
            createElement('p', step.MoTa || NO_DATA)
        );

        const details = [];

        if (step.DiaDiem) {
            details.push('Địa điểm: ' + step.DiaDiem);
        }

        if (step.NgayBatDau) {
            details.push('Ngày bắt đầu: ' + formatDate(step.NgayBatDau));
        }

        if (step.NgayKetThuc) {
            details.push('Ngày kết thúc: ' + formatDate(step.NgayKetThuc));
        }

        if (details.length) {
            content.appendChild(
                createElement('p', details.join(' | '))
            );
        }

        item.appendChild(content);
        list.appendChild(item);
    });
}

// ==========================================
// HIỂN THỊ CHỨNG NHẬN
// ==========================================

function renderCertificates(certificates, product) {
    const box = getElement('certificateList');
    if (!box) return;

    box.innerHTML = '';

    if (product.SoSaoOCOP) {
        const stars = createElement(
            'p',
            'Hạng OCOP: ' + product.SoSaoOCOP + ' sao'
        );

        stars.style.fontWeight = 'bold';
        box.appendChild(stars);
    }

    if (!Array.isArray(certificates) || certificates.length === 0) {
        box.appendChild(
            createElement('p', 'Chưa có thông tin chứng nhận.')
        );
        return;
    }

    certificates.forEach(cert => {
        const item = createElement('div', '', 'certificate-box');

        item.appendChild(
            createElement('div', '★', 'certificate-icon')
        );

        const info = document.createElement('div');

        info.appendChild(
            createElement('h3', cert.TenChungNhan || NO_DATA)
        );

        info.appendChild(
            createElement('p', 'Số chứng nhận: ' + (cert.SoChungNhan || NO_DATA))
        );

        info.appendChild(
            createElement('p', 'Đơn vị cấp: ' + (cert.DonViCap || NO_DATA))
        );

        info.appendChild(
            createElement(
                'p',
                'Ngày cấp: ' + formatDate(cert.NgayCap) +
                ' | Ngày hết hạn: ' + formatDate(cert.NgayHetHan)
            )
        );

        info.appendChild(
            createElement('p', 'Trạng thái: ' + (cert.TrangThai || NO_DATA))
        );

        item.appendChild(info);
        box.appendChild(item);
    });
}

// ==========================================
// HIỂN THỊ THÔNG TIN BỔ SUNG
// ==========================================

function renderExtra(product) {
    const grid = getElement('extraInfo');
    if (!grid) return;

    grid.innerHTML = '';

    const fields = [
        ['Thành phần', product.ThanhPhan],
        ['Hướng dẫn sử dụng', product.HuongDanSuDung],
        ['Bảo quản', product.BaoQuan],
        ['Giá bán', product.GiaBan ? Number(product.GiaBan).toLocaleString('vi-VN') + ' đ' : null],
        ['Đơn vị tính', product.DonViTinh],
        ['Sản lượng dự kiến', product.SanLuongDuKien],
        ['Số lượng còn lại', product.SoLuongConLai],
        ['Mùa vụ', product.MuaVu],
        ['Hình thức bán', product.HinhThucBan]
    ];

    fields.forEach(([label, value]) => {
        if (value === null || value === undefined || value === '') return;

        const item = document.createElement('div');

        item.appendChild(createElement('span', label));
        item.appendChild(createElement('strong', value));

        grid.appendChild(item);
    });
}

// ==========================================
// HIỂN THỊ THÔNG TIN SẢN PHẨM
// ==========================================

function renderProduct(product) {
    if (!product) {
        showState('Không tìm thấy dữ liệu sản phẩm.');
        return;
    }

    // QUAN TRỌNG:
    // Backend trả LoSanXuat là một mảng
    const lots = Array.isArray(product.LoSanXuat)
        ? product.LoSanXuat
        : [];

    // Lấy lô sản xuất đầu tiên để hiển thị thông tin chính
    const lot = lots.length > 0 ? lots[0] : null;

    // Lấy tất cả vùng nguyên liệu
    const regions = Array.isArray(product.VungNguyenLieu)
        ? product.VungNguyenLieu
        : [];

    // Đường dẫn ảnh
    const image = getElement('detailImage');

    if (image) {
        image.alt = product.TenSanPham || 'Sản phẩm OCOP';

        if (product.HinhAnh) {
            image.src = product.HinhAnh;
            image.onerror = function () {
                image.onerror = null;
                image.removeAttribute('src');
                image.alt = 'Không tải được ảnh';
            };
        } else {
            image.removeAttribute('src');
            image.alt = 'Chưa có ảnh sản phẩm';
        }
    }

    document.title = (product.TenSanPham || 'Chi tiết sản phẩm')
        + ' | OCOP Traceability';

    // THÔNG TIN CHÍNH
    setText('detailTitle', (product.TenSanPham || '').toUpperCase());
    setText('productName', product.TenSanPham);

    setText(
        'productOcop',
        product.SoSaoOCOP
            ? 'OCOP ' + product.SoSaoOCOP + ' sao'
            : NO_DATA
    );

    setText('productCode', product.MaSanPhamOCOP);
    setText('productProducer', product.TenCoSo);
    setText('productAddress', product.DiaChiCoSo || product.DiaPhuong);

    setText(
        'productDate',
        lot ? formatDate(lot.NgaySanXuat) : null
    );

    // THÔNG TIN NGUYÊN LIỆU
    setText(
        'materialSource',
        regions.length
            ? regions.map(region => region.TenVung).filter(Boolean).join(', ')
            : lot?.TenVung
    );

    setText('materialType', product.NhomSanPham);

    // THÔNG TIN NGUỒN GỐC
    const regionNames = regions
        .map(region => {
            return [region.TenVung, region.DiaChi]
                .filter(Boolean)
                .join(' - ');
        })
        .filter(Boolean);

    setText(
        'originArea',
        regionNames.length
            ? regionNames.join('; ')
            : lot?.TenVung
    );

    setText(
        'originLot',
        lots.length
            ? lots.map(item => item.MaSoLo).filter(Boolean).join(', ')
            : null
    );

    setText('originFactory', product.TenCoSo);
    setText('originAddress', product.DiaChiCoSo || product.DiaPhuong);

    setText(
        'originHarvest',
        lots.length
            ? lots.map(item => formatDate(item.NgayThuHoach)).join(', ')
            : null
    );

    setText(
        'originExpiry',
        lots.length
            ? lots.map(item => formatDate(item.HanSuDung)).join(', ')
            : null
    );

    // MÔ TẢ SẢN PHẨM
    setText('productDescription', product.MoTa);

    // CÁC THÔNG TIN KHÁC
    renderProcess(product.QuaTrinh);
    renderCertificates(product.ChungNhan, product);
    renderExtra(product);

    // HIỂN THỊ TRANG
    const state = getElement('detailState');
    const body = getElement('detailBody');

    if (state) state.style.display = 'none';
    if (body) body.style.display = 'block';
}

// ==========================================
// TẢI CHI TIẾT SẢN PHẨM TỪ BACKEND
// ==========================================

async function loadProduct() {
    const params = new URLSearchParams(window.location.search);
    const id = params.get('id');

    if (!id || !/^\d+$/.test(id) || Number(id) <= 0) {
        setText('detailTitle', 'KHÔNG TÌM THẤY');
        showState('Mã sản phẩm không hợp lệ. Hãy chọn sản phẩm từ danh sách.');
        return;
    }

    try {
        const response = await fetch(
            API_URL + encodeURIComponent(id)
        );

        const result = await response.json();

        if (!response.ok || result.success === false) {
            throw new Error(
                result.message || 'Không tìm thấy sản phẩm.'
            );
        }

        renderProduct(result.data);

    } catch (error) {
        console.error('Lỗi tải chi tiết sản phẩm:', error);

        setText('detailTitle', 'KHÔNG TÌM THẤY');

        showState(
            'Không tải được thông tin sản phẩm: ' + error.message
        );
    }
}

// ==========================================
// KHỞI CHẠY
// ==========================================

document.addEventListener('DOMContentLoaded', loadProduct);
