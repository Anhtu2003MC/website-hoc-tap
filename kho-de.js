// Trang kho đề: hiện các đề đã duyệt, cho tìm và lọc.
// Cần nạp sau config.js (có biến db).

const TEN_DANG = {
  trac_nghiem: "Trắc nghiệm",
  dung_sai: "Đúng sai",
  tra_loi_ngan: "Trả lời ngắn"
};

const tbKho = document.getElementById("tb-kho");
const soDe = document.getElementById("so-de");
const bangKho = document.getElementById("bang-kho");
const thanKho = document.getElementById("than-kho");

let tatCaDe = [];
let deLamDuoc = new Set();
let bietDeLamDuoc = false;   // false khi hàm trên database chưa có: lúc đó hiện nút cho mọi đề
let idToi = null;
let laAdmin = false;

function taoPhanTu(the, noiDung, lop) {
  const e = document.createElement(the);
  if (noiDung !== undefined) e.textContent = noiDung;
  if (lop) e.className = lop;
  return e;
}

function baoLoi(noiDung) {
  tbKho.textContent = noiDung;
  tbKho.className = "error";
}

// Bỏ dấu để tìm "vat li" vẫn ra "Vật lí"
function boDau(chu) {
  return String(chu || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();
}

// Mở file qua đường dẫn tạm, hết hạn sau 5 phút
async function xemDe(duongDan) {
  const cua = window.open("", "_blank");
  const { data, error } = await db.storage
    .from("de-thi")
    .createSignedUrl(duongDan, 300);
  if (error) {
    if (cua) cua.close();
    baoLoi("Không mở được file: " + error.message);
    return;
  }
  if (cua) {
    cua.location = data.signedUrl;
  } else {
    window.location.href = data.signedUrl;
  }
}

function hienDanhSach(dsDe) {
  thanKho.innerHTML = "";
  tbKho.textContent = "";

  if (!dsDe.length) {
    bangKho.style.display = "none";
    soDe.textContent = "";
    tbKho.className = "small";
    tbKho.textContent = tatCaDe.length
      ? "Không có đề nào khớp với tìm kiếm."
      : "Kho chưa có đề nào được duyệt.";
    return;
  }

  dsDe.forEach(function (de) {
    const hang = document.createElement("tr");

    const oTen = taoPhanTu("td");
    oTen.appendChild(taoPhanTu("strong", de.tieu_de));
    oTen.appendChild(document.createElement("br"));
    oTen.appendChild(taoPhanTu("span", de.ten_file, "small"));
    hang.appendChild(oTen);

    hang.appendChild(taoPhanTu("td", de.mon + " " + de.lop));
    hang.appendChild(taoPhanTu("td", (de.dang_cau_hoi || []).map(function (d) {
      return TEN_DANG[d] || d;
    }).join(", ")));
    hang.appendChild(taoPhanTu("td", de.tenNguoiDang));
    hang.appendChild(taoPhanTu("td", new Date(de.ngay_tao).toLocaleDateString("vi-VN")));

    const oThaoTac = taoPhanTu("td");
    const nut = taoPhanTu("button", "Xem đề", "phu");
    nut.type = "button";
    nut.addEventListener("click", function () { xemDe(de.duong_dan_file); });
    oThaoTac.appendChild(nut);
    if (!bietDeLamDuoc || deLamDuoc.has(String(de.id))) {
      const linkLam = taoPhanTu("a", "Làm bài", "nut");
      linkLam.href = "lam-bai.html?id=" + encodeURIComponent(de.id);
      oThaoTac.appendChild(linkLam);
    }
    if (idToi && (laAdmin || de.user_id === idToi)) {
      const nutXoa = taoPhanTu("button", "Xóa đề", "xoa");
      nutXoa.type = "button";
      nutXoa.addEventListener("click", async function () {
        if (await xoaDe(de.id, de.duong_dan_file, de.tieu_de)) {
          tatCaDe = tatCaDe.filter(function (d) { return d.id !== de.id; });
          locDe();
        }
      });
      oThaoTac.appendChild(nutXoa);
    }
    boCucThaoTac(oThaoTac);
    hang.appendChild(oThaoTac);

    thanKho.appendChild(hang);
  });

  soDe.textContent = "Có " + dsDe.length + " đề.";
  bangKho.style.display = "";
}

function locDe() {
  const tuKhoa = boDau(document.getElementById("tim").value.trim());
  const mon = document.getElementById("loc-mon").value;
  const lop = document.getElementById("loc-lop").value;
  const dang = document.getElementById("loc-dang").value;

  const ketQua = tatCaDe.filter(function (de) {
    if (tuKhoa && boDau(de.tieu_de).indexOf(tuKhoa) === -1) return false;
    if (mon && de.mon !== mon) return false;
    if (lop && String(de.lop) !== lop) return false;
    if (dang && (de.dang_cau_hoi || []).indexOf(dang) === -1) return false;
    return true;
  });
  hienDanhSach(ketQua);
}

async function taiKhoDe() {
  // Danh sách đề đã có câu hỏi và đáp án để làm trực tuyến (hàm này không lộ đáp án)
  const { data: dsLam, error: loiLam } = await db.rpc("ds_de_lam_duoc");
  bietDeLamDuoc = !loiLam;
  deLamDuoc = new Set((dsLam || []).map(String));
  const { data: phien } = await db.auth.getSession();
  if (phien.session) {
    idToi = phien.session.user.id;
    const { data: toi } = await db.from("profiles").select("role").eq("id", idToi).single();
    laAdmin = !!toi && toi.role === "admin";
  }

  const { data: dsDe, error } = await db
    .from("exams")
    .select("id, tieu_de, mon, lop, ten_file, duong_dan_file, dang_cau_hoi, user_id, ngay_tao")
    .eq("trang_thai", "approved")
    .order("ngay_tao", { ascending: false });

  if (error) {
    baoLoi("Không tải được kho đề: " + error.message);
    return;
  }

  const dsId = Array.from(new Set(dsDe.map(function (d) { return d.user_id; })));
  const tenTheoId = {};
  if (dsId.length) {
    const { data: dsHoSo } = await db.from("profiles").select("id, ten").in("id", dsId);
    (dsHoSo || []).forEach(function (h) { tenTheoId[h.id] = h.ten; });
  }

  tatCaDe = dsDe.map(function (de) {
    de.tenNguoiDang = tenTheoId[de.user_id] || "(không rõ)";
    return de;
  });

  // Nếu đến từ ô tìm kiếm ở trang chủ (?q=...)
  const q = new URLSearchParams(window.location.search).get("q");
  if (q) document.getElementById("tim").value = q;

  locDe();
}

document.getElementById("form-loc").addEventListener("submit", function (e) {
  e.preventDefault();
  locDe();
});
["loc-mon", "loc-lop", "loc-dang"].forEach(function (id) {
  document.getElementById(id).addEventListener("change", locDe);
});

taiKhoDe();
