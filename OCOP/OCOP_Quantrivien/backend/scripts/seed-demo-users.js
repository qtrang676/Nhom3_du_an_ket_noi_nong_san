require('dotenv').config();
const bcrypt = require('bcrypt');
const db = require('../config/db');
const demo = [
  { username: 'admin', password: 'Ocop@2026!Admin', name: 'Quản trị viên OCOP', email: 'admin@ocop.local', role: 'admin' },
  { username: 'coso01', password: 'Ocop@2026!', name: 'Tài khoản Cơ sở sản xuất', email: 'coso@ocop.local', role: 'co_so_san_xuat' },
  { username: 'kiemduyet01', password: 'Ocop@2026!', name: 'Tài khoản Nhân viên kiểm định', email: 'kiemdinh@ocop.local', role: 'can_bo_kiem_dinh' },
  { username: 'coquan01', password: 'Ocop@2026!', name: 'Tài khoản Cơ quan quản lý', email: 'coquan@ocop.local', role: 'co_quan_quan_ly' }
];
async function main() {
  const [facilityRows] = await db.execute("SELECT MaCoSo FROM co_so_san_xuat WHERE Email='coso@ocop.local' LIMIT 1");
  let facilityId = facilityRows[0] && facilityRows[0].MaCoSo;
  if (!facilityId) {
    const [r] = await db.execute("INSERT INTO co_so_san_xuat (TenCoSo,TenChuCoSo,DiaChi,Email,TrangThai) VALUES ('HTX OCOP Demo','Nguyễn Văn Demo','Việt Trì, Phú Thọ','coso@ocop.local','hoat_dong')");
    facilityId = r.insertId;
  }
  for (const a of demo) {
    const [roles] = await db.execute('SELECT MaVaiTro FROM vai_tro WHERE TenVaiTro=? LIMIT 1',[a.role]);
    if (!roles.length) throw new Error(`Thiếu vai trò ${a.role}; hãy import SQL trước.`);
    const [found] = await db.execute('SELECT MaNguoiDung FROM nguoi_dung WHERE TenDangNhap=? LIMIT 1',[a.username]);
    const hash = await bcrypt.hash(a.password,12);
    if (found.length) await db.execute("UPDATE nguoi_dung SET MaVaiTro=?, MaCoSo=?, MatKhau=?, HoTen=?, Email=?, TrangThai='hoat_dong' WHERE MaNguoiDung=?",[roles[0].MaVaiTro,a.role==='co_so_san_xuat'?facilityId:null,hash,a.name,a.email,found[0].MaNguoiDung]);
    else await db.execute("INSERT INTO nguoi_dung (MaVaiTro,MaCoSo,TenDangNhap,MatKhau,HoTen,Email,TrangThai) VALUES (?,?,?,?,?,?,'hoat_dong')",[roles[0].MaVaiTro,a.role==='co_so_san_xuat'?facilityId:null,a.username,hash,a.name,a.email]);
  }
  console.log('Đã tạo/cập nhật 4 tài khoản mẫu:');
  demo.forEach(a=>console.log(`${a.role}: ${a.username} / ${a.password}`));
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>db.end());
