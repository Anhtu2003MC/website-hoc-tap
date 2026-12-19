const idDe = new URLSearchParams(location.search).get("id");
const form = document.getElementById("form-lam");
const tb = document.getElementById("tb-lam");
const gio = document.getElementById("con-lai");
const nutNop = document.getElementById("nut-nop");
let dongHo = null;

function them(cha, the, chu) {
  const e = document.createElement(the);
  if (chu !== undefined) e.textContent = chu;
  return cha.appendChild(e);
}

async function nopBai() {
  nutNop.disabled = true;
  const traLoi = {};
  new FormData(form).forEach(function (v, k) { traLoi[k] = v; });
  const { data, error } = await db.rpc("nop_bai", { p_exam: idDe, p_tra_loi: traLoi });
  if (error) {
    tb.textContent = "Không nộp được: " + error.message;
    nutNop.disabled = false;
    return;
  }
  clearInterval(dongHo);
  nutNop.style.display = "none";
  gio.textContent = "";
  tb.textContent = "Điểm: " + data.diem + " (đúng " + data.dung + "/" + data.tong + " câu)";
  data.chi_tiet.forEach(function (c) {
    const khung = document.getElementById("cau-" + c.id);
    if (!khung) return;
    khung.disabled = true;
    const dung = traLoi[c.id] === c.dap_an;
    const p = them(khung, "p", (dung ? "Đúng. " : "Sai. ") + "Đáp án: " + c.dap_an +
      (c.nguon === "gemini" ? " (Nguồn: Gemini)" : ""));
    p.className = dung ? "ok" : "error";
  });
  tb.scrollIntoView();
}

async function khoiDongLamBai() {
  if (!idDe) {
    tb.textContent = "Thiếu mã đề thi để làm bài.";
    return;
  }
  const { data: phien } = await db.auth.getSession();
  if (!phien.session) { tb.textContent = "Hãy đăng nhập để làm bài."; return; }
  const { data: ds, error } = await db.rpc("lay_de", { p_exam: idDe });
  if (error || !Array.isArray(ds) || !ds.length) {
    tb.textContent = error ? "Không tải được đề: " + error.message : "Đề này chưa có câu hỏi để làm trực tuyến.";
    return;
  }
  ds.forEach(function (c, i) {
    const khung = them(form, "fieldset");
    khung.id = "cau-" + c.id;
    them(khung, "legend", "Câu " + (i + 1));
    them(khung, "p", c.noi_dung);
    const coLuaChon = c.lua_chon && ["A", "B", "C", "D"].some(function (k) {
      return c.lua_chon[k] !== undefined && c.lua_chon[k] !== null;
    });
    if (coLuaChon) {
      ["A", "B", "C", "D"].forEach(function (k) {
        if (c.lua_chon[k] === undefined || c.lua_chon[k] === null) return;
        const nhan = them(khung, "label");
        const o = them(nhan, "input");
        o.type = "radio"; o.name = c.id; o.value = k;
        nhan.append(" " + k + ". " + c.lua_chon[k]);
      });
    } else {
      const nhan = them(khung, "label", "Câu trả lời:");
      const o = them(nhan, "input");
      o.type = "text"; o.name = c.id; o.placeholder = "Nhập đáp án của bạn...";
    }
  });
  form.appendChild(nutNop).style.display = "";
  // Mỗi câu 90 giây, hết giờ tự nộp
  const han = Date.now() + ds.length * 90000;
  dongHo = setInterval(function () {
    const s = Math.max(0, Math.round((han - Date.now()) / 1000));
    gio.textContent = "Còn lại: " + Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
    if (s === 0) { clearInterval(dongHo); nopBai(); }
  }, 1000);
}

form.addEventListener("submit", function (e) { e.preventDefault(); nopBai(); });
khoiDongLamBai();
