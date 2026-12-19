// Trang lịch sử làm bài: lấy danh sách lượt làm bài của người dùng đang đăng nhập qua RPC lich_su_lam_bai().
// Cần nạp sau config.js (có biến db).

const tbLs = document.getElementById("tb-ls");
const soBaiLs = document.getElementById("so-bai-ls");
const khungThongKe = document.getElementById("khung-thong-ke");
const formLocLs = document.getElementById("form-loc-ls");
const bangLs = document.getElementById("bang-ls");
const thanLs = document.getElementById("than-ls");
const chuaDangNhap = document.getElementById("chua-dang-nhap");

let tatCaBai = [];

function taoPhanTu(the, noiDung, lop) {
  const e = document.createElement(the);
  if (noiDung !== undefined) e.textContent = noiDung;
  if (lop) e.className = lop;
  return e;
}

function boDau(chu) {
  return String(chu || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();
}

function lopMauDiem(diem) {
  if (diem >= 8) return "diem-cao";
  if (diem >= 5) return "diem-tb";
  return "diem-thap";
}

function capNhatThongKe(ds) {
  if (!ds.length) {
    khungThongKe.style.display = "none";
    return;
  }
  const tongBai = ds.length;
  let tongDiem = 0;
  let diemCao = 0;
  const tapMon = new Set();

  ds.forEach(function (b) {
    const d = Number(b.diem) || 0;
    tongDiem += d;
    if (d > diemCao) diemCao = d;
    if (b.mon) tapMon.add(b.mon);
  });

  document.getElementById("tk-so-bai").textContent = tongBai;
  document.getElementById("tk-diem-tb").textContent = (tongDiem / tongBai).toFixed(2);
  document.getElementById("tk-diem-cao").textContent = diemCao.toFixed(2);
  document.getElementById("tk-so-mon").textContent = tapMon.size;

  khungThongKe.style.display = "grid";
}

function hienDanhSach(ds) {
  thanLs.innerHTML = "";
  tbLs.textContent = "";

  if (!ds.length) {
    bangLs.style.display = "none";
    soBaiLs.textContent = "";
    tbLs.className = "small";
    tbLs.textContent = tatCaBai.length
      ? "Không có bài làm nào khớp với bộ lọc."
      : "Bạn chưa làm đề nào. Hãy vào Kho đề để bắt đầu luyện tập!";
    return;
  }

  ds.forEach(function (bai) {
    const hang = document.createElement("tr");

    const oTen = taoPhanTu("td");
    if (bai.exam_id) {
      const link = taoPhanTu("a", bai.tieu_de || "(Đề đã xóa)");
      link.href = "lam-bai.html?id=" + encodeURIComponent(bai.exam_id);
      oTen.appendChild(link);
    } else {
      oTen.textContent = bai.tieu_de || "(Đề đã xóa)";
    }
    hang.appendChild(oTen);

    const monLop = [bai.mon, bai.lop].filter(Boolean).join(" ") || "-";
    hang.appendChild(taoPhanTu("td", monLop));

    const diem = Number(bai.diem) || 0;
    hang.appendChild(taoPhanTu("td", diem.toFixed(2), lopMauDiem(diem)));

    const ngay = bai.ngay_lam
      ? new Date(bai.ngay_lam).toLocaleString("vi-VN")
      : "-";
    hang.appendChild(taoPhanTu("td", ngay));

    const oThaoTac = taoPhanTu("td");
    if (bai.exam_id) {
      const nutLamLai = taoPhanTu("a", "Làm lại", "nut");
      nutLamLai.href = "lam-bai.html?id=" + encodeURIComponent(bai.exam_id);
      oThaoTac.appendChild(nutLamLai);
    } else {
      oThaoTac.textContent = "-";
    }
    if (bai.exam_id) boCucThaoTac(oThaoTac);
    hang.appendChild(oThaoTac);

    thanLs.appendChild(hang);
  });

  soBaiLs.textContent = "Hiển thị " + ds.length + " lượt làm bài.";
  bangLs.style.display = "";
}

function locLichSu() {
  const tuKhoa = boDau(document.getElementById("tim-ls").value.trim());
  const mon = document.getElementById("loc-mon-ls").value;
  const sapXep = document.getElementById("sap-xep-ls").value;

  const ketQua = tatCaBai.filter(function (b) {
    if (tuKhoa && boDau(b.tieu_de).indexOf(tuKhoa) === -1) return false;
    if (mon && b.mon !== mon) return false;
    return true;
  });

  ketQua.sort(function (a, b) {
    if (sapXep === "cu") return new Date(a.ngay_lam) - new Date(b.ngay_lam);
    if (sapXep === "cao") return (Number(b.diem) || 0) - (Number(a.diem) || 0);
    if (sapXep === "thap") return (Number(a.diem) || 0) - (Number(b.diem) || 0);
    return new Date(b.ngay_lam) - new Date(a.ngay_lam);
  });

  hienDanhSach(ketQua);
}

async function khoiDongLichSu() {
  const { data: phien } = await db.auth.getSession();
  if (!phien.session) {
    chuaDangNhap.style.display = "block";
    return;
  }

  tbLs.className = "small";
  tbLs.textContent = "Đang tải lịch sử làm bài...";

  const { data, error } = await db.rpc("lich_su_lam_bai");
  if (error) {
    tbLs.className = "error";
    tbLs.textContent =
      "Không tải được lịch sử làm bài: " + error.message +
      " (Hãy kiểm tra đã tạo hàm RPC lich_su_lam_bai trên Supabase chưa).";
    return;
  }

  tatCaBai = Array.isArray(data) ? data : [];
  capNhatThongKe(tatCaBai);

  if (tatCaBai.length) {
    formLocLs.style.display = "flex";
  }
  locLichSu();
}

formLocLs.addEventListener("submit", function (e) {
  e.preventDefault();
  locLichSu();
});
["loc-mon-ls", "sap-xep-ls"].forEach(function (id) {
  document.getElementById(id).addEventListener("change", locLichSu);
});

khoiDongLichSu();
