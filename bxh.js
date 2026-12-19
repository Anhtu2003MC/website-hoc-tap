(function () {
  "use strict";

  const tbBxh = document.getElementById("tb-bxh");
  const bangBxh = document.getElementById("bang-bxh");
  const thanBxh = document.getElementById("than-bxh");
  const cotGiaTri = document.getElementById("cot-gia-tri");
  const soTvBxh = document.getElementById("so-tv-bxh");
  const timBxh = document.getElementById("tim-bxh");
  const tomTatBxh = document.getElementById("tom-tat-bxh");
  const nutTabs = document.querySelectorAll(".tabs-bxh button");

  const CAU_HINH = {
    xu: { tieuDeCot: "Số dư", donVi: " xu", dinhDangSo: true },
    thang: { tieuDeCot: "Trận thắng", donVi: " trận" },
    chuoi: { tieuDeCot: "Chuỗi thắng cao nhất", donVi: " trận" },
    dang: { tieuDeCot: "Số đề đã đăng", donVi: " đề" },
    lam: { tieuDeCot: "Số đề đã làm", donVi: " đề" },
    diem: { tieuDeCot: "Điểm trung bình", donVi: " điểm" }
  };

  let duLieuBxh = { xu: [], thang: [], chuoi: [], dang: [], lam: [], diem: [] };
  let loaiHienTai = "xu";
  let tenCuaToi = "";

  function boDau(chu) {
    return String(chu || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/Đ/g, "D")
      .toLowerCase();
  }

  function dinhDang(so, cfg) {
    if (cfg.dinhDangSo) return Number(so || 0).toLocaleString("vi-VN") + cfg.donVi;
    return so + cfg.donVi;
  }

  function capNhatTop1() {
    ["xu", "dang", "lam", "diem"].forEach(function (loai) {
      const dau = (duLieuBxh[loai] || [])[0];
      document.getElementById("top-" + loai + "-ten").textContent = dau ? dau.ten : "-";
      document.getElementById("top-" + loai + "-so").textContent = dau
        ? dinhDang(dau.so, CAU_HINH[loai])
        : "Chưa có dữ liệu";
    });
    tomTatBxh.style.display = "grid";
  }

  // Ba người đứng đầu của bảng đang chọn: ảnh đại diện nằm trong vòng tròn, tên ngay bên dưới
  function veBucVinhDanh(top3, cfg) {
    [1, 2, 3].forEach(function (hang) {
      const oAnh = document.getElementById("bv-anh-" + hang);
      const oTen = document.getElementById("bv-ten-" + hang);
      if (!oAnh || !oTen) return;
      oAnh.textContent = "";
      oTen.textContent = "";
      oTen.removeAttribute("title");
      const h = top3[hang - 1];
      if (!h) return;
      const url = h.anh
        ? db.storage.from("avatars").getPublicUrl(h.anh).data.publicUrl
        : ANH_DU_PHONG;
      oAnh.appendChild(taoAnhDaiDien(url, h.ten));
      oTen.textContent = h.ten;
      oTen.title = h.ten + " - " + dinhDang(h.so, cfg);
    });
  }

  function veBang() {
    const cfg = CAU_HINH[loaiHienTai];
    const danhSach = duLieuBxh[loaiHienTai] || [];
    const tuKhoa = boDau(timBxh.value.trim());

    cotGiaTri.textContent = cfg.tieuDeCot;
    thanBxh.innerHTML = "";

    const daGanHang = danhSach.map(function (h, i) {
      return { hang: i + 1, ten: h.ten || "(không rõ)", so: h.so, anh: h.avatar_path || "" };
    });
    veBucVinhDanh(daGanHang.slice(0, 3), cfg);

    const hienThi = tuKhoa
      ? daGanHang.filter(function (h) { return boDau(h.ten).indexOf(tuKhoa) !== -1; })
      : daGanHang;

    if (!hienThi.length) {
      bangBxh.style.display = "none";
      soTvBxh.textContent = "";
      tbBxh.className = "small";
      tbBxh.textContent = danhSach.length
        ? "Không tìm thấy thành viên khớp với từ khóa."
        : "Chưa có dữ liệu cho bảng xếp hạng này.";
      return;
    }

    tbBxh.textContent = "";
    hienThi.forEach(function (h) {
      const tr = document.createElement("tr");
      const lop = [];
      if (h.hang === 1) lop.push("hang-1");
      else if (h.hang === 2) lop.push("hang-2");
      else if (h.hang === 3) lop.push("hang-3");
      if (tenCuaToi && h.ten === tenCuaToi) lop.push("dong-toi");
      if (lop.length) tr.className = lop.join(" ");

      const oHang = tr.insertCell();
      oHang.className = "cot-hang";
      oHang.textContent = "#" + h.hang;

      const oTen = tr.insertCell();
      oTen.textContent = h.ten + (tenCuaToi && h.ten === tenCuaToi ? " (Bạn)" : "");

      const oSo = tr.insertCell();
      oSo.className = "cot-so";
      oSo.textContent = dinhDang(h.so, cfg);

      thanBxh.appendChild(tr);
    });

    soTvBxh.textContent = "Hiển thị " + hienThi.length + "/" + danhSach.length + " thành viên.";
    bangBxh.style.display = "";
  }

  async function layTenNguoiDung() {
    try {
      const { data: phien } = await db.auth.getSession();
      if (!phien.session) return;
      const { data: hoSo } = await db
        .from("profiles")
        .select("ten")
        .eq("id", phien.session.user.id)
        .single();
      if (hoSo && hoSo.ten) tenCuaToi = hoSo.ten;
    } catch (e) {}
  }

  async function khoiDongBxh() {
    try {
      const [kqBxh, kqXu] = await Promise.all([
        db.rpc("bxh"),
        db.rpc("bxh_xu", { p_limit: 10 }),
        layTenNguoiDung()
      ]);

      duLieuBxh = {
        xu: (kqXu.data && kqXu.data.xu) || [],
        thang: (kqXu.data && kqXu.data.thang) || [],
        chuoi: (kqXu.data && kqXu.data.chuoi) || [],
        dang: (kqBxh.data && kqBxh.data.dang) || [],
        lam: (kqBxh.data && kqBxh.data.lam) || [],
        diem: (kqBxh.data && kqBxh.data.diem) || []
      };

      if (kqBxh.error && kqXu.error) {
        tbBxh.className = "error";
        tbBxh.textContent = "Không tải được bảng xếp hạng: " + kqBxh.error.message;
        return;
      }

      capNhatTop1();
      veBang();
      if (kqBxh.error || kqXu.error) {
        tbBxh.className = "error";
        tbBxh.textContent = "Một phần dữ liệu BXH chưa tải được: " + (kqBxh.error ? kqBxh.error.message : kqXu.error.message);
      }
    } catch (err) {
      tbBxh.className = "error";
      tbBxh.textContent = "Lỗi tải bảng xếp hạng: " + (err && err.message ? err.message : err);
    }
  }

  nutTabs.forEach(function (nut) {
    nut.addEventListener("click", function () {
      nutTabs.forEach(function (n) { n.classList.remove("dang-chon"); });
      nut.classList.add("dang-chon");
      loaiHienTai = nut.getAttribute("data-loai");
      veBang();
    });
  });

  timBxh.addEventListener("input", veBang);
  khoiDongBxh();
})();