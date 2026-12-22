
const API_BASE = 'http://localhost:3000';
const PRODUCT_API = API_BASE + '/api/products';
const ORDER_API = API_BASE + '/api/orders';

let checkoutProducts = [];
let checkoutTotal = 0;

// ==========================================
// KHỞI TẠO TRANG THANH TOÁN
// ==========================================

document.addEventListener('DOMContentLoaded', async function () {
    const userJson =
        localStorage.getItem('ocopUser') ||
        localStorage.getItem('user');

    if (!userJson) {
        alert('Vui lòng đăng nhập để thanh toán!');
        window.location.href = 'login.html';
        return;
    }

    let user;

    try {
        user = JSON.parse(userJson);
    } catch (error) {
        alert('Thông tin đăng nhập không hợp lệ. Vui lòng đăng nhập lại!');
        window.location.href = 'login.html';
        return;
    }

    const token =
        localStorage.getItem('ocopToken') ||
        localStorage.getItem('token');

    if (!token) {
        alert('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại!');
        window.location.href = 'login.html';
        return;
    }

    const currentUserId =
        user.id ||
        user.MaNguoiDung ||
        user.ma_nguoi_dung;

    // Tự động điền họ tên
    const nameInput = document.getElementById('hoTen');

    if (nameInput) {
        nameInput.value =
            user.hoTen ||
            user.HoTen ||
            '';
    }

    // Tải thông tin đơn hàng
    await loadOrderSummary();

    // Tải địa chỉ đã lưu
    if (currentUserId) {
        await loadSavedAddresses(currentUserId);
    }

    // Gắn sự kiện đặt hàng
    const checkoutForm = document.getElementById('checkoutForm');

    if (checkoutForm) {
        checkoutForm.addEventListener('submit', handleCheckout);
    }

    // Cập nhật QR nếu đang chọn chuyển khoản
    updateQR();
});

// ==========================================
// TIỆN ÍCH
// ==========================================

function getToken() {
    return localStorage.getItem('ocopToken') ||
        localStorage.getItem('token') ||
        '';
}

function authHeaders() {
    return {
        'Authorization': 'Bearer ' + getToken()
    };
}

function formatMoney(value) {
    return new Intl.NumberFormat('vi-VN').format(
        Number(value) || 0
    ) + ' đ';
}

