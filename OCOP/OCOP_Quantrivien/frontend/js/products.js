let products = [];
let selectedLocation = '';
let selectedCategory = '';

// Theo địa chỉ đang mở trang, không ghi cứng http/https
const API_BASE = 'http://localhost:3000';
const API_URL = API_BASE + '/api/products';

// ==========================================
// VAI TRÒ NGƯỜI DÙNG
// ==========================================
function normalizeRole(value) {
    return String(value || '').trim().toLowerCase()
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '');
}

function getCurrentUser() {
    try {
        return JSON.parse(
            localStorage.getItem('ocopUser') ||
            localStorage.getItem('user') || '{}'
        );
    } catch (e) {
        return {};
    }
}

function getRole() {
    const user = getCurrentUser();
    const role = normalizeRole(user.vaiTro || user.role);

    if (role === 'co_so_san_xuat' ||
        role === 'nong_dan_hop_tac_xa') {
        return 'nong_dan_htx';
    }

    return role;
}

const currentRole = getRole();
const isAdmin = currentRole === 'admin';
const isSeller = currentRole === 'nong_dan_htx';
// Chỉ Nông dân/HTX được thêm, sửa, xóa sản phẩm và quản lý vùng nguyên liệu.
// Quản trị viên chỉ xem và duyệt, không có các nút quản lý.
const canManage = isSeller;

function authHeaders() {
    const token = localStorage.getItem('ocopToken') ||
                  localStorage.getItem('token');

    return token
        ? { 'Authorization': 'Bearer ' + token }
        : {};
}

function checkLogin() {
    const userJson = localStorage.getItem('ocopUser') ||
                     localStorage.getItem('user');

    const guestMenu = document.getElementById('guest-menu');
    const userMenu = document.getElementById('user-menu');
    const userNameDisplay = document.getElementById('user-name-display');
    const btnLogout = document.getElementById('btn-logout');

    if (userJson) {
        let user = {};

        try {
            user = JSON.parse(userJson) || {};
        } catch (e) {
            user = {};
        }

        if (guestMenu) guestMenu.style.display = 'none';
        if (userMenu) userMenu.style.display = 'block';

        // Hiện tên người dùng giống trang chủ
        if (userNameDisplay) {
            userNameDisplay.innerText =
                user.hoTen || user.HoTen ||
                user.tenDangNhap || user.TenDangNhap ||
                user.username || 'Người dùng';
        }

        // Thay mục trong menu tài khoản theo vai trò
        const accountOrdersLink =
            document.getElementById('account-orders-link');

        if (accountOrdersLink) {
            if (isSeller) {
                accountOrdersLink.href = 'products.html?view=orders';
                accountOrdersLink.innerHTML = `
                    <i class="fas fa-box"></i>
                    Quản lý đơn hàng
                `;
            } else {
                accountOrdersLink.href = 'history.html';
                accountOrdersLink.innerHTML = `
                    <i class="fas fa-history"></i>
                    Lịch sử mua hàng
                `;
            }
        }
    } else {
        if (guestMenu) guestMenu.style.display = 'inline-flex';
        if (userMenu) userMenu.style.display = 'none';
    }

    // Menu quản trị kinh doanh chỉ dành cho admin
    const businessMenu = document.getElementById('businessDropdown');

    if (businessMenu && !isAdmin) {
        businessMenu.style.display = 'none';
    }

    if (btnLogout) {
        btnLogout.addEventListener('click', function (e) {
            e.preventDefault();

            localStorage.removeItem('ocopUser');
            localStorage.removeItem('ocopToken');
            localStorage.removeItem('user');
            localStorage.removeItem('token');

            window.location.href = 'index.html';
        });
    }
}
// ==========================================
// ĐÓNG MỞ MENU DROPDOWN
// ==========================================
function toggleMenu(event) {
    event.stopPropagation();

    const menu = document.getElementById('dropdown-content');

    if (menu) {
        menu.classList.toggle('show');
    }
}

window.onclick = function (event) {
    const menu = document.getElementById('dropdown-content');

    if (menu && menu.classList.contains('show')) {
        if (!event.target.closest('.user-dropdown')) {
            menu.classList.remove('show');
        }
    }
};

// ==========================================
// THANH CÔNG CỤ QUẢN LÝ
// ==========================================
function renderManageToolbar() {
    if (!canManage && !isAdmin) return;

    const list = document.getElementById('product-list-page');

    if (!list || document.getElementById('manage-toolbar')) return;

    const bar = document.createElement('div');

    bar.id = 'manage-toolbar';

    bar.style.cssText =
        'display:flex;gap:10px;flex-wrap:wrap;' +
        'justify-content:center;margin-bottom:20px;';

    const btnStyle =
        'padding:10px 16px;background:#198754;color:#fff;' +
        'border:none;border-radius:6px;font-weight:bold;cursor:pointer;';

    // Admin: chỉ có nút Lô sản xuất
    // Cơ sở (Nông dân/HTX): Thêm sản phẩm và Vùng nguyên liệu
    bar.innerHTML = isAdmin
        ? `
        <button style="${btnStyle}"
            onclick="location.href='lots.html'">
            Lô sản xuất
        </button>
    `
        : `
        <button style="${btnStyle}"
            onclick="location.href='add-product.html'">
            + Thêm sản phẩm
        </button>

        <button style="${btnStyle}"
            onclick="location.href='regions.html'">
            Vùng nguyên liệu
        </button>
    `;

    list.parentNode.insertBefore(bar, list);
}

// ==========================================
// TIỆN ÍCH
// ==========================================

