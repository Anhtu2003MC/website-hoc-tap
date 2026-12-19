const $ = (id) => document.getElementById(id);
const bao = (id, chu, loi) => { $(id).textContent = chu || ""; $(id).className = loi ? "error" : "ok"; };

const NHAN_NCC = { email: "Email và mật khẩu", google: "Google" };
const NHAN_VT = { admin: "Quản trị viên", user: "Thành viên" };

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

tai();
