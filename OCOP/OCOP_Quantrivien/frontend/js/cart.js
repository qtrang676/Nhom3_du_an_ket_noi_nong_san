document.addEventListener("DOMContentLoaded", function () {
    loadCart();
});

const API_URL = 'http://localhost:3000/api/products';

async function loadCart() {
    // 1. Lấy giỏ hàng từ localStorage
    let cart = JSON.parse(localStorage.getItem('cart')) || [];
    const container = document.getElementById('cart-content');

    if (cart.length === 0) {
        container.innerHTML = `
            <div class="empty-cart">
                <p>Giỏ hàng của bạn đang trống!</p>
                <a href="products.html" style="color: #4caf50; font-weight: bold;">Tiếp tục mua sắm</a>
            </div>
        `;
        return;
    }

    // 2. Lấy thông tin sản phẩm từ API để hiển thị
    try {
        const response = await fetch(API_URL);
        const result = await response.json();

        if (result.success && result.data) {
            renderCart(cart, result.data);
        }
    } catch (error) {
        console.error("Lỗi tải giỏ hàng:", error);
        container.innerHTML = '<p style="text-align:center; color:red;">Lỗi kết nối đến server Backend.</p>';
    }
}

function renderCart(cart, allProducts) {
    const container = document.getElementById('cart-content');
    let html = `
        <table class="cart-table">
            <thead>
                <tr>
                    <th>Hình ảnh</th>
                    <th>Tên sản phẩm</th>
                    <th>Đơn giá</th>
                    <th>Số lượng</th>
                    <th>Thành tiền</th>
                    <th>Thao tác</th>
                </tr>
            </thead>
            <tbody>
    `;
    let totalPrice = 0;

    cart.forEach(item => {
        const product = allProducts.find(p => p.MaSanPham === item.MaSanPham);

        if (product) {
            const price = product.GiaBan || 0;
            const subTotal = price * item.SoLuong;
            totalPrice += subTotal;

            const formattedPrice = new Intl.NumberFormat('vi-VN').format(price) + ' đ';
            const formattedSubTotal = new Intl.NumberFormat('vi-VN').format(subTotal) + ' đ';
            const imageUrl = product.HinhAnh ? product.HinhAnh : 'images/cam-sanh.jpg';

            html += `
                <tr>
                    <td><img src="${imageUrl}" class="cart-item-img" alt="${product.TenSanPham}"></td>
                    <td style="font-weight: bold;">${product.TenSanPham}</td>
                    <td style="color: #d9534f; font-weight: bold;">${formattedPrice}</td>
                    <td>
                        <input type="number" class="qty-input" value="${item.SoLuong}" min="1" 
                               onchange="updateQuantity(${product.MaSanPham}, this.value)">
                    </td>
                    <td style="color: #d9534f; font-weight: bold;">${formattedSubTotal}</td>
                    <td><button class="btn-remove" onclick="removeItem(${product.MaSanPham})">Xóa</button></td>
                </tr>
            `;
        }
    });

    html += `</tbody></table>
        <div class="cart-summary">
            <div class="total-price">Tổng cộng: ${new Intl.NumberFormat('vi-VN').format(totalPrice)} đ</div>
            <button class="btn-checkout" onclick="tienHanhDatHang()">TIẾN HÀNH ĐẶT HÀNG</button>
        </div>
    `;

    container.innerHTML = html;
}

function updateQuantity(maSanPham, newQty) {
    newQty = parseInt(newQty);
    if (newQty < 1) newQty = 1;

    let cart = JSON.parse(localStorage.getItem('cart')) || [];
    const index = cart.findIndex(item => item.MaSanPham === maSanPham);

    if (index > -1) {
        cart[index].SoLuong = newQty;
        localStorage.setItem('cart', JSON.stringify(cart));
        loadCart(); // Tải lại giao diện để cập nhật tiền
    }
}

function removeItem(maSanPham) {
    if (confirm("Bạn có chắc muốn xóa sản phẩm này khỏi giỏ hàng?")) {
        let cart = JSON.parse(localStorage.getItem('cart')) || [];
        cart = cart.filter(item => item.MaSanPham !== maSanPham);
        localStorage.setItem('cart', JSON.stringify(cart));
        loadCart();
    }
}

function tienHanhDatHang() {
    // Kiểm tra xem đã đăng nhập chưa
    const user = localStorage.getItem('user') || localStorage.getItem('userInfo');
    if (!user) {
        alert("Vui lòng đăng nhập để tiến hành đặt hàng!");
        window.location.href = "login.html";
        return;
    }

    window.location.href = "checkout.html";
}