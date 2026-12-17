/* The site works without this file, as one long page. This adds the tabs, the water on the painting,
   the side rail, the walk along the About painting, the picture viewer and 3D on request. */

const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const mouse = matchMedia("(hover: hover) and (pointer: fine)").matches;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// On the office's computer the site sits in a frame: links that leave it open in a new tab
if (self !== top) $$('a[href^="http"], a[href$=".pdf"]').forEach((a) => { a.target = "_blank"; a.rel = "noopener"; });

// ---------- Tabs ----------
const root = document.documentElement, bar = $(".top"), about = $("#about"), stage = $(".stage"), wall = $(".wall");
const tabs = $$(".tab"), siteName = document.title;
let here = null;
const topGap = () => bar.offsetHeight + (parseFloat(getComputedStyle(root).getPropertyValue("--strip")) || 0) * 16;
const tabOf = (hash) => { let el = null; try { el = document.getElementById(decodeURIComponent(hash.slice(1))); } catch {} return { el, tab: el?.closest(".tab") || tabs[0] }; };

function openTab(tab) {
  here = tab;
  tabs.forEach((t) => t.classList.toggle("here", t === tab));
  $$(".top a[href^='#']").forEach((a) => { if (a.hash === "#" + tab.id) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
  const name = $("h2", tab)?.getAttribute("aria-label") || $("h2", tab)?.textContent;
  document.title = tab === tabs[0] ? siteName : `${tab.id === "about" ? "About" : name} | Shaurya Shukla`;
  measureWall();
  buildRail();
}
// Where to put the page for a given part of a tab
function spot(el, tab) {
  if (!el || el === tab) return 0;
  const stop = el.closest(".stop");
  if (stop && about.classList.contains("walk")) return about.offsetTop - topGap() + stop.offsetLeft;
  return el.getBoundingClientRect().top + scrollY - topGap();
}
let sweep = null;
function go(hash, { y, animate = true } = {}) {
  const { el, tab } = tabOf(hash), change = tab !== here;
  const land = () => {
    if (change) openTab(tab);
    const stop = el?.closest(".stop");
    if (stop && !about.classList.contains("walk")) stage.scrollLeft = stop.offsetLeft;
    scrollTo({ top: y ?? spot(el, tab), behavior: change || still || !animate ? "instant" : "smooth" });
    follow();
  };
  const focus = () => { if (!change || !animate) return; const h = $("h1, h2", tab); h.tabIndex = -1; h.focus({ preventScroll: true }); };
  if (change && animate && !still && document.startViewTransition && location.protocol !== "file:") {
    sweep?.skipTransition();   // a quick second click doesn't wait for the paint
    sweep = document.startViewTransition(land);
    sweep.ready.catch(() => {});
    sweep.updateCallbackDone.then(focus);
    const mine = sweep;
    sweep.finished.finally(() => { if (sweep === mine) sweep = null; });
  }
  else { land(); focus(); }
}
// While the paint sweeps across, the browser gives every click to the page itself.
// Finish the sweep at once and pass the click to what is under the pointer.
document.addEventListener("click", async (e) => {
  if (!sweep || e.target !== document.documentElement) return;
  const s = sweep;
  s.skipTransition();
  await s.finished.catch(() => {});
  document.elementFromPoint(e.clientX, e.clientY)?.closest("a, button, summary")?.click();
});
history.scrollRestoration = "manual";
document.addEventListener("click", (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  history.replaceState({ y: scrollY }, "");
  if (a.hash !== location.hash) history.pushState({}, "", a.hash);
  go(a.hash);
});
addEventListener("popstate", (e) => go(location.hash, { y: e.state?.y }));

// ---------- About: scrolling down walks you along the painting ----------
const hung = $$(".about .shots > *");
let wallRun = 0;
function measureWall() {
  if (here !== about) return;
  const walk = !still && innerHeight > 520;
  about.classList.toggle("walk", walk);
  wallRun = Math.max(0, wall.offsetWidth - innerWidth);
  about.style.height = walk ? wallRun + stage.offsetHeight + "px" : "";
  if (!walk) wall.style.transform = "";
}
function walkWall() {
  if (here !== about || !about.classList.contains("walk")) return;
  const x = clamp(scrollY - about.offsetTop + topGap(), 0, wallRun);
  wall.style.transform = `translate3d(${-x}px, 0, 0)`;
  // Photos float a little nearer than the water, each at its own depth
  hung.forEach((p, i) => p.style.setProperty("--drift", (((p.offsetLeft + p.closest(".stop").offsetLeft - x) / innerWidth - 0.4) * (14 + (i % 3) * 17)).toFixed(1) + "px"));
}

// ---------- The side rail: a nut that travels along a lead screw ----------
const rail = Object.assign(document.createElement("nav"), { className: "screw", hidden: true });
rail.setAttribute("aria-label", "Parts of this tab");
bar.after(rail);
let stops = [], nut = null, hush = 0, atStop = -1;
const sideways = () => here === about && !about.classList.contains("walk");
const now = () => (sideways() ? stage.scrollLeft : scrollY);
const end = () => (sideways() ? wallRun : root.scrollHeight - innerHeight);
const moveTo = (v, behavior) => (sideways() ? stage.scrollTo({ left: v, behavior }) : scrollTo({ top: v, behavior }));
const marks = () => stops.map((s, i) => (i ? clamp(sideways() ? s.offsetLeft : spot(s, here), 0, end()) : 0));

function buildRail() {
  stops = $$("[data-stop]", here);
  rail.hidden = stops.length < 3;
  root.classList.toggle("railed", !rail.hidden);
  atStop = -1;
  if (rail.hidden) return;
  rail.innerHTML = `<div class="rod"></div><ol>${stops.map((s) => `<li><a href="#${s.id}"><span>${s.dataset.stop}</span></a></li>`).join("")}</ol><div class="nut"><b></b></div>`;
  nut = $(".nut", rail);
  rail.scrollLeft = 0;
}
function follow() {
  walkWall();
  if (rail.hidden) return;
  const m = marks(), y = now(), n = m.length - 1;
  let i = 0;
  while (i < n && y >= m[i + 1] - 1) i++;
  const f = i < n ? clamp((y - m[i]) / Math.max(1, m[i + 1] - m[i]), 0, 1) : 0, part = (i + f) / n, px = part * rail.clientHeight;
  nut.style.transform = `translateY(${px}px)`;
  nut.style.setProperty("--turn", px * 1.1 + "px");        // it turns as it travels
  const near = f > 0.6 ? i + 1 : i;
  if (near === atStop) return;
  atStop = near;
  $("b", nut).textContent = stops[near].dataset.stop;
  $$("a", rail).forEach((a, k) => {
    if (k !== near) return a.removeAttribute("aria-current");
    a.setAttribute("aria-current", "true");
    if (rail.scrollWidth > rail.clientWidth) rail.scrollTo({ left: a.parentNode.offsetLeft - rail.clientWidth / 2 + a.offsetWidth / 2, behavior: still ? "instant" : "smooth" });
  });
}
let asked = false;
const onScroll = () => {
  if (!asked) { asked = true; requestAnimationFrame(() => { asked = false; follow(); }); }
  if (nut) { nut.classList.add("say"); clearTimeout(hush); hush = setTimeout(() => nut.classList.remove("say"), 1100); }
};
addEventListener("scroll", onScroll, { passive: true });
stage.addEventListener("scroll", onScroll, { passive: true });
addEventListener("resize", () => { measureWall(); follow(); });
// Drag the nut, or press the rod, to move through the tab
rail.addEventListener("pointerdown", (e) => {
  if (!e.target.closest(".nut, .rod") || e.button) return;
  e.preventDefault();
  rail.setPointerCapture(e.pointerId);
  const m = marks(), n = m.length - 1;
  const drag = (ev) => {
    const b = rail.getBoundingClientRect(), p = clamp((ev.clientY - b.top) / b.height, 0, 1) * n, i = Math.min(n - 1, Math.floor(p));
    moveTo(m[i] + (m[i + 1] - m[i]) * (p - i), "instant");
  };
  drag(e);
  rail.addEventListener("pointermove", drag);
  rail.addEventListener("lostpointercapture", () => rail.removeEventListener("pointermove", drag), { once: true });
});

// ---------- Headings whose letters stretch toward the cursor ----------
$$(".flex").forEach((h) => {
  const text = h.textContent;
  h.setAttribute("aria-label", text);
  if (h.tagName === "H1" || h.tagName === "H2") h.innerHTML = text.split(" ").map((w) => `<span class="w" aria-hidden="true">${[...w].map((c) => `<span class="l">${c}</span>`).join("")}</span>`).join(" ");
  if (!mouse || still) return;
  const L = $$(".l", h), W = L.map(() => 75);
  let x = -1e4, y = 0, on = false, going = false, mid = [];
  const step = () => {
    let busy = false;
    const b = h.getBoundingClientRect(), reach = parseFloat(getComputedStyle(h).fontSize) * 1.5;
    L.forEach((l, i) => {
      const d = on ? Math.hypot(mid[i][0] - (x - b.left), (mid[i][1] - (y - b.top)) * 1.3) / reach : 9, want = 75 + 25 * Math.exp(-d * d);
      const v = W[i] + (want - W[i]) * 0.16;
      if (Math.abs(v - W[i]) > 0.05) { W[i] = v; l.style.fontStretch = v.toFixed(1) + "%"; busy = true; }
    });
    if (busy || on) requestAnimationFrame(step); else going = false;
  };
  const zone = h.closest(".hero, .list, .work, .stop, .paper, .contact") || h;
  zone.addEventListener("pointermove", (e) => {
    const b = h.getBoundingClientRect();
    const close = e.clientX > b.left - 80 && e.clientX < b.right + 80 && e.clientY > b.top - 80 && e.clientY < b.bottom + 80;
    if (close && !on) mid = L.map((l) => { const r = l.getBoundingClientRect(); return [r.x + r.width / 2 - b.left, r.y + r.height / 2 - b.top]; });   // resting places, so letters don't chase themselves
    on = close; x = e.clientX; y = e.clientY;
    if (on && !going) { going = true; requestAnimationFrame(step); }
  });
  zone.addEventListener("pointerleave", () => (on = false));
});

// ---------- The painting as water ----------
// A small grid of water runs underneath it: the mouse pushes the paint along and raises waves that
// travel outward by themselves. The shader bends the picture by that grid. It stops when the water is calm.
function pond() {
  const hero = $(".hero"), img = $(".pond img"), cv = document.createElement("canvas");
  const gl = cv.getContext("webgl", { antialias: false, alpha: false, powerPreference: "low-power" });
  if (!gl) return;
  const p = gl.createProgram();
  const add = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); };
  add(gl.VERTEX_SHADER, "attribute vec2 a; varying vec2 v; void main() { v = vec2(a.x, 1. - a.y); gl_Position = vec4(a * 2. - 1., 0, 1); }");
  add(gl.FRAGMENT_SHADER, `precision highp float;
    varying vec2 v; uniform sampler2D t, f; uniform vec2 box, k, o; uniform float wet, time;
    void main() {
      vec4 w = (texture2D(f, v) - 128. / 255.) * 2.;                     // rg: how far to bend, ba: the slope of the water
      vec2 q = v * box, off = w.rg * 64.;
      off += vec2(sin(q.y * .021 + time * 1.1 + sin(q.x * .006) * 2.), .5 * sin(q.x * .011 + time * .8 + sin(q.y * .014) * 2.)) * wet;
      vec3 c = texture2D(t, ((q + off) / box) * k + o).rgb;
      float light = dot(w.ba, vec2(.6, .8));
      gl_FragColor = vec4(c * (1. + light * .42) + max(0., light - .08) * vec3(.3, .3, .22), 1);
    }`);
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return;
  gl.useProgram(p);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  const a = gl.getAttribLocation(p, "a");
  gl.enableVertexAttribArray(a);
  gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  const tex = (unit) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const [key, val] of [["WRAP_S", "CLAMP_TO_EDGE"], ["WRAP_T", "CLAMP_TO_EDGE"], ["MIN_FILTER", "LINEAR"], ["MAG_FILTER", "LINEAR"]]) gl.texParameteri(gl.TEXTURE_2D, gl["TEXTURE_" + key], gl[val]);
  };
  tex(0); tex(1);
  const U = Object.fromEntries(["box", "k", "o", "wet", "time", "t", "f"].map((n) => [n, gl.getUniformLocation(p, n)]));
  gl.uniform1i(U.t, 0); gl.uniform1i(U.f, 1);

  const CELL = 9;
  let w = 0, h = 0, gw = 0, gh = 0, H, V, X, Y, X2, Y2, out;       // height, speed, push sideways, push down
  let shown = "", wet = 22, time = 0, last = 0, due = 0, going = false, seen = true;
  let want = null, pen = null;                                      // where the mouse is, and where the brush has got to

  function fit() {
    w = img.clientWidth; h = img.clientHeight;
    const r = Math.min(devicePixelRatio, 1.5);
    cv.width = w * r; cv.height = h * r;
    gl.viewport(0, 0, cv.width, cv.height);
    gw = Math.ceil(w / CELL) + 1; gh = Math.ceil(h / CELL) + 1;
    [H, V, X, Y, X2, Y2] = Array.from({ length: 6 }, () => new Float32Array(gw * gh));
    out = new Uint8Array(gw * gh * 4).fill(128);
    gl.activeTexture(gl.TEXTURE0);
    if (shown !== img.currentSrc) { shown = img.currentSrc; gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img); }
    // The same crop the plain picture has (object-fit: cover)
    const iw = img.naturalWidth, ih = img.naturalHeight, s = Math.max(w / iw, h / ih), kx = w / (iw * s), ky = h / (ih * s);
    const [px, py] = getComputedStyle(img).objectPosition.split(" ").map((n) => parseFloat(n) / 100);
    const ox = (1 - kx) * px, oy = (1 - ky) * py;
    gl.uniform2f(U.box, w, h); gl.uniform2f(U.k, kx, ky); gl.uniform2f(U.o, ox, oy);
  }
  // A soft round touch: dx, dy drag the paint, lift raises or lowers the water
  function touch(px, py, dx, dy, lift, size) {
    const cx = px / CELL, cy = py / CELL, R = size / CELL;
    for (let y = Math.max(1, Math.floor(cy - R * 2)); y <= Math.min(gh - 2, cy + R * 2); y++) for (let x = Math.max(1, Math.floor(cx - R * 2)); x <= Math.min(gw - 2, cx + R * 2); x++) {
      const g = Math.exp(-((x - cx) ** 2 + (y - cy) ** 2) / (R * R * 0.6)), i = y * gw + x;
      X[i] += (clamp(X[i] + dx, -46, 46) - X[i]) * g; Y[i] += (clamp(Y[i] + dy, -46, 46) - Y[i]) * g;
      H[i] += lift * g;
    }
  }
  function brush() {
    if (!want) return false;
    if (!pen) { pen = [...want]; return true; }
    const dx = (want[0] - pen[0]) * 0.34, dy = (want[1] - pen[1]) * 0.34, d = Math.hypot(dx, dy);
    if (d < 0.05) return false;
    const n = Math.min(16, Math.ceil(d / CELL));                    // fill in the path, so fast moves leave no gaps
    for (let i = 1; i <= n; i++) touch(pen[0] + (dx * i) / n, pen[1] + (dy * i) / n, (-dx * 0.42) / Math.sqrt(n), (-dy * 0.42) / Math.sqrt(n), (-Math.min(d, 26) * 0.034) / Math.sqrt(n), 34);
    pen = [pen[0] + dx, pen[1] + dy];
    return true;
  }
  function flow() {
    let most = 0;
    for (let y = 1; y < gh - 1; y++) for (let i = y * gw + 1, e = i + gw - 2; i < e; i++) V[i] = (V[i] + ((H[i - 1] + H[i + 1] + H[i - gw] + H[i + gw]) * 0.25 - H[i]) * 1.15) * 0.986;
    for (let y = 1; y < gh - 1; y++) for (let i = y * gw + 1, e = i + gw - 2; i < e; i++) {
      H[i] = (H[i] + V[i]) * 0.996;
      X2[i] = (X[i] * 0.6 + (X[i - 1] + X[i + 1] + X[i - gw] + X[i + gw]) * 0.1) * 0.955;
      Y2[i] = (Y[i] * 0.6 + (Y[i - 1] + Y[i + 1] + Y[i - gw] + Y[i + gw]) * 0.1) * 0.955;
    }
    [X, X2, Y, Y2] = [X2, X, Y2, Y];
    for (let y = 1; y < gh - 1; y++) for (let i = y * gw + 1, e = i + gw - 2, j = i * 4; i < e; i++, j += 4) {
      const sx = H[i + 1] - H[i - 1], sy = H[i + gw] - H[i - gw], bx = X[i] + sx * 17, by = Y[i] + sy * 17;
      out[j] = 128 + clamp(bx * 1.992, -127, 127); out[j + 1] = 128 + clamp(by * 1.992, -127, 127);
      out[j + 2] = 128 + clamp(sx * 95, -127, 127); out[j + 3] = 128 + clamp(sy * 95, -127, 127);
      const b = Math.abs(bx) + Math.abs(by); if (b > most) most = b;
    }
    return most > 0.45;
  }
  function draw(t) {
    const dt = clamp((t - last) / 1000, 0, 0.05);
    last = t; time += dt; due = Math.min(due + dt * 60, 3);
    wet *= Math.exp(-dt * 1.9);
    let busy = wet > 0.15;
    if (!busy) wet = 0;
    if (due < 1) busy = true;                                       // too soon for a step: wait for the next frame
    while (due >= 1) { due--; const b = brush(), f = flow(); busy = b || f || busy; moving = b || f; }
    gl.activeTexture(gl.TEXTURE1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gw, gh, 0, gl.RGBA, gl.UNSIGNED_BYTE, out);
    gl.uniform1f(U.wet, wet); gl.uniform1f(U.time, time);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    const behind = want && pen && Math.hypot(want[0] - pen[0], want[1] - pen[1]) > 0.3;
    if ((busy || moving || behind) && seen) requestAnimationFrame(draw); else going = false;
  }
  let moving = false;
  const run = () => { if (!going && seen && w) { going = true; last = performance.now(); requestAnimationFrame(draw); } };
  const refit = () => { if (img.complete && img.naturalWidth && img.clientWidth) { fit(); run(); } };
  const at = (e) => { const b = hero.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };

  // The links on the lily pads rock the water when you reach them
  $$(".lily").forEach((a) => a.addEventListener("pointerenter", (e) => { const [x, y] = at(e); touch(x, y, 0, 0, 0.9, 40); run(); }));

  img.decode().then(() => {
    $(".pond").after(cv);
    refit();
    requestAnimationFrame(() => cv.classList.add("on"));
    new ResizeObserver(refit).observe(hero);
    img.addEventListener("load", refit);
    new IntersectionObserver((e) => { seen = e.at(-1).isIntersecting; if (seen) run(); }).observe(hero);
    hero.addEventListener("pointermove", (e) => { want = at(e); run(); });
    hero.addEventListener("pointerdown", (e) => { const [x, y] = at(e); touch(x, y, 0, 0, -3.2, 34); run(); });
    hero.addEventListener("pointerleave", () => { want = pen = null; });
  }).catch(() => {});
  cv.addEventListener("webglcontextlost", () => cv.remove());
}

