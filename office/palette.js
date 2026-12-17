/* The painter's palette: a color wheel, and bottles of paint you can mix. */

export const BOTTLES = [["Red", "#c9302c"], ["Yellow", "#f5cf1d"], ["Blue", "#1f4fa8"], ["Crimson", "#a81e5c"], ["Cyan", "#1792b5"], ["White", "#fbf8ef"], ["Black", "#1d1a18"]];

const hex = (r, g, b) => "#" + [r, g, b].map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("");
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

function fromHsv(h, s, v) {
  const f = (n) => { const k = (n + h / 60) % 6; return (v - v * s * Math.max(0, Math.min(k, 4 - k, 1))) * 255; };
  return hex(f(5), f(3), f(1));
}
function toHsv(c) {
  const [r, g, b] = rgb(c).map((v) => v / 255), mx = Math.max(r, g, b), d = mx - Math.min(r, g, b);
  const h = !d ? 0 : mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, mx ? d / mx : 0, mx];
}

// Mixes the way paint does: each paint soaks up light, so yellow and blue make green.
export function mixPaint(drops) {
  const total = drops.reduce((a, d) => a + d.n, 0);
  if (!total) return null;
  const lin = (v) => Math.pow(v / 255, 2.2);
  const out = [0, 1, 2].map((i) => {
    const ks = drops.reduce((a, d) => { const R = Math.max(0.012, Math.min(0.985, lin(rgb(d.color)[i]))); return a + (d.n / total) * ((1 - R) ** 2 / (2 * R)); }, 0);
    return 255 * Math.pow(1 + ks - Math.sqrt(ks * ks + 2 * ks), 1 / 2.2);
  });
  return hex(...out);
}

