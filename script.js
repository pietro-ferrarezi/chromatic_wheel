// ===== Elementos =====
const wheel = document.getElementById("wheel");
const markers = document.getElementById("markers");
const wctx = wheel.getContext("2d");
const mctx = markers.getContext("2d");

const methodSel = document.getElementById("method");
const lightnessInput = document.getElementById("lightness");
const lightnessVal = document.getElementById("lightnessVal");
const baseSwatch = document.getElementById("baseSwatch");
const baseHex = document.getElementById("baseHex");
const paletteEl = document.getElementById("palette");
const randomBtn = document.getElementById("randomBtn");
const toast = document.getElementById("toast");

const SIZE = wheel.width;
const CENTER = SIZE / 2;
const RADIUS = CENTER - 6;

// Estado atual: cor base em HSL
let base = { h: 200, s: 80, l: 50 };

// ===== Conversões de cor =====
function hslToRgb(h, s, l) {
  s /= 100;
  l /= 100;
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) =>
    l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [
    Math.round(255 * f(0)),
    Math.round(255 * f(8)),
    Math.round(255 * f(4)),
  ];
}

function hslToHex(h, s, l) {
  const [r, g, b] = hslToRgb(h, s, l);
  return (
    "#" +
    [r, g, b]
      .map((v) => v.toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase()
  );
}

// ===== Desenho do círculo cromático =====
function drawWheel() {
  const l = base.l;
  const img = wctx.createImageData(SIZE, SIZE);
  const data = img.data;

  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const dx = x - CENTER;
      const dy = y - CENTER;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const idx = (y * SIZE + x) * 4;

      if (dist <= RADIUS) {
        // ângulo -> matiz (0 no topo, sentido horário)
        let angle = Math.atan2(dy, dx) * (180 / Math.PI);
        let hue = (angle + 90 + 360) % 360;
        const sat = Math.min(100, (dist / RADIUS) * 100);
        const [r, g, b] = hslToRgb(hue, sat, l);
        data[idx] = r;
        data[idx + 1] = g;
        data[idx + 2] = b;
        // suaviza a borda
        data[idx + 3] = dist > RADIUS - 1.5 ? 255 * (RADIUS - dist + 1.5) : 255;
      } else {
        data[idx + 3] = 0;
      }
    }
  }
  wctx.putImageData(img, 0, 0);
}

// ===== Posição de uma cor no círculo =====
function colorToPoint(h, s) {
  const r = (s / 100) * RADIUS;
  const rad = ((h - 90) * Math.PI) / 180;
  return {
    x: CENTER + r * Math.cos(rad),
    y: CENTER + r * Math.sin(rad),
  };
}

// ===== Métodos de harmonia =====
function getPalette() {
  const { h, s, l } = base;
  const method = methodSel.value;
  const wrap = (x) => ((x % 360) + 360) % 360;

  switch (method) {
    case "complementary":
      return [
        { h, s, l },
        { h: wrap(h + 180), s, l },
      ];
    case "analogous":
      return [
        { h: wrap(h - 30), s, l },
        { h, s, l },
        { h: wrap(h + 30), s, l },
      ];
    case "triadic":
      return [
        { h, s, l },
        { h: wrap(h + 120), s, l },
        { h: wrap(h + 240), s, l },
      ];
    case "tetradic":
      return [
        { h, s, l },
        { h: wrap(h + 90), s, l },
        { h: wrap(h + 180), s, l },
        { h: wrap(h + 270), s, l },
      ];
    case "split":
      return [
        { h, s, l },
        { h: wrap(h + 150), s, l },
        { h: wrap(h + 210), s, l },
      ];
    case "monochromatic":
      return [
        { h, s, l: Math.max(15, l - 30) },
        { h, s, l: Math.max(15, l - 15) },
        { h, s, l },
        { h, s, l: Math.min(85, l + 15) },
        { h, s, l: Math.min(85, l + 30) },
      ];
    default:
      return [{ h, s, l }];
  }
}

// ===== Renderização =====
function drawMarkers(palette) {
  mctx.clearRect(0, 0, SIZE, SIZE);
  palette.forEach((c, i) => {
    const p = colorToPoint(c.h, c.s);
    mctx.beginPath();
    mctx.arc(p.x, p.y, i === 0 ? 12 : 9, 0, Math.PI * 2);
    mctx.fillStyle = hslToHex(c.h, c.s, c.l);
    mctx.fill();
    mctx.lineWidth = 3;
    mctx.strokeStyle = "#ffffff";
    mctx.stroke();
    mctx.lineWidth = 1;
    mctx.strokeStyle = "rgba(0,0,0,0.35)";
    mctx.stroke();
  });
}

function renderPalette(palette) {
  paletteEl.innerHTML = "";
  palette.forEach((c) => {
    const hex = hslToHex(c.h, c.s, c.l);
    const sw = document.createElement("div");
    sw.className = "swatch";
    sw.style.background = hex;
    // texto legível conforme luminosidade
    sw.style.color = c.l > 55 ? "#111" : "#fff";
    sw.innerHTML = `<span>${hex}</span><span class="copy-icon">copiar</span>`;
    sw.addEventListener("click", () => copyHex(hex));
    paletteEl.appendChild(sw);
  });
}

function update() {
  const palette = getPalette();
  baseSwatch.style.background = hslToHex(base.h, base.s, base.l);
  baseHex.textContent = hslToHex(base.h, base.s, base.l);
  drawMarkers(palette);
  renderPalette(palette);
}

// ===== Interação com o círculo =====
function pickFromEvent(e) {
  const rect = wheel.getBoundingClientRect();
  const scaleX = SIZE / rect.width;
  const scaleY = SIZE / rect.height;
  const point = e.touches ? e.touches[0] : e;
  const x = (point.clientX - rect.left) * scaleX;
  const y = (point.clientY - rect.top) * scaleY;

  const dx = x - CENTER;
  const dy = y - CENTER;
  let dist = Math.sqrt(dx * dx + dy * dy);
  dist = Math.min(dist, RADIUS); // trava dentro do círculo

  let angle = Math.atan2(dy, dx) * (180 / Math.PI);
  base.h = (angle + 90 + 360) % 360;
  base.s = Math.round((dist / RADIUS) * 100);
  update();
}

let dragging = false;
wheel.addEventListener("pointerdown", (e) => {
  dragging = true;
  wheel.setPointerCapture(e.pointerId);
  pickFromEvent(e);
});
wheel.addEventListener("pointermove", (e) => {
  if (dragging) pickFromEvent(e);
});
wheel.addEventListener("pointerup", () => (dragging = false));
wheel.addEventListener("pointercancel", () => (dragging = false));

// ===== Controles =====
methodSel.addEventListener("change", update);

lightnessInput.addEventListener("input", () => {
  base.l = parseInt(lightnessInput.value, 10);
  lightnessVal.textContent = base.l + "%";
  drawWheel();
  update();
});

randomBtn.addEventListener("click", () => {
  base.h = Math.floor(Math.random() * 360);
  base.s = 55 + Math.floor(Math.random() * 45);
  update();
});

// ===== Copiar HEX =====
function copyHex(hex) {
  navigator.clipboard
    .writeText(hex)
    .then(() => showToast(`${hex} copiado!`))
    .catch(() => showToast("Não foi possível copiar"));
}

let toastTimer;
function showToast(msg) {
  toast.textContent = msg;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 1600);
}

// ===== Inicialização =====
drawWheel();
update();