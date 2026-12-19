// Quản lý phiên đăng nhập, dùng chung cho mọi trang.
// Cần nạp sau config.js (có biến db).

const GIOI_HAN_PHUT = 30;          // quá số phút không thao tác thì đăng xuất
const KHOA_HOAT_DONG = "cp3_lan_cuoi_hoat_dong";
// Hình nền / ảnh đại diện gốc đặt trực tiếp trong code (dùng khi chưa có ảnh Google hoặc chưa tải ảnh lên)
const AVATAR_MAC_DINH =
  "data:image/svg+xml;utf8," +
  "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'>" +
  "<rect width='64' height='64' fill='%23dfe8f2'/>" +
  "<circle cx='32' cy='24' r='12' fill='%231f4e79'/>" +
  "<path d='M12 56c0-11 9-18 20-18s20 7 20 18' fill='%231f4e79'/>" +
  "</svg>";

function layAvatarNguoiDung(user) {
  const meta = (user && user.user_metadata) || {};
  if (meta.avatar_custom === "default") return AVATAR_MAC_DINH;
  return meta.avatar_url || meta.picture || AVATAR_MAC_DINH;
}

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

function capNhatNutDangXuat(daDangNhap) {
  const mucDangXuat = document.getElementById("menu-dang-xuat");
  if (mucDangXuat) mucDangXuat.style.display = daDangNhap ? "" : "none";
}

function hienDaDangNhap(ten, avatarUrl) {
  if (oTaiKhoan) {
    oTaiKhoan.textContent = "";
    const lienKet = document.createElement("a");
    lienKet.href = "thong-tin.html";
    lienKet.className = "tai-khoan-link";
    lienKet.title = "Tài khoản: " + ten;
    lienKet.setAttribute("aria-label", "Tài khoản: " + ten);

    const anh = document.createElement("img");
    anh.src = avatarUrl || AVATAR_MAC_DINH;
    anh.alt = ten;
    anh.className = "tai-khoan-avatar";
    anh.onerror = function () {
      anh.onerror = null;
      anh.src = AVATAR_MAC_DINH;
    };
    lienKet.appendChild(anh);
    oTaiKhoan.appendChild(lienKet);
  }
  capNhatNutDangXuat(true);
  anDangNhapVaDangKy();
}

function capNhatMucAdmin(laAdmin) {
  const linkAdmin = document.querySelector('#menu a[href="admin.html"]');
  if (!linkAdmin || !linkAdmin.parentElement) return;
  const dangOAdmin = window.location.pathname.endsWith("admin.html");
  linkAdmin.parentElement.style.display = (laAdmin || dangOAdmin) ? "" : "none";
}

function hienChuaDangNhap() {
  if (oTaiKhoan) oTaiKhoan.textContent = "";
  if (mucDangNhap) mucDangNhap.style.display = "";
  if (khungDangKy) khungDangKy.style.display = "";
  capNhatNutDangXuat(false);
  capNhatMucAdmin(false);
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
    await dangXuat(true);
    return;
  }
  ghiHoatDong();

  // Ẩn nút Đăng nhập và form Đăng ký ngay lập tức
  anDangNhapVaDangKy();

  let ten = phien.user.email;
  let laAdmin = false;
  try {
    const { data: hoSo } = await db
      .from("profiles")
      .select("ten, role")
      .eq("id", phien.user.id)
      .single();
    if (hoSo && hoSo.ten) ten = hoSo.ten;
    if (hoSo && hoSo.role === "admin") laAdmin = true;
  } catch (loi) {
    console.error("Không lấy được tên:", loi);
  }

  capNhatMucAdmin(laAdmin);
  hienDaDangNhap(ten, layAvatarNguoiDung(phien.user));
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

// ----- Logo và nút menu 3 gạch (chạy trên mọi trang) -----
const DUONG_LOGO = "web-icon.png";   // đổi tên file này nếu logo của bạn tên khác
const MENU_GIU_LAI = ["index.html", "kho-de.html", "dang-de.html"];  // các trang còn nằm trên thanh menu

(function veGiaoDien() {
  // Logo: đặt ảnh trước chữ; không có file thì tự bỏ
  const tieuDe = document.querySelector("#header h1 a");
  if (tieuDe) {
    const anh = document.createElement("img");
    anh.src = DUONG_LOGO;
    anh.alt = "";
    anh.className = "logo-trang";
    anh.onerror = function () { anh.remove(); };
    tieuDe.prepend(anh);
    const bieuTuong = document.createElement("link");
    bieuTuong.rel = "icon";
    bieuTuong.href = DUONG_LOGO;
    document.head.appendChild(bieuTuong);
  }

  // Menu 3 gạch: chuyển các trang còn lại vào danh sách thả xuống
  const khungMenu = document.querySelector("#menu .wrap");
  const dsMenu = document.querySelector("#menu ul");
  if (!khungMenu || !dsMenu) return;

  const ngan = document.createElement("ul");
  ngan.className = "hm-ngan";
  ngan.hidden = true;
  Array.from(dsMenu.children).forEach(function (muc) {
    const lien = muc.querySelector("a");
    if (!lien || muc.id === "menu-dang-nhap") return;
    if (MENU_GIU_LAI.indexOf(lien.getAttribute("href")) === -1) ngan.appendChild(muc);
  });

  const mucDangXuat = document.createElement("li");
  mucDangXuat.id = "menu-dang-xuat";
  mucDangXuat.style.display = "none";
  const nutDangXuat = document.createElement("button");
  nutDangXuat.type = "button";
  nutDangXuat.className = "hm-dang-xuat";
  nutDangXuat.textContent = "Đăng xuất";
  nutDangXuat.addEventListener("click", function () {
    dong();
    dangXuat(false);
  });
  mucDangXuat.appendChild(nutDangXuat);
  ngan.appendChild(mucDangXuat);

  const nut = document.createElement("button");
  nut.type = "button";
  nut.className = "hm-nut";
  nut.setAttribute("aria-label", "Mở menu");
  nut.setAttribute("aria-expanded", "false");
  nut.textContent = "☰";

  function dong() { ngan.hidden = true; nut.setAttribute("aria-expanded", "false"); }
  nut.addEventListener("click", function (e) {
    e.stopPropagation();
    ngan.hidden = !ngan.hidden;
    nut.setAttribute("aria-expanded", String(!ngan.hidden));
  });
  document.addEventListener("click", dong);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") dong(); });

  khungMenu.append(nut, ngan);
  capNhatMucAdmin(false);
})();