function normalizeLocation(value) {
    return String(value || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/Đ/g, 'D')
        .toLowerCase()
        .trim()
        .replace(/\s+/g, ' ');
}

function escapeHTML(value) {
    return String(value ?? '').replace(/[&<>"']/g, char => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    })[char]);
}

// Định dạng ngày YYYY-MM-DD thành DD/MM/YYYY
// Tránh lỗi lệch ngày do múi giờ
function formatDate(value) {
    if (!value) return 'Đang cập nhật';

    const dateString = String(value).substring(0, 10);
    const parts = dateString.split('-');

    if (parts.length !== 3) return 'Đang cập nhật';

    const [year, month, day] = parts;

    if (!year || !month || !day) {
        return 'Đang cập nhật';
    }

    return `${day}/${month}/${year}`;
}

function getProvince(address) {
    if (!address) return '';

    const parts = String(address)
        .split(',')
        .map(item => item.trim())
        .filter(Boolean);

    if (!parts.length) return '';

    let province = parts[parts.length - 1]
        .replace(/^(tỉnh|thành phố|tp\.?)\s+/i, '')
        .trim();

    const normalized = normalizeLocation(province);

    if (!province ||
        normalized.includes('chua cap nhat') ||
        normalized === 'null' ||
        normalized === 'undefined') {
        return '';
    }

    return province;
}

function getProductProvinces(product) {
    const addressText = [
        product.DiaPhuong,
        product.DiaChiCoSo
    ].filter(Boolean).join(' | ');

    const addresses = addressText.split('|')
        .map(item => item.trim())
        .filter(Boolean);

    const provinces = new Map();

    addresses.forEach(address => {
        const province = getProvince(address);

        if (!province) return;

        const key = normalizeLocation(province);

        if (!provinces.has(key)) {
            provinces.set(key, province);
        }
    });

    return [...provinces.values()];
}

// ==========================================
// BỘ LỌC SẢN PHẨM
// ==========================================
function renderFilters() {
    const locationSection =
        document.getElementById('locationFilterList');

    const categorySection =
        document.getElementById('categoryFilterList');

    const locations = new Map();
    const categories = new Map();

    products.forEach(product => {
        getProductProvinces(product).forEach(province => {
            const key = normalizeLocation(province);

            if (!locations.has(key)) {
                locations.set(key, province);
            }
        });

        if (product.NhomSanPham) {
            const cat = product.NhomSanPham.trim();

            if (!categories.has(cat)) {
                categories.set(cat, cat);
            }
        }
    });

    if (locationSection) {
        const sortedLocations = [...locations.values()]
            .sort((a, b) => a.localeCompare(b, 'vi'));

        locationSection.innerHTML = `
            <button class="filter-btn"
                onclick="setFilter('location', '')"
                style="background:${selectedLocation === '' ? '#4caf50' : '#c5e1a5'};
                color:${selectedLocation === '' ? '#fff' : '#333'};">
                Tất cả địa phương
            </button>

            ${sortedLocations.map(loc => `
                <button class="filter-btn"
                    onclick="setFilter('location', '${escapeHTML(loc)}')"
                    style="background:${
                        normalizeLocation(selectedLocation) === normalizeLocation(loc)
                            ? '#4caf50' : '#c5e1a5'
                    };
                    color:${
                        normalizeLocation(selectedLocation) === normalizeLocation(loc)
                            ? '#fff' : '#333'
                    };">
                    ${escapeHTML(loc)}
                </button>
            `).join('')}
        `;
    }

    if (categorySection) {
        const sortedCategories = [...categories.values()].sort();

        categorySection.innerHTML = `
            <button class="filter-btn"
                onclick="setFilter('category', '')"
                style="background:${selectedCategory === '' ? '#4caf50' : '#c5e1a5'};
                color:${selectedCategory === '' ? '#fff' : '#333'};">
                Tất cả loại
            </button>

            ${sortedCategories.map(cat => `
                <button class="filter-btn"
                    onclick="setFilter('category', '${escapeHTML(cat)}')"
                    style="background:${
                        selectedCategory === cat ? '#4caf50' : '#c5e1a5'
                    };
                    color:${selectedCategory === cat ? '#fff' : '#333'};">
                    ${escapeHTML(cat)}
                </button>
            `).join('')}
        `;
    }
}

// ==========================================
// NHÃN TRẠNG THÁI DUYỆT
// ==========================================
function statusBadge(sp) {
    const map = {
        cho_duyet: ['Chờ duyệt', '#fff3cd', '#856404'],
        da_duyet: ['Đã duyệt', '#d4edda', '#155724'],
        tu_choi: ['Bị từ chối', '#f8d7da', '#721c24'],
        ngung_kinh_doanh: ['Ngừng kinh doanh', '#e2e3e5', '#383d41']
    };

    const [text, bg, color] =
        map[sp.TrangThai] || [sp.TrangThai || '', '#eee', '#333'];

    const reason =
        sp.TrangThai === 'tu_choi' && sp.LyDoTuChoi
            ? `<div style="font-size:12px;color:#721c24;margin-top:4px;">
                Lý do: ${escapeHTML(sp.LyDoTuChoi)}
               </div>`
            : '';

    return `
        <div style="margin-top:6px;">
            <span style="
                display:inline-block;
                padding:3px 9px;
                border-radius:10px;
                font-size:12px;
                font-weight:bold;
                background:${bg};
                color:${color};
            ">
                ${escapeHTML(text)}
            </span>
            ${reason}
        </div>
    `;
}

