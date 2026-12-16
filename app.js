const SUPABASE_URL = "https://lbjeffrdlcveyxkjhcrj.supabase.co";
const SUPABASE_KEY = "sb_publishable_idQXo44aVwdEc0js98hjYQ_gizxIO9_";
const db = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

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
  if (mk.length < 6) { alert("Mật khẩu cần ít nhất 6 ký tự"); return; }
  if (!ns) { alert("Hãy chọn ngày sinh"); return; }

  const { error } = await db.auth.signUp({
    email: email,
    password: mk,
    options: { data: { ten: ten, ngay_sinh: ns } }
  });
  if (error) {
    alert("Không đăng ký được: " + error.message);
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
}

document.getElementById("form-dang-ky").addEventListener("submit", dangKy);
document.getElementById("nut-xac-nhan").addEventListener("click", xacNhanMa);
