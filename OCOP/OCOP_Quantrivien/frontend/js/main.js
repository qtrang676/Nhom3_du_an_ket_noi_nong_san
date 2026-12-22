document.addEventListener("DOMContentLoaded", function () {
    checkLogin();
    updateCartCount();
    fetchProducts();
});

async function fetchProducts() {
    try {
        const response = await fetch('http://localhost:3000/api/products');
        const result = await response.json();

        if (result.success && result.data) {
            renderProducts(result.data);
        } else {
            document.getElementById('product-list').innerHTML = '<p style="text-align:center; width:100%;">Không có sản phẩm nào.</p>';
        }
    } catch (error) {
        console.error("Lỗi khi lấy sản phẩm:", error);
        document.getElementById('product-list').innerHTML = '<p style="text-align:center; width:100%;">Lỗi kết nối đến server Backend.</p>';
    }
}

function renderProducts(products) {
    const container = document.getElementById('product-list');
    let htmlContent = "";

    products.forEach(sp => {
        const priceNum = Number(sp.GiaBan);
        const formattedPrice = (!isNaN(priceNum) && priceNum > 0)
            ? new Intl.NumberFormat('vi-VN').format(priceNum) + ' đ'
            : 'Liên hệ';

        let donVi = sp.DonViTinh ? ` / ${sp.DonViTinh}` : '';
        const imageUrl = sp.HinhAnh ? sp.HinhAnh : 'images/cam-sanh.jpg';

        htmlContent += `
            <div class="product-card" onclick="xemChiTiet(${sp.MaSanPham})" style="cursor: pointer;">
                <img src="${imageUrl}" alt="${sp.TenSanPham}">
                <div class="product-info">
                    <div class="product-name">${sp.TenSanPham}</div>
                    <div style="color: #d9534f; font-weight: bold; font-size: 18px; margin: 8px 0;">
                        ${formattedPrice} <span style="font-size: 14px; color: #888;">${donVi}</span>
                    </div>
                    <div style="font-size: 13px; color: #555; margin-bottom: 5px;">
                        🌱 Mùa vụ: <b>${sp.MuaVu || 'Đang cập nhật'}</b>
                    </div>
                    <div style="font-size: 13px; color: #555; margin-bottom: 5px;">
                        🏪 Người bán: <b>${sp.TenCoSo || 'Đang cập nhật'}</b>
                    </div>
                    <div class="location">
                        📍 ${sp.DiaPhuong || 'Đang cập nhật'}
                    </div>
                    <div style="margin-top: 10px;">
                        <button onclick="event.stopPropagation(); addToCart(${sp.MaSanPham})" style="width: 100%; padding: 10px; background: #ff9800; color: white; border: none; border-radius: 4px; font-weight: bold; cursor: pointer;">Thêm vào giỏ</button>
                    </div>
                </div>
            </div>
        `;
    });

    container.innerHTML = htmlContent;
}

function checkLogin() {
    const userJson = localStorage.getItem('ocopUser') || localStorage.getItem('user');

    const guestMenu = document.getElementById('guest-menu');
    const userMenu = document.getElementById('user-menu');
    const userNameDisplay = document.getElementById('user-name-display');
    const btnLogout = document.getElementById('btn-logout');

    if (userJson) {
        const user = JSON.parse(userJson);
        if (guestMenu) guestMenu.style.display = 'none';
        if (userMenu) userMenu.style.display = 'block'; // Hiển thị khối dropdown

        // Bắt đúng tên 'hoTen' (chữ h thường)
        if (userNameDisplay) {
            userNameDisplay.innerText = user.hoTen || user.HoTen || user.tenDangNhap || 'Người dùng';
        }
    } else {
        if (guestMenu) guestMenu.style.display = 'inline-flex';
        if (userMenu) userMenu.style.display = 'none';
    }

    if (btnLogout) {
        btnLogout.addEventListener('click', function (e) {
            e.preventDefault();
            localStorage.removeItem('ocopUser'); localStorage.removeItem('ocopToken');
            localStorage.removeItem('user'); localStorage.removeItem('token');
            window.location.href = 'index.html'; // Về trang chủ
        });
    }
}

// HÀM ĐÓNG MỞ MENU
function toggleMenu(event) {
    event.stopPropagation();
    const menu = document.getElementById('dropdown-content');
    if (menu) menu.classList.toggle('show');
}

// Đóng menu khi bấm ra ngoài
window.onclick = function (event) {
    const menu = document.getElementById('dropdown-content');
    if (menu && menu.classList.contains('show')) {
        if (!event.target.closest('.user-dropdown')) {
            menu.classList.remove('show');
        }
    }
}

function addToCart(maSanPham) {
    let cart = JSON.parse(localStorage.getItem('cart')) || [];
    const index = cart.findIndex(item => item.MaSanPham === maSanPham);
    if (index > -1) {
        cart[index].SoLuong += 1;
    } else {
        cart.push({ MaSanPham: maSanPham, SoLuong: 1 });
    }
    localStorage.setItem('cart', JSON.stringify(cart));
    alert('Đã thêm vào giỏ hàng!');
    updateCartCount();
}

function updateCartCount() {
    let cart = JSON.parse(localStorage.getItem('cart')) || [];
    let totalCount = cart.reduce((sum, item) => sum + item.SoLuong, 0);
    const cartCountEl = document.getElementById('cart-count');
    if (cartCountEl) cartCountEl.innerText = totalCount;
}

function xemChiTiet(id) {
    window.location.href = `product-detail.html?id=${id}`;
}

function timKiem() {
    const keyword = document.getElementById('searchInput').value;
    if (keyword.trim() !== "") {
        window.location.href = `products.html?search=${encodeURIComponent(keyword)}`;
    }
}