// ==========================================
// HIỂN THỊ DANH SÁCH SẢN PHẨM
// ==========================================
function renderProducts(listToRender) {
    const container = document.getElementById('product-list-page');

    if (!container) return;

    if (listToRender.length === 0) {
        container.innerHTML =
            '<p style="text-align:center;width:100%;">Không tìm thấy sản phẩm nào.</p>';
        return;
    }

    let htmlContent = '';

    listToRender.forEach(sp => {
        const priceNum = Number(sp.GiaBan);
        const stock = Number(sp.SoLuongConLai ?? 0);

        const stockText = stock.toLocaleString('vi-VN', {
            maximumFractionDigits: 2
        });

        const formattedPrice =
            (!isNaN(priceNum) && priceNum > 0)
                ? new Intl.NumberFormat('vi-VN').format(priceNum) + ' đ'
                : 'Liên hệ';

        const donVi = sp.DonViTinh ? ` / ${sp.DonViTinh}` : '';

        const isPreOrder = sp.HinhThucBan === 'ban_truoc';

        const provinces = getProductProvinces(sp);

        const showLocation = provinces.length > 0
            ? provinces.join(', ')
            : (sp.DiaPhuong || 'Đang cập nhật');

        const uniqueId = `qty_${sp.MaSanPham}`;

        let imageContent = `
            <div style="
                width:120px;
                height:120px;
                background:#eee;
                display:flex;
                align-items:center;
                justify-content:center;
                color:#888;
                border-radius:5px;
                flex-shrink:0;
            ">
                Chưa có ảnh
            </div>
        `;

        if (sp.HinhAnh) {
            imageContent = `
                <img src="${escapeHTML(sp.HinhAnh)}"
                    alt="${escapeHTML(sp.TenSanPham)}"
                    style="
                        width:120px;
                        height:120px;
                        object-fit:cover;
                        border-radius:5px;
                    ">
            `;
        }

        // ==========================================
        // THÔNG TIN MÙA VỤ VÀ HÌNH THỨC BÁN
        // CẢ HAI LOẠI SẢN PHẨM ĐỀU HIỂN THỊ MÙA VỤ
        // ==========================================

        const hasSeasonInfo = Boolean(
            sp.MuaVu || sp.NgayThuHoachDuKien
        );

        let saleInfo = '';

        if (isPreOrder) {
            // SẢN PHẨM BÁN TRƯỚC
            saleInfo = `
                <div style="
                    margin-top:10px;
                    padding:10px;
                    background:#e3f2fd;
                    border-radius:6px;
                    border-left:4px solid #2196f3;
                ">
                    <div style="
                        font-weight:bold;
                        color:#1565c0;
                        margin-bottom:8px;
                    ">
                        📅 ĐẶT TRƯỚC THEO MÙA VỤ
                    </div>

                    <div style="font-size:13px;margin-bottom:5px;">
                        🌱 <strong>Mùa vụ:</strong>
                        ${escapeHTML(sp.MuaVu || 'Đang cập nhật')}
                    </div>

                    <div style="font-size:13px;margin-bottom:5px;">
                        📅 <strong>Ngày thu hoạch dự kiến:</strong>
                        ${formatDate(sp.NgayThuHoachDuKien)}
                    </div>

                    <div style="font-size:13px;margin-bottom:5px;">
                        📦 <strong>Sản lượng dự kiến:</strong>
                        ${Number(sp.SanLuongDuKien || 0).toLocaleString('vi-VN')}
                        ${escapeHTML(sp.DonViTinh || '')}
                    </div>

                    <div style="
                        font-size:13px;
                        font-weight:bold;
                        color:${stock > 0 ? '#198754' : '#dc3545'};
                    ">
                        🛒 <strong>Số lượng còn nhận đặt:</strong>
                        ${stockText}
                        ${escapeHTML(sp.DonViTinh || '')}
                    </div>
                </div>
            `;
        } else {
            // SẢN PHẨM CÓ SẴN
            saleInfo = `
                ${hasSeasonInfo ? `
                    <div style="
                        margin-top:10px;
                        padding:9px 10px;
                        background:#f1f8e9;
                        border-radius:6px;
                        border-left:4px solid #8bc34a;
                    ">
                        <div style="
                            font-weight:bold;
                            color:#33691e;
                            margin-bottom:6px;
                            font-size:13px;
                        ">
                            🌱 THÔNG TIN MÙA VỤ
                        </div>

                        ${sp.MuaVu ? `
                            <div style="font-size:13px;margin-bottom:4px;">
                                <strong>Mùa vụ:</strong>
                                ${escapeHTML(sp.MuaVu)}
                            </div>
                        ` : ''}

                        ${sp.NgayThuHoachDuKien ? `
                            <div style="font-size:13px;">
                                <strong>Ngày thu hoạch dự kiến:</strong>
                                ${formatDate(sp.NgayThuHoachDuKien)}
                            </div>
                        ` : ''}
                    </div>
                ` : ''}

                <div style="
                    margin-top:7px;
                    font-size:14px;
                    font-weight:600;
                    color:${stock > 0 ? '#198754' : '#dc3545'};
                ">
                    ${stock > 0
                        ? `Còn lại: ${stockText} ${escapeHTML(sp.DonViTinh || '')}`
                        : 'Đã hết hàng'}
                </div>
            `;
        }

        // ==========================================
        // NÚT QUẢN LÝ
        // ==========================================
        const manageFooter = `
            <div style="
                display:flex;
                justify-content:flex-end;
                gap:10px;
                margin-top:15px;
                border-top:1px dashed #ccc;
                padding-top:15px;
            ">
                <button onclick="editProduct(${Number(sp.MaSanPham)})"
                    style="
                        padding:8px 18px;
                        background:#0d6efd;
                        color:white;
                        border:none;
                        border-radius:4px;
                        font-weight:bold;
                        cursor:pointer;
                    ">
                    Sửa
                </button>

                <button onclick="deleteProduct(${Number(sp.MaSanPham)})"
                    style="
                        padding:8px 18px;
                        background:#dc3545;
                        color:white;
                        border:none;
                        border-radius:4px;
                        font-weight:bold;
                        cursor:pointer;
                    ">
                    Xóa
                </button>
            </div>
        `;

        // ==========================================
        // NÚT DÀNH CHO NGƯỜI MUA
        // ==========================================
        let buyerFooter = '';

        if (stock > 0) {
            buyerFooter = `
                <div style="
                    display:flex;
                    align-items:center;
                    justify-content:space-between;
                    flex-wrap:wrap;
                    gap:10px;
                    margin-top:15px;
                    border-top:1px dashed #ccc;
                    padding-top:15px;
                ">
                    <div style="
                        display:flex;
                        align-items:center;
                        gap:10px;
                    ">
                        <button onclick="changeQty('${uniqueId}',-1)"
                            style="
                                padding:5px 12px;
                                background:#eee;
                                border:1px solid #ccc;
                                border-radius:4px;
                                cursor:pointer;
                                font-weight:bold;
                            ">
                            -
                        </button>

                        <input type="number"
                            id="${uniqueId}"
                            value="1"
                            min="1"
                            max="${stock}"
                            style="
                                width:55px;
                                text-align:center;
                                padding:5px;
                                border:1px solid #ccc;
                                border-radius:4px;
                            ">

                        <button onclick="changeQty('${uniqueId}',1)"
                            style="
                                padding:5px 12px;
                                background:#eee;
                                border:1px solid #ccc;
                                border-radius:4px;
                                cursor:pointer;
                                font-weight:bold;
                            ">
                            +
                        </button>
                    </div>

                    <div style="
                        display:flex;
                        gap:10px;
                        flex-wrap:wrap;
                    ">
                        ${isPreOrder
                            ? `
                                <button onclick="preOrder(${Number(sp.MaSanPham)},'${uniqueId}')"
                                    style="
                                        padding:8px 15px;
                                        background:#2196f3;
                                        color:white;
                                        border:none;
                                        border-radius:4px;
                                        font-weight:bold;
                                        cursor:pointer;
                                    ">
                                    📅 Đặt trước
                                </button>
                            `
                            : `
                                <button onclick="addToCart(${Number(sp.MaSanPham)},'${uniqueId}')"
                                    style="
                                        padding:8px 15px;
                                        background:#ff9800;
                                        color:white;
                                        border:none;
                                        border-radius:4px;
                                        font-weight:bold;
                                        cursor:pointer;
                                    ">
                                    🛒 Thêm vào giỏ
                                </button>

                                <button onclick="buyNow(${Number(sp.MaSanPham)},'${uniqueId}')"
                                    style="
                                        padding:8px 15px;
                                        background:#4caf50;
                                        color:white;
                                        border:none;
                                        border-radius:4px;
                                        font-weight:bold;
                                        cursor:pointer;
                                    ">
                                    Mua ngay
                                </button>
                            `
                        }
                    </div>
                </div>
            `;
        } else {
            buyerFooter = `
                <div style="
                    margin-top:15px;
                    padding:10px;
                    text-align:center;
                    color:#dc3545;
                    border-top:1px dashed #ccc;
                ">
                    Sản phẩm đã hết số lượng có thể bán/đặt trước.
                </div>
            `;
        }

        // ==========================================
        // THẺ SẢN PHẨM
        // ==========================================
        htmlContent += `
            <div class="product-card">
                <div style="display:flex;cursor:pointer;"
                    onclick="xemChiTiet(${Number(sp.MaSanPham)})">

                    ${imageContent}

                    <div style="
                        margin-left:15px;
                        flex:1;
                        display:flex;
                        flex-direction:column;
                        justify-content:center;
                    ">
                        <div style="
                            font-size:16px;
                            font-weight:bold;
                            margin-bottom:5px;
                        ">
                            ${escapeHTML(sp.TenSanPham)}
                        </div>

                        <div style="
                            font-size:13px;
                            color:#555;
                            margin-bottom:3px;
                        ">
                            Loại: ${escapeHTML(sp.NhomSanPham || 'Chưa rõ')}
                        </div>

                        <div style="
                            font-size:13px;
                            color:#555;
                            margin-bottom:3px;
                        ">
                            Cơ sở: ${escapeHTML(sp.TenCoSo || 'Chưa cập nhật')}
                        </div>

                        <div style="
                            font-size:13px;
                            color:#555;
                            margin-bottom:8px;
                        ">
                            Địa phương: ${escapeHTML(showLocation)}
                        </div>

                        <div style="
                            font-size:18px;
                            font-weight:bold;
                            color:#c62828;
                        ">
                            ${formattedPrice}

                            <span style="
                                font-size:14px;
                                font-weight:normal;
                                color:#555;
                            ">
                                ${escapeHTML(donVi)}
                            </span>
                        </div>

                        ${saleInfo}

                        ${(canManage || isAdmin) ? statusBadge(sp) : ''}
                    </div>
                </div>

                ${canManage ? manageFooter : (isAdmin ? '' : buyerFooter)}
            </div>
        `;
    });

    container.innerHTML = htmlContent;
}