function formatDate(value) {
    if (!value) return 'Chưa cập nhật';

    const date = new Date(value);

    if (isNaN(date.getTime())) {
        return 'Chưa cập nhật';
    }

    return date.toLocaleDateString('vi-VN');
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

// ==========================================
// 1. TẢI TÓM TẮT GIỎ HÀNG
// ==========================================

async function loadOrderSummary() {
    const summaryContainer =
        document.getElementById('summary-items');

    const totalPriceEl =
        document.getElementById('summary-total-price');

    const cart = JSON.parse(
        localStorage.getItem('cart') || '[]'
    );

    if (!summaryContainer || !totalPriceEl) return;

    if (!cart.length) {
        summaryContainer.innerHTML =
            '<p style="color:red;">Giỏ hàng đang trống.</p>';

        totalPriceEl.textContent = '0 đ';
        return;
    }

    try {
        const response = await fetch(PRODUCT_API);

        const result = await response.json();

        if (!response.ok || !Array.isArray(result.data)) {
            throw new Error(
                result.message || 'Không tải được danh sách sản phẩm.'
            );
        }

        checkoutProducts = result.data;

        let html = '';
        checkoutTotal = 0;

        for (const item of cart) {
            const product = checkoutProducts.find(
                p => Number(p.MaSanPham) === Number(item.MaSanPham)
            );

            if (!product) {
                throw new Error(
                    'Không tìm thấy sản phẩm mã ' + item.MaSanPham
                );
            }

            const quantity = Number(item.SoLuong);

            if (!Number.isInteger(quantity) || quantity < 1) {
                throw new Error(
                    'Số lượng sản phẩm không hợp lệ.'
                );
            }

            const price = Number(product.GiaBan) || 0;
            const stock = Number(product.SoLuongConLai ?? 0);

            const isPreOrder =
                product.HinhThucBan === 'ban_truoc';

            if (product.TrangThai !== 'da_duyet') {
                throw new Error(
                    product.TenSanPham +
                    ' hiện chưa được duyệt hoặc không còn kinh doanh.'
                );
            }

            if (price <= 0) {
                throw new Error(
                    product.TenSanPham +
                    ' chưa có giá bán hợp lệ.'
                );
            }

            if (stock <= 0 || quantity > stock) {
                throw new Error(
                    product.TenSanPham +
                    ' chỉ còn ' + stock +
                    ' ' + (product.DonViTinh || '') +
                    ' có thể đặt.'
                );
            }

            // Kiểm tra dữ liệu mùa vụ
            if (isPreOrder) {
                if (!product.MuaVu) {
                    throw new Error(
                        product.TenSanPham +
                        ' chưa cập nhật mùa vụ.'
                    );
                }

                if (!product.NgayThuHoachDuKien) {
                    throw new Error(
                        product.TenSanPham +
                        ' chưa cập nhật ngày thu hoạch dự kiến.'
                    );
                }

                if (Number(product.SanLuongDuKien) <= 0) {
                    throw new Error(
                        product.TenSanPham +
                        ' chưa cập nhật sản lượng dự kiến.'
                    );
                }
            }

            const subTotal = price * quantity;

            checkoutTotal += subTotal;

            html += `
                <div style="
                    padding:12px;
                    margin-bottom:12px;
                    background:#fff;
                    border-radius:6px;
                    border:1px solid #e0e0e0;
                ">
                    <div style="display:flex;justify-content:space-between;gap:10px;">
                        <div style="font-weight:bold;">
                            ${escapeHTML(product.TenSanPham)}
                        </div>

                        <div style="font-weight:bold;color:#c62828;">
                            ${formatMoney(subTotal)}
                        </div>
                    </div>

                    <div style="font-size:13px;color:#555;margin-top:6px;">
                        Số lượng: ${quantity}
                        ${escapeHTML(product.DonViTinh || '')}
                    </div>

                    <div style="font-size:13px;color:#555;margin-top:4px;">
                        Đơn giá: ${formatMoney(price)}
                    </div>

                    ${isPreOrder ? `
                        <div style="
                            margin-top:10px;
                            padding:10px;
                            background:#e3f2fd;
                            border-left:4px solid #2196f3;
                            border-radius:4px;
                        ">
                            <div style="font-weight:bold;color:#1565c0;">
                                📅 ĐẶT TRƯỚC THEO MÙA VỤ
                            </div>

                            <div style="font-size:13px;margin-top:6px;">
                                Mùa vụ:
                                <b>${escapeHTML(product.MuaVu)}</b>
                            </div>

                            <div style="font-size:13px;margin-top:4px;">
                                Ngày thu hoạch dự kiến:
                                <b>${formatDate(product.NgayThuHoachDuKien)}</b>
                            </div>

                            <div style="font-size:13px;margin-top:4px;">
                                Sản lượng dự kiến:
                                ${Number(product.SanLuongDuKien).toLocaleString('vi-VN')}
                                ${escapeHTML(product.DonViTinh || '')}
                            </div>

                            <div style="font-size:13px;margin-top:4px;">
                                Số lượng còn nhận đặt:
                                <b>${stock.toLocaleString('vi-VN')}</b>
                                ${escapeHTML(product.DonViTinh || '')}
                            </div>
                        </div>
                    ` : `
                        <div style="
                            margin-top:8px;
                            color:#198754;
                            font-size:13px;
                            font-weight:bold;
                        ">
                            ✓ Sản phẩm có sẵn
                        </div>
                    `}
                </div>
            `;
        }

        summaryContainer.innerHTML = html;

        totalPriceEl.textContent = formatMoney(checkoutTotal);

        updateQR();

    } catch (error) {
        console.error('Lỗi tải tóm tắt đơn hàng:', error);

        summaryContainer.innerHTML = `
            <p style="color:red;">
                ${escapeHTML(error.message)}
            </p>
        `;

        totalPriceEl.textContent = '0 đ';
    }
}

// ==========================================
// 2. TẢI DANH SÁCH ĐỊA CHỈ ĐÃ LƯU
// ==========================================

async function loadSavedAddresses(userId) {
    try {
        const response = await fetch(
            `${API_BASE}/api/addresses/${encodeURIComponent(userId)}`,
            {
                headers: authHeaders()
            }
        );

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message || 'Không tải được địa chỉ.');
        }

        if (!result.success || !Array.isArray(result.data) ||
            result.data.length === 0) {
            return;
        }

        const selectGroup =
            document.getElementById('savedAddressGroup');

        const select =
            document.getElementById('savedAddressSelect');

        if (!selectGroup || !select) return;

        selectGroup.style.display = 'block';

        let html = `
            <option value="">
                -- Nhập địa chỉ mới --
            </option>
        `;

        result.data.forEach(addr => {
            html += `
                <option
                    value="${escapeHTML(addr.MaDiaChi)}"
                    data-ten="${escapeHTML(addr.TenNguoiNhan)}"
                    data-sdt="${escapeHTML(addr.SoDienThoai)}"
                    data-diachi="${escapeHTML(addr.DiaChi)}"
                >
                    ${escapeHTML(addr.TenNguoiNhan)}
                    - ${escapeHTML(addr.SoDienThoai)}
                    - ${escapeHTML(addr.DiaChi)}
                </option>
            `;
        });

        select.innerHTML = html;

        if (result.data.length > 0) {
            select.selectedIndex = 1;
            fillAddressFromSaved();
        }

    } catch (error) {
        console.error('Lỗi tải sổ địa chỉ:', error);
    }
}

