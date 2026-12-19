(function () {
  "use strict";

  const tbVi = document.getElementById("tb-vi");
  const chuaDangNhap = document.getElementById("chua-dang-nhap");
  const noiDungVi = document.getElementById("noi-dung-vi");
  const nutNhan = document.getElementById("nut-nhan-thuong");
  const ttDiemDanh = document.getElementById("tt-diem-danh");
  const tbGd = document.getElementById("tb-gd");
  const bangGd = document.getElementById("bang-gd");
  const thanGd = document.getElementById("than-gd");

  const NHAN_LOAI = {
    signup_bonus: "Thưởng khởi tạo",
    daily_reward: "Nhận thưởng 24h",
    escrow_lock: "Khóa xu vào trận",
    match_win: "Thắng trận",
    match_refund: "Hoàn xu (hòa / hủy)"
  };

  let conLaiGiay = 0;
  let boDemHoi = null;

  function bao(noiDung, loai) {
    tbVi.textContent = noiDung || "";
    tbVi.className = loai === "ok" ? "ok" : loai === "error" ? "error" : "small";
  }

  function dinhDangXu(so) {
    return Number(so || 0).toLocaleString("vi-VN") + " xu";
  }

  function dinhDangThoiGian(giay) {
    giay = Math.max(0, Math.floor(giay));
    const gio = Math.floor(giay / 3600);
    const phut = Math.floor((giay % 3600) / 60);
    const s = giay % 60;
    return [gio, phut, s].map(function (v) {
      return String(v).padStart(2, "0");
    }).join(":");
  }

  function capNhatNutThuong() {
    if (boDemHoi) {
      clearInterval(boDemHoi);
      boDemHoi = null;
    }

    if (conLaiGiay <= 0) {
      nutNhan.disabled = false;
      nutNhan.textContent = "Nhận 5.000 xu ngay";
      ttDiemDanh.textContent = "Bạn đã đủ điều kiện nhận thưởng hôm nay (kiểm tra theo giờ máy chủ).";
      return;
    }

    nutNhan.disabled = true;
    const ve = function () {
      if (conLaiGiay <= 0) {
        capNhatNutThuong();
        return;
      }
      nutNhan.textContent = "Chờ " + dinhDangThoiGian(conLaiGiay);
      ttDiemDanh.textContent = "Bạn đã nhận thưởng gần đây. Có thể nhận tiếp sau " + dinhDangThoiGian(conLaiGiay) + ".";
    };
    ve();
    boDemHoi = setInterval(function () {
      conLaiGiay = Math.max(0, conLaiGiay - 1);
      ve();
    }, 1000);
  }

  async function taiVi() {
    const { data, error } = await db.rpc("xem_vi");
    if (error || !data) {
      bao("Không tải được thông tin ví: " + (error ? error.message : "Hãy chạy SQL tạo bảng wallets & RPC xem_vi."), "error");
      return;
    }

    document.getElementById("vi-so-du").textContent = dinhDangXu(data.so_du);
    document.getElementById("vi-thang").textContent = data.so_tran_thang || 0;
    document.getElementById("vi-chuoi").textContent = data.chuoi_thang || 0;
    document.getElementById("vi-chuoi-max").textContent = data.chuoi_thang_cao_nhat || 0;

    conLaiGiay = data.co_the_nhan_thuong ? 0 : Math.max(1, Math.ceil(Number(data.con_lai_giay) || 0));
    capNhatNutThuong();
    noiDungVi.style.display = "block";
  }

  async function taiGiaoDich() {
    const { data, error } = await db.rpc("lich_su_giao_dich", { p_limit: 20 });
    thanGd.innerHTML = "";

    if (error) {
      tbGd.className = "error";
      tbGd.textContent = "Không tải được lịch sử giao dịch: " + error.message;
      bangGd.style.display = "none";
      return;
    }

    const ds = Array.isArray(data) ? data : [];
    if (!ds.length) {
      tbGd.className = "small";
      tbGd.textContent = "Chưa có giao dịch nào.";
      bangGd.style.display = "none";
      return;
    }

    tbGd.textContent = "";
    ds.forEach(function (gd) {
      const tr = thanGd.insertRow();
      tr.insertCell().textContent = gd.ngay_tao ? new Date(gd.ngay_tao).toLocaleString("vi-VN") : "-";
      tr.insertCell().textContent = NHAN_LOAI[gd.loai] || gd.loai;
      tr.insertCell().textContent = gd.game || "he_thong";

      const tien = Number(gd.so_tien) || 0;
      const oTien = tr.insertCell();
      oTien.style.textAlign = "right";
      oTien.className = tien >= 0 ? "tien-cong" : "tien-tru";
      oTien.textContent = (tien >= 0 ? "+" : "") + dinhDangXu(tien);

      const oSau = tr.insertCell();
      oSau.style.textAlign = "right";
      oSau.textContent = dinhDangXu(gd.so_du_sau);
    });
    bangGd.style.display = "";
  }

  async function nhanThuong() {
    bao("");
    nutNhan.disabled = true;
    nutNhan.textContent = "Đang xử lý...";

    const { data, error } = await db.rpc("nhan_thuong_hang_ngay");
    if (error) {
      bao(error.message, "error");
      await taiVi();
      return;
    }

    bao("Đã nhận +" + dinhDangXu(data.thuong) + "! Số dư mới: " + dinhDangXu(data.so_du), "ok");
    await Promise.all([taiVi(), taiGiaoDich()]);
  }

  async function khoiDongVi() {
    try {
      const { data } = await db.auth.getSession();
      if (!data.session) {
        chuaDangNhap.style.display = "block";
        return;
      }
      await Promise.all([taiVi(), taiGiaoDich()]);
    } catch (err) {
      bao("Lỗi khởi động ví: " + (err && err.message ? err.message : err), "error");
      console.error(err);
    }
  }

  nutNhan.addEventListener("click", nhanThuong);
  khoiDongVi();
})();