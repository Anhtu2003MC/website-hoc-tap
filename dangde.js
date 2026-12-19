// Đăng đề: tải file lên Storage rồi ghi thông tin vào bảng exams.
// Cần nạp sau config.js (có biến db).

const GIOI_HAN_MB = 10;
const LOAI_FILE = {
  "pdf": "application/pdf",
  "docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
};
const NHAN_TRANG_THAI = {
  pending: "Chờ duyệt",
  approved: "Đã duyệt",
  rejected: "Bị từ chối"
};

const formDangDe = document.getElementById("form-dang-de");
const tbDangDe = document.getElementById("tb-dang-de");
const dsDeCuaToi = document.getElementById("de-cua-toi");

function hienThongBao(noiDung, thanhCong) {
  tbDangDe.textContent = noiDung;
  tbDangDe.className = thanhCong ? "ok" : "error";
}

function duoiFile(ten) {
  const i = ten.lastIndexOf(".");
  return i === -1 ? "" : ten.slice(i + 1).toLowerCase();
}

// ----- Danh sách đề tôi đã đăng -----
async function taiDeCuaToi(userId) {
  if (!dsDeCuaToi) return;
  const { data, error } = await db
    .from("exams")
    .select("id, duong_dan_file, tieu_de, mon, lop, trang_thai, ngay_tao")
    .eq("user_id", userId)
    .order("ngay_tao", { ascending: false })
    .limit(20);

  dsDeCuaToi.innerHTML = "";
  if (error) {
    dsDeCuaToi.textContent = "Không tải được danh sách: " + error.message;
    return;
  }
  if (!data.length) {
    const li = document.createElement("li");
    li.textContent = "Bạn chưa đăng đề nào.";
    dsDeCuaToi.appendChild(li);
    return;
  }
  data.forEach(function (de) {
    const li = document.createElement("li");
    li.textContent = de.tieu_de + " (" + de.mon + " " + de.lop + ") - " +
      (NHAN_TRANG_THAI[de.trang_thai] || de.trang_thai);
    const nut = document.createElement("button");
    nut.type = "button";
    nut.className = "xoa";
    nut.textContent = "Xóa đề";
    nut.addEventListener("click", async function () {
      if (await xoaDe(de.id, de.duong_dan_file, de.tieu_de)) taiDeCuaToi(userId);
    });
    li.append(" ", nut);
    dsDeCuaToi.appendChild(li);
  });
}

// ----- Gửi đề -----
async function dangDe(e) {
  e.preventDefault();
  hienThongBao("", true);

  const { data: phien } = await db.auth.getSession();
  if (!phien.session) {
    hienThongBao("Bạn cần đăng nhập để đăng đề.", false);
    return;
  }
  const userId = phien.session.user.id;

  const tieuDe = document.getElementById("tende").value.trim();
  const mon = document.getElementById("mon").value;
  const lop = Number(document.getElementById("lop").value);
  const file = document.getElementById("file").files[0];

  const dang = [];
  if (document.getElementById("dang-tn").checked) dang.push("trac_nghiem");
  if (document.getElementById("dang-ds").checked) dang.push("dung_sai");
  if (document.getElementById("dang-tln").checked) dang.push("tra_loi_ngan");

  if (tieuDe.length < 5 || tieuDe.length > 120) {
    hienThongBao("Tên đề cần từ 5 đến 120 ký tự.", false);
    return;
  }
  if (!mon) { hienThongBao("Hãy chọn môn học.", false); return; }
  if (!lop) { hienThongBao("Hãy chọn lớp.", false); return; }
  if (!file) { hienThongBao("Hãy chọn file đề.", false); return; }

  const duoi = duoiFile(file.name);
  if (!LOAI_FILE[duoi]) {
    hienThongBao("Chỉ nhận file .docx hoặc .pdf (file .doc cũ hãy lưu lại thành .docx).", false);
    return;
  }
  if (file.size > GIOI_HAN_MB * 1024 * 1024) {
    hienThongBao("File quá lớn, tối đa " + GIOI_HAN_MB + " MB.", false);
    return;
  }
  if (!dang.length) {
    hienThongBao("Hãy chọn ít nhất một dạng câu hỏi.", false);
    return;
  }

  const nut = document.getElementById("nut-dang-de");
  nut.disabled = true;
  nut.textContent = "Đang gửi...";

  // Tên file trên Storage không dùng tên gốc (có dấu tiếng Việt dễ gây lỗi)
  const duongDan = userId + "/" + Date.now() + "-" +
    Math.random().toString(36).slice(2, 8) + "." + duoi;

  const { error: loiTai } = await db.storage
    .from("de-thi")
    .upload(duongDan, file, { contentType: LOAI_FILE[duoi] });

  if (loiTai) {
    nut.disabled = false;
    nut.textContent = "Gửi đề chờ duyệt";
    hienThongBao("Không tải file lên được: " + loiTai.message, false);
    return;
  }

  const { error: loiGhi } = await db.from("exams").insert({
    user_id: userId,
    tieu_de: tieuDe,
    mon: mon,
    lop: lop,
    ten_file: file.name,
    duong_dan_file: duongDan,
    dang_cau_hoi: dang
  });

  nut.disabled = false;
  nut.textContent = "Gửi đề chờ duyệt";

  if (loiGhi) {
    // Ghi thông tin thất bại thì xóa file vừa tải để khỏi thừa
    await db.storage.from("de-thi").remove([duongDan]);
    hienThongBao("Không lưu được thông tin đề: " + loiGhi.message, false);
    return;
  }

  formDangDe.reset();
  hienThongBao("Đã gửi đề. Đề sẽ hiện trong kho sau khi được duyệt.", true);
  taiDeCuaToi(userId);
}

// ----- Khởi động -----
async function khoiDongDangDe() {
  if (!formDangDe) return;
  formDangDe.addEventListener("submit", dangDe);

  const nutMau = document.getElementById("nut-file-mau");
  const khungMau = document.getElementById("khung-file-mau");
  if (nutMau && khungMau) {
    nutMau.addEventListener("click", function () {
      const dangAn = khungMau.style.display === "none";
      khungMau.style.display = dangAn ? "block" : "none";
    });
  }
  const nutTaiMau = document.getElementById("nut-tai-mau");
  if (nutTaiMau) {
    nutTaiMau.addEventListener("click", function () {
      const noiDungMau = "Câu 1. Thủ đô của Việt Nam là thành phố nào?\nA. Thành phố Hồ Chí Minh\nB. Hà Nội\nC. Đà Nẵng\nD. Hải Phòng\nĐáp án: B\n";
      const blob = new Blob([noiDungMau], { type: "text/plain;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "de-mau-cong-phap-cap-3.txt";
      a.click();
      URL.revokeObjectURL(url);
    });
  }

  const khungCuaToi = document.getElementById("khung-de-cua-toi");
  const { data } = await db.auth.getSession();
  if (data.session) {
    if (khungCuaToi) khungCuaToi.style.display = "block";
    taiDeCuaToi(data.session.user.id);
  } else {
    hienThongBao("Hãy đăng nhập để đăng đề.", false);
  }
}

khoiDongDangDe();
