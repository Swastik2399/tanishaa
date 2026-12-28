const canvas = document.getElementById("c"), ctx = canvas.getContext("2d");
const layer = document.createElement("canvas"), lx = layer.getContext("2d");
const $ = id => document.getElementById(id);
const W = 1000, H = 1400, words = [];
const make = (w, h) => Object.assign(document.createElement("canvas"), { width: w, height: h });
const mask = make(W * 2, H * 2), pic = make(W, H);

function resize() {
  const d = Math.min(devicePixelRatio || 1, 2);
  canvas.width = layer.width = innerWidth * d;
  canvas.height = layer.height = innerHeight * d;
}
addEventListener("resize", resize);
resize();

function buildWords() {
  const m = mask.getContext("2d");
  m.scale(2, 2);
  m.font = "bold 10px sans-serif";
  m.fillStyle = "#fff";
  let i = 0;
  for (let y = 9; y < H + 9; y += 9) {
    for (let x = -(y % 37); x < W; ) {
      const t = LANGUAGES[i++ % LANGUAGES.length][1];
      const w = m.measureText(t).width;
      words.push({ t, x, y, w });
      m.fillText(t, x, y);
      x += w + 3;
    }
  }
}

// Turns any picture into the glowing blue style
function tint(source) {
  const p = pic.getContext("2d");
  const s = Math.max(W / source.width, H / source.height);
  const w = source.width * s, h = source.height * s;
  p.drawImage(source, (W - w) / 2, (H - h) / 2, w, h);
  const img = p.getImageData(0, 0, W, H), a = img.data;
  for (let i = 0; i < a.length; i += 4) {
    let v = (a[i] * .3 + a[i + 1] * .59 + a[i + 2] * .11) / 255;
    v = Math.min(1, Math.max(0, (v - .5) * 1.4 + .53));
    a[i] = 15 + 235 * v * v;
    a[i + 1] = 30 + 220 * v * Math.sqrt(v);
    a[i + 2] = 75 + 180 * v;
  }
  p.putImageData(img, 0, 0);
}

// Simple drawn eyes, shown only if photo.jpg is missing
function placeholder() {
  const c = make(W, H), g = c.getContext("2d");
  g.fillStyle = "#ccc";
  g.fillRect(0, 0, W, H);
  [PIC.leftEye, PIC.rightEye].forEach(e => {
    const x = e.x * W, y = e.y * H;
    const oval = (rx, ry, color) => {
      g.fillStyle = color;
      g.beginPath();
      g.ellipse(x, y, rx, ry, 0, 0, 7);
      g.fill();
    };
    oval(115, 55, "#222");
    oval(100, 42, "#eee");
    oval(42, 42, "#333");
    oval(18, 18, "#000");
    g.fillRect(x - 110, y - 120, 220, 22);
  });
  return c;
}

const ease = t => t * t * (3 - 2 * t);
let frames, start, last, clock = 0, paused = false;

function timeline() {
  const mid = words.reduce((a, b) =>
    Math.hypot(b.x + b.w / 2 - 500, b.y - 600) < Math.hypot(a.x + a.w / 2 - 500, a.y - 600) ? b : a);
  const first = [mid.x + mid.w / 2, mid.y - 3, 14];
  const all = [500, 700, 1];
  const L = [PIC.leftEye.x * W, PIC.leftEye.y * H];
  const R = [PIC.rightEye.x * W, PIC.rightEye.y * H];
  // [time, x, y, zoom]
  frames = [[0, ...first], [2, ...first], [7, ...all], [10, ...all],
    [13, ...L, 4.5], [17, ...L, 6], [20, ...R, 4.5], [24, ...R, 6],
    [28, ...all], [31, ...all], [35, ...first]];
}

function camera(t) {
  let i = 0;
  while (t >= frames[i + 1][0]) i++;
  const a = frames[i], b = frames[i + 1];
  const k = ease((t - a[0]) / (b[0] - a[0]));
  const z = a[3] * Math.pow(b[3] / a[3], k);
  const m = a[3] === b[3] ? k : (1 / z - 1 / a[3]) / (1 / b[3] - 1 / a[3]);
  return { x: a[1] + (b[1] - a[1]) * m, y: a[2] + (b[2] - a[2]) * m, z };
}

function draw(now) {
  if (!paused) clock += Math.min((now - (last || now)) / 1000, .05);
  last = now;
  const t = clock % 35, cam = camera(t);
  const cw = canvas.width, ch = canvas.height;
  const k = Math.max(cw / W, Math.min(ch / H, cw / W * 1.3)) * cam.z;
  const move = [k, 0, 0, k, cw / 2 - cam.x * k, ch / 2 - cam.y * k];

  lx.setTransform(1, 0, 0, 1, 0, 0);
  lx.globalCompositeOperation = "source-over";
  lx.clearRect(0, 0, cw, ch);
  lx.setTransform(...move);
  if (cam.z < 2) lx.drawImage(mask, 0, 0, W, H);
  else {
    lx.font = "bold 10px sans-serif";
    lx.fillStyle = "#fff";
    const hw = cw / 2 / k, hh = ch / 2 / k;
    for (const w of words)
      if (Math.abs(w.y - cam.y) < hh + 12 && w.x < cam.x + hw && w.x + w.w > cam.x - hw)
        lx.fillText(w.t, w.x, w.y);
  }
  lx.globalCompositeOperation = "source-in";
  lx.drawImage(pic, 0, 0);

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = "#030817";
  ctx.fillRect(0, 0, cw, ch);
  ctx.setTransform(...move);
  ctx.globalAlpha = .3;
  ctx.drawImage(pic, 0, 0);
  ctx.globalAlpha = 1;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(layer, 0, 0);

  const text = t < 4 ? "before 2026 ends, I made you this"
    : t < 8 ? "every “I love you”"
    : t < 12 ? "became you" : t > 28 && t < 33 ? "I love you ❤" : "";
  if (text) $("caption").textContent = text;
  $("caption").style.opacity = text ? 1 : 0;

  // Language name appears whenever the camera is zoomed in
  const [name, phrase] = LANGUAGES[Math.floor(clock / 1.2) % LANGUAGES.length];
  $("lang").textContent = name;
  $("phrase").textContent = phrase;
  $("card").style.opacity = cam.z > 2 ? 1 : 0;
  requestAnimationFrame(draw);
}

function begin(source) {
  try { tint(source); }
  catch (e) { pic.width = W; tint(placeholder()); }
  buildWords();
  timeline();
  requestAnimationFrame(draw);
}

canvas.onclick = () => paused = !paused;
const photo = new Image();
photo.onload = () => begin(photo);
photo.onerror = () => begin(placeholder());
photo.src = PIC.file;
