let emailDangKy = "";

async function dangKy(e) {
  e.preventDefault();
  const ten = document.getElementById("ten").value.trim().toLowerCase();
  const email = document.getElementById("email").value.trim();
  const mk = document.getElementById("mk").value;
  const ns = document.getElementById("ns").value;

  if (!/^[a-z0-9_]{3,20}$/.test(ten)) {
    alert("Tên gồm 3-20 ký tự: chữ thường không dấu, số hoặc dấu _");
    return;
  }
  if (!email) { alert("Hãy nhập email"); return; }
  if (mk.length < 8) { alert("Mật khẩu cần ít nhất 8 ký tự"); return; }
  if (!ns) { alert("Hãy chọn ngày sinh"); return; }

  const { data, error } = await db.auth.signUp({
    email: email,
    password: mk,
    options: { data: { ten: ten, ngay_sinh: ns } }
  });
  if (error) {
    alert("Không đăng ký được: " + error.message);
    return;
  }

  // Nếu Supabase không yêu cầu xác nhận OTP thì chuyển thẳng về trang chủ
  if (data && data.session) {
    alert("Đăng ký thành công! Bạn đã đăng nhập.");
    window.location.href = "index.html";
    return;
  }

  emailDangKy = email;
  document.getElementById("khung-ma").style.display = "block";
  alert("Đã gửi mã về " + email + ". Hãy nhập mã để hoàn tất.");
}

async function xacNhanMa() {
  const ma = document.getElementById("ma").value.trim();
  const { error } = await db.auth.verifyOtp({
    email: emailDangKy,
    token: ma,
    type: "signup"
  });
  if (error) {
    alert("Mã không đúng hoặc đã hết hạn: " + error.message);
    return;
  }
  alert("Xác nhận thành công! Bạn đã đăng nhập.");
  window.location.href = "index.html";
}

const formDk = document.getElementById("form-dang-ky");
if (formDk) formDk.addEventListener("submit", dangKy);
const nutXn = document.getElementById("nut-xac-nhan");
if (nutXn) nutXn.addEventListener("click", xacNhanMa);