(function () {
"use strict";

// Trò chơi đối kháng 1v1 "Ai giỏi hơn?" (tạo phòng / nhập mã phòng / so sánh kiểu Quizizz).
// Dùng lại các hàm RPC có sẵn: lay_de(), nop_bai()
// và các RPC phòng đối kháng: tao_phong(), vao_phong(), bat_dau_phong(),
// cap_nhat_tien_do(), nop_bai_phong(), trang_thai_phong().

const tbGame = document.getElementById("tb-game");
const chuaDangNhap = document.getElementById("chua-dang-nhap");
const manSanh = document.getElementById("man-sanh");
const manCho = document.getElementById("man-cho");
const manChoi = document.getElementById("man-choi");
const manKetQua = document.getElementById("man-ket-qua");

const nhapMa = document.getElementById("nhap-ma");
const nutBatDau = document.getElementById("nut-bat-dau");
const nutCauTruoc = document.getElementById("nut-cau-truoc");
const nutCauSau = document.getElementById("nut-cau-sau");
const nutNopPhong = document.getElementById("nut-nop-phong");

let idToi = null;
let maPhong = "";
let vaiTro = ""; // "host" hoặc "guest"
let phongHienTai = null;
let dsCauHoi = [];
let chiSoCau = 0;
let traLoi = {};
let thoiDiemBatDau = 0;
let daNop = false;
let boLapPoll = null;
let boDemTranDau = null;
let chiTietDapAn = null;

function dinhDangXu(so) {
  return Number(so || 0).toLocaleString("vi-VN") + " xu";
}

async function taiSoDu() {
  const { data, error } = await db.rpc("xem_vi");
  if (error || !data) return;
  const el = document.getElementById("hien-so-du");
  const khung = document.getElementById("khung-so-du");
  if (el && khung) {
    el.textContent = dinhDangXu(data.so_du);
    khung.style.display = "inline-block";
  }
}

function bao(noiDung, loai) {
  tbGame.textContent = noiDung || "";
  tbGame.className = loai === "ok" ? "ok" : loai === "error" ? "error" : "small";
}

function hienMan(ten) {
  manSanh.style.display = ten === "sanh" ? "grid" : "none";
  manCho.style.display = ten === "cho" ? "block" : "none";
  manChoi.style.display = ten === "choi" ? "block" : "none";
  manKetQua.style.display = ten === "ketqua" ? "block" : "none";
}

function dinhDangGiay(s) {
  s = Math.max(0, Math.round(Number(s) || 0));
  return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
}

function dungBoDem() {
  if (boLapPoll) { clearInterval(boLapPoll); boLapPoll = null; }
  if (boDemTranDau) { clearInterval(boDemTranDau); boDemTranDau = null; }
}

// ----- Danh sách phòng đang mở -----
async function taiDsPhong() {
  const { data, error } = await db.rpc("g_ds_phong");
  if (error) return bao("Không tải được danh sách phòng: " + error.message, "error");
  const ds = document.getElementById("ds-phong");
  ds.innerHTML = "";
  if (!data.length) ds.appendChild(document.createElement("li")).textContent = "Chưa có phòng nào đang mở.";
  data.forEach(function (p) {
    const li = ds.appendChild(document.createElement("li"));
    li.textContent = p.ten + " - " + p.mon + ", cấp " + p.cap + (Number(p.cuoc_xu) > 0 ? " (cược " + dinhDangXu(p.cuoc_xu) + ")" : "") + " ";
    const nut = li.appendChild(document.createElement("button"));
    nut.type = "button";
    nut.textContent = p.cua_toi ? "Vào lại" : "Tham gia";
    nut.onclick = function () { nhapMa.value = p.ma; document.getElementById("form-vao-phong").requestSubmit(); };
  });
}

// ----- Tạo phòng mới: Gemini ra đề -----
async function taoPhong(e) {
  e.preventDefault();
  const nut = document.getElementById("nut-tao-phong");
  nut.disabled = true;
  nut.textContent = "Gemini đang ra đề...";
  bao("");
  const { data, error } = await db.functions.invoke("tao-phong-ai", { body: {
    mon: document.getElementById("chon-mon").value,
    cap: Number(document.getElementById("chon-cap").value)
  } });
  nut.disabled = false;
  nut.textContent = "Tạo phòng";
  if (error) {
    let chu = error.message;
    try { chu = (await error.context.json()).loi || chu; } catch (x) {}
    return bao("Không tạo được phòng: " + chu, "error");
  }
  maPhong = data.ma;
  const cuocXu = Math.max(0, Number(document.getElementById("chon-cuoc").value) || 0);
  if (cuocXu > 0) {
    const { error: loiCuoc } = await db.rpc("g_dat_cuoc", { p_ma: maPhong, p_cuoc: cuocXu });
    if (loiCuoc) bao("Chưa đặt được mức cược (đang chơi giao hữu 0 xu): " + loiCuoc.message, "error");
  }
  // Phòng mới mặc định là riêng tư; chọn công khai thì mới đưa lên danh sách
  if (document.getElementById("che-do").value === "cong-khai") {
    const { error: loiCd } = await db.rpc("g_cong_khai", { p_ma: maPhong });
    if (loiCd) bao("Phòng đang để riêng tư: " + loiCd.message, "error");
  }
  vaiTro = "host";
  dsCauHoi = [];
  daNop = false;
  traLoi = {};
  chiTietDapAn = null;
  vaoManCho();
}

// ----- Vào phòng bằng mã -----
async function vaoPhong(e) {
  e.preventDefault();
  bao("");
  const ma = nhapMa.value.trim().toUpperCase();
  if (!ma) {
    bao("Hãy nhập mã phòng.", "error");
    return;
  }

  const nut = document.getElementById("nut-vao-phong");
  nut.disabled = true;
  nut.textContent = "Đang vào...";

  const { data, error } = await db.rpc("g_vao", { p_ma: ma });
  nut.disabled = false;
  nut.textContent = "Vào phòng";

  if (error || !data) {
    bao("Không vào được phòng: " + (error ? error.message : "Mã phòng không hợp lệ."), "error");
    return;
  }

  maPhong = ma;
  vaiTro = data.host_id === idToi ? "host" : "guest";
  daNop = false;
  traLoi = {};
  chiTietDapAn = null;

  vaoManCho();
}

function vaoManCho() {
  hienMan("cho");
  document.getElementById("hien-ma-phong").textContent = maPhong;
  capNhatTrangThai();
  if (boLapPoll) clearInterval(boLapPoll);
  boLapPoll = setInterval(capNhatTrangThai, 2000);
}

// ----- Đồng bộ trạng thái phòng -----
async function capNhatTrangThai() {
  if (!maPhong) return;
  const { data, error } = await db.rpc("g_trang_thai", { p_ma: maPhong });
  // Phòng đã bị chủ phòng đóng, hoặc mình không còn trong phòng
  if (error && /Không tìm thấy phòng/.test(error.message) && manChoi.style.display === "none") {
    veSanh();
    bao("Phòng đã đóng hoặc bạn không còn trong phòng.", "error");
    return;
  }
  if (error || !data) {
    bao("Không tải được trạng thái phòng: " + (error ? error.message : "Phòng không tồn tại."), "error");
    return;
  }

  phongHienTai = data;

  // Cập nhật màn chờ
  document.getElementById("cho-ten-de").textContent = data.tieu_de || "(Đề thi)";
  document.getElementById("cho-so-cau").textContent = data.tong_cau || 0;
  const oCuoc = document.getElementById("cho-cuoc");
  if (oCuoc) oCuoc.textContent = dinhDangXu(data.cuoc_xu || 0);
  document.getElementById("cho-ten-host").textContent = data.host_ten || "Chủ phòng";

  const oKhach = document.getElementById("o-khach");
  if (data.guest_id) {
    document.getElementById("cho-ten-guest").textContent = data.guest_ten || "Đối thủ";
    document.getElementById("tt-khach").textContent = "Đã vào phòng";
    document.getElementById("tt-khach").style.color = "#1b6e2d";
    oKhach.classList.add("san-sang");
    nutBatDau.style.display = vaiTro === "host" ? "" : "none";
  } else {
    document.getElementById("cho-ten-guest").textContent = "Đang chờ vào...";
    document.getElementById("tt-khach").textContent = "Chưa có người tham gia";
    document.getElementById("tt-khach").style.color = "";
    oKhach.classList.remove("san-sang");
    nutBatDau.style.display = "none";
  }

  // Cập nhật tiến độ đối thủ khi đang chơi
  const tenDoiThu = vaiTro === "host" ? (data.guest_ten || "Đối thủ") : (data.host_ten || "Chủ phòng");
  const tienDoDoiThu = vaiTro === "host" ? data.guest_da_lam : data.host_da_lam;
  const doiThuXong = vaiTro === "host" ? data.guest_xong : data.host_xong;
  document.getElementById("td-ten-dt").textContent = tenDoiThu;
  document.getElementById("td-dt").textContent = doiThuXong
    ? "Đã nộp bài!"
    : "Câu " + (Number(tienDoDoiThu) || 1) + "/" + (data.tong_cau || "?");

  // Chuyển sang màn chơi khi chủ phòng bắt đầu
  if (data.trang_thai === "playing" && !daNop && manChoi.style.display === "none") {
    await batDauManChoi(data);
  }

  // Nếu đã nộp bài rồi thì cập nhật màn kết quả / bảng so sánh
  if (daNop || (vaiTro === "host" && data.host_xong) || (vaiTro === "guest" && data.guest_xong)) {
    daNop = true;
    hienManKetQua(data);
  }
}

async function batDauThi() {
  nutBatDau.disabled = true;
  const { error } = await db.rpc("g_bat_dau", { p_ma: maPhong });
  nutBatDau.disabled = false;
  if (error) {
    bao("Không bắt đầu được: " + error.message, "error");
    return;
  }
  await capNhatTrangThai();
}

async function batDauManChoi(data) {
  bao("");
  // Mốc hết giờ tính từ số giây còn lại do máy chủ trả về, tránh lệch giờ giữa 2 máy
  const conLaiMayChu = Number(data && data.con_lai);
  const mocBatDau = Date.now();
  if (!dsCauHoi.length) {
    const { data: cau, error } = await db.rpc("g_lay_de", { p_ma: maPhong });
    if (error || !cau || !cau.length) {
      bao("Không tải được câu hỏi của đề.", "error");
      return;
    }
    dsCauHoi = cau;
  }

  chiSoCau = 0;
  thoiDiemBatDau = Date.now();
  hienMan("choi");
  veCauHoi();

  // Mỗi câu 45 giây cho chế độ đối kháng nhanh
  const han = mocBatDau + (Number.isFinite(conLaiMayChu) ? conLaiMayChu : dsCauHoi.length * 45) * 1000;
  if (boDemTranDau) clearInterval(boDemTranDau);
  boDemTranDau = setInterval(function () {
    const con = Math.max(0, Math.round((han - Date.now()) / 1000));
    document.getElementById("td-gio").textContent = dinhDangGiay(con);
    if (con === 0) {
      clearInterval(boDemTranDau);
      nopBaiPhong();
    }
  }, 1000);
}

function veCauHoi() {
  const c = dsCauHoi[chiSoCau];
  if (!c) return;

  document.getElementById("td-toi").textContent = "Câu " + (chiSoCau + 1) + "/" + dsCauHoi.length;
  document.getElementById("nhan-cau").textContent = "Câu " + (chiSoCau + 1);
  document.getElementById("noi-dung-cau").textContent = c.noi_dung;

  const ds = document.getElementById("ds-dap-an");
  ds.innerHTML = "";
  ["A", "B", "C", "D"].forEach(function (k) {
    if (!c.lua_chon || c.lua_chon[k] === undefined) return;
    const nut = document.createElement("button");
    nut.type = "button";
    nut.className = "nut-dap-an" + (traLoi[c.id] === k ? " da-chon" : "");

    const nhan = document.createElement("strong");
    nhan.textContent = k + ".";
    nut.appendChild(nhan);
    nut.append(" " + c.lua_chon[k]);

    nut.addEventListener("click", function () {
      traLoi[c.id] = k;
      veCauHoi();
      capNhatTienDo();
    });
    ds.appendChild(nut);
  });

  nutCauTruoc.disabled = chiSoCau === 0;
  const oCuoi = chiSoCau === dsCauHoi.length - 1;
  nutCauSau.style.display = oCuoi ? "none" : "";
  nutNopPhong.style.display = oCuoi ? "" : "none";
}

function capNhatTienDo() {
  const daChon = Object.keys(traLoi).length;
  db.rpc("g_tien_do", {
    p_ma: maPhong,
    p_da_lam: Math.min(dsCauHoi.length, Math.max(chiSoCau + 1, daChon))
  }).then(function () {});
}

async function nopBaiPhong() {
  if (daNop) return;
  daNop = true;
  if (boDemTranDau) { clearInterval(boDemTranDau); boDemTranDau = null; }
  nutNopPhong.disabled = true;
  bao("Đang chấm điểm và gửi kết quả...");

  const { error: loiNop } = await db.rpc("g_nop", { p_ma: maPhong, p_tl: traLoi });
  nutNopPhong.disabled = false;
  if (loiNop) {
    daNop = false;
    bao("Không nộp được bài: " + loiNop.message, "error");
    return;
  }
  bao("");
  await capNhatTrangThai();
}

// ----- Màn kết quả & bảng so sánh kiểu Quizizz -----
async function hienManKetQua(data) {
  hienMan("ketqua");
  const banner = document.getElementById("banner-kq");
  const ghiChu = document.getElementById("ghi-chu-cho-dt");
  const bang = document.getElementById("bang-tong-ket");
  const than = document.getElementById("than-tong-ket");
  const khungCt = document.getElementById("khung-chi-tiet");
  const thanCt = document.getElementById("than-chi-tiet");

  const tenHost = data.host_ten || "Chủ phòng";
  const tenGuest = data.guest_ten || "Đối thủ";

  if (!data.host_xong || !data.guest_xong) {
    const dtTen = vaiTro === "host" ? tenGuest : tenHost;
    banner.className = "banner-kq";
    banner.textContent = "Bạn đã hoàn thành! Đang chờ " + dtTen + " nộp bài...";
    ghiChu.textContent = "Trang sẽ tự động cập nhật bảng so sánh ngay khi đối thủ nộp xong.";
    bang.style.display = "none";
    khungCt.style.display = "none";
    return;
  }

  // Đã có đủ kết quả của cả 2 -> ngừng poll
  if (boLapPoll) { clearInterval(boLapPoll); boLapPoll = null; }
  ghiChu.textContent = "";

  const hDiem = Number(data.host_diem) || 0;
  const gDiem = Number(data.guest_diem) || 0;
  const hDung = Number(data.host_dung) || 0;
  const gDung = Number(data.guest_dung) || 0;
  const hTg = Number(data.host_thoi_gian) || 0;
  const gTg = Number(data.guest_thoi_gian) || 0;

  // Người thắng: ưu tiên điểm cao hơn, bằng điểm thì ai nhanh hơn
  let nguoiThang = "hoa";
  if (hDiem > gDiem || (hDiem === gDiem && hTg < gTg)) nguoiThang = "host";
  else if (gDiem > hDiem || (gDiem === hDiem && gTg < hTg)) nguoiThang = "guest";

  const cuocTran = Number(data.cuoc_xu) || 0;
  taiSoDu();
  if (nguoiThang === "hoa") {
    banner.className = "banner-kq hoa";
    banner.textContent = "Hòa nhau! Cả hai ngang tài ngang sức." + (cuocTran > 0 ? " (Hoàn " + dinhDangXu(cuocTran) + ")" : "");
  } else {
    const tenThang = nguoiThang === "host" ? tenHost : tenGuest;
    banner.className = "banner-kq thang";
    banner.textContent = "Chiến thắng: " + tenThang + "!";
    if (cuocTran > 0) {
      ghiChu.textContent = (nguoiThang === vaiTro)
        ? "Bạn thắng +" + dinhDangXu(cuocTran) + " (tổng nhận " + dinhDangXu(cuocTran * 2) + ")."
        : "Bạn thua -" + dinhDangXu(cuocTran) + ".";
    }
  }

  document.getElementById("kq-cot-host").textContent = tenHost;
  document.getElementById("kq-cot-guest").textContent = tenGuest;
  than.innerHTML = "";

  const dongSoSanh = [
    { nhan: "Điểm số", h: hDiem.toFixed(2), g: gDiem.toFixed(2), cmp: hDiem - gDiem },
    { nhan: "Số câu đúng", h: hDung + "/" + data.tong_cau, g: gDung + "/" + data.tong_cau, cmp: hDung - gDung },
    { nhan: "Thời gian làm", h: dinhDangGiay(hTg), g: dinhDangGiay(gTg), cmp: gTg - hTg }
  ];

  dongSoSanh.forEach(function (d) {
    const tr = than.insertRow();
    tr.insertCell().textContent = d.nhan;
    const oH = tr.insertCell(); oH.textContent = d.h;
    const oG = tr.insertCell(); oG.textContent = d.g;
    const oK = tr.insertCell();
    if (d.cmp > 0) { oH.className = "o-thang"; oK.textContent = tenHost; }
    else if (d.cmp < 0) { oG.className = "o-thang"; oK.textContent = tenGuest; }
    else { oK.textContent = "Hòa"; }
  });
  bang.style.display = "";

  // Bảng chi tiết từng câu
  if (!dsCauHoi.length) {
    const { data: cau } = await db.rpc("g_lay_de", { p_ma: maPhong });
    if (cau) dsCauHoi = cau;
  }

  chiTietDapAn = data.chi_tiet;
  const dapAnMap = {};
  (chiTietDapAn || []).forEach(function (c) { dapAnMap[c.id] = c.dap_an; });
  const hTraLoi = data.host_tra_loi || {};
  const gTraLoi = data.guest_tra_loi || {};

  document.getElementById("ct-cot-host").textContent = tenHost;
  document.getElementById("ct-cot-guest").textContent = tenGuest;
  thanCt.innerHTML = "";

  dsCauHoi.forEach(function (c, i) {
    const tr = thanCt.insertRow();
    tr.insertCell().textContent = "Câu " + (i + 1);
    const da = dapAnMap[c.id] || "-";
    tr.insertCell().textContent = da;

    const hChon = hTraLoi[c.id] || "Không chọn";
    const oH = tr.insertCell();
    oH.textContent = hChon;
    if (dapAnMap[c.id]) oH.className = hChon === dapAnMap[c.id] ? "o-dung" : "o-sai";

    const gChon = gTraLoi[c.id] || "Không chọn";
    const oG = tr.insertCell();
    oG.textContent = gChon;
    if (dapAnMap[c.id]) oG.className = gChon === dapAnMap[c.id] ? "o-dung" : "o-sai";
  });

  khungCt.style.display = dsCauHoi.length ? "block" : "none";
}

function veSanh() {
  dungBoDem();
  maPhong = "";
  vaiTro = "";
  phongHienTai = null;
  dsCauHoi = [];
  traLoi = {};
  daNop = false;
  chiTietDapAn = null;
  nhapMa.value = "";
  bao("");
  hienMan("sanh");
  taiDsPhong();
  taiSoDu();
}

// ----- Gắn sự kiện -----
document.getElementById("form-tao-phong").addEventListener("submit", taoPhong);
document.getElementById("form-vao-phong").addEventListener("submit", vaoPhong);
nutBatDau.addEventListener("click", batDauThi);
// Rời phòng chờ: báo cho máy chủ để đối thủ thấy ngay (chủ phòng rời thì đóng phòng)
document.getElementById("nut-roi-cho").addEventListener("click", async function () {
  if (maPhong) await db.rpc("g_roi_phong", { p_ma: maPhong });
  veSanh();
});
document.getElementById("nut-choi-moi").addEventListener("click", veSanh);
document.getElementById("nut-sao-chep").addEventListener("click", function () {
  if (!maPhong) return;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(maPhong).then(function () {
      bao("Đã sao chép mã phòng: " + maPhong, "ok");
    }).catch(function () {
      bao("Không tự sao chép được. Mã phòng của bạn là: " + maPhong, "error");
    });
  } else {
    bao("Trình duyệt không hỗ trợ sao chép nhanh. Mã phòng: " + maPhong, "ok");
  }
});

nutCauTruoc.addEventListener("click", function () {
  if (chiSoCau > 0) { chiSoCau -= 1; veCauHoi(); }
});
nutCauSau.addEventListener("click", function () {
  if (chiSoCau < dsCauHoi.length - 1) { chiSoCau += 1; veCauHoi(); capNhatTienDo(); }
});
nutNopPhong.addEventListener("click", nopBaiPhong);

// ----- Khởi động -----
async function khoiDongGame() {
  try {
  const { data } = await db.auth.getSession();
  if (!data.session) {
    chuaDangNhap.style.display = "block";
    return;
  }
  idToi = data.session.user.id;
  hienMan("sanh");
  taiDsPhong();
  taiSoDu();
  } catch (err) {
    bao("Lỗi khởi động trang: " + (err && err.message ? err.message : err), "error");
    console.error(err);
  }
}

// Cầu nối gọn cho chong-gian-lan.js (tránh lỗi biến nằm trong IIFE)
window.gameApi = {
  getState: function () {
    return {
      maPhong: maPhong,
      daNop: daNop,
      vaiTro: vaiTro,
      dangChoi: !!maPhong && !daNop && manChoi.style.display !== "none"
    };
  },
  getManChoi: function () { return manChoi; },
  ketThucSom: function (ben) {
    dungBoDem();
    const toiBo = ben === vaiTro;
    maPhong = "";
    daNop = true;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(function () {});
    }
    hienMan("ketqua");
    document.getElementById("bang-tong-ket").style.display = "none";
    document.getElementById("khung-chi-tiet").style.display = "none";
    document.getElementById("ghi-chu-cho-dt").textContent = "";
    const banner = document.getElementById("banner-kq");
    banner.className = "banner-kq" + (toiBo ? "" : " thang");
    banner.textContent = toiBo
      ? "Bạn đã bị xử thua vì rời trận hoặc vi phạm quy định."
      : "Đối thủ đã rời trận. Bạn thắng!";
    taiSoDu();
  },
  capNhatSoDu: taiSoDu
};

setInterval(function () { if (idToi && !maPhong) taiDsPhong(); }, 5000);

khoiDongGame();

})();