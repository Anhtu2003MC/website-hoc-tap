// Trang duyệt đề. Việc kiểm tra quyền admin ở đây chỉ để ẩn/hiện giao diện;
// quyền thật nằm ở chính sách RLS trong database (hàm is_admin()).

const tbAdmin = document.getElementById("tb-admin");
const khungLoc = document.getElementById("khung-loc");
const locTrangThai = document.getElementById("loc-trang-thai");
const bangDe = document.getElementById("bang-de");
const thanBang = document.getElementById("thanh-bang");

const TEN_DANG = {
  trac_nghiem: "Trắc nghiệm",
  dung_sai: "Đúng sai",
  tra_loi_ngan: "Trả lời ngắn"
};

let idAdmin = null;

function baoLoi(noiDung) {
  tbAdmin.textContent = noiDung;
}

function taoPhanTu(the, noiDung, lop) {
  const e = document.createElement(the);
  if (noiDung !== undefined) e.textContent = noiDung;
  if (lop) e.className = lop;
  return e;
}

function taoNut(nhan, lop, hamBam) {
  const nut = taoPhanTu("button", nhan, lop);
  nut.type = "button";
  nut.addEventListener("click", hamBam);
  return nut;
}

// ----- Xem file qua đường dẫn tạm (hết hạn sau 5 phút) -----
async function xemFile(duongDan) {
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

// ----- Tách câu hỏi bằng AI (gọi Edge Function) -----
async function tachCauHoi(idDe, nut, oHien, viec) {
  const nhan = nut.textContent;
  baoLoi("");
  nut.disabled = true;
  nut.textContent = "Đang xử lý...";
  const { data, error } = await db.functions.invoke("tach-cau-hoi", { body: { examId: idDe, viec: viec } });
  nut.disabled = false;
  nut.textContent = nhan;

  if (error) {
    let noiDung = error.message;
    try { noiDung = (await error.context.json()).loi || noiDung; } catch (e) {}
    baoLoi("Không thực hiện được: " + noiDung);
    return;
  }

  // Hiện kết quả để admin đối chiếu với file gốc
  const cu = oHien.querySelector("details");
  if (cu) cu.remove();
  const khung = document.createElement("details");
  khung.open = true;
  khung.appendChild(taoPhanTu("summary", data.cauHoi.length + " câu"));
  data.cauHoi.forEach(function (c) {
    khung.appendChild(taoPhanTu("p", "Câu " + c.stt + ". " + c.noi_dung));
    ["A", "B", "C", "D"].forEach(function (k) {
      khung.appendChild(taoPhanTu("div", k + ". " + c.lua_chon[k]));
    });
    khung.appendChild(taoPhanTu("em", "Đáp án: " + (c.dap_an || "chưa có") +
      (c.nguon_dap_an === "gemini" ? " (Nguồn: Gemini)" : "")));
  });
  oHien.appendChild(khung);
}

// ----- Đổi trạng thái đề -----
async function doiTrangThai(idDe, trangThai, lyDo) {
  baoLoi("");
  const { data, error } = await db
    .from("exams")
    .update({
      trang_thai: trangThai,
      ly_do: lyDo || null,
      nguoi_duyet: idAdmin,
      ngay_duyet: new Date().toISOString()
    })
    .eq("id", idDe)
    .select("id");

  if (error) {
    baoLoi("Lỗi: " + error.message);
    return;
  }
  // RLS chặn thì không báo lỗi mà trả về 0 dòng
  if (!data || !data.length) {
    baoLoi("Không đổi được trạng thái. Hãy kiểm tra quyền admin của bạn.");
    return;
  }
  taiDanhSach();
}

// ----- Tải danh sách -----
async function taiDanhSach() {
  baoLoi("");
  thanBang.innerHTML = "";
  const trangThai = locTrangThai.value;

  const { data: dsDe, error } = await db
    .from("exams")
    .select("id, tieu_de, mon, lop, ten_file, duong_dan_file, dang_cau_hoi, user_id, ngay_tao, ly_do")
    .eq("trang_thai", trangThai)
    .order("ngay_tao", { ascending: true });

  if (error) {
    baoLoi("Không tải được danh sách: " + error.message);
    bangDe.style.display = "none";
    return;
  }
  if (!dsDe.length) {
    baoLoi("Không có đề nào ở mục này.");
    bangDe.style.display = "none";
    return;
  }

  // Lấy tên người đăng
  const dsId = Array.from(new Set(dsDe.map(function (d) { return d.user_id; })));
  const { data: dsHoSo } = await db.from("profiles").select("id, ten").in("id", dsId);
  const tenTheoId = {};
  (dsHoSo || []).forEach(function (h) { tenTheoId[h.id] = h.ten; });

  dsDe.forEach(function (de) {
    const hang = document.createElement("tr");

    const oTen = taoPhanTu("td");
    oTen.appendChild(taoPhanTu("strong", de.tieu_de));
    oTen.appendChild(document.createElement("br"));
    oTen.appendChild(taoPhanTu("span", de.ten_file, "small"));
    if (de.ly_do) {
      oTen.appendChild(document.createElement("br"));
      oTen.appendChild(taoPhanTu("span", "Lý do: " + de.ly_do, "small"));
    }
    hang.appendChild(oTen);

    hang.appendChild(taoPhanTu("td", de.mon + " " + de.lop));
    hang.appendChild(taoPhanTu("td", (de.dang_cau_hoi || []).map(function (d) {
      return TEN_DANG[d] || d;
    }).join(", ")));
    hang.appendChild(taoPhanTu("td", tenTheoId[de.user_id] || "(không rõ)"));
    hang.appendChild(taoPhanTu("td", new Date(de.ngay_tao).toLocaleDateString("vi-VN")));

    const oThaoTac = taoPhanTu("td");
    oThaoTac.appendChild(taoNut("Xem file", "phu", function () {
      xemFile(de.duong_dan_file);
    }));

    if (de.duong_dan_file.endsWith(".docx")) {
      const nutTach = taoNut("Scan File", "phu", function () {
        tachCauHoi(de.id, nutTach, oTen);
      });
      oThaoTac.appendChild(nutTach);

      const nutGiai = taoNut("Tạo đáp án AI", "phu", function () {
        tachCauHoi(de.id, nutGiai, oTen, "dap_an");
      });
      oThaoTac.appendChild(nutGiai);
    }

    if (trangThai !== "approved") {
      oThaoTac.appendChild(taoNut("Duyệt", "", function () {
        doiTrangThai(de.id, "approved", null);
      }));
    }
    if (trangThai !== "rejected") {
      const oLyDo = document.createElement("input");
      oLyDo.type = "text";
      oLyDo.placeholder = "Lý do từ chối";
      oLyDo.maxLength = 200;
      oThaoTac.appendChild(document.createElement("br"));
      oThaoTac.appendChild(oLyDo);
      oThaoTac.appendChild(taoNut("Từ chối", "xoa", function () {
        const lyDo = oLyDo.value.trim();
        if (!lyDo) {
          baoLoi("Hãy nhập lý do từ chối để người đăng biết cần sửa gì.");
          return;
        }
        doiTrangThai(de.id, "rejected", lyDo);
      }));
    }
    oThaoTac.appendChild(taoNut("Xóa đề", "xoa", async function () {
      if (await xoaDe(de.id, de.duong_dan_file, de.tieu_de)) taiDanhSach();
    }));
    boCucThaoTac(oThaoTac);
    hang.appendChild(oThaoTac);
    thanBang.appendChild(hang);
  });

  bangDe.style.display = "";
}

// ----- Khởi động: kiểm tra đăng nhập và quyền -----
async function khoiDongAdmin() {
  const { data } = await db.auth.getSession();
  if (!data.session) {
    baoLoi("Hãy đăng nhập bằng tài khoản admin để vào trang này.");
    return;
  }
  idAdmin = data.session.user.id;

  const { data: hoSo, error } = await db
    .from("profiles")
    .select("role")
    .eq("id", idAdmin)
    .single();

  if (error || !hoSo || hoSo.role !== "admin") {
    baoLoi("Tài khoản của bạn không có quyền duyệt đề.");
    return;
  }

  khungLoc.style.display = "block";
  locTrangThai.addEventListener("change", taiDanhSach);
  taiDanhSach();
}

khoiDongAdmin();