// Open the tab the address asks for
go(location.hash, { animate: false });
document.fonts?.ready.then(() => { measureWall(); follow(); });
if (!still) pond();

// ---------- Picture viewer: the photo grows out of its place on the page, and goes back into it ----------
{
  const dlg = document.createElement("dialog");
  dlg.id = "viewer";
  dlg.setAttribute("aria-label", "Picture");
  dlg.innerHTML = `<div class="photo"></div><div class="bar"><p></p><span class="count"></span>
    <button type="button" class="prev">Previous</button><button type="button" class="next">Next</button><button type="button" class="close">Close</button></div>`;
  document.body.append(dlg);
  const box = $(".photo", dlg), curve = "cubic-bezier(.2, .8, .2, 1)", ms = still ? 1 : 420;
  let set = [], at = 0, sx = 0, closing = false;
  const thumb = () => $("img", set[at]);
  // Where the photo rests: as large as fits above the bar
  function rest() {
    const t = thumb(), ar = t.naturalWidth / t.naturalHeight || t.width / t.height, pad = innerWidth < 640 ? 12 : 40;
    const W = innerWidth - pad * 2, H = innerHeight - $(".bar", dlg).offsetHeight - pad - 8, w = Math.min(W, H * ar, 1500);
    Object.assign(box.style, { width: w + "px", height: w / ar + "px", left: (innerWidth - w) / 2 + "px", top: pad + (H - w / ar) / 2 + "px" });
  }
  // The way from the thumbnail to that place
  function from() {
    const a = thumb().getBoundingClientRect(), b = box.getBoundingClientRect();
    return `translate(${a.x + a.width / 2 - b.x - b.width / 2}px, ${a.y + a.height / 2 - b.y - b.height / 2}px) scale(${a.width / b.width})`;
  }
  function show(i, dir = 0) {
    at = (i + set.length) % set.length;
    const a = set[at], t = thumb(), cap = $("span", a), old = [...box.children];
    $("p", dlg).textContent = cap ? cap.dataset.note || cap.textContent : "";
    $(".count", dlg).textContent = set.length > 1 ? `${at + 1} of ${set.length}` : "";
    $(".prev", dlg).hidden = $(".next", dlg).hidden = set.length < 2;
    const was = box.getBoundingClientRect();
    rest();
    // The small picture is already here, so it shows at once. The large one fades in over it.
    const small = Object.assign(new Image(), { src: t.currentSrc || t.src, alt: t.alt }), big = Object.assign(new Image(), { src: a.getAttribute("href"), alt: "" });
    box.append(small);
    big.decode().then(() => { if (small.parentNode) { small.after(big); big.animate({ opacity: [0, 1] }, 180); } }).catch(() => {});
    if (dir) {
      const now = box.getBoundingClientRect();
      box.animate([{ transform: `translate(${was.x + was.width / 2 - now.x - now.width / 2}px, ${was.y + was.height / 2 - now.y - now.height / 2}px) scale(${was.width / now.width}, ${was.height / now.height})` }, { transform: "none" }], { duration: ms * 0.8, easing: curve });
      small.animate([{ opacity: 0, transform: `translateX(${dir * 5}%)` }, { opacity: 1, transform: "none" }], { duration: ms * 0.8, easing: curve }).finished.then(() => old.forEach((o) => o.remove())).catch(() => {});
    } else old.forEach((o) => o.remove());
    for (const k of [at + 1, at - 1]) new Image().src = set[(k + set.length) % set.length].getAttribute("href");   // ready for the next press
  }
  function close() {
    if (closing || !dlg.open) return;
    closing = true;
    dlg.classList.remove("up");
    thumb().scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
    const t = thumb().getBoundingClientRect(), off = t.bottom < 0 || t.top > innerHeight || t.right < 0 || t.left > innerWidth;
    box.animate(off ? [{ opacity: 1 }, { opacity: 0, transform: "scale(.94)" }] : [{ transform: "none" }, { transform: from() }], { duration: ms * 0.85, easing: curve, fill: "forwards" }).finished.then((an) => {
      set[at].style.visibility = "";
      dlg.close();
      an.cancel();
      box.replaceChildren();
      closing = false;
    });
  }
  document.addEventListener("click", (e) => {
    const a = e.target.closest(".shots a");
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    set = $$("a", a.closest(".shots"));
    dlg.showModal();
    show(set.indexOf(a));
    box.animate([{ transform: from() }, { transform: "none" }], { duration: ms, easing: curve });
    requestAnimationFrame(() => dlg.classList.add("up"));
  });
  $(".prev", dlg).onclick = () => show(at - 1, -1);
  $(".next", dlg).onclick = () => show(at + 1, 1);
  $(".close", dlg).onclick = close;
  dlg.addEventListener("click", (e) => { if (e.target === dlg) close(); });
  dlg.addEventListener("cancel", (e) => { e.preventDefault(); close(); });
  dlg.addEventListener("keydown", (e) => {
    const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (d && set.length > 1) { show(at + d, d); e.preventDefault(); }
  });
  dlg.addEventListener("touchstart", (e) => (sx = e.touches[0].clientX), { passive: true });
  dlg.addEventListener("touchend", (e) => {
    const d = e.changedTouches[0].clientX - sx;
    if (Math.abs(d) > 50 && set.length > 1) show(at + (d < 0 ? 1 : -1), d < 0 ? 1 : -1);
  });
  addEventListener("resize", () => { if (dlg.open && !closing) rest(); });
}

