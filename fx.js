// =====================================================================
//  EXTRAS (fun effects). Each one can be switched on or off in the Edit panel.
//  Saved in settings.js as "fx" and "theme".
// =====================================================================
(function () {
  const DEFAULTS = { sparkle: true, sketch: true, jiggle: true, floaters: true, move: true, hop: true, pencil: false, trail: false };
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const touch = matchMedia("(hover: none)").matches;
  const root = document.documentElement;
  const rnd = (a, b) => a + Math.random() * (b - a);
  let fx = { ...DEFAULTS };
  let mx = innerWidth / 2, my = innerHeight / 2;

  // ----- floating stickers: depth (parallax) on scroll. Far = slow, near = fast. The page content scrolls at normal speed. -----
  // k = how fast the sticker moves up the screen compared with the content (0.1 = very slow and far, 0.8 = fast and near)
  let layer = null, items = [], docH = 0, raf = 0;
  const FLOAT = [["star", 6, 0.12], ["cat", 90, 0.5], ["fish", 12, 0.75], ["sun", 86, 0.2], ["spiral", 5, 0.4], ["pencil", 93, 0.8], ["spark", 30, 0.15], ["ball", 70, 0.65], ["eye", 22, 0.3], ["burst", 78, 0.1], ["clapper", 48, 0.55], ["squiggle", 60, 0.25], ["sketchbook", 96, 0.35], ["rig", 3, 0.6]];
  const maxScroll = () => Math.max(1, document.documentElement.scrollHeight - innerHeight);
  function layout() {
    docH = document.documentElement.scrollHeight;
    const H = maxScroll();
    items.forEach((o, i) => {
      const k = fx.move && !reduce ? o.k : 0;
      // stickers with k=0 stay where they are on the screen; others are spread along the whole page
      o.y = k * o.f * H + o.ry * innerHeight;
      o.eff = k;
    });
  }
  function frame() {
    if (!layer) return;
    if (document.documentElement.scrollHeight !== docH) layout();
    const sy = scrollY;
    items.forEach((o) => { o.el.style.transform = `translate3d(0, ${(o.y - o.eff * sy).toFixed(1)}px, 0)`; });
    raf = requestAnimationFrame(frame);
  }
  function floatersOn() {
    if (!layer) {
      layer = document.createElement("div");
      layer.className = "fx-floaters";
      FLOAT.forEach(([n, x, k], i) => {
        const size = Math.round(38 + k * 52);
        const o = document.createElement("div");
        o.className = "fx-fl";
        o.style.cssText = `left:${x}%;width:${size}px;opacity:${(0.32 + k * 0.38).toFixed(2)};${k < 0.2 ? "filter:blur(.7px);" : ""}`;
        const im = document.createElement("img");
        im.src = `art/${n}.svg`; im.alt = "";
        im.style.cssText = `--t:${rnd(5, 8).toFixed(1)}s;--d:${(-rnd(0, 6)).toFixed(1)}s;--r:${Math.round(rnd(-14, 14))}deg`;
        o.appendChild(im); layer.appendChild(o);
        items.push({ el: o, k, f: ((i * 0.37) % 1), ry: 0.08 + ((i * 0.23) % 0.8) });
      });
      document.body.appendChild(layer);
      addEventListener("resize", layout);
    }
    layout();
    cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
  }
  function floatersOff() { if (layer) { layer.remove(); layer = null; items = []; cancelAnimationFrame(raf); removeEventListener("resize", layout); } }

  // ----- pencil cursor -----
  let pen = null, px = 0, py = 0, penRaf = 0;
  function pencilOn() {
    if (pen || touch) return;
    pen = document.createElement("img");
    pen.src = "art/pencil.svg"; pen.alt = ""; pen.className = "fx-pen";
    document.body.appendChild(pen); root.classList.add("fx-nocursor");
    const loop = () => { if (!pen) return; px += (mx - px) * 0.28; py += (my - py) * 0.28; pen.style.transform = `translate3d(${px - 6}px, ${py - 40}px, 0) rotate(28deg)`; penRaf = requestAnimationFrame(loop); };
    loop();
  }
  function pencilOff() { if (pen) { pen.remove(); pen = null; cancelAnimationFrame(penRaf); root.classList.remove("fx-nocursor"); } }

  // ----- mouse trail + click sparkles -----
  let lastT = 0;
  const bit = (name, x, y, size) => {
    const i = document.createElement("img");
    i.src = `art/${name}.svg`; i.alt = ""; i.className = "fx-bit";
    i.style.cssText = `left:${x - size / 2}px;top:${y - size / 2}px;width:${size}px`;
    document.body.appendChild(i);
    return i;
  };
  addEventListener("mousemove", (e) => {
    mx = e.clientX; my = e.clientY;
    if (!fx.trail || reduce || touch) return;
    const now = performance.now(); if (now - lastT < 55) return; lastT = now;
    const i = bit(Math.random() < 0.5 ? "spark" : "star", mx, my, rnd(12, 20));
    i.animate([{ transform: "scale(1) rotate(0)", opacity: 0.9 }, { transform: `translateY(${rnd(10, 26)}px) scale(0.2) rotate(${rnd(-90, 90)}deg)`, opacity: 0 }], { duration: 750, easing: "ease-out" }).onfinish = () => i.remove();
  }, { passive: true });
  addEventListener("click", (e) => {
    if (!fx.sparkle || reduce) return;
    if (e.target.closest && e.target.closest(".ed, .ed-btn, input, textarea, select")) return;
    for (let k = 0; k < 7; k++) {
      const i = bit(["spark", "star", "burst"][k % 3], e.clientX, e.clientY, rnd(16, 28));
      const a = (k / 7) * Math.PI * 2 + rnd(-0.3, 0.3), d = rnd(40, 90);
      i.animate([{ transform: "translate(0,0) scale(0.3) rotate(0)", opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px, ${Math.sin(a) * d}px) scale(1) rotate(${rnd(-120, 120)}deg)`, opacity: 0 }], { duration: 800, easing: "cubic-bezier(.2,.8,.3,1)" }).onfinish = () => i.remove();
    }
  });

  // ----- apply settings -----
  window.applyFx = function (S) {
    S = S || (window.getSite ? window.getSite() : {});
    fx = { ...DEFAULTS, ...(S.fx || {}) };
    root.dataset.theme = S.theme || "classic";
    root.dataset.sketch = fx.sketch ? "on" : "off";
    root.dataset.jig = fx.jiggle ? "on" : "off";
    root.dataset.hop = fx.hop ? "on" : "off";
    fx.floaters ? floatersOn() : floatersOff();
    fx.pencil ? pencilOn() : pencilOff();
  };
  // Show the waving character only when all its pictures are ready (stops the blinking while it loads)
  document.querySelectorAll(".char").forEach((ch) => {
    const imgs = [...ch.querySelectorAll("img")];
    const show = () => ch.classList.add("ready");
    setTimeout(show, 5000);
    Promise.all(imgs.map((im) => (im.decode ? im.decode().catch(() => {}) : Promise.resolve()))).then(show);
  });
  window.FX_DEFAULTS = DEFAULTS;
  window.applyFx();
})();
