const registerForm = document.getElementById('registerForm');
const registerMessage = document.getElementById('registerMessage');
const roleSelect = document.getElementById('vaiTro');
const facilityFields = document.getElementById('facilityFields');
function toggleFacilityFields(){ const show = roleSelect && roleSelect.value === 'co_so_san_xuat'; if(facilityFields) facilityFields.hidden = !show; ['tenCoSo','tenChuCoSo','diaChiCoSo'].forEach(id=>{ const el=document.getElementById(id); if(el) el.required=show; }); }
if(roleSelect){ roleSelect.addEventListener('change',toggleFacilityFields); toggleFacilityFields(); }

if (registerForm) {
  registerForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = document.getElementById('registerButton');
    const hoTen = document.getElementById('hoTen').value.trim();
    const tenDangNhap = document.getElementById('tenDangNhap').value.trim();
    const email = document.getElementById('email').value.trim();
    const soDienThoai = document.getElementById('soDienThoai').value.trim();
    const matKhau = document.getElementById('matKhau').value;
    const vaiTro = roleSelect.value;
    const coSo = { tenCoSo: document.getElementById('tenCoSo').value.trim(), tenChuCoSo: document.getElementById('tenChuCoSo').value.trim(), diaChi: document.getElementById('diaChiCoSo').value.trim(), moTa: document.getElementById('moTaCoSo').value.trim() };
    const xacNhanMatKhau = document.getElementById('xacNhanMatKhau').value;

    if (matKhau !== xacNhanMatKhau) {
      registerMessage.textContent = 'Mật khẩu nhập lại không khớp.';
      return;
    }
    if (matKhau.length < 8) {
      registerMessage.textContent = 'Mật khẩu phải có ít nhất 8 ký tự.';
      return;
    }

    button.disabled = true;
    registerMessage.textContent = 'Đang tạo tài khoản...';
    try {
      const response = await fetch('http://localhost:3000/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hoTen, tenDangNhap, email, soDienThoai, matKhau, vaiTro, coSo })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Đăng ký thất bại.');
      registerMessage.textContent = data.message || 'Đăng ký thành công.';
      registerForm.reset();
      window.setTimeout(() => { window.location.href = 'login.html'; }, 1200);
    } catch (error) {
      registerMessage.textContent = error.message || 'Không kết nối được máy chủ.';
    } finally {
      button.disabled = false;
    }
  });
}
