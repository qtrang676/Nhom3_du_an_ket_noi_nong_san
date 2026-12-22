# Hướng dẫn chạy dự án OCOP đã ghép SQL + backend xác thực

## Cấu trúc
- Các trang HTML, `css/`, `js/`, `images/`: frontend ban đầu, giữ lại.
- `sql/ocop_database_hoan_chinh.sql`: cơ sở dữ liệu MySQL.
- `backend/`: API Express, kết nối MySQL, JWT, middleware và hướng dẫn cài đặt.
- `login.html` + `js/auth.js`: giao diện thử đăng nhập.

## Chạy nhanh
1. Sao lưu database cũ nếu có.
2. Chạy `sql/ocop_database_hoan_chinh.sql` trong MySQL Workbench. Script tạo database `ocop` và xóa/re-tạo bảng cùng tên bên trong; đừng chạy nếu cần giữ dữ liệu cũ.
3. Trong VS Code mở Terminal:
   ```bash
   cd backend
   npm install
   ```
4. Copy `backend/.env.example` thành `backend/.env`; điền thông tin MySQL và `JWT_SECRET`.
5. Đặt các biến `ADMIN_*` trong `.env` và chạy `npm run create-admin` để tạo tài khoản admin đầu tiên; sau đó xóa các biến `ADMIN_*` khỏi `.env`.
6. Chạy `npm run dev` trong thư mục `backend`.
7. Mở `http://localhost:3000/` hoặc `http://localhost:3000/login.html`.

Đọc thêm `backend/README.md` trước khi chạy. Phần login/JWT đã được thêm để làm nền; các trang sản phẩm, cơ sở, kiểm định và QR vẫn cần API tương ứng trước khi dữ liệu được lấy từ database.


## Phần Người 1 – Quản trị, tài khoản và phân quyền (bản cập nhật)

### 1. Cập nhật CSDL
1. Import `frontend/sql/ocop_database_hoan_chinh.sql` nếu tạo CSDL mới.
2. Với CSDL đã có dữ liệu, chạy tiếp `frontend/sql/ocop_nguoi1_migration.sql` trong MySQL Workbench. File migration không xóa dữ liệu hiện có; nó bổ sung trạng thái chờ duyệt và bảng cấu hình hệ thống.
3. Kiểm tra `backend/.env`: `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME=ocop_database_hoan_chinh`. `DB_PASSWORD` phải đúng với cấu hình MySQL trên máy.

### 2. Cài đặt và khởi chạy
```bash
cd backend
npm install
npm run seed-demo-users
npm run dev
```
Mở `https://localhost:3000/` (chấp nhận chứng chỉ HTTPS tự ký nếu trình duyệt cảnh báo).

### 3. Tài khoản mẫu để kiểm tra
| Nhóm | Tên đăng nhập | Mật khẩu |
|---|---|---|
| Quản trị viên | `admin` | `Ocop@2026!Admin` |
| Cơ sở sản xuất | `coso01` | `Ocop@2026!` |
| Nhân viên kiểm định | `kiemduyet01` | `Ocop@2026!` |
| Cơ quan quản lý | `coquan01` | `Ocop@2026!` |

Chạy `npm run seed-demo-users` để tạo/cập nhật các tài khoản mẫu ở trạng thái hoạt động. Đây là tài khoản demo cho môi trường bài tập; hãy đổi mật khẩu trước khi triển khai thật. Script tạo một cơ sở demo và gắn tài khoản `coso01` với cơ sở đó.

### 4. Luồng đăng ký và duyệt
- Trang `register.html` cho đăng ký Cơ sở sản xuất, Nhân viên kiểm định hoặc Cơ quan quản lý. Hồ sơ mới có trạng thái `cho_duyet`, chưa thể đăng nhập cho đến khi Admin duyệt.
- Đăng ký Cơ sở sản xuất đồng thời tạo hồ sơ cơ sở ở trạng thái `cho_duyet`; Admin duyệt tại `admin-facilities.html`.
- Tài khoản Admin không được tự đăng ký công khai để tránh người lạ tự cấp quyền quản trị. Admin đầu tiên được khởi tạo bằng script `npm run seed-demo-users`; Admin có thể tạo thêm tài khoản Admin trong trang quản lý tài khoản.
- Admin quản lý tài khoản tại `admin-users.html`, cơ sở tại `admin-facilities.html`, cấu hình chung tại `admin-settings.html`.
- Khách vãng lai không cần tài khoản; danh sách và chi tiết sản phẩm đã duyệt được đọc công khai. Các API ghi dữ liệu và API quản trị vẫn yêu cầu JWT/đúng vai trò.

### 5. Lưu ý
- Đăng nhập yêu cầu chọn đúng nhóm tài khoản; máy chủ đối chiếu vai trò thực tế trong CSDL, không tin vai trò do trình duyệt tự khai.
- Cần chạy migration trước khi chạy đăng ký mới hoặc dùng trang cấu hình Admin.
- Tài khoản demo có mật khẩu cố định để tiện chấm bài, không sử dụng cho hệ thống thật.