// ==========================================
// THAY ĐỔI SỐ LƯỢNG
// ==========================================
function changeQty(inputId, delta) {
    const input = document.getElementById(inputId);

    if (!input) return;

    const max = Number(input.max || 999999);
    let quantity = parseInt(input.value, 10) || 1;

    quantity += delta;

    if (quantity < 1) quantity = 1;
    if (quantity > max) quantity = max;

    input.value = quantity;
}

// ==========================================
// LỌC SẢN PHẨM
// ==========================================
function setFilter(type, value) {
    if (type === 'location') selectedLocation = value;
    if (type === 'category') selectedCategory = value;

    renderFilters();
    updateFilters();
}

function updateFilters() {
    const searchInput =
        document.getElementById('searchInputPage');

    const keyword = searchInput
        ? searchInput.value.toLowerCase().trim()
        : '';

    let filtered = products;

    // Lọc theo địa phương
    if (selectedLocation) {
        filtered = filtered.filter(product =>
            getProductProvinces(product).some(province =>
                normalizeLocation(province) ===
                normalizeLocation(selectedLocation)
            )
        );
    }

    // Lọc theo loại sản phẩm
    if (selectedCategory) {
        filtered = filtered.filter(product =>
            product.NhomSanPham &&
            product.NhomSanPham.trim() === selectedCategory
        );
    }

    // Lọc theo tên sản phẩm
    if (keyword !== '') {
        filtered = filtered.filter(sp =>
            (sp.TenSanPham || '').toLowerCase().includes(keyword)
        );
    }

    // Cập nhật số lượng sản phẩm đang hiển thị
    const countElement =
        document.getElementById('totalProducts');

    if (countElement) {
        countElement.textContent = filtered.length;
    }

    renderProducts(filtered);
}

