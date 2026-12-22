// ==========================================
// MENU TÀI KHOẢN THEO VAI TRÒ (dùng chung mọi trang)
// - Người mua: có "Lịch sử mua hàng", "Theo dõi đơn hàng"
// - Nông dân/HTX: ẩn 2 mục trên, thay bằng "Quản lý đơn hàng"
// - Quản trị viên: ẩn 2 mục trên
// ==========================================
(function () {
    const ADMIN_ROLES = ['admin', 'quan_tri', 'quan_tri_vien', 'can_bo_kiem_dinh',
        'nhan_vien_kiem_dinh', 'co_quan_quan_ly'];
    const SELLER_ROLES = ['nong_dan_htx', 'co_so_san_xuat', 'nong_dan_hop_tac_xa'];

    const ORDERS_URL = 'products.html?view=orders';
    const ADMIN_URL = 'admin-business.html';

    function normalizeRole(value) {
        return String(value || '').trim().toLowerCase()
            .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
            .replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, '_')
            .replace(/^_+|_+$/g, '');
    }

    function getRole() {
        try {
            const user = JSON.parse(
                localStorage.getItem('ocopUser') ||
                localStorage.getItem('user') || '{}'
            ) || {};
            return normalizeRole(user.vaiTro || user.role);
        } catch (e) {
            return '';
        }
    }

    const role = getRole();
    const isAdmin = ADMIN_ROLES.includes(role);
    const isSeller = SELLER_ROLES.includes(role);

    // Người mua và khách chưa đăng nhập: giữ nguyên menu
    if (!isAdmin && !isSeller) return;

    // Mở thẳng trang của người mua thì chuyển về trang đúng vai trò
    const page = window.location.pathname.split('/').pop().toLowerCase();
    if (page === 'history.html' || page === 'track-order.html') {
        window.location.replace(isSeller ? ORDERS_URL : ADMIN_URL);
        return;
    }

    function isHistory(a) {
        return /history\.html/i.test(a.getAttribute('href') || '') ||
            /lịch sử mua hàng/i.test(a.textContent);
    }

    function isTracking(a) {
        return /track-order\.html/i.test(a.getAttribute('href') || '') ||
            /theo dõi đơn/i.test(a.textContent);
    }

    function fixMenu() {
        document.querySelectorAll(
            '#dropdown-content, .user-dropdown-content'
        ).forEach(menu => {
            // Admin: thêm "Duyệt sản phẩm" lên đầu menu
            if (isAdmin && !menu.querySelector('a[href="admin-product-review.html"]')) {
                const a = document.createElement('a');
                a.href = 'admin-product-review.html';
                a.innerHTML = '<i class="fas fa-check-circle"></i> Duyệt sản phẩm';
                menu.prepend(a);
            }

            const links = [...menu.querySelectorAll('a')];

            // Xóa "Theo dõi đơn hàng"
            links.filter(isTracking).forEach(a => a.remove());

            // Admin: xóa "Lịch sử mua hàng"
            // Nông dân/HTX: đổi thành "Quản lý đơn hàng" (chỉ giữ 1 mục)
            let hasOrders = isAdmin || links.some(a =>
                (a.getAttribute('href') || '').includes('view=orders')
            );

            links.filter(isHistory).forEach(a => {
                if (hasOrders) {
                    a.remove();
                } else {
                    a.href = ORDERS_URL;
                    a.innerHTML = '<i class="fas fa-box"></i> Quản lý đơn hàng';
                    hasOrders = true;
                }
            });
        });

        // Ẩn liên kết trên thanh menu trên cùng (nếu có)
        document.querySelectorAll('header nav > a').forEach(a => {
            if (isHistory(a) || isTracking(a)) a.style.display = 'none';
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', fixMenu);
    } else {
        fixMenu();
    }

    // Chạy lại phòng khi menu được tạo bằng JS sau khi tải trang
    window.addEventListener('load', fixMenu);
    setTimeout(fixMenu, 500);
})();