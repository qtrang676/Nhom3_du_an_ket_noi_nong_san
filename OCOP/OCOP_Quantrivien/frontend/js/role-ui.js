// ==========================================
// HIỂN THỊ THEO VAI TRÒ (dùng chung cho nhiều trang)
// - Giỏ hàng: chỉ người mua (và khách chưa đăng nhập) mới thấy
// - Admin: tên hiển thị bỏ chữ "OCOP"
// ==========================================
(function () {
    function normalizeRole(value) {
        return String(value || '').trim().toLowerCase()
            .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
            .replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, '_')
            .replace(/^_+|_+$/g, '');
    }

    function getUser() {
        try {
            return JSON.parse(
                localStorage.getItem('ocopUser') ||
                localStorage.getItem('user') || 'null'
            );
        } catch (e) {
            return null;
        }
    }

    const user = getUser();
    const role = user ? normalizeRole(user.vaiTro || user.role) : '';

    const ADMIN_ROLES = ['admin', 'quan_tri_vien', 'can_bo_kiem_dinh',
        'nhan_vien_kiem_dinh', 'co_quan_quan_ly'];
    const SELLER_ROLES = ['nong_dan_htx', 'co_so_san_xuat', 'nong_dan_hop_tac_xa'];

    const isAdmin = ADMIN_ROLES.includes(role);
    const isSeller = SELLER_ROLES.includes(role);
    const noCart = isAdmin || isSeller;

    // Admin và cơ sở sản xuất không được vào trang giỏ hàng, thanh toán
    const page = location.pathname.split('/').pop().toLowerCase();
    if (noCart && (page === 'cart.html' || page === 'checkout.html')) {
        alert('Chỉ tài khoản người mua mới dùng được giỏ hàng.');
        location.replace('products.html');
        return;
    }

    function apply() {
        // Ẩn mọi liên kết Giỏ hàng với Admin và cơ sở sản xuất
        if (noCart) {
            document.querySelectorAll('a[href="cart.html"]').forEach(function (a) {
                a.style.display = 'none';
            });
        }

        // Admin: bỏ chữ "OCOP" trong tên hiển thị
        if (isAdmin) {
            const nameEl = document.getElementById('user-name-display');
            if (nameEl) {
                nameEl.innerText = nameEl.innerText
                    .replace(/\s*\bOCOP\b\s*/gi, ' ')
                    .trim();
            }
        }
    }

    // Chạy sau khi các file JS khác của trang đã điền tên người dùng
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function () {
            setTimeout(apply, 0);
        });
    } else {
        setTimeout(apply, 0);
    }
    window.addEventListener('load', apply);
})();
