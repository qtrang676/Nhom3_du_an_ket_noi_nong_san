const API = window.location.origin + '/api/co-so';
const token = localStorage.getItem('ocopToken');

if (!token) {
    alert('Bạn cần đăng nhập trước.');
    location.href = 'login.html';
}
const currentUser = JSON.parse(localStorage.getItem('ocopUser') || '{}');
if (currentUser.vaiTro !== 'admin') {
    alert('Chỉ quản trị viên được quản lý danh sách cơ sở.');
    location.href = 'products.html';
}
const form = document.getElementById('form-co-so');
const tbody = document.getElementById('tbody-co-so');
const submitBtn = form.querySelector('button[type="submit"]');

let list = [];
let editingId = null;

// Khung thông báo hiện ngay trên form, để thấy được lý do khi lưu thất bại
const msg = document.createElement('div');
msg.className = 'mb-3';
form.parentElement.insertBefore(msg, form);

function show(text, ok) {
    msg.innerHTML = text
        ? `<div class="alert alert-${ok ? 'success' : 'danger'} py-2 mb-0"></div>`
        : '';
    if (text) msg.firstChild.textContent = text;
}

function esc(value) {
    return String(value ?? '').replace(/[&<>"']/g, c => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
}

async function api(path = '', method = 'GET', body) {
    const res = await fetch(API + path, {
        method,
        headers: {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer ' + token
        },
        body: body ? JSON.stringify(body) : undefined
    });

    const data = await res.json().catch(() => ({}));

    if (res.status === 401) {
        localStorage.removeItem('ocopToken');
        location.href = 'login.html';
        throw new Error('Hết phiên đăng nhập');
    }
    if (!res.ok) throw new Error(data.message || 'Lỗi HTTP ' + res.status);
    return data;
}

// Đọc trường theo cả hai kiểu tên (TenCoSo hoặc ten_co_so)
const pick = (c, a, b) => c[a] ?? c[b] ?? '';

async function loadList() {
    try {
        const result = await api();
        list = Array.isArray(result) ? result : (result.data || []);

        if (!list.length) {
            tbody.innerHTML = '<tr><td colspan="6">Chưa có cơ sở nào.</td></tr>';
            return;
        }

        tbody.innerHTML = list.map((c, i) => {
            const id = c.MaCoSo ?? c.id;
            return `
                <tr>
                    <td>${i + 1}</td>
                    <td>${esc(pick(c, 'TenCoSo', 'ten_co_so'))}</td>
                    <td>${esc(pick(c, 'DiaChi', 'dia_chi'))}</td>
                    <td>${esc(pick(c, 'SoDienThoai', 'so_dien_thoai'))}</td>
                    <td>${esc(pick(c, 'GiayChungNhan', 'giay_chung_nhan'))}</td>
                    <td>
                        <button class="btn btn-sm btn-warning" data-edit="${Number(id)}">Sửa</button>
                        <button class="btn btn-sm btn-danger" data-delete="${Number(id)}">Xóa</button>
                    </td>
                </tr>`;
        }).join('');
    } catch (error) {
        tbody.innerHTML = `<tr><td colspan="6" class="text-danger">${esc(error.message)}</td></tr>`;
    }
}

function resetForm() {
    form.reset();
    editingId = null;
    submitBtn.textContent = 'Thêm Cơ sở';
}

tbody.addEventListener('click', async event => {
    const editId = event.target.dataset.edit;
    const deleteId = event.target.dataset.delete;

    try {
        if (editId) {
            const c = list.find(x => String(x.MaCoSo ?? x.id) === editId);
            if (!c) return;

            editingId = editId;
            document.getElementById('ten_co_so').value = pick(c, 'TenCoSo', 'ten_co_so');
            document.getElementById('dia_chi').value = pick(c, 'DiaChi', 'dia_chi');
            document.getElementById('so_dien_thoai').value = pick(c, 'SoDienThoai', 'so_dien_thoai');
            document.getElementById('giay_chung_nhan').value = pick(c, 'GiayChungNhan', 'giay_chung_nhan');
            submitBtn.textContent = 'Lưu thay đổi';
            window.scrollTo({ top: 0, behavior: 'smooth' });
        } else if (deleteId && confirm('Bạn có chắc muốn xóa cơ sở này?')) {
            const result = await api('/' + deleteId, 'DELETE');
            show(result.message || 'Đã xóa.', true);
            loadList();
        }
    } catch (error) {
        show(error.message, false);
    }
});

form.addEventListener('submit', async event => {
    event.preventDefault();

    const body = {
        TenCoSo: document.getElementById('ten_co_so').value.trim(),
        DiaChi: document.getElementById('dia_chi').value.trim(),
        SoDienThoai: document.getElementById('so_dien_thoai').value.trim(),
        GiayChungNhan: document.getElementById('giay_chung_nhan').value.trim()
    };

    try {
        const result = editingId
            ? await api('/' + editingId, 'PUT', body)
            : await api('', 'POST', body);

        show(result.message || 'Đã lưu.', true);
        resetForm();
        loadList();
    } catch (error) {
        show(error.message, false);
    }
});

loadList();