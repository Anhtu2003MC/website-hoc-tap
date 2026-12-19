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

// Ảnh mặc định: đổi thành đường dẫn ảnh của bạn (ví dụ "mac-dinh.png"); không có file thì dùng hình người xám
const ANH_MAC_DINH = "mac-dinh.png";
const ANH_DU_PHONG = "data:image/svg+xml;utf8," + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#c9d1d9"/>' +
  '<circle cx="32" cy="24" r="12" fill="#8896a5"/><path d="M8 64c2-16 14-22 24-22s22 6 24 22z" fill="#8896a5"/></svg>');

// Thứ tự ưu tiên: ảnh tải lên, ảnh Google, ảnh mặc định
function urlAnhDaiDien(nguoiDung, duongAnh) {
  if (duongAnh) {
    return db.storage.from("avatars").getPublicUrl(duongAnh).data.publicUrl;
  }
  const meta = (nguoiDung && nguoiDung.user_metadata) || {};
  return meta.avatar_url || meta.picture || ANH_MAC_DINH;
}

function taoAnhDaiDien(url, ten) {
  const anh = document.createElement("img");
  anh.className = "anh-dai-dien";
  anh.alt = "Ảnh đại diện của " + ten;
  anh.referrerPolicy = "no-referrer";   // ảnh Google cần có dòng này mới hiện
  anh.onerror = function () { anh.onerror = null; anh.src = ANH_DU_PHONG; };
  anh.src = url;
  return anh;
}

// Nút Đăng xuất nằm trong menu 3 gạch (menu này được dựng ở cuối file)
function themNutDangXuat() {
  const ngan = document.querySelector("#menu .hm-ngan");
  if (!ngan || document.getElementById("menu-dang-xuat")) return !!ngan;
  const muc = document.createElement("li");
  muc.id = "menu-dang-xuat";
  muc.style.borderTop = "1px solid #c9d1d9";
  const lien = muc.appendChild(document.createElement("a"));
  lien.href = "#";
  lien.textContent = "Đăng xuất";
  lien.addEventListener("click", function (e) { e.preventDefault(); dangXuat(false); });
  ngan.appendChild(muc);
  return true;
}
function goNutDangXuat() {
  const muc = document.getElementById("menu-dang-xuat");
  if (muc) muc.remove();
}

function hienDaDangNhap(ten, urlAnh) {
  if (oTaiKhoan) {
    oTaiKhoan.textContent = "";
    const lienKet = document.createElement("a");
    lienKet.href = "thong-tin.html";
    lienKet.title = ten + " - xem tài khoản";
    lienKet.appendChild(taoAnhDaiDien(urlAnh, ten));
    oTaiKhoan.appendChild(lienKet);
  }
  // Trang nào không có menu 3 gạch thì để nút Đăng xuất ở đầu trang
  if (!themNutDangXuat() && oTaiKhoan) {
    const nut = document.createElement("button");
    nut.type = "button";
    nut.textContent = "Đăng xuất";
    nut.addEventListener("click", function () { dangXuat(false); });
    oTaiKhoan.append(" ", nut);
  }
  anDangNhapVaDangKy();
}
function hienChuaDangNhap() {
  goNutDangXuat();
  if (oTaiKhoan) oTaiKhoan.textContent = "";
  if (mucDangNhap) mucDangNhap.style.display = "";
  if (khungDangKy) khungDangKy.style.display = "";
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
  let duongAnh = null;
  try {
    // Hàm toi_la_ai trả hồ sơ của chính mình (tên, vai trò, đường dẫn ảnh đại diện)
    let { data: hoSo, error: loiHoSo } = await db.rpc("toi_la_ai");
    if (loiHoSo || !hoSo) {
      ({ data: hoSo } = await db.from("profiles").select("ten, role").eq("id", phien.user.id).single());
    }
    if (hoSo && hoSo.avatar_path) duongAnh = hoSo.avatar_path;
    if (hoSo && hoSo.ten) ten = hoSo.ten;
    if (hoSo && hoSo.role === "admin") laAdmin = true;
  } catch (loi) {
    console.error("Không lấy được tên:", loi);
  }

  capNhatMucAdmin(laAdmin);
  hienDaDangNhap(ten, urlAnhDaiDien(phien.user, duongAnh));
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
