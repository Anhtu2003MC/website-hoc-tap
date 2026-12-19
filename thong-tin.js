const $ = (id) => document.getElementById(id);
const bao = (id, chu, loi) => { $(id).textContent = chu || ""; $(id).className = loi ? "error" : "ok"; };

const NHAN_NCC = { email: "Email và mật khẩu", google: "Google" };
const NHAN_VT = { admin: "Quản trị viên", user: "Thành viên" };

let idNguoiDung = "";

function capNhatAvatarHienThi(url) {
  const anhLon = $("tt-avatar");
  if (anhLon) {
    anhLon.onerror = () => { anhLon.onerror = null; anhLon.src = AVATAR_MAC_DINH; };
    anhLon.src = url || AVATAR_MAC_DINH;
  }
  const anhDau = document.querySelector("#tai-khoan .tai-khoan-avatar");
  if (anhDau) anhDau.src = url || AVATAR_MAC_DINH;
}

function nenAnhAvatar(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Không đọc được file ảnh."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("File không phải là ảnh hợp lệ."));
      img.onload = () => {
        const kichThuoc = 128;
        const canvas = document.createElement("canvas");
        canvas.width = kichThuoc;
        canvas.height = kichThuoc;
        const ctx = canvas.getContext("2d");
        const canh = Math.min(img.width, img.height);
        const sx = (img.width - canh) / 2;
        const sy = (img.height - canh) / 2;
        ctx.drawImage(img, sx, sy, canh, canh, 0, 0, kichThuoc, kichThuoc);

        const dataUrl = canvas.toDataURL("image/webp", 0.75);
        canvas.toBlob(
          (blob) => resolve({ blob, dataUrl }),
          "image/webp",
          0.75
        );
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

async function tai() {
  const { data } = await db.auth.getSession();
  if (!data.session) { $("chua-dn").style.display = ""; return; }
  $("noi-dung").style.display = "";
  const u = data.session.user;
  idNguoiDung = u.id;
  capNhatAvatarHienThi(layAvatarNguoiDung(u));
  $("tt-email").textContent = u.email;
  $("tt-ncc").textContent = (u.app_metadata.providers || ["email"])
    .map((p) => NHAN_NCC[p] || p).join(", ");

  const { data: ho, error } = await db.rpc("toi_la_ai");
  if (error || !ho) return bao("tb-ten", "Không tải được hồ sơ: " + (error ? error.message : ""), true);
  $("tt-ten").textContent = ho.ten || "(chưa có)";
  $("tt-ns").textContent = ho.ngay_sinh ? ho.ngay_sinh.split("-").reverse().join("/") : "(chưa có)";
  $("tt-vt").textContent = NHAN_VT[ho.role] || ho.role || "Thành viên";
  $("ten-moi").value = ho.ten || "";
}

$("form-avatar").onsubmit = async (e) => {
  e.preventDefault();
  const file = $("file-avatar").files[0];
  if (!file) return bao("tb-avatar", "Hãy chọn một file ảnh.", true);
  if (file.size > 5 * 1024 * 1024) return bao("tb-avatar", "Ảnh tối đa 5 MB.", true);

  const nut = $("nut-avatar");
  nut.disabled = true;
  nut.textContent = "Đang lưu...";
  bao("tb-avatar", "");

  try {
    const { blob, dataUrl } = await nenAnhAvatar(file);
    let urlMoi = "";

    if (blob && idNguoiDung) {
      const duongDan = idNguoiDung + "/avatar.webp";
      const { error: loiTai } = await db.storage
        .from("avatars")
        .upload(duongDan, blob, { upsert: true, contentType: "image/webp" });
      if (!loiTai) {
        const { data: pub } = db.storage.from("avatars").getPublicUrl(duongDan);
        if (pub && pub.publicUrl) urlMoi = pub.publicUrl + "?t=" + Date.now();
      }
    }

    if (!urlMoi) {
      if (dataUrl.length > 16000) {
        throw new Error("Ảnh quá phức tạp để lưu trực tiếp và bucket 'avatars' chưa được bật.");
      }
      urlMoi = dataUrl;
    }

    const { error } = await db.auth.updateUser({
      data: { avatar_url: urlMoi, avatar_custom: "upload" }
    });
    if (error) throw error;

    capNhatAvatarHienThi(urlMoi);
    $("file-avatar").value = "";
    bao("tb-avatar", "Đã cập nhật logo cá nhân.");
  } catch (err) {
    bao("tb-avatar", "Không lưu được logo: " + (err && err.message ? err.message : err), true);
  } finally {
    nut.disabled = false;
    nut.textContent = "Lưu logo";
  }
};

$("nut-avatar-goc").onclick = async () => {
  bao("tb-avatar", "");
  const { error } = await db.auth.updateUser({
    data: { avatar_url: "", avatar_custom: "default" }
  });
  if (error) return bao("tb-avatar", "Không khôi phục được: " + error.message, true);
  capNhatAvatarHienThi(AVATAR_MAC_DINH);
  bao("tb-avatar", "Đã đặt lại ảnh gốc mặc định.");
};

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

tai();