export function buildPalette(root, { onColor, still }) {
  root.innerHTML = `
    <div class="pal-tabs" role="tablist" aria-label="Choose a color">
      <button type="button" role="tab" aria-selected="true">Color wheel</button>
      <button type="button" role="tab" aria-selected="false">Mix paint</button>
    </div>
    <div class="pal-wheel"><canvas width="440" height="440" aria-hidden="true"></canvas><label>Exact color <input type="color"></label></div>
    <div class="pal-mix" hidden>
      <canvas width="440" height="250" aria-hidden="true"></canvas>
      <div class="bottles">${BOTTLES.map(([n, c]) => `<button type="button" aria-label="Add a drop of ${n.toLowerCase()}"><svg viewBox="0 0 40 64" aria-hidden="true"><path d="M15 3h10v9l8 9v35a5 5 0 0 1-5 5H12a5 5 0 0 1-5-5V21l8-9z" fill="${c}" stroke="#f3ead6" stroke-width="2"/><path d="M14 2h12v7H14z" fill="#f3ead6"/></svg><span>${n}</span></button>`).join("")}</div>
      <button type="button" class="rinse">Rinse</button>
    </div>
    <div class="pal-foot"><i class="now"></i><div class="recent" role="group" aria-label="Recent colors"></div></div>`;

  const [tabWheel, tabMix] = root.querySelectorAll("[role=tab]");
  const paneWheel = root.querySelector(".pal-wheel"), paneMix = root.querySelector(".pal-mix");
  const wheel = paneWheel.querySelector("canvas"), w = wheel.getContext("2d"), exact = paneWheel.querySelector("input");
  const dish = paneMix.querySelector("canvas"), d = dish.getContext("2d");
  const now = root.querySelector(".now"), recent = root.querySelector(".recent");
  const S = 440, C = S / 2, OUT = 214, IN = 168, SQ = 218;
  let hsv = toHsv("#7c9150"), color = "#7c9150", history = [];

  function pick(c, keep) {
    color = c;
    now.style.background = c;
    exact.value = c;
    onColor(c);
    if (!keep) {
      const next = toHsv(c);
      if (next[1] < 0.01 || next[2] < 0.01) next[0] = hsv[0];
      hsv = next;
    }
    drawWheel();
  }
  // Called when a color has really been used, so the row of recent colors stays useful.
  function used() {
    if (history[0] === color) return;
    history = [color, ...history.filter((c) => c !== color)].slice(0, 7);
    recent.replaceChildren(...history.map((c) => {
      const b = document.createElement("button");
      b.type = "button";
      b.setAttribute("aria-label", "Use " + c);
      b.innerHTML = "<i></i>";
      b.firstChild.style.background = c;
      b.addEventListener("click", () => pick(c));
      return b;
    }));
  }

  // ---------- Wheel ----------
  const ring = document.createElement("canvas");
  ring.width = ring.height = S;
  {
    const r = ring.getContext("2d");
    for (let a = 0; a < 360; a += 0.5) {
      r.strokeStyle = fromHsv(a, 1, 1);
      r.lineWidth = OUT - IN;
      r.beginPath();
      r.arc(C, C, (OUT + IN) / 2, ((a - 90.4) * Math.PI) / 180, ((a - 89.2) * Math.PI) / 180);
      r.stroke();
    }
  }
  function drawWheel() {
    w.clearRect(0, 0, S, S);
    w.drawImage(ring, 0, 0);
    const x0 = C - SQ / 2;
    w.fillStyle = fromHsv(hsv[0], 1, 1);
    w.fillRect(x0, x0, SQ, SQ);
    let gr = w.createLinearGradient(x0, 0, x0 + SQ, 0);
    gr.addColorStop(0, "#fff");
    gr.addColorStop(1, "#fff0");
    w.fillStyle = gr;
    w.fillRect(x0, x0, SQ, SQ);
    gr = w.createLinearGradient(0, x0, 0, x0 + SQ);
    gr.addColorStop(0, "#0000");
    gr.addColorStop(1, "#000");
    w.fillStyle = gr;
    w.fillRect(x0, x0, SQ, SQ);
    const knob = (x, y, fill, r) => {
      w.beginPath(); w.arc(x, y, r, 0, 7); w.fillStyle = fill; w.fill();
      w.lineWidth = 6; w.strokeStyle = "#fff"; w.stroke();
      w.lineWidth = 2; w.strokeStyle = "#0008"; w.stroke();
    };
    const a = ((hsv[0] - 90) * Math.PI) / 180, m = (OUT + IN) / 2;
    knob(C + Math.cos(a) * m, C + Math.sin(a) * m, fromHsv(hsv[0], 1, 1), 18);
    knob(x0 + hsv[1] * SQ, x0 + (1 - hsv[2]) * SQ, color, 15);
  }
  let part = null;
  function wheelAt(e) {
    const r = wheel.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * S - C, y = ((e.clientY - r.top) / r.height) * S - C;
    if (!part) part = Math.hypot(x, y) > IN - 8 ? "hue" : "square";
    if (part === "hue") hsv[0] = ((Math.atan2(y, x) * 180) / Math.PI + 450) % 360;
    else {
      hsv[1] = Math.max(0, Math.min(1, (x + SQ / 2) / SQ));
      hsv[2] = Math.max(0, Math.min(1, 1 - (y + SQ / 2) / SQ));
    }
    pick(fromHsv(...hsv), true);
  }
  wheel.addEventListener("pointerdown", (e) => { part = null; wheel.setPointerCapture(e.pointerId); wheelAt(e); part = part || "square"; });
  wheel.addEventListener("pointermove", (e) => part && wheelAt(e));
  ["pointerup", "pointercancel"].forEach((t) => wheel.addEventListener(t, () => (part = null)));
  exact.addEventListener("input", () => pick(exact.value));

  // ---------- Mixing dish ----------
  let drops = [], blobs = [], swirl = 1, shown = null, running = false;
  function pour(c) {
    const d0 = drops.find((x) => x.color === c);
    if (d0) d0.n++; else drops.push({ color: c, n: 1 });
    blobs.push({ c, x: 220 + (Math.random() - 0.5) * 130, y: -20, t: 0, r: 0, a: Math.random() * 6.3 });
    swirl = 0;
    if (!running) { running = true; requestAnimationFrame(drawDish); }
  }
  let before = 0;
  function drawDish(ts) {
    const dt = Math.min(0.05, (ts - before) / 1000 || 0.016);
    before = ts;
    swirl = Math.min(1, swirl + dt * (still ? 9 : 0.75));
    const mixed = mixPaint(drops);
    if (mixed) shown = shown ? hex(...rgb(shown).map((v, i) => v + (rgb(mixed)[i] - v) * Math.min(1, dt * 3 + (swirl === 1 ? 1 : 0)))) : mixed;
    d.clearRect(0, 0, 440, 250);
    d.fillStyle = "#efe6d2";
    d.beginPath(); d.ellipse(220, 132, 200, 108, 0, 0, 7); d.fill();
    d.fillStyle = "#d9ccab";
    d.beginPath(); d.ellipse(220, 138, 176, 88, 0, 0, 7); d.fill();
    const n = drops.reduce((a, x) => a + x.n, 0);
    if (n) {
      const size = Math.min(1, 0.34 + n * 0.07);
      d.save();
      d.translate(220, 138);
      d.scale(1, 0.5);
      d.beginPath();
      for (let a = 0; a <= 6.4; a += 0.1) { const r = 165 * size * (1 + 0.04 * Math.sin(a * 3 + n) + 0.03 * Math.sin(a * 5 - n)); d.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      d.closePath();
      d.fillStyle = shown;
      d.fill();
      d.clip();
      blobs.forEach((b, i) => {
        b.t += dt * (still ? 9 : 1);
        if (b.t < 0.3) return;
        const k = Math.min(1, (b.t - 0.3) / 1.4);
        d.globalAlpha = 1 - k;
        d.strokeStyle = b.c;
        d.lineWidth = 34 * (1 - k * 0.6);
        d.lineCap = "round";
        d.beginPath();
        for (let s = 0; s < 22; s++) { const r = s * 6.2 * size, a = b.a + s * 0.24 * k + k * 5 + i; d.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
        d.stroke();
      });
      d.restore();
      blobs.filter((b) => b.t < 0.3).forEach((b) => {
        const k = b.t / 0.3;
        d.fillStyle = b.c;
        d.beginPath(); d.ellipse(b.x, -10 + k * k * 140, 11, 15, 0, 0, 7); d.fill();
      });
      blobs = blobs.filter((b) => b.t < 1.8);
      pick(mixed);
    }
    if (blobs.length || swirl < 1) requestAnimationFrame(drawDish);
    else running = false;
  }
  root.querySelectorAll(".bottles button").forEach((b, i) => {
    let hold = null;
    b.addEventListener("pointerdown", () => { hold = setInterval(() => pour(BOTTLES[i][1]), 260); });
    ["pointerup", "pointerleave", "pointercancel"].forEach((t) => b.addEventListener(t, () => clearInterval(hold)));
    b.addEventListener("click", () => {
      pour(BOTTLES[i][1]);
      b.classList.remove("tip");
      void b.offsetWidth;
      b.classList.add("tip");
    });
  });
  root.querySelector(".rinse").addEventListener("click", () => {
    drops = [];
    blobs = [];
    shown = null;
    if (!running) { running = true; requestAnimationFrame(drawDish); }
  });

  function show(mix) {
    tabWheel.setAttribute("aria-selected", !mix);
    tabMix.setAttribute("aria-selected", mix);
    paneWheel.hidden = mix;
    paneMix.hidden = !mix;
    if (mix) requestAnimationFrame(drawDish);
  }
  tabWheel.addEventListener("click", () => show(false));
  tabMix.addEventListener("click", () => show(true));

  pick(color);
  ["#2a2018", "#f6efdd", "#c9302c", "#f0c35a", "#4f7d86", "#7c9150"].forEach((c) => { color = c; used(); });
  pick("#7c9150");
  return { pick, used, color: () => color };
}
