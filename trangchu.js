// Trang chủ: "Đề mới đăng" và "Bảng xếp hạng" lấy từ các đề đã duyệt.
// Cần nạp sau config.js (có biến db).

const DANG_DE = {
  trac_nghiem: "Trắc nghiệm",
  dung_sai: "Đúng sai",
  tra_loi_ngan: "Trả lời ngắn"
};

const thanDeMoi = document.getElementById("than-de-moi");
const dsBxh = document.getElementById("ds-bxh");

function hangThongBao(noiDung) {
  thanDeMoi.innerHTML = "";
  const o = thanDeMoi.insertRow().insertCell();
  o.colSpan = 5;
  o.textContent = noiDung;
}

function dongBxh(noiDung) {
  const li = document.createElement("li");
  li.textContent = noiDung;
  dsBxh.appendChild(li);
}

async function taiTrangChu() {
  const { data: dsDe, error } = await db
    .from("exams")
    .select("tieu_de, mon, lop, dang_cau_hoi, user_id, ngay_tao")
    .eq("trang_thai", "approved")
    .order("ngay_tao", { ascending: false });

  if (error) {
    hangThongBao("Không tải được đề: " + error.message);
    dsBxh.innerHTML = "";
    dongBxh("Chưa tải được bảng xếp hạng.");
    return;
  }
  dsBxh.innerHTML = "";
  if (!dsDe.length) {
    hangThongBao("Chưa có đề nào được duyệt.");
    dongBxh("Chưa có dữ liệu.");
    return;
  }

  // Đếm số đề đã duyệt của từng người, lấy 5 người đứng đầu
  const soDeTheoId = {};
  dsDe.forEach(function (de) {
    soDeTheoId[de.user_id] = (soDeTheoId[de.user_id] || 0) + 1;
  });
  const top = Object.keys(soDeTheoId)
    .sort(function (a, b) { return soDeTheoId[b] - soDeTheoId[a]; })
    .slice(0, 5);

  const moiNhat = dsDe.slice(0, 5);
  const dsId = Array.from(new Set(top.concat(moiNhat.map(function (d) { return d.user_id; }))));
  const { data: hoSo } = await db.from("profiles").select("id, ten").in("id", dsId);
  const ten = {};
  (hoSo || []).forEach(function (h) { ten[h.id] = h.ten; });

  thanDeMoi.innerHTML = "";
  moiNhat.forEach(function (de) {
    const hang = thanDeMoi.insertRow();
    const link = document.createElement("a");
    link.href = "kho-de.html?q=" + encodeURIComponent(de.tieu_de);
    link.textContent = de.tieu_de;
    hang.insertCell().appendChild(link);
    hang.insertCell().textContent = de.mon + " " + de.lop;
    hang.insertCell().textContent = (de.dang_cau_hoi || [])
      .map(function (d) { return DANG_DE[d] || d; }).join(", ");
    hang.insertCell().textContent = ten[de.user_id] || "(không rõ)";
    hang.insertCell().textContent = new Date(de.ngay_tao).toLocaleDateString("vi-VN");
  });

  top.forEach(function (id) {
    dongBxh((ten[id] || "(không rõ)") + " - " + soDeTheoId[id] + " đề");
  });
}

taiTrangChu();