// ---------- 3D, only when asked ----------
$$("figure[data-model]").forEach((fig) => {
  const name = fig.dataset.model, bar = $(".controls", fig);
  const btn = Object.assign(document.createElement("button"), { type: "button", className: "turn", textContent: "Turn it in 3D" });
  fig.append(btn);
  btn.addEventListener("click", async () => {
    if (btn.hasAttribute("aria-busy")) return;
    btn.setAttribute("aria-busy", "true");
    btn.textContent = "Loading the model";
    $(".oops", fig)?.remove();
    const cv = document.createElement("canvas");
    cv.setAttribute("aria-label", "The model in 3D. Drag to turn it.");
    cv.setAttribute("role", "img");
    cv.style.opacity = 0;
    fig.append(cv);
    let loop = 0, seen = true, over = false;
    const fail = () => {
      if (over) return;
      over = true;
      cancelAnimationFrame(loop);
      clearTimeout(limit);
      cv.remove();
      btn.removeAttribute("aria-busy");
      btn.textContent = "Try 3D again";
      const p = Object.assign(document.createElement("p"), { className: "oops", textContent: "The 3D model didn't load. Check your connection, then try again." });
      p.setAttribute("role", "status");
      fig.append(p);
    };
    const limit = setTimeout(fail, 45000);
    const ready = () => {
      over = true;
      clearTimeout(limit);
      cv.style.opacity = 1;
      fig.classList.add("live");
      btn.remove();
      if (bar) { bar.hidden = false; fig.append(bar); }
    };
    try {
      // The views mark the figure when a model can't load
      new MutationObserver(() => { if (/\bno-(model|hand)\b/.test(fig.className)) { fig.classList.remove("no-model", "no-hand"); fail(); } }).observe(fig, { attributeFilter: ["class"] });
      const run = name === "hand"
        ? (await import("./office/handview.js")).startHandView(cv, $$(".controls button", fig), still, ready)
        : (await import("./office/modelview.js")).startModelView(cv, name, $("[data-apart]", fig), still, ready);
      new IntersectionObserver((e) => (seen = e.at(-1).isIntersecting)).observe(fig);
      let last = performance.now();
      const tick = (now) => {
        loop = requestAnimationFrame(tick);
        if (seen) run(Math.max(0, Math.min((now - last) / 1000, 0.06)));
        last = now;
      };
      loop = requestAnimationFrame(tick);
    } catch { fail(); }
  });
});

