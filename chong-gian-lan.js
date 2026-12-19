// Nạp SAU ai-gioi-hon.js: giám sát toàn màn hình, phát hiện cửa sổ đè lên trên & đối thủ thoát trận.
(function () {
  "use strict";

  let soViPham = 0;
  let phongDangTheoDoi = "";
  let lanViPhamCuoi = 0;
  let daXuLyRoi = false;
  const coToanManHinh = !!document.documentElement.requestFullscreen;

  function api() {
    return window.gameApi || null;
  }

  function layTrangThai() {
    const a = api();
    return a ? a.getState() : { maPhong: "", daNop: true, vaiTro: "", dangChoi: false };
  }

  // ----- Lớp phủ cảnh báo & bắt buộc toàn màn hình -----
  const lop = document.createElement("div");
  lop.style.cssText =
    "position:fixed;inset:0;z-index:9999;background:rgba(20,38,58,0.97);color:#ffffff;" +
    "display:none;flex-direction:column;align-items:center;justify-content:center;" +
    "text-align:center;padding:24px;font-family:Arial,Helvetica,sans-serif;";

  const tieuDeLop = document.createElement("h2");
  tieuDeLop.style.cssText = "color:#ffdd57;margin:0 0 10px;border:none;font-size:22px;";
  tieuDeLop.textContent = "Cảnh báo giám sát thi đấu";

  const chuLop = document.createElement("p");
  chuLop.style.cssText = "max-width:520px;line-height:1.6;margin:0 0 16px;font-size:15px;";

  const nutVao = document.createElement("button");
  nutVao.type = "button";
  nutVao.textContent = "Vào toàn màn hình để tiếp tục";
  nutVao.style.cssText =
    "padding:10px 22px;font-size:15px;font-weight:bold;background:#2a6aa8;color:#fff;" +
    "border:1px solid #8ab8e6;border-radius:8px;cursor:pointer;";

  lop.appendChild(tieuDeLop);
  lop.appendChild(chuLop);
  lop.appendChild(nutVao);
  document.body.appendChild(lop);

  function anLop() {
    lop.style.display = "none";
  }

  function hienLop(tieuDe, noiDung, nhanNut) {
    tieuDeLop.textContent = tieuDe;
    chuLop.textContent = noiDung;
    nutVao.textContent = nhanNut || "Vào toàn màn hình để tiếp tục";
    lop.style.display = "flex";
  }

  nutVao.addEventListener("click", async function () {
    if (!coToanManHinh) {
      anLop();
      return;
    }
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      }
      anLop();
      window.focus();
    } catch (e) {
      chuLop.textContent = "Trình duyệt chưa cho mở toàn màn hình. Hãy bấm lại nút bên dưới.";
    }
  });

  async function xuLyViPham(lyDo) {
    const st = layTrangThai();
    if (!st.dangChoi || daXuLyRoi) return;

    // Chống đếm trùng khi Alt+Tab phát cả blur + visibilitychange cùng lúc
    const now = Date.now();
    if (now - lanViPhamCuoi < 1500) return;
    lanViPhamCuoi = now;

    soViPham += 1;

    if (soViPham >= 2) {
      daXuLyRoi = true;
      anLop();
      try {
        await db.rpc("g_bo_cuoc", { p_ma: st.maPhong });
      } catch (e) {}
      const a = api();
      if (a) a.ketThucSom(st.vaiTro);
      return;
    }

    hienLop(
      "Cảnh báo gian lận (1/2)",
      lyDo + " Game yêu cầu giữ toàn màn hình và không có cửa sổ khác đè lên. Vi phạm thêm 1 lần nữa bạn sẽ bị xử thua!",
      coToanManHinh ? "Quay lại toàn màn hình" : "Tôi đã hiểu, tiếp tục"
    );
  }

  // 1. Thoát toàn màn hình
  document.addEventListener("fullscreenchange", function () {
    if (!document.fullscreenElement) {
      xuLyViPham("Bạn vừa thoát chế độ toàn màn hình.");
    }
  });

  // 2. Chuyển tab hoặc thu nhỏ trình duyệt
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) {
      xuLyViPham("Bạn vừa rời khỏi tab thi đấu.");
    }
  });

  // 3. Phát hiện có cửa sổ / popup / ứng dụng khác đè lên trên (mất focus)
  window.addEventListener("blur", function () {
    if (!document.hidden) {
      xuLyViPham("Phát hiện có cửa sổ khác đè lên hoặc mất tiêu điểm màn hình thi.");
    }
  });

  // 4. Khi đóng tab hoặc tải lại trang giữa trận -> báo bỏ cuộc
  window.addEventListener("pagehide", function () {
    const st = layTrangThai();
    if (st.dangChoi && st.maPhong && !daXuLyRoi) {
      daXuLyRoi = true;
      db.rpc("g_bo_cuoc", { p_ma: st.maPhong });
    }
  });

  // Mỗi 3 giây: kiểm tra đối thủ còn trong phòng không & kiểm tra mất focus liên tục
  setInterval(async function () {
    const st = layTrangThai();
    if (!st.maPhong) {
      anLop();
      phongDangTheoDoi = "";
      soViPham = 0;
      daXuLyRoi = false;
      return;
    }

    if (st.maPhong !== phongDangTheoDoi) {
      phongDangTheoDoi = st.maPhong;
      soViPham = 0;
      daXuLyRoi = false;
      lanViPhamCuoi = 0;
    }

    if (st.dangChoi && !document.hasFocus() && lop.style.display !== "flex") {
      xuLyViPham("Phát hiện cửa sổ game không còn ở phía trên cùng.");
    }

    try {
      const { data: ben } = await db.rpc("g_song", { p_ma: st.maPhong });
      if (ben && layTrangThai().maPhong && !daXuLyRoi) {
        daXuLyRoi = true;
        anLop();
        const a = api();
        if (a) a.ketThucSom(ben);
      }
    } catch (e) {}
  }, 3000);

  // Theo dõi khi #man-choi hiện lên để yêu cầu vào toàn màn hình ngay đầu trận
  function ganTheoDoiManChoi() {
    const a = api();
    const mc = a && a.getManChoi ? a.getManChoi() : document.getElementById("man-choi");
    if (!mc) return;

    const kiemTra = function () {
      const st = layTrangThai();
      if (mc.style.display === "none" || st.daNop) {
        anLop();
        return;
      }
      if (coToanManHinh && !document.fullscreenElement && !st.daNop) {
        hienLop(
          "Yêu cầu toàn màn hình",
          "Game yêu cầu chế độ toàn màn hình để giám sát gian lận. Thoát toàn màn hình, chuyển tab hoặc mở cửa sổ đè lên trên sẽ bị tính vi phạm (2 lần xử thua).",
          "Vào toàn màn hình & bắt đầu"
        );
      }
    };

    new MutationObserver(kiemTra).observe(mc, { attributes: true, attributeFilter: ["style"] });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", ganTheoDoiManChoi);
  } else {
    ganTheoDoiManChoi();
  }
})();
