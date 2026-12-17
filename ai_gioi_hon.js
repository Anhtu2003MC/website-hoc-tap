// Trang "Ai giỏi hơn?": so sánh thành tích giữa 2 thành viên dựa trên dữ liệu RPC bxh().
// Cần nạp sau config.js (có biến db).

const tbSoSanh = document.getElementById("tb-so-sanh");
const formSoSanh = document.getElementById("form-so-sanh");
const chonA = document.getElementById("chon-a");
const chonB = document.getElementById("chon-b");
const kqTong = document.getElementById("kq-tong");
const bangSoSanh = document.getElementById("bang-so-sanh");
const thanSoSanh = document.getElementById("than-so-sanh");
const tenCotA = document.getElementById("ten-cot-a");
const tenCotB = document.getElementById("ten-cot-b");

// Bảng tổng hợp theo tên hiển thị: { [ten]: { ten, dang, lam, diem } }
const hoSoThanhVien = {};

function themSoLieu(loai, dong) {
  (dong || []).forEach(function (h) {
    if (!h || !h.ten) return;
    if (!hoSoThanhVien[h.ten]) {
      hoSoThanhVien[h.ten] = { ten: h.ten, dang: 0, lam: 0, diem: 0 };
    }
    hoSoThanhVien[h.ten][loai] = Number(h.so) || 0;
  });
}

function hienBxh(data, error) {
  ["dang", "lam", "diem"].forEach(function (loai) {
    const ds = document.getElementById("bxh-" + loai);
    ds.innerHTML = "";
    const dong = (data && data[loai]) || [];
    if (!dong.length) {
      const li = document.createElement("li");
      li.textContent = error ? "Chưa tải được dữ liệu." : "Chưa có dữ liệu.";
      ds.appendChild(li);
      return;
    }
    dong.forEach(function (h) {
      const li = document.createElement("li");
      li.textContent = h.ten + " - " + h.so + (loai === "diem" ? " điểm" : " đề");
      ds.appendChild(li);
    });
  });
}

function doDuLieuChon(dsTen) {
  [chonA, chonB].forEach(function (select) {
    select.innerHTML = "";
    dsTen.forEach(function (ten) {
      const opt = document.createElement("option");
      opt.value = ten;
      opt.textContent = ten;
      select.appendChild(opt);
    });
  });
  chonA.value = dsTen[0];
  chonB.value = dsTen.length > 1 ? dsTen[1] : dsTen[0];
}

function soSanhHaiNguoi() {
  const a = hoSoThanhVien[chonA.value];
  const b = hoSoThanhVien[chonB.value];
  if (!a || !b) return;

  tenCotA.textContent = a.ten;
  tenCotB.textContent = b.ten;
  thanSoSanh.innerHTML = "";

  const tieuChi = [
    { nhan: "Số đề đã đăng", khoa: "dang", donVi: " đề" },
    { nhan: "Số đề đã làm", khoa: "lam", donVi: " đề" },
    { nhan: "Điểm trung bình", khoa: "diem", donVi: " điểm" }
  ];

  let diemA = 0;
  let diemB = 0;

  tieuChi.forEach(function (tc) {
    const valA = a[tc.khoa];
    const valB = b[tc.khoa];
    const hang = thanSoSanh.insertRow();

    const oNhan = hang.insertCell();
    oNhan.textContent = tc.nhan;

    const oA = hang.insertCell();
    oA.textContent = valA + tc.donVi;

    const oB = hang.insertCell();
    oB.textContent = valB + tc.donVi;

    const oKq = hang.insertCell();
    if (valA > valB) {
      diemA += 1;
      oA.className = "o-thang";
      oKq.textContent = a.ten;
    } else if (valB > valA) {
      diemB += 1;
      oB.className = "o-thang";
      oKq.textContent = b.ten;
    } else {
      oKq.className = "o-hoa";
      oKq.textContent = "Hòa";
    }
  });

  if (a.ten === b.ten) {
    kqTong.textContent = "Bạn đang chọn cùng một thành viên (" + a.ten + ").";
  } else if (diemA > diemB) {
    kqTong.textContent = a.ten + " đang nhỉnh hơn " + b.ten + " (" + diemA + " - " + diemB + " tiêu chí).";
  } else if (diemB > diemA) {
    kqTong.textContent = b.ten + " đang nhỉnh hơn " + a.ten + " (" + diemB + " - " + diemA + " tiêu chí).";
  } else {
    kqTong.textContent = a.ten + " và " + b.ten + " ngang tài ngang sức (" + diemA + " - " + diemB + " tiêu chí).";
  }

  kqTong.style.display = "block";
  bangSoSanh.style.display = "";
}

async function khoiDongSoSanh() {
  const { data, error } = await db.rpc("bxh");
  hienBxh(data, error);

  if (error) {
    tbSoSanh.className = "error";
    tbSoSanh.textContent = "Không tải được dữ liệu xếp hạng: " + error.message;
    return;
  }

  themSoLieu("dang", data && data.dang);
  themSoLieu("lam", data && data.lam);
  themSoLieu("diem", data && data.diem);

  const dsTen = Object.keys(hoSoThanhVien).sort(function (x, y) {
    return x.localeCompare(y, "vi");
  });

  if (dsTen.length < 2) {
    tbSoSanh.className = "small";
    tbSoSanh.textContent = "Cần ít nhất 2 thành viên có dữ liệu trên bảng xếp hạng để so sánh.";
    return;
  }

  tbSoSanh.textContent = "";
  doDuLieuChon(dsTen);
  formSoSanh.style.display = "flex";
  soSanhHaiNguoi();
}

formSoSanh.addEventListener("submit", function (e) {
  e.preventDefault();
  soSanhHaiNguoi();
});
chonA.addEventListener("change", soSanhHaiNguoi);
chonB.addEventListener("change", soSanhHaiNguoi);

khoiDongSoSanh();