
const API_BASE = "http://localhost:3000";

const loginForm = document.getElementById("loginForm");
const message = document.getElementById("loginMessage");

function normalizeRole(value) {
    const role = String(value || "")
        .trim()
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/đ/g, "d")
        .replace(/[^a-z0-9]+/g, "_")
        .replace(/^_+|_+$/g, "");

    const aliases = {
        co_so_san_xuat: "nong_dan_htx",
        nong_dan_hop_tac_xa: "nong_dan_htx",
        nguoi_tieu_dung: "nguoi_mua"
    };

    return aliases[role] || role;
}

if (loginForm) {
    loginForm.addEventListener("submit", async function(event) {
        event.preventDefault();

        const button = document.getElementById("loginButton");

        const tenDangNhap =
            document.getElementById("tenDangNhap").value.trim();

        const matKhau =
            document.getElementById("matKhau").value;

        const vaiTro =
            document.getElementById("vaiTro").value;

        message.textContent = "Đang kiểm tra thông tin đăng nhập...";
        button.disabled = true;

        try {
            const response = await fetch(
                API_BASE + "/api/auth/login",
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        tenDangNhap,
                        matKhau,
                        vaiTro
                    })
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Đăng nhập thất bại."
                );
            }

            if (!data.token || !data.user) {
                throw new Error(
                    "Máy chủ không trả về token hoặc thông tin tài khoản."
                );
            }

            // XÓA TOKEN CŨ
            localStorage.removeItem("ocopToken");
            localStorage.removeItem("token");

            // LƯU TOKEN MỚI
            localStorage.setItem("ocopToken", data.token);
            localStorage.setItem("token", data.token);

            // LƯU THÔNG TIN NGƯỜI DÙNG
            localStorage.setItem(
                "ocopUser",
                JSON.stringify(data.user)
            );

            localStorage.setItem(
                "user",
                JSON.stringify(data.user)
            );

            const role = normalizeRole(data.user.vaiTro);

            const destinations = {
                admin: "admin-business.html",
                nong_dan_htx: "products.html",
                nguoi_mua: "index.html"
            };

            message.textContent =
                "Đăng nhập thành công! Xin chào " +
                (data.user.hoTen || data.user.tenDangNhap);

            setTimeout(function() {
                window.location.href =
                    destinations[role] || "index.html";
            }, 500);

        } catch (error) {
            console.error("LỖI ĐĂNG NHẬP:", error);

            message.textContent =
                error.message === "Failed to fetch"
                    ? "Không kết nối được Backend. Hãy kiểm tra server."
                    : error.message;

        } finally {
            button.disabled = false;
        }
    });
}
