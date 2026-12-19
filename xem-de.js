(function () {
  "use strict";

  const tbXem = document.getElementById("tb-xem");
  const khungXem = document.getElementById("khung-xem");
  const thanhCongCu = document.getElementById("thanh-cong-cu");
  const tieuDeXem = document.getElementById("tieu-de-xem");
  const thongTinXem = document.getElementById("thong-tin-xem");
  const nutLamBai = document.getElementById("nut-lam-bai");
  const nutTaiVe = document.getElementById("nut-tai-ve");
  const nutToanManHinh = document.getElementById("nut-toan-man-hinh");

  const urlTam = [];   // các đường dẫn blob cần giải phóng khi rời trang

  function baoLoi(noiDung) {
    tbXem.className = "error";
    tbXem.textContent = noiDung;
  }

  function taoUrl(blob) {
    const url = URL.createObjectURL(blob);
    urlTam.push(url);
    return url;
  }

  // Link trong file Word do người đăng đề viết: chỉ giữ http, https, mailto và neo nội bộ
  function lamSachNoiDung(goc) {
    goc.querySelectorAll("script, iframe, object, embed, form").forEach(function (e) { e.remove(); });
    goc.querySelectorAll("a").forEach(function (a) {
      const href = (a.getAttribute("href") || "").trim();
      if (/^(https?:|mailto:)/i.test(href)) {
        a.target = "_blank";
        a.rel = "noopener noreferrer nofollow";
      } else if (href.charAt(0) !== "#") {
        a.removeAttribute("href");
      }
    });
  }

  function hienPdf(blob) {
    const pdf = new Blob([blob], { type: "application/pdf" });
    const url = taoUrl(pdf);
    const khung = document.createElement("iframe");
    khung.className = "khung-pdf";
    khung.title = "Nội dung đề";
    khung.src = url;
    khungXem.appendChild(khung);
    nutToanManHinh.href = url;
    nutToanManHinh.style.display = "";
    return url;
  }

  async function hienDocx(blob) {
    if (!window.docx || !window.JSZip) {
      throw new Error("Thư viện xem file Word chưa tải được. Bạn vẫn có thể bấm Tải về.");
    }
    const trong = document.createElement("div");
    trong.className = "khung-docx";
    khungXem.appendChild(trong);
    await window.docx.renderAsync(blob, trong, null, {
      className: "docx",
      inWrapper: true,
      breakPages: true,
      renderHeaders: true,
      renderFooters: true,
      renderFootnotes: true,
      useBase64URL: true
    });
    lamSachNoiDung(trong);
  }

  async function khoiDong() {
    const id = new URLSearchParams(window.location.search).get("id");
    if (!id) {
      baoLoi("Thiếu mã đề. Hãy mở đề từ trang Kho đề.");
      return;
    }

    const { data: phien } = await db.auth.getSession();
    if (!phien.session) {
      tbXem.className = "";
      tbXem.textContent = "";
      const lienKet = document.createElement("a");
      lienKet.href = "dangnhap.html";
      lienKet.textContent = "đăng nhập";
      tbXem.append("Bạn cần ", lienKet, " để xem đề.");
      return;
    }

    const { data: de, error } = await db
      .from("exams")
      .select("id, tieu_de, mon, lop, ten_file, duong_dan_file")
      .eq("id", id)
      .single();
    if (error || !de) {
      baoLoi("Không tìm thấy đề hoặc bạn chưa có quyền xem đề này.");
      return;
    }

    tieuDeXem.textContent = de.tieu_de || "Xem đề";
    document.title = (de.tieu_de || "Xem đề") + " - Công pháp cấp 3";
    thongTinXem.textContent = [de.mon, de.lop ? "Lớp " + de.lop : ""].filter(Boolean).join(" - ");
    nutLamBai.href = "lam-bai.html?id=" + encodeURIComponent(de.id);

    const duoi = String(de.duong_dan_file || "").split(".").pop().toLowerCase();
    const { data: blob, error: loiTai } = await db.storage.from("de-thi").download(de.duong_dan_file);
    if (loiTai || !blob) {
      baoLoi("Không mở được file: " + (loiTai && loiTai.message ? loiTai.message : "không rõ lỗi"));
      return;
    }

    const loaiFile = duoi === "pdf" ? "application/pdf" : blob.type;
    nutTaiVe.href = taoUrl(new Blob([blob], { type: loaiFile }));
    nutTaiVe.download = de.ten_file || ((de.tieu_de || "de-thi") + "." + duoi);
    thanhCongCu.style.display = "";

    try {
      if (duoi === "pdf") {
        hienPdf(blob);
      } else if (duoi === "docx") {
        await hienDocx(blob);
      } else {
        baoLoi("Chưa xem trực tiếp được loại file này. Hãy bấm Tải về.");
        return;
      }
      tbXem.className = "small";
      tbXem.textContent = duoi === "docx"
        ? "Bản xem có thể khác một chút so với file Word gốc (công thức, hình, định dạng phức tạp). Nếu cần đúng từng chi tiết, hãy bấm Tải về."
        : "";
    } catch (e) {
      baoLoi(e && e.message ? e.message : "Không hiển thị được file.");
    }
  }

  window.addEventListener("pagehide", function () {
    urlTam.forEach(function (u) { URL.revokeObjectURL(u); });
  });

  khoiDong().catch(function (e) {
    baoLoi("Lỗi mở đề: " + (e && e.message ? e.message : e));
  });
})();
