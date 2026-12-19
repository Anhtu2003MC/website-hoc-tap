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

// ----- Mục "Duyệt đề" trong menu: chỉ admin mới thấy (quyền thật do RLS kiểm tra) -----
function capNhatMucAdmin(laAdmin) {
  document.querySelectorAll('#menu a[href="admin.html"]').forEach(function (a) {
    const muc = a.closest("li");
    if (muc) muc.style.display = laAdmin ? "" : "none";
  });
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

// Mục "Tài khoản" và "Đăng xuất" nằm trong menu thả xuống (menu này được dựng ở cuối file)
function themMucTaiKhoan() {
  const ngan = document.querySelector("#menu .hm-ngan");
  if (!ngan) return false;
  if (document.getElementById("menu-tai-khoan")) return true;

  const mucTk = document.createElement("li");
  mucTk.id = "menu-tai-khoan";
  mucTk.style.borderTop = "1px solid #c9d1d9";
  const lienTk = mucTk.appendChild(document.createElement("a"));
  lienTk.href = "thong-tin.html";
  lienTk.textContent = "Tài khoản";
  ngan.appendChild(mucTk);

  const mucDx = document.createElement("li");
  mucDx.id = "menu-dang-xuat";
  const lienDx = mucDx.appendChild(document.createElement("a"));
  lienDx.href = "#";
  lienDx.textContent = "Đăng xuất";
  lienDx.addEventListener("click", function (e) { e.preventDefault(); dangXuat(false); });
  ngan.appendChild(mucDx);
  return true;
}
function goMucTaiKhoan() {
  ["menu-tai-khoan", "menu-dang-xuat"].forEach(function (id) {
    const muc = document.getElementById(id);
    if (muc) muc.remove();
  });
}

// Nút menu hiện: [ảnh] Chào, tên! ☰ khi đã đăng nhập; chỉ còn ☰ khi chưa đăng nhập
function datNutMenu(ten, urlAnh) {
  const nut = document.querySelector("#menu .hm-nut");
  if (!nut) return false;
  nut.textContent = "";
  if (ten) {
    const anh = taoAnhDaiDien(urlAnh, ten);
    anh.classList.add("anh-menu");
    const chao = document.createElement("span");
    chao.className = "hm-chao";
    chao.textContent = "Chào, " + ten + "!";
    nut.append(anh, chao);
    nut.title = "Menu của " + ten;
  } else {
    nut.removeAttribute("title");
  }
  const gach = document.createElement("span");
  gach.className = "hm-gach";
  gach.textContent = "☰";
  nut.appendChild(gach);
  return true;
}

function hienDaDangNhap(ten, urlAnh) {
  const coMenu = themMucTaiKhoan() && datNutMenu(ten, urlAnh);
  // Trang nào không có menu thì để ảnh và nút Đăng xuất ở đầu trang
  if (!coMenu && oTaiKhoan) {
    oTaiKhoan.textContent = "";
    const lienKet = document.createElement("a");
    lienKet.href = "thong-tin.html";
    lienKet.title = ten + " - xem tài khoản";
    lienKet.appendChild(taoAnhDaiDien(urlAnh, ten));
    oTaiKhoan.appendChild(lienKet);
    const nut = document.createElement("button");
    nut.type = "button";
    nut.textContent = "Đăng xuất";
    nut.addEventListener("click", function () { dangXuat(false); });
    oTaiKhoan.append(" ", nut);
  }
  anDangNhapVaDangKy();
}
function hienChuaDangNhap() {
  goMucTaiKhoan();
  datNutMenu(null);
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
  const gachBanDau = document.createElement("span");
  gachBanDau.className = "hm-gach";
  gachBanDau.textContent = "☰";
  nut.appendChild(gachBanDau);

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