// ---------- Short clips play while you can see them ----------
if (!still) $$("video").forEach((v) => new IntersectionObserver((e) => {
  if (e.at(-1).isIntersecting) v.play().catch(() => {}); else v.pause();
}, { threshold: 0.6 }).observe(v));

// ---------- The business card ----------
{
  const holder = $(".holder"), card = $(".card"), say = $(".status");
  $("#copy").addEventListener("click", async (e) => {
    const mail = e.currentTarget.dataset.copy;
    try { await navigator.clipboard.writeText(mail); say.textContent = "Email copied."; }
    catch { say.textContent = mail; }
  });
  const flip = $("#flip"), back = $(".back", card);
  const turn = (over) => { card.classList.toggle("over", over); flip.setAttribute("aria-pressed", over); back.toggleAttribute("inert", !over); };
  flip.hidden = false;
  turn(false);
  flip.addEventListener("click", () => turn(!card.classList.contains("over")));
  card.addEventListener("click", (e) => { if (!e.target.closest("a")) turn(!card.classList.contains("over")); });
  if (!still) {
    // It slides out of the pond once, when you get here
    holder.classList.add("wait");
    const io = new IntersectionObserver((e) => {
      if (!e.at(-1).isIntersecting) return;
      io.disconnect();
      requestAnimationFrame(() => holder.classList.remove("wait"));
    }, { threshold: 0.25 });
    io.observe(holder);
  }
  if (mouse && !still) {
    holder.addEventListener("pointermove", (e) => {
      const b = holder.getBoundingClientRect(), x = clamp((e.clientX - b.left) / b.width, 0, 1), y = clamp((e.clientY - b.top) / b.height, 0, 1);
      for (const [k, v] of [["--ry", (x - 0.5) * 16 + "deg"], ["--rx", (0.5 - y) * 12 + "deg"], ["--rz", "0deg"], ["--gx", x * 100 + "%"], ["--gy", y * 100 + "%"]]) card.style.setProperty(k, v);
    });
    holder.addEventListener("pointerleave", () => ["--rx", "--ry", "--rz", "--gx", "--gy"].forEach((n) => card.style.removeProperty(n)));
  }
}
