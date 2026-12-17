// Nạp SAU ai-gioi-hon.js: xử lý đối thủ rời trận và bắt buộc toàn màn hình
let soViPham = 0, phongDangTheoDoi = "";
const coToanManHinh = !!document.documentElement.requestFullscreen;

const lop = document.createElement("div");
lop.style.cssText = "position:fixed;inset:0;z-index:999;background:#14263a;color:#fff;display:none;" +
  "flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:20px";
const chuLop = lop.appendChild(document.createElement("p"));
const nutVao = lop.appendChild(document.createElement("button"));
nutVao.type = "button";
nutVao.textContent = "Vào toàn màn hình";
document.body.appendChild(lop);

nutVao.onclick = async function () {
  try {
    await document.documentElement.requestFullscreen();
    lop.style.display = "none";
  } catch (e) {
    chuLop.textContent = "Trình duyệt không cho mở toàn màn hình. Hãy bấm lại.";
  }
};

function dangThi() {
  return !!maPhong && !daNop && manChoi.style.display !== "none";
}

function ketThucSom(ben) {
  if (boLapPoll) { clearInterval(boLapPoll); boLapPoll = null; }
  if (boDemTranDau) { clearInterval(boDemTranDau); boDemTranDau = null; }
  const toiBo = ben === vaiTro;
  maPhong = "";
  daNop = true;
  lop.style.display = "none";
  if (document.fullscreenElement) document.exitFullscreen();
  hienMan("ketqua");
  document.getElementById("bang-tong-ket").style.display = "none";
  document.getElementById("khung-chi-tiet").style.display = "none";
  document.getElementById("ghi-chu-cho-dt").textContent = "";
  const banner = document.getElementById("banner-kq");
  banner.className = "banner-kq" + (toiBo ? "" : " thang");
  banner.textContent = toiBo ? "Bạn đã bị xử thua vì rời trận." : "Đối thủ đã rời trận. Bạn thắng!";
}

async function viPham() {
  if (!dangThi() || lop.style.display === "flex") return;
  soViPham += 1;
  if (soViPham >= 2) {
    await db.rpc("g_bo_cuoc", { p_ma: maPhong });
    return ketThucSom(vaiTro);
  }
  chuLop.textContent = "Cảnh báo: bạn vừa rời màn hình thi. Lần nữa sẽ bị xử thua.";
  lop.style.display = coToanManHinh ? "flex" : "none";
  if (!coToanManHinh) alert(chuLop.textContent);
}

document.addEventListener("fullscreenchange", function () {
  if (!document.fullscreenElement) viPham();
});
document.addEventListener("visibilitychange", function () {
  if (document.hidden) viPham();
});

// Mỗi 3 giây: báo mình còn trong phòng và hỏi xem có ai bỏ cuộc chưa
setInterval(async function () {
  if (!maPhong) { lop.style.display = "none"; return; }
  if (maPhong !== phongDangTheoDoi) {
    phongDangTheoDoi = maPhong;
    soViPham = 0;
  }
  const { data: ben } = await db.rpc("g_song", { p_ma: maPhong });
  if (ben && maPhong) ketThucSom(ben);
}, 3000);

// Trận vừa bắt đầu: che câu hỏi cho đến khi vào toàn màn hình
new MutationObserver(function () {
  if (manChoi.style.display === "none") { lop.style.display = "none"; return; }
  if (coToanManHinh && !document.fullscreenElement && !daNop) {
    chuLop.textContent = "Trận đấu đã bắt đầu. Thoát toàn màn hình hoặc chuyển tab sẽ bị tính vi phạm.";
    lop.style.display = "flex";
  }
}).observe(manChoi, { attributes: true, attributeFilter: ["style"] });
