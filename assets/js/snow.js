/* A thin veil of snow over the site, from 1 December to 6 January.
   A small toggle (bottom-left) switches it on/off; the choice is remembered.
   Off by default for anyone who has asked their OS for reduced motion.
   Add ?snow to any URL to preview it out of season. */
(function () {
  const now = new Date();
  const m = now.getMonth(), d = now.getDate();
  const inSeason = m === 11 || (m === 0 && d <= 6);
  if (!inSeason && !/[?&]snow\b/.test(location.search)) return;

  const KEY = "snow";
  const reduced = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const stored = localStorage.getItem(KEY);
  let on = stored ? stored === "on" : !reduced;

  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText =
    "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:9998";
  const ctx = canvas.getContext("2d");

  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "snow-toggle";
  const label = () => {
    btn.textContent = on ? "❄ snow: on" : "❄ snow: off";
    btn.setAttribute("aria-pressed", String(on));
    btn.title = on ? "Stop the snow" : "Let it snow";
  };

  const style = document.createElement("style");
  style.textContent = `
    .snow-toggle{position:fixed;left:12px;bottom:12px;z-index:9999;
      font:12px/1 "Courier New",monospace;letter-spacing:.02em;
      padding:6px 10px;background:var(--bg,#fff);color:var(--text,#111);
      border:1.5px solid currentColor;box-shadow:3px 3px 0 #1f6f43;cursor:pointer;opacity:.85}
    .snow-toggle:hover{opacity:1}
    .snow-toggle[aria-pressed="true"]{box-shadow:3px 3px 0 #b3202a}
    @media print{.snow-toggle{display:none}}`;

  let flakes = [], w = 0, h = 0, dpr = 1, raf = 0, last = 0;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = innerWidth; h = innerHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const target = Math.round(Math.min(110, (w * h) / 14000)); // thin veil
    while (flakes.length < target) flakes.push(make(true));
    flakes.length = target;
  }

  function make(anywhere) {
    const r = 0.8 + Math.random() * 2.2;
    return {
      x: Math.random() * w,
      y: anywhere ? Math.random() * h : -5,
      r,
      vy: 12 + r * 9 + Math.random() * 8,       // px per second, bigger falls faster
      sway: 8 + Math.random() * 18,
      phase: Math.random() * Math.PI * 2,
      freq: 0.3 + Math.random() * 0.6,
      a: 0.35 + Math.random() * 0.4,
    };
  }

  function isDark() {
    return document.body.classList.contains("dark");
  }

  function frame(t) {
    const dt = Math.min(0.05, (t - (last || t)) / 1000);
    last = t;
    ctx.clearRect(0, 0, w, h);
    // White flakes vanish on a white page, so use frost blue in light mode.
    const rgb = isDark() ? "255,255,255" : "150,175,200";
    for (const f of flakes) {
      f.y += f.vy * dt;
      f.phase += f.freq * dt;
      const x = f.x + Math.sin(f.phase) * f.sway;
      if (f.y > h + 5) Object.assign(f, make(false));
      ctx.beginPath();
      ctx.arc(x, f.y, f.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${rgb},${f.a})`;
      ctx.fill();
    }
    raf = requestAnimationFrame(frame);
  }

  function start() {
    if (!canvas.isConnected) document.body.appendChild(canvas);
    resize(); last = 0;
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(frame);
  }
  function stop() {
    cancelAnimationFrame(raf);
    canvas.remove();
  }

  function init() {
    document.head.appendChild(style);
    document.body.appendChild(btn);
    label();
    btn.addEventListener("click", () => {
      on = !on;
      localStorage.setItem(KEY, on ? "on" : "off");
      label();
      on ? start() : stop();
    });
    addEventListener("resize", () => on && resize());
    document.addEventListener("visibilitychange", () => {
      if (!on) return;
      document.hidden ? cancelAnimationFrame(raf) : start();
    });
    if (on) start();
  }

  document.readyState === "loading"
    ? document.addEventListener("DOMContentLoaded", init)
    : init();
})();