function timKiemTrangSanPham() {
    updateFilters();
}

function xoaBoLoc() {
    selectedLocation = '';
    selectedCategory = '';

    const searchInput =
        document.getElementById('searchInputPage');

    if (searchInput) {
        searchInput.value = '';
    }

    renderFilters();
    updateFilters();
}

// ==========================================
// TẢI DANH SÁCH SẢN PHẨM
// ==========================================
async function loadProducts() {
    try {
        // Người bán xem sản phẩm của mình
        // Người mua và khách xem danh sách công khai
        const url = (canManage || isAdmin)
            ? API_URL + '/mine'
            : API_URL;

        const response = await fetch(url, {
            headers: authHeaders()
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.message || 'Lỗi tải sản phẩm.'
            );
        }

        products = Array.isArray(data.data)
            ? data.data
            : [];

        renderManageToolbar();
        renderFilters();
        updateFilters();

    } catch (error) {
        console.error('Lỗi gọi API:', error);

        const container =
            document.getElementById('product-list-page');

        if (container) {
            container.innerHTML = `
                <p style="
                    color:red;
                    width:100%;
                    text-align:center;
                ">
                    ${escapeHTML(
                        error.message ||
                        'Lỗi kết nối đến server Backend.'
                    )}
                </p>
            `;
        }
    }
}

// ==========================================
// SỬA / XÓA SẢN PHẨM
// ==========================================
function editProduct(id) {
    if (!canManage) {
        alert('Bạn không có quyền sửa sản phẩm.');
        return;
    }

    window.location.href =
        'edit-product.html?id=' + encodeURIComponent(id);
}

async function deleteProduct(id) {
    if (!canManage) {
        alert('Bạn không có quyền xóa sản phẩm.');
        return;
    }

    if (!confirm(
        'Bạn có chắc chắn muốn xóa sản phẩm này không?'
    )) return;

    try {
        const response = await fetch(`${API_URL}/${id}`, {
            method: 'DELETE',
            headers: authHeaders()
        });

        const result = await response.json().catch(() => ({}));

        if (!response.ok) {
            throw new Error(
                result.message || 'Xóa sản phẩm thất bại.'
            );
        }

        alert(result.message || 'Xóa sản phẩm thành công.');

        await loadProducts();

    } catch (error) {
        console.error('Lỗi xóa sản phẩm:', error);

        alert(error.message || 'Không thể xóa sản phẩm.');
    }
}

// ==========================================
// GIỎ HÀNG
// ==========================================
function updateCartCount() {
    let cart = [];

    try {
        cart = JSON.parse(
            localStorage.getItem('cart') || '[]'
        );
    } catch (e) {
        cart = [];
    }

    const totalCount = cart.reduce(
        (sum, item) => sum + Number(item.SoLuong || 0),
        0
    );

    const cartCountEl =
        document.getElementById('cart-count');

    if (cartCountEl) {
        cartCountEl.innerText = totalCount;
    }
}

// ==========================================
// KIỂM TRA SỐ LƯỢNG MUA
// ==========================================
function getSelectedQuantity(inputId, product) {
    const input = document.getElementById(inputId);

    const quantity = input ? Number(input.value) : 1;
    const stock = Number(product.SoLuongConLai || 0);

    if (!Number.isInteger(quantity) || quantity < 1) {
        alert('Vui lòng nhập số lượng hợp lệ!');
        return null;
    }

    if (stock <= 0) {
        alert('Sản phẩm đã hết số lượng!');
        return null;
    }

    if (quantity > stock) {
        alert(
            `Chỉ còn ${stock} ${product.DonViTinh || ''}!`
        );
        return null;
    }

    return quantity;
}