// ==========================================
// 3. TỰ ĐỘNG ĐIỀN ĐỊA CHỈ
// ==========================================

function fillAddressFromSaved() {
    const select =
        document.getElementById('savedAddressSelect');

    if (!select || !select.value) return;

    const option = select.options[select.selectedIndex];

    document.getElementById('hoTen').value =
        option.getAttribute('data-ten') || '';

    document.getElementById('soDienThoai').value =
        option.getAttribute('data-sdt') || '';

    document.getElementById('diaChi').value =
        option.getAttribute('data-diachi') || '';
}

// ==========================================
// 4. ẨN / HIỆN MÃ QR
// ==========================================

function toggleQR() {
    updateQR();
}

function updateQR() {
    const paymentInput = document.querySelector(
        'input[name="payment"]:checked'
    );

    const qrArea =
        document.getElementById('qr-payment-area');

    const qrImg =
        document.getElementById('qr-code-img');

    if (!paymentInput || !qrArea || !qrImg) return;

    if (paymentInput.value === 'bank') {
        const bankId = '970436';
        const accountNo = '123456789';
        const accountName = 'OCOP NONG SAN';

        const description = 'Thanh toan don hang OCOP';

        const qrUrl =
            `https://img.vietqr.io/image/${bankId}-${accountNo}-compact2.png` +
            `?amount=${checkoutTotal}` +
            `&addInfo=${encodeURIComponent(description)}` +
            `&accountName=${encodeURIComponent(accountName)}`;

        qrImg.src = qrUrl;
        qrArea.style.display = 'block';

    } else {
        qrArea.style.display = 'none';
    }
}

// ==========================================
// 5. KIỂM TRA THÔNG TIN TRƯỚC KHI ĐẶT
// ==========================================

function validateCheckout() {
    const hoTen =
        document.getElementById('hoTen').value.trim();

    const soDienThoai =
        document.getElementById('soDienThoai').value.trim();

    const diaChi =
        document.getElementById('diaChi').value.trim();

    if (!hoTen || !soDienThoai || !diaChi) {
        throw new Error(
            'Vui lòng nhập đầy đủ họ tên, số điện thoại và địa chỉ.'
        );
    }

    if (!/^[0-9+\s.-]{9,15}$/.test(soDienThoai)) {
        throw new Error('Số điện thoại không hợp lệ.');
    }

    const cart = JSON.parse(
        localStorage.getItem('cart') || '[]'
    );

    if (!cart.length) {
        throw new Error('Giỏ hàng đang trống!');
    }

    return cart;
}

// ==========================================
// 6. GỬI ĐƠN HÀNG LÊN BACKEND
// ==========================================

