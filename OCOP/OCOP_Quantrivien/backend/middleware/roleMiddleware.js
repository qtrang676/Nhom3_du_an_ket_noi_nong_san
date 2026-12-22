
const ROLE_ALIASES = {
    admin: [
        'admin',
        'can_bo_kiem_dinh',
        'nhan_vien_kiem_dinh',
        'co_quan_quan_ly'
    ],

    nong_dan_htx: [
        'nong_dan_htx',
        'co_so_san_xuat',
        'nong_dan_hop_tac_xa'
    ],

    nguoi_mua: [
        'nguoi_mua',
        'nguoi_tieu_dung'
    ]
};

function normalize(value) {
    return String(value || '')
        .trim()
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '');
}

function canonicalRole(value) {
    const role = normalize(value);

    for (const [canonical, aliases] of Object.entries(ROLE_ALIASES)) {
        if (aliases.includes(role)) {
            return canonical;
        }
    }

    return role;
}

// Kiểm tra quyền truy cập theo vai trò
module.exports = (...allowedRoles) => (req, res, next) => {
    if (!req.user) {
        return res.status(401).json({
            message: 'Bạn cần đăng nhập.'
        });
    }

    const current = canonicalRole(req.user.role);
    const allowed = allowedRoles.map(canonicalRole);

    if (!allowed.includes(current)) {
        return res.status(403).json({
            message: 'Bạn không có quyền thực hiện chức năng này.'
        });
    }

    return next();
};