// ==========================================
// THÊM VÀO GIỎ HÀNG
// ==========================================
function addToCart(maSanPham, inputId) {
    const product = products.find(
        sp => Number(sp.MaSanPham) === Number(maSanPham)
    );

    if (!product) {
        alert('Không tìm thấy sản phẩm!');
        return;
    }

    if (product.HinhThucBan === 'ban_truoc') {
        alert(
            'Sản phẩm này cần sử dụng chức năng Đặt trước theo mùa vụ!'
        );
        return;
    }

    const quantity = getSelectedQuantity(inputId, product);

    if (quantity === null) return;

    let cart = [];

    try {
        cart = JSON.parse(
            localStorage.getItem('cart') || '[]'
        );
    } catch (e) {
        cart = [];
    }

    const index = cart.findIndex(
        item => Number(item.MaSanPham) === Number(maSanPham)
    );

    const currentQuantity = index >= 0
        ? Number(cart[index].SoLuong || 0)
        : 0;

    if (
        currentQuantity + quantity >
        Number(product.SoLuongConLai || 0)
    ) {
        alert(
            `Sản phẩm chỉ còn ${product.SoLuongConLai} ${product.DonViTinh || ''}!`
        );
        return;
    }

    if (index >= 0) {
        cart[index].SoLuong =
            currentQuantity + quantity;
    } else {
        cart.push({
            MaSanPham: Number(maSanPham),
            SoLuong: quantity
        });
    }

    localStorage.setItem('cart', JSON.stringify(cart));

    alert('Đã thêm sản phẩm vào giỏ hàng!');

    updateCartCount();
}

// ==========================================
// MUA NGAY
// ==========================================
function buyNow(maSanPham, inputId) {
    const product = products.find(
        sp => Number(sp.MaSanPham) === Number(maSanPham)
    );

    if (!product) {
        alert('Không tìm thấy sản phẩm!');
        return;
    }

    if (product.HinhThucBan === 'ban_truoc') {
        alert(
            'Đây là sản phẩm đặt trước theo mùa vụ. Vui lòng chọn Đặt trước!'
        );
        return;
    }

    const quantity = getSelectedQuantity(inputId, product);

    if (quantity === null) return;

    localStorage.setItem('cart', JSON.stringify([{
        MaSanPham: Number(maSanPham),
        SoLuong: quantity
    }]));

    window.location.href = 'checkout.html';
}

// ==========================================
// ĐẶT TRƯỚC THEO MÙA VỤ
// ==========================================
function preOrder(maSanPham, inputId) {
    const product = products.find(
        sp => Number(sp.MaSanPham) === Number(maSanPham)
    );

    if (!product) {
        alert('Không tìm thấy sản phẩm!');
        return;
    }

    if (product.HinhThucBan !== 'ban_truoc') {
        alert(
            'Sản phẩm này không thuộc hình thức đặt trước!'
        );
        return;
    }

    if (!product.NgayThuHoachDuKien) {
        alert(
            'Sản phẩm chưa cập nhật ngày thu hoạch dự kiến!'
        );
        return;
    }

    if (!product.MuaVu) {
        alert(
            'Sản phẩm chưa cập nhật thông tin mùa vụ!'
        );
        return;
    }

    const quantity = getSelectedQuantity(inputId, product);

    if (quantity === null) return;

    const harvestDate =
        formatDate(product.NgayThuHoachDuKien);

    const confirmed = confirm(
        `XÁC NHẬN ĐẶT TRƯỚC SẢN PHẨM\n\n` +
        `Tên sản phẩm: ${product.TenSanPham}\n` +
        `Mùa vụ: ${product.MuaVu}\n` +
        `Ngày thu hoạch dự kiến: ${harvestDate}\n` +
        `Số lượng: ${quantity} ${product.DonViTinh || ''}\n` +
        `Đơn giá: ${Number(product.GiaBan || 0).toLocaleString('vi-VN')} đ\n\n` +
        `Bạn có muốn tiếp tục đặt trước không?`
    );

    if (!confirmed) return;

    localStorage.setItem('cart', JSON.stringify([{
        MaSanPham: Number(maSanPham),
        SoLuong: quantity
    }]));

    // Backend tự xác định loại đơn từ HinhThucBan trong database
    localStorage.removeItem('isPreOrder');

    window.location.href = 'checkout.html';
}

// ==========================================
// XEM CHI TIẾT SẢN PHẨM
// ==========================================
function xemChiTiet(id) {
    window.location.href =
        `product-detail.html?id=${id}`;
}

// ==========================================
// QUẢN LÝ ĐƠN HÀNG DÀNH CHO NÔNG DÂN/HTX
// ==========================================

let farmerOrders = [];
let selectedOrderStatus = 'all';

const ORDER_API = API_BASE + '/api/orders';

const ORDER_STATUS = {
    cho_xac_nhan: {
        text: 'Chờ xác nhận',
        color: '#fff3cd',
        textColor: '#856404'
    },
    da_xac_nhan: {
        text: 'Đã xác nhận',
        color: '#cce5ff',
        textColor: '#004085'
    },
    dang_giao_hang: {
        text: 'Đang giao hàng',
        color: '#d1ecf1',
        textColor: '#0c5460'
    },
    hoan_thanh: {
        text: 'Hoàn thành',
        color: '#d4edda',
        textColor: '#155724'
    },
    da_huy: {
        text: 'Đã hủy',
        color: '#f8d7da',
        textColor: '#721c24'
    },
    da_thanh_toan: {
        text: 'Đã thanh toán',
        color: '#e2e3e5',
        textColor: '#383d41'
    }
};

