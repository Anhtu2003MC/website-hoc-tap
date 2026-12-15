const SUPABASE_URL = "https://lbjeffrdlcveyxkjhcrj.supabase.co/rest/v1/";
const SUPABASE_KEY = "sb_publishable_idQXo44aVwdEc0js98hjYQ_gizxIO9_";
const db = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

// Supabase cần email, nên ghép tên đăng nhập thành email giả
function taoEmail(ten) {
  return ten + "@congphap.example.com";
}

async function dangKy(e) {
  e.preventDefault();
  const ten = document.getElementById("ten").value.trim().toLowerCase();
  const mk = document.getElementById("mk").value;
  const ns = document.getElementById("ns").value;

  if (!/^[a-z0-9_]{3,20}$/.test(ten)) {
    alert("Tên gồm 3-20 ký tự: chữ thường không dấu, số hoặc dấu _");
    return;
  }
  if (mk.length < 6) {
    alert("Mật khẩu cần ít nhất 6 ký tự");
    return;
  }
  if (!ns) {
    alert("Hãy chọn ngày sinh");
    return;
  }

  const { data, error } = await db.auth.signUp({
    email: taoEmail(ten),
    password: mk
  });
  if (error) {
    alert("Không đăng ký được: " + error.message);
    return;
  }

  const { error: loi2 } = await db.from("profiles").insert({
    id: data.user.id,
    ten: ten,
    ngay_sinh: ns
  });
  if (loi2) {
    alert("Lỗi lưu hồ sơ: " + loi2.message);
    return;
  }

  alert("Đăng ký thành công! Chào " + ten);
}

document.getElementById("form-dang-ky").addEventListener("submit", dangKy);
