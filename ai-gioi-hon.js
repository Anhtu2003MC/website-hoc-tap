// Đấu 1 vs 1, đề và đáp án do Gemini tạo
const $ = (id) => document.getElementById(id);
let maPhong = "", daVe = false, daNop = false, hen = null;

function them(cha, the, chu) {
  const e = document.createElement(the);
  if (chu !== undefined) e.textContent = chu;
  return cha.appendChild(e);
}
const bao = (chu) => { $("tb-game").textContent = chu || ""; };
function hienMan(ten) {
  ["sanh", "cho", "choi"].forEach((t) => { $("man-" + t).style.display = t === ten ? "" : "none"; });
}

async function taiDsPhong() {
  const { data, error } = await db.rpc("ai_ds_phong");
  if (error) return bao(error.message);
  const ds = $("ds-phong");
  ds.innerHTML = "";
  if (!data.length) them(ds, "li", "Chưa có phòng nào đang mở.");
  data.forEach((p) => {
    const li = them(ds, "li", `${p.ten} - ${p.mon}, cấp ${p.cap} `);
    const nut = them(li, "button", p.cua_toi ? "Vào lại" : "Tham gia");
    nut.onclick = async () => {
      if (!p.cua_toi) {
        const { error } = await db.rpc("ai_vao", { p_ma: p.ma });
        if (error) return bao(error.message);
      }
      vaoPhong(p.ma);
    };
  });
}

function vaoPhong(ma) {
  maPhong = ma; daVe = daNop = false;
  $("hien-ma").textContent = ma;
  bao("");
  hienMan("cho");
  capNhat();
}

// Hỏi trạng thái phòng mỗi 3 giây
async function capNhat() {
  clearTimeout(hen);
  if (!maPhong) return;
  const { data: p, error } = await db.rpc("ai_phong", { p_ma: maPhong });
  if (error) return bao(error.message);
  if (p.bat_dau) {
    if (!daVe) veDe(p);
    daNop = p.da_nop;
    $("nut-nop").style.display = daNop || p.xong ? "none" : "";
    $("con-lai").textContent = p.xong ? "" : daNop ? "Đã nộp, đang chờ đối thủ..." :
      `Còn lại: ${Math.floor(p.con_lai / 60)}:${String(p.con_lai % 60).padStart(2, "0")}`;
    if (p.xong) return ketQua(p);
    if (!daNop && p.con_lai === 0) await nop();
  }
  hen = setTimeout(capNhat, 3000);
}

function veDe(p) {
  daVe = true;
  hienMan("choi");
  const f = $("form-choi");
  f.innerHTML = ""; $("kq").textContent = "";
  p.cau.forEach((c, i) => {
    const k = them(f, "fieldset");
    them(k, "legend", "Câu " + (i + 1));
    them(k, "p", c.hoi);
    ["A", "B", "C", "D"].forEach((x) => {
      const nhan = them(k, "label");
      const o = them(nhan, "input");
      o.type = "radio"; o.name = i; o.value = x;
      o.checked = !!p.toi && p.toi[i] === x;
      nhan.append(` ${x}. ${c[x]}`);
    });
  });
}

async function nop() {
  daNop = true;
  const tl = Object.fromEntries(new FormData($("form-choi")));
  const { error } = await db.rpc("ai_nop", { p_ma: maPhong, p_tl: tl });
  if (error) bao(error.message);
}

function ketQua(p) {
  const dem = (tl) => p.dap_an.filter((d, i) => tl && tl[i] === d).length;
  const toi = dem(p.toi), dt = dem(p.doi_thu);
  // Bằng điểm thì ai nộp nhanh hơn thắng
  const hon = toi - dt || (p.giay_dt ?? 9999) - (p.giay_toi ?? 9999);
  $("kq").textContent = (hon > 0 ? "Bạn thắng! " : hon < 0 ? "Bạn thua. " : "Hòa. ") +
    `Bạn ${toi}/${p.dap_an.length} (${p.giay_toi ?? "-"} giây), đối thủ ${dt}/${p.dap_an.length} (${p.giay_dt ?? "-"} giây).`;
  [...$("form-choi").children].forEach((k, i) => {
    k.disabled = true;
    them(k, "p", `Đáp án: ${p.dap_an[i]} (Nguồn: Gemini). Đối thủ chọn: ${p.doi_thu?.[i] || "bỏ trống"}`);
  });
  $("kq").scrollIntoView();
}

$("form-tao").onsubmit = async (e) => {
  e.preventDefault();
  const nut = $("nut-tao");
  nut.disabled = true; bao("Gemini đang ra đề...");
  const { data, error } = await db.functions.invoke("tao-phong-ai",
    { body: { mon: $("chon-mon").value, cap: Number($("chon-cap").value) } });
  nut.disabled = false;
  if (error) {
    let chu = error.message;
    try { chu = (await error.context.json()).loi || chu; } catch (x) {}
    return bao(chu);
  }
  vaoPhong(data.ma);
};
$("nut-nop").onclick = async () => { await nop(); capNhat(); };
$("nut-huy").onclick = async () => {
  await db.rpc("ai_huy", { p_ma: maPhong });
  location.reload();
};
$("nut-moi").onclick = () => location.reload();

(async () => {
  const { data } = await db.auth.getSession();
  if (!data.session) { $("chua-dang-nhap").style.display = ""; return; }
  hienMan("sanh");
  taiDsPhong();
  setInterval(() => { if (!maPhong) taiDsPhong(); }, 5000);
})();