// Chỉ HTX mới nhìn thấy khu vực quản lý đơn hàng
function initFarmerOrders() {
    const section = document.getElementById('farmer-orders-section');
    const mainLayout = document.querySelector('.main-layout');

    if (!section) return;

    const params = new URLSearchParams(window.location.search);
    const showOrders = params.get('view') === 'orders';

    // Chỉ HTX mới được mở trang quản lý đơn hàng
    if (showOrders && !isSeller) {
        alert('Bạn không có quyền quản lý đơn hàng.');
        window.location.href = 'products.html';
        return;
    }

    if (isSeller && showOrders) {
        section.style.display = 'block';

        if (mainLayout) {
            mainLayout.style.display = 'none';
        }

        loadFarmerOrders();
    } else {
        section.style.display = 'none';

        if (mainLayout) {
            mainLayout.style.display = 'flex';
        }
    }
}

// Lấy danh sách đơn hàng của cơ sở
async function loadFarmerOrders() {
    const container = document.getElementById('farmer-orders-list');

    if (!container || !isSeller) return;

    container.innerHTML = '<p>Đang tải danh sách đơn hàng...</p>';

    try {
        const response = await fetch(ORDER_API + '/farmer', {
            method: 'GET',
            headers: authHeaders()
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message || 'Không thể tải đơn hàng.');
        }

        farmerOrders = Array.isArray(result.data) ? result.data : [];

        renderFarmerOrderSummary();
        renderFarmerOrderTabs();
        renderFarmerOrders();

    } catch (error) {
        console.error('Lỗi tải đơn hàng HTX:', error);

        container.innerHTML = `
            <p style="color:#dc3545;text-align:center;">
                ${escapeHTML(error.message)}
            </p>
            <div style="text-align:center;">
                <button class="order-action order-confirm"
                    onclick="loadFarmerOrders()">
                    Thử tải lại
                </button>
            </div>
        `;
    }
}

// Thống kê đơn hàng
function renderFarmerOrderSummary() {
    const container = document.getElementById('farmer-order-summary');

    if (!container) return;

    const count = status =>
        farmerOrders.filter(order => order.TrangThai === status).length;

    container.innerHTML = `
        <div class="order-summary-card">
            <strong>${farmerOrders.length}</strong>
            Tổng đơn hàng
        </div>

        <div class="order-summary-card">
            <strong>${count('cho_xac_nhan')}</strong>
            Chờ xác nhận
        </div>

        <div class="order-summary-card">
            <strong>${count('da_xac_nhan')}</strong>
            Đã xác nhận
        </div>

        <div class="order-summary-card">
            <strong>${count('dang_giao_hang')}</strong>
            Đang giao
        </div>

        <div class="order-summary-card">
            <strong>${count('hoan_thanh')}</strong>
            Hoàn thành
        </div>
    `;
}

// Các tab trạng thái
function renderFarmerOrderTabs() {
    const container = document.getElementById('farmer-order-tabs');

    if (!container) return;

    const tabs = [
        ['all', 'Tất cả'],
        ['cho_xac_nhan', 'Chờ xác nhận'],
        ['da_xac_nhan', 'Đã xác nhận'],
        ['dang_giao_hang', 'Đang giao hàng'],
        ['hoan_thanh', 'Hoàn thành'],
        ['da_huy', 'Đã hủy']
    ];

    container.innerHTML = tabs.map(([value, label]) => `
        <button
            class="order-tab ${selectedOrderStatus === value ? 'active' : ''}"
            onclick="filterFarmerOrders('${value}')">
            ${label}
        </button>
    `).join('');
}

// Lọc đơn hàng
function filterFarmerOrders(status) {
    selectedOrderStatus = status;

    renderFarmerOrderTabs();
    renderFarmerOrders();
}

// Lấy thông tin trạng thái
function getOrderStatusBadge(status) {
    const item = ORDER_STATUS[status] || {
        text: status || 'Không xác định',
        color: '#eee',
        textColor: '#333'
    };

    return `
        <span style="
            display:inline-block;
            padding:6px 11px;
            border-radius:20px;
            background:${item.color};
            color:${item.textColor};
            font-size:12px;
            font-weight:bold;
        ">
            ${escapeHTML(item.text)}
        </span>
    `;
}

