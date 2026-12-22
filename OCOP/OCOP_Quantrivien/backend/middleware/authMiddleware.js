
const jwt = require('jsonwebtoken');

function normalizeRole(value) {
    const role = String(value || '')
        .trim()
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '');

    const aliases = {
        co_so_san_xuat: 'nong_dan_htx',
        nong_dan_hop_tac_xa: 'nong_dan_htx',
        nguoi_tieu_dung: 'nguoi_mua',
        can_bo_kiem_dinh: 'admin',
        nhan_vien_kiem_dinh: 'admin',
        co_quan_quan_ly: 'admin'
    };

    return aliases[role] || role;
}

// Xác thực JWT
module.exports = (req, res, next) => {
    const header = req.headers.authorization || '';
    const parts = header.split(' ');

    if (parts.length !== 2 || parts[0] !== 'Bearer') {
        return res.status(401).json({
            success: false,
            message: 'Vui lòng đăng nhập để tiếp tục.'
        });
    }

    if (
        !process.env.JWT_SECRET ||
        process.env.JWT_SECRET.length < 32
    ) {
        return res.status(500).json({
            success: false,
            message: 'JWT_SECRET chưa được cấu hình hợp lệ.'
        });
    }

    try {
        const payload = jwt.verify(
            parts[1],
            process.env.JWT_SECRET
        );

        const id = Number(payload.sub);

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(401).json({
                success: false,
                message: 'Token không hợp lệ.'
            });
        }

        req.user = {
            id,
            role: normalizeRole(payload.role)
        };

        next();

    } catch (error) {
        return res.status(401).json({
            success: false,
            message: 'Phiên đăng nhập hết hạn hoặc không hợp lệ.'
        });
    }
};

// Middleware kiểm tra quyền
module.exports.checkRole = (...roles) => {
    const allowed = roles.map(normalizeRole);

    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({
                success: false,
                message: 'Bạn cần đăng nhập.'
            });
        }

        const current = normalizeRole(req.user.role);

        if (!allowed.includes(current)) {
            return res.status(403).json({
                success: false,
                message: 'Bạn không có quyền thực hiện chức năng này.'
            });
        }

        next();
    };
};
