// Dùng biến db được tạo trong config.js

const thongBao = document.getElementById("thong-bao");

function baoLoi(noiDung) {
  thongBao.textContent = noiDung;
}

// Đã đăng nhập rồi thì về trang chủ
db.auth.getSession().then(function (kq) {
  if (kq.data.session) {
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