async function handleCheckout(event) {
    event.preventDefault();

    const btn =
        document.getElementById('btnDatHang');

    if (btn.disabled) return;

    btn.disabled = true;
    btn.textContent = 'ĐANG XỬ LÝ...';

    try {
        const token = getToken();

        if (!token) {
            throw new Error('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại!');
        }

        const cart = validateCheckout();

        // Kiểm tra lại dữ liệu sản phẩm mới nhất
        const productResponse = await fetch(PRODUCT_API);

        const productResult = await productResponse.json();

        if (!productResponse.ok || !Array.isArray(productResult.data)) {
            throw new Error('Không thể kiểm tra lại sản phẩm.');
        }

        const latestProducts = productResult.data;

        for (const item of cart) {
            const product = latestProducts.find(
                p => Number(p.MaSanPham) === Number(item.MaSanPham)
            );

            if (!product) {
                throw new Error('Có sản phẩm không còn tồn tại.');
            }

            if (product.TrangThai !== 'da_duyet') {
                throw new Error(
                    product.TenSanPham +
                    ' hiện không còn được phép đặt hàng.'
                );
            }

            const quantity = Number(item.SoLuong);
            const stock = Number(product.SoLuongConLai ?? 0);

            if (!Number.isInteger(quantity) ||
                quantity < 1 ||
                quantity > stock) {
                throw new Error(
                    product.TenSanPham +
                    ' không đủ số lượng. Số lượng còn lại: ' + stock
                );
            }

            if (product.HinhThucBan === 'ban_truoc') {
                if (!product.MuaVu ||
                    !product.NgayThuHoachDuKien ||
                    Number(product.SanLuongDuKien) <= 0) {
                    throw new Error(
                        product.TenSanPham +
                        ' chưa có đủ thông tin mùa vụ.'
                    );
                }
            }
        }

        // Backend lấy người mua từ JWT.
        // Không gửi MaNguoiDung từ trình duyệt.
        const orderData = {
            CartItems: cart.map(item => ({
                MaSanPham: Number(item.MaSanPham),
                SoLuong: Number(item.SoLuong)
            })),

            GhiChu: document.getElementById('ghiChu').value.trim()
        };

        const response = await fetch(ORDER_API, {
            method: 'POST',

            headers: {
                'Content-Type': 'application/json',
                'Authorization': 'Bearer ' + token
            },

            body: JSON.stringify(orderData)
        });

        const result = await response.json();

        if (!response.ok || !result.success) {
            throw new Error(
                result.message || 'Có lỗi xảy ra khi đặt hàng.'
            );
        }

        const order = result.data || result;

        const orderId =
            order.MaDonHang || 'Đã ghi nhận';

        // Xác định loại đơn từ dữ liệu sản phẩm thực tế
        const hasPreOrder = cart.some(item => {
            const product = latestProducts.find(
                p => Number(p.MaSanPham) === Number(item.MaSanPham)
            );

            return product &&
                product.HinhThucBan === 'ban_truoc';
        });

        let message = '';

        if (hasPreOrder) {
            message =
                '🎉 ĐẶT TRƯỚC THEO MÙA VỤ THÀNH CÔNG!\n\n' +
                'Mã đơn hàng: ' + orderId + '\n\n' +
                'Đơn hàng đã được ghi nhận.\n' +
                'Vui lòng theo dõi lịch sử mua hàng để cập nhật trạng thái.';
        } else {
            message =
                '🎉 ĐẶT HÀNG THÀNH CÔNG!\n\n' +
                'Mã đơn hàng: ' + orderId + '\n\n' +
                'Vui lòng theo dõi lịch sử mua hàng.';
        }

        alert(message);

        // Chỉ xóa giỏ hàng sau khi backend xác nhận thành công
        localStorage.removeItem('cart');
        localStorage.removeItem('isPreOrder');

        window.location.href = 'history.html';

    } catch (error) {
        console.error('Lỗi đặt hàng:', error);

        alert('Không thể đặt hàng: ' + error.message);

        btn.disabled = false;
        btn.textContent = 'XÁC NHẬN ĐẶT HÀNG';
    }
}