// Hiển thị danh sách đơn hàng
function renderFarmerOrders() {
    const container = document.getElementById('farmer-orders-list');

    if (!container) return;

    let orders = farmerOrders;

    if (selectedOrderStatus !== 'all') {
        orders = orders.filter(order =>
            order.TrangThai === selectedOrderStatus
        );
    }

    if (orders.length === 0) {
        container.innerHTML = `
            <div style="
                padding:35px 15px;
                text-align:center;
                color:#777;
                background:#f8f9fa;
                border-radius:8px;
            ">
                <i class="fas fa-box-open"
                    style="font-size:35px;margin-bottom:12px;"></i>

                <p>Không có đơn hàng ở trạng thái này.</p>
            </div>
        `;
        return;
    }

    container.innerHTML = orders.map(order => {
        const id = Number(order.MaDonHang);
        const status = order.TrangThai;

        const details = Array.isArray(order.ChiTiet)
            ? order.ChiTiet
            : (Array.isArray(order.chiTiet) ? order.chiTiet : []);

       const buyerName = order.HoTen || 'Người mua';

        const phone = order.SoDienThoai || 'Chưa cập nhật';

        const total = Number(
            order.TongTien || order.TongGiaTri || 0
        );

        const date = order.NgayDat
            ? new Date(order.NgayDat).toLocaleString('vi-VN')
            : 'Chưa cập nhật';

       const detailHTML = details.length
    ? details.map(item => {
        const name = item.TenSanPham || 'Sản phẩm';
        const quantity = Number(item.SoLuong || 0);
        const price = Number(item.DonGia || 0);
        const thanhTien = Number(
            item.ThanhTien || quantity * price
        );

        return `
            <div style="
                display:flex;
                align-items:center;
                justify-content:space-between;
                gap:12px;
                padding:10px 0;
                border-bottom:1px dashed #ddd;
            ">
                <div style="display:flex;align-items:center;gap:12px;">
                    ${
                        item.HinhAnh
                            ? `<img src="${escapeHTML(item.HinhAnh)}"
                                alt="${escapeHTML(name)}"
                                style="width:55px;height:55px;
                                object-fit:cover;border-radius:5px;">`
                            : ''
                    }

                    <div>
                        <strong>${escapeHTML(name)}</strong>
                        <div style="font-size:13px;color:#777;">
                            Số lượng: ${quantity.toLocaleString('vi-VN')}
                        </div>
                        <div style="font-size:13px;color:#777;">
                            Đơn giá: ${price.toLocaleString('vi-VN')} đ
                        </div>
                    </div>
                </div>

                <strong style="color:#c62828;white-space:nowrap;">
                    ${thanhTien.toLocaleString('vi-VN')} đ
                </strong>
            </div>
        `;
    }).join('')
    : '<p>Không có thông tin chi tiết sản phẩm.</p>';
        let actionHTML = '';

        if (status === 'cho_xac_nhan') {
            actionHTML = `
                <button class="order-action order-confirm"
                    onclick="updateFarmerOrder(${id}, 'confirm')">
                    <i class="fas fa-check"></i>
                    Xác nhận đơn hàng
                </button>
            `;
        } else if (status === 'da_xac_nhan') {
            actionHTML = `
                <button class="order-action order-ship"
                    onclick="updateFarmerOrder(${id}, 'ship')">
                    <i class="fas fa-truck"></i>
                    Xác nhận giao hàng
                </button>
            `;
        } else if (status === 'dang_giao_hang') {
            actionHTML = `
                <span style="color:#0c5460;font-weight:600;">
                    <i class="fas fa-truck"></i>
                    Đang chờ người mua xác nhận nhận hàng
                </span>
            `;
        } else if (status === 'hoan_thanh') {
            actionHTML = `
                <span style="color:#198754;font-weight:600;">
                    <i class="fas fa-check-circle"></i>
                    Đơn hàng đã hoàn thành
                </span>
            `;
        } else if (status === 'da_huy') {
            actionHTML = `
                <span style="color:#dc3545;font-weight:600;">
                    Đơn hàng đã bị hủy
                </span>
            `;
        }

        return `
            <div class="order-card">
                <div class="order-card-header">
                    <div>
                        <strong style="font-size:17px;">
                            Đơn hàng #${id}
                        </strong>

                        <div style="
                            color:#777;
                            font-size:13px;
                            margin-top:5px;
                        ">
                            Ngày đặt: ${escapeHTML(date)}
                        </div>
                    </div>

                    <div>
                        ${getOrderStatusBadge(status)}
                    </div>
                </div>

                <div style="margin-bottom:12px;">
                    <p style="margin:5px 0;">
                        <i class="fas fa-user"></i>
                        <strong>Người mua:</strong>
                        ${escapeHTML(buyerName)}
                    </p>

                    <p style="margin:5px 0;">
                        <i class="fas fa-phone"></i>
                        <strong>Số điện thoại:</strong>
                        ${escapeHTML(phone)}
                    </p>
                </div>

                <div style="
                    background:#f8f9fa;
                    border-radius:7px;
                    padding:12px;
                ">
                    <strong>Chi tiết sản phẩm</strong>
                    ${detailHTML}
                </div>

                <div style="
                    text-align:right;
                    margin-top:12px;
                    font-size:17px;
                    color:#c62828;
                ">
                    Tổng tiền:
                    <strong>
                        ${total.toLocaleString('vi-VN')} đ
                    </strong>
                </div>

                <div style="
                    display:flex;
                    justify-content:flex-end;
                    margin-top:15px;
                ">
                    ${actionHTML}
                </div>
            </div>
        `;
    }).join('');
}

// HTX xác nhận đơn hoặc xác nhận giao hàng
async function updateFarmerOrder(id, action) {
    if (!isSeller) {
        alert('Bạn không có quyền thực hiện thao tác này.');
        return;
    }

    const isConfirm = action === 'confirm';
const message = isConfirm
    ? `Bạn có chắc chắn muốn xác nhận đơn hàng #${id}?`
    : `Bạn xác nhận đã giao đơn hàng #${id} cho người mua?`;

    if (!confirm(message)) return;

    const endpoint = isConfirm
        ? `${ORDER_API}/${id}/confirm`
        : `${ORDER_API}/${id}/ship`;

    try {
        const response = await fetch(endpoint, {
            method: 'PUT',
            headers: {
                ...authHeaders(),
                'Content-Type': 'application/json'
            }
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(
                result.message || 'Cập nhật đơn hàng thất bại.'
            );
        }

        alert(result.message || (
            isConfirm
                ? 'Đã xác nhận đơn hàng.'
                : 'Đã xác nhận giao hàng.'
        ));

        await loadFarmerOrders();

    } catch (error) {
        console.error('Lỗi cập nhật đơn hàng:', error);
        alert(error.message || 'Không thể cập nhật đơn hàng.');
    }
}

// ==========================================
// KHỞI CHẠY
// ==========================================
document.addEventListener('DOMContentLoaded', function () {
    checkLogin();
    updateCartCount();
    loadProducts();

    // Khởi chạy khu vực quản lý đơn hàng cho Nông dân/HTX
    initFarmerOrders();
});

