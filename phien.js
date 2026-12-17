// Quản lý phiên đăng nhập, dùng chung cho mọi trang.
// Cần nạp sau config.js (có biến db).

const GIOI_HAN_PHUT = 30;          // quá số phút không thao tác thì đăng xuất
const KHOA_HOAT_DONG = "cp3_lan_cuoi_hoat_dong";

const oTaiKhoan = document.getElementById("tai-khoan");
const mucDangNhap = document.getElementById("menu-dang-nhap");
const khungDangKy = document.getElementById("dang-nhap");

let boDemGio = null;

// ----- Ghi nhận lần hoạt động cuối (lưu chung giữa các tab) -----
function ghiHoatDong() {
  try { localStorage.setItem(KHOA_HOAT_DONG, String(Date.now())); } catch (e) {}
}
function docHoatDong() {
  try { return Number(localStorage.getItem(KHOA_HOAT_DONG)) || 0; } catch (e) { return 0; }
}
function xoaHoatDong() {
  try { localStorage.removeItem(KHOA_HOAT_DONG); } catch (e) {}
}

function daQuaHan() {
  const lan = docHoatDong();
  return lan > 0 && Date.now() - lan > GIOI_HAN_PHUT * 60 * 1000;
}

// ----- Đăng xuất -----
async function dangXuat(tuDong) {
  xoaHoatDong();
  await db.auth.signOut();
  if (tuDong) {
    alert("Bạn đã không thao tác " + GIOI_HAN_PHUT + " phút nên đã được đăng xuất.");
  }
  window.location.href = "index.html";
}

// ----- Hiển thị theo trạng thái đăng nhập -----
function anDangNhapVaDangKy() {
  if (mucDangNhap) mucDangNhap.style.display = "none";
  if (khungDangKy) khungDangKy.style.display = "none";
}

function hienDaDangNhap(ten) {
  if (oTaiKhoan) {
    oTaiKhoan.textContent = "Chào, " + ten + "! ";
    const nut = document.createElement("button");
    nut.type = "button";
    nut.textContent = "Đăng xuất";
    nut.addEventListener("click", function () { dangXuat(false); });
    oTaiKhoan.appendChild(nut);
  }
  anDangNhapVaDangKy();
}

function hienChuaDangNhap() {
  if (oTaiKhoan) oTaiKhoan.textContent = "";
  if (mucDangNhap) mucDangNhap.style.display = "";
  if (khungDangKy) khungDangKy.style.display = "";
}

// ----- Bắt đầu theo dõi thao tác -----
function batDauDemGio() {
  if (boDemGio) return;

  let lanGhiCuoi = 0;
  function khiThaoTac() {
    const bay_gio = Date.now();
    if (bay_gio - lanGhiCuoi > 10000) {   // ghi tối đa 10 giây một lần
      lanGhiCuoi = bay_gio;
      ghiHoatDong();
    }
  }
  ["click", "keydown", "mousemove", "scroll", "touchstart"].forEach(function (ten) {
    document.addEventListener(ten, khiThaoTac, { passive: true });
  });

  // Mỗi 30 giây kiểm tra một lần
  boDemGio = setInterval(function () {
    if (daQuaHan()) {
      clearInterval(boDemGio);
      dangXuat(true);
    }
  }, 30000);
}

// ----- Chạy khi tải trang -----
async function khoiDong() {
  const { data } = await db.auth.getSession();
  const phien = data.session;

  if (!phien) {
    xoaHoatDong();
    hienChuaDangNhap();
    return;
  }

  // Mở lại trang sau khi đã quá hạn thì đăng xuất ngay
  if (daQuaHan()) {
    dangXuat(true);
    return;
  }
  ghiHoatDong();

  // Ẩn nút Đăng nhập và form Đăng ký ngay lập tức
  anDangNhapVaDangKy();

  let ten = phien.user.email;
  try {
    const { data: hoSo } = await db
      .from("profiles")
      .select("ten")
      .eq("id", phien.user.id)
      .single();
    if (hoSo && hoSo.ten) ten = hoSo.ten;
  } catch (loi) {
    console.error("Không lấy được tên:", loi);
  }

  hienDaDangNhap(ten);
  batDauDemGio();
}

// Khi đăng xuất ở tab khác, tab này cũng cập nhật
db.auth.onAuthStateChange(function (suKien) {
  if (suKien === "SIGNED_OUT") {
    xoaHoatDong();
    hienChuaDangNhap();
  }
});

khoiDong().catch(function (loi) {
  console.error("phien.js lỗi:", loi);
});

// ----- Xóa đề (quyền thật do chính sách RLS kiểm tra) -----
async function xoaDe(idDe, duongDan, tenDe) {
  if (!confirm('Xóa đề "' + tenDe + '"? Không khôi phục lại được.')) return false;

  const { data, error } = await db.from("exams").delete().eq("id", idDe).select("id");
  if (error || !data.length) {
    alert("Không xóa được đề" + (error ? ": " + error.message : ". Bạn không có quyền."));
    return false;
  }
  const { error: loiFile } = await db.storage.from("de-thi").remove([duongDan]);
  if (loiFile) alert("Đã xóa đề nhưng chưa xóa được file: " + loiFile.message);
  return true;
}
