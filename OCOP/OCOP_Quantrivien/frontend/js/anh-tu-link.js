// ==========================================
// DÁN LINK ẢNH TỪ WEB
// Dùng cho add-product.html và edit-product.html
// Tự thêm ô "dán link" ngay dưới ô chọn ảnh từ máy
// ==========================================
(function () {
    const oFile = document.getElementById('fileAnh');
    const oAnh = document.getElementById('HinhAnh');      // ô ẩn, gửi lên server
    const anhXem = document.getElementById('previewImg');
    const khungXem = document.getElementById('preview');  // chỉ có ở trang thêm

    if (!oFile || !oAnh || !anhXem) return;

    const oLink = document.createElement('input');
    oLink.type = 'text';
    oLink.id = 'linkAnh';
    oLink.placeholder = 'Hoặc dán link ảnh từ web: https://...';
    oLink.setAttribute('aria-label', 'Link ảnh từ web');
    oLink.style.marginTop = '10px';

    const thongBao = document.createElement('div');
    thongBao.className = 'hint';
    thongBao.setAttribute('role', 'status');

    oFile.after(oLink, thongBao);

    let lanThu = 0;

    function bao(noiDung, mau) {
        thongBao.textContent = noiDung;
        thongBao.style.color = mau;
    }

    function dungLink() {
        const chu = oLink.value.trim();
        const lan = ++lanThu;

        if (!chu) return bao('', '');

        let link;
        try {
            link = new URL(chu);
        } catch (e) {
            return bao('Link không hợp lệ. Link phải bắt đầu bằng https://', 'red');
        }

        if (!['http:', 'https:'].includes(link.protocol)) {
            return bao('Chỉ nhận link bắt đầu bằng http:// hoặc https://', 'red');
        }
        if (link.href.length > 255) {
            return bao('Link quá dài (tối đa 255 ký tự). Hãy lưu ảnh về máy rồi chọn tệp.', 'red');
        }

        bao('Đang kiểm tra ảnh...', '#333');

        // Tải thử: chỉ nhận nếu link đúng là ảnh và xem được
        const thu = new Image();

        thu.onload = function () {
            if (lan !== lanThu) return;
            oAnh.value = link.href;
            anhXem.src = link.href;
            anhXem.style.display = 'block';
            if (khungXem) khungXem.style.display = 'block';
            oFile.value = '';
            bao('Đã nhận ảnh từ link.', 'green');
        };

        thu.onerror = function () {
            if (lan !== lanThu) return;
            bao('Không mở được ảnh từ link này. Hãy bấm chuột phải vào ảnh, chọn ' +
                '"Sao chép địa chỉ hình ảnh", hoặc lưu ảnh về máy rồi chọn tệp.', 'red');
        };

        thu.src = link.href;
    }

    // "input" bắt được cả dán (Ctrl + V) lẫn gõ tay
    let cho;
    oLink.addEventListener('input', function () {
        clearTimeout(cho);
        cho = setTimeout(dungLink, 400);
    });

    // Bấm Enter trong ô link thì không gửi cả biểu mẫu
    oLink.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
            e.preventDefault();
            clearTimeout(cho);
            dungLink();
        }
    });

    // Chọn ảnh từ máy thì bỏ link đang dán
    oFile.addEventListener('change', function () {
        lanThu++;
        clearTimeout(cho);
        oLink.value = '';
        bao('', '');
    });
})();