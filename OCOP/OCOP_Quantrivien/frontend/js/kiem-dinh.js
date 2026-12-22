const token = localStorage.getItem('ocopToken');
const API_URL = 'https://localhost:3000/api/kiem-dinh';
const API_LO = 'https://localhost:3000/api/lo-san-xuat';

// 1. Tải danh sách Lô vào Dropdown
async function loadDanhSachLo() {
    try {
        const response = await fetch(API_LO, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        const data = await response.json();

        const select = document.getElementById('selectMaLo');
        select.innerHTML = '<option value="">-- Chọn lô sản xuất --</option>';

        let count = 0;
        data.forEach(lo => {
            // Chỉ hiển thị những lô đang chờ kiểm định
            if (lo.TrangThai === 'cho_kiem_dinh' || !lo.TrangThai) {
                select.innerHTML += `<option value="${lo.MaLo}">Lô ID: ${lo.MaLo} - ${lo.TenSanPham || 'N/A'}</option>`;
                count++;
            }
        });

        if (count === 0) {
            select.innerHTML = '<option value="">-- Không có lô nào đang chờ --</option>';
        }
    } catch (error) {
        console.error("Lỗi load danh sách lô:", error);
    }
}

// 2. Tải danh sách Phiếu kiểm định
async function loadDanhSach() {
    try {
        const response = await fetch(API_URL, {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (response.status === 401 || response.status === 403) {
            alert("Phiên đăng nhập hết hạn hoặc bạn không có quyền!");
            localStorage.removeItem('ocopToken');
            return window.location.href = 'login.html';
        }

        const data = await response.json();
        const tbody = document.getElementById('tbody-ket-qua');
        tbody.innerHTML = '';

        if (data.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" class="text-center">Chưa có phiếu kiểm định nào</td></tr>';
            return;
        }

        data.forEach(item => {
            const ngay = item.NgayKiemDinh ? new Date(item.NgayKiemDinh).toLocaleDateString('vi-VN') : '---';
            const loSanPham = item.MaSoLo ? `Lô ${item.MaSoLo} - ${item.TenSanPham}` : `Lô ID: ${item.MaLo}`;

            let statusBadge = '';
            if (item.KetQua === 'cho_kiem_dinh') statusBadge = '<span class="badge bg-warning text-dark">Chờ duyệt</span>';
            else if (item.KetQua === 'dat') statusBadge = '<span class="badge bg-success">Đạt</span>';
            else statusBadge = '<span class="badge bg-danger">Không đạt</span>';

            let actionButtons = '';
            if (item.KetQua === 'cho_kiem_dinh') {
                actionButtons = `
                    <button class="btn btn-sm btn-success me-1" onclick="duyet(${item.MaKiemDinh}, ${item.MaLo}, 'dat')" title="Duyệt Đạt"><i class="fas fa-check"></i></button>
                    <button class="btn btn-sm btn-danger" onclick="duyet(${item.MaKiemDinh}, ${item.MaLo}, 'khong_dat')" title="Không đạt"><i class="fas fa-times"></i></button>
                `;
            } else {
                actionButtons = `<button class="btn btn-sm btn-secondary" disabled><i class="fas fa-lock"></i> Đã duyệt</button>`;
            }

            tbody.innerHTML += `
                <tr>
                    <td>#${item.MaKiemDinh}</td>
                    <td>${loSanPham}</td>
                    <td>${item.DonViKiemDinh}</td>
                    <td>${ngay}</td>
                    <td>${statusBadge}</td>
                    <td>${actionButtons}</td>
                </tr>
            `;
        });
    } catch (error) {
        console.error(error);
        alert('Lỗi tải danh sách. Kiểm tra lại console (F12).');
    }
}

// 3. Xử lý Tạo phiếu
const formKiemDinh = document.getElementById('form-kiem-dinh');
if (formKiemDinh) {
    formKiemDinh.addEventListener('submit', async function (e) {
        e.preventDefault();
        const formData = new FormData(this);

        const fileInput = this.querySelector('input[type="file"]');
        if (fileInput.files.length === 0) {
            formData.delete('fileKetQua');
        }

        try {
            const response = await fetch(API_URL, {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${token}` },
                body: formData
            });

            const result = await response.json();
            if (response.ok) {
                alert('Tạo phiếu và cấp mã lô thành công!');
                document.getElementById('form-kiem-dinh').reset();
                const modal = bootstrap.Modal.getInstance(document.getElementById('modalTaoPhieu'));
                modal.hide();
                loadDanhSach(); // Load lại bảng
                loadDanhSachLo(); // Load lại danh sách lô
            } else {
                alert(result.message || 'Lỗi khi tạo phiếu');
            }
        } catch (error) {
            console.error(error);
            alert('Lỗi kết nối server');
        }
    });
}

// 4. Hàm Duyệt (Cập nhật trạng thái Lô & Phiếu)
async function duyet(id, maLo, trangThai) {
    if (!confirm('Bạn có chắc chắn muốn cập nhật trạng thái phiếu này?')) return;

    try {
        const response = await fetch(`${API_URL}/${id}`, {
            method: 'PUT',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ KetQua: trangThai, MaLo: maLo })
        });

        if (response.ok) {
            alert('Cập nhật thành công!');
            loadDanhSach();
        } else {
            const err = await response.json();
            alert(err.message || 'Lỗi cập nhật');
        }
    } catch (error) {
        console.error(error);
    }
}

// Hàm đăng xuất
function logout() {
    localStorage.removeItem('ocopToken');
    localStorage.removeItem('ocopUser');
    window.location.href = 'login.html';
}

// Khởi chạy khi load trang
document.addEventListener('DOMContentLoaded', () => {
    if (!token) {
        alert("Vui lòng đăng nhập!");
        window.location.href = "login.html";
        return;
    }
    loadDanhSach();
    loadDanhSachLo();
});