const $ = (id) => document.getElementById(id);
const bao = (id, chu, loi) => { $(id).textContent = chu || ""; $(id).className = loi ? "error" : "ok"; };

const NHAN_NCC = { email: "Email và mật khẩu", google: "Google" };
const NHAN_VT = { admin: "Quản trị viên", user: "Thành viên" };

let nguoiDung = null, duongAnhHienTai = null;
const veAnh = () => { $("xem-anh").referrerPolicy = "no-referrer"; $("xem-anh").src = urlAnhDaiDien(nguoiDung, duongAnhHienTai); };

// Cắt vuông ở giữa, thu về 256x256, lưu JPEG nhẹ (khoảng vài chục KB)
async function thuNho(tep) {
  const anh = await createImageBitmap(tep);
  const canh = Math.min(anh.width, anh.height);
  const bang = document.createElement("canvas");
  bang.width = bang.height = 256;
  bang.getContext("2d").drawImage(anh, (anh.width - canh) / 2, (anh.height - canh) / 2, canh, canh, 0, 0, 256, 256);
  return new Promise((xong) => bang.toBlob(xong, "image/jpeg", 0.85));
}

async function xoaAnhCu(idNguoi, giuLai) {
  const { data } = await db.storage.from("avatars").list(idNguoi);
  const cu = (data || []).map((f) => idNguoi + "/" + f.name).filter((p) => p !== giuLai);
  if (cu.length) await db.storage.from("avatars").remove(cu);
}

async function taiAnhLen() {
  const tep = $("chon-anh").files[0];
  if (!tep || !tep.type.startsWith("image/")) return bao("tb-anh", "Hãy chọn một file ảnh.", true);

  const laGif = tep.type === "image/gif";
  const gioiHan = laGif ? 3 * 1024 * 1024 : 10 * 1024 * 1024;
  if (tep.size > gioiHan) {
    return bao("tb-anh", laGif ? "Ảnh GIF quá lớn (tối đa 3 MB)." : "Ảnh quá lớn (tối đa 10 MB).", true);
  }

  bao("tb-anh", "Đang tải lên...");
  try {
    const duoi = laGif ? ".gif" : ".jpg";
    const loaiNoiDung = laGif ? "image/gif" : "image/jpeg";
    const duLieu = laGif ? tep : await thuNho(tep);

    const duong = nguoiDung.id + "/" + Date.now() + duoi;
    const { error } = await db.storage.from("avatars").upload(duong, duLieu, { contentType: loaiNoiDung });
    if (error) throw error;

    const { error: loiDoi } = await db.rpc("doi_anh", { p_path: duong });
    if (loiDoi) throw loiDoi;

    duongAnhHienTai = duong;
    veAnh();
    await xoaAnhCu(nguoiDung.id, duong);
    bao("tb-anh", "Đã đổi ảnh đại diện. Tải lại trang để thấy ảnh mới ở đầu trang.");
  } catch (e) {
    bao("tb-anh", "Không tải được ảnh: " + e.message, true);
  }
}

async function boAnh() {
  const { error } = await db.rpc("doi_anh", { p_path: null });
  if (error) return bao("tb-anh", error.message, true);
  duongAnhHienTai = null;
  veAnh();
  await xoaAnhCu(nguoiDung.id, null);
  bao("tb-anh", "Đã quay về ảnh Google hoặc ảnh mặc định.");
}

async function tai() {
  const { data } = await db.auth.getSession();
  if (!data.session) { $("chua-dn").style.display = ""; return; }
  $("noi-dung").style.display = "";
  const u = data.session.user;
  $("tt-email").textContent = u.email;
  $("tt-ncc").textContent = (u.app_metadata.providers || ["email"])
    .map((p) => NHAN_NCC[p] || p).join(", ");

  const { data: ho, error } = await db.rpc("toi_la_ai");
  if (error || !ho) return bao("tb-ten", "Không tải được hồ sơ: " + (error ? error.message : ""), true);
  $("tt-ten").textContent = ho.ten || "(chưa có)";
  $("tt-ns").textContent = ho.ngay_sinh ? ho.ngay_sinh.split("-").reverse().join("/") : "(chưa có)";
  $("tt-vt").textContent = NHAN_VT[ho.role] || ho.role || "Thành viên";
  $("ten-moi").value = ho.ten || "";
  nguoiDung = u;
  duongAnhHienTai = ho.avatar_path;
  veAnh();
}

$("form-ten").onsubmit = async (e) => {
  e.preventDefault();
  const ten = $("ten-moi").value.trim().toLowerCase();
  if (!/^[a-z0-9_]{3,20}$/.test(ten)) return bao("tb-ten", "Tên chỉ gồm chữ thường không dấu, số, dấu gạch dưới, dài 3-20 ký tự.", true);
  const { error } = await db.rpc("doi_ten", { p_ten: ten });
  if (error) return bao("tb-ten", error.message, true);
  $("tt-ten").textContent = ten;
  bao("tb-ten", "Đã đổi tên. Tải lại trang để thấy tên mới ở đầu trang.");
};

$("form-mk").onsubmit = async (e) => {
  e.preventDefault();
  const mk = $("mk-moi").value;
  if (mk.length < 8) return bao("tb-mk", "Mật khẩu cần ít nhất 8 ký tự.", true);
  if (mk !== $("mk-lai").value) return bao("tb-mk", "Hai mật khẩu chưa giống nhau.", true);
  const { error } = await db.auth.updateUser({ password: mk });
  if (error) return bao("tb-mk", "Không đổi được: " + error.message, true);
  $("mk-moi").value = $("mk-lai").value = "";
  bao("tb-mk", "Đã đổi mật khẩu.");
};

$("nut-thiet-bi-khac").onclick = async () => {
  const { error } = await db.auth.signOut({ scope: "others" });
  bao("tb-phien", error ? error.message : "Đã đăng xuất các thiết bị khác.", !!error);
};

$("nut-moi-noi").onclick = async () => {
  if (!confirm("Đăng xuất khỏi mọi thiết bị, kể cả thiết bị này?")) return;
  await db.auth.signOut({ scope: "global" });
  xoaHoatDong();
  location.href = "index.html";
};

$("nut-tai-anh").onclick = taiAnhLen;
$("nut-bo-anh").onclick = boAnh;

tai();
