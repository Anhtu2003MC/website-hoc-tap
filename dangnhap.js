// Dùng biến db được tạo trong config.js

const thongBao = document.getElementById("thong-bao");

function baoLoi(noiDung) {
  thongBao.textContent = noiDung;
}

// Đã đăng nhập (và chưa quá hạn phiên) thì về trang chủ (trừ khi đang ở trang chủ rồi)
db.auth.getSession().then(function (kq) {
  const hetHan = typeof daQuaHan === "function" && daQuaHan();
  const dangOTrangChu = window.location.pathname.endsWith("index.html") || window.location.pathname.endsWith("/");
  if (kq.data.session && !hetHan && !dangOTrangChu) {
    window.location.href = "index.html";
  }
});

async function dangNhap(e) {
  e.preventDefault();
  baoLoi("");

  const email = document.getElementById("email").value.trim();
  const mk = document.getElementById("mk").value;
  const nut = document.getElementById("nut-dang-nhap");

  if (!email || !mk) {
    baoLoi("Hãy nhập email và mật khẩu.");
    return;
  }

  nut.disabled = true;
  nut.textContent = "Đang đăng nhập...";

  const { error } = await db.auth.signInWithPassword({
    email: email,
    password: mk
  });

  nut.disabled = false;
  nut.textContent = "Đăng nhập";

  if (error) {
    if (error.message.indexOf("Invalid login credentials") !== -1) {
      baoLoi("Email hoặc mật khẩu không đúng.");
    } else if (error.message.indexOf("Email not confirmed") !== -1) {
      baoLoi("Email chưa được xác nhận. Hãy đăng ký lại để nhận mã.");
    } else {
      baoLoi("Không đăng nhập được: " + error.message);
    }
    return;
  }

  window.location.href = "index.html";
}

document.getElementById("form-dang-nhap").addEventListener("submit", dangNhap);

// ----- Đăng nhập bằng tài khoản mạng xã hội -----
// Muốn thêm nhà cung cấp khác, thêm một dòng vào danh sách này (và bật nó trong Supabase)
const NHA_CUNG_CAP = [
  { id: "google", ten: "Google" }
];

(function themNutMangXaHoi() {
  const form = document.getElementById("form-dang-nhap");
  if (!form) return;
  const khung = document.createElement("div");
  khung.className = "dang-nhap-mxh";
  khung.appendChild(document.createElement("p")).textContent = "Hoặc đăng nhập bằng:";
  NHA_CUNG_CAP.forEach(function (ncc) {
    const nut = document.createElement("button");
    nut.type = "button";
    nut.className = "phu";
    nut.textContent = ncc.ten;
    nut.addEventListener("click", async function () {
      const { error } = await db.auth.signInWithOAuth({
        provider: ncc.id,
        options: { redirectTo: window.location.origin + "/index.html" }
      });
      if (error) baoLoi("Không đăng nhập được bằng " + ncc.ten + ": " + error.message);
    });
    khung.appendChild(nut);
  });
  form.after(khung);
})();
