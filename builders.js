// =====================================================================
//  LITTLE BUILDERS: small creatures run in as you scroll, build the section, wave and leave.
//  Placeholders are drawn here. To use your own pictures, see art/creatures/README.txt
// =====================================================================
(function () {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let enabled = false, kind = "sprites", busy = false, usePng = false;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const POSES = ["run1", "run2", "carry", "build", "wave"];

  // ----- your own pictures: used only if art/creatures/run1.png exists -----
  const pngOk = {};
  POSES.forEach((p) => { const i = new Image(); i.onload = () => { pngOk[p] = true; if (p === "run1") usePng = true; }; i.src = `art/creatures/${p}.png`; });
  const png = (p) => `art/creatures/${pngOk[p] ? p : "run1"}.png`;

  // ----- placeholder drawings (64 x 64) -----
  const EYES = '<g class="eyes"><circle cx="25" cy="35" r="6" fill="#fff"/><circle cx="39" cy="35" r="6" fill="#fff"/><circle cx="27" cy="36" r="2.8" fill="#1d1914"/><circle cx="41" cy="36" r="2.8" fill="#1d1914"/></g>';
  const LEGS = '<g class="legL"><ellipse cx="25" cy="58" rx="5" ry="3" fill="#1d1914"/></g><g class="legR"><ellipse cx="39" cy="58" rx="5" ry="3" fill="#1d1914"/></g>';
  const BODY = {
    sprites: '<circle cx="32" cy="38" r="19" fill="#1d1914"/><circle cx="32" cy="38" r="21" fill="none" stroke="#1d1914" stroke-width="7" stroke-dasharray="1.5 3.2" stroke-linecap="round"/>' + EYES,
    inklings: '<path d="M32 4 C32 4 12 28 12 42 a20 20 0 0 0 40 0 C52 28 32 4 32 4Z" fill="#26304a"/><ellipse cx="22" cy="42" rx="3" ry="6" fill="#fff" opacity=".25"/>' + EYES,
    pencils: '<rect x="20" y="16" width="24" height="34" rx="3" fill="#e9b63f"/><path d="M20 16 L44 16 L32 2Z" fill="#f1d3a1"/><path d="M29 6 L35 6 L32 2Z" fill="#2b231c"/><rect x="20" y="48" width="24" height="9" rx="3" fill="#e58a8a"/><rect x="20" y="46" width="24" height="3" fill="#b9bfc7"/>' + EYES.replace(/cy="35"/g, 'cy="30"').replace(/cy="36"/g, 'cy="31"'),
    paper: '<path d="M16 10 H40 L50 20 V56 a3 3 0 0 1-3 3 H19 a3 3 0 0 1-3-3Z" fill="#fffaf0" stroke="#6f6254" stroke-width="2.2"/><path d="M40 10 V20 H50" fill="#eadfca" stroke="#6f6254" stroke-width="2"/><path d="M22 47 H44 M22 52 H38" stroke="#b7a98f" stroke-width="2" stroke-linecap="round"/>' + EYES.replace(/cy="35"/g, 'cy="31"').replace(/cy="36"/g, 'cy="32"')
  };
  const svg = (k) => `<svg viewBox="0 0 64 64" width="100%" height="100%">${k === "pencils" || k === "paper" ? "" : LEGS}${BODY[k] || BODY.sprites}${k === "pencils" || k === "paper" ? LEGS : ""}</svg>`;

  // ----- one creature -----
  function make(color) {
    const c = document.createElement("div"); c.className = "bd";
    c.innerHTML = '<div class="bd-in"><div class="bd-block"></div><div class="bd-art"></div><div class="bd-hammer"><i></i></div></div>';
    c.style.setProperty("--blk", color);
    const art = c.querySelector(".bd-art");
    if (usePng) { c.classList.add("png"); art.innerHTML = `<img alt="" src="${png("run1")}">`; } else art.innerHTML = svg(kind);
    document.body.appendChild(c);
    return c;
  }
  let runTimer = null;
  function pose(c, state) {
    c.dataset.s = state;
    if (!usePng) return;
    const im = c.querySelector("img"); clearInterval(c._t);
    if (state === "run") { let f = 0; c._t = setInterval(() => { im.src = png(f++ % 2 ? "run2" : "run1"); }, 140); }
    else im.src = png(state === "carry" ? "carry" : state === "build" ? "build" : state === "wave" ? "wave" : "run1");
  }
  function dust(x, y) {
    const d = document.createElement("i"); d.className = "bd-dust"; d.style.cssText = `left:${x}px;top:${y}px`;
    document.body.appendChild(d);
    d.animate([{ transform: "translate(-50%,-50%) scale(.3)", opacity: 0.7 }, { transform: `translate(${rnd(-14, 14)}px,-30px) scale(1.4)`, opacity: 0 }], { duration: 650, easing: "ease-out" }).onfinish = () => d.remove();
  }
  const move = (c, x0, x1, y, ms) => {
    c.classList.toggle("flip", x1 < x0);
    return c.animate([{ transform: `translate(${x0}px,${y}px)` }, { transform: `translate(${x1}px,${y}px)` }], { duration: ms, easing: "ease-in-out", fill: "forwards" }).finished;
  };

  // ----- a crew builds one element -----
  async function crew(el, done) {
    busy = true;
    const colors = ["#a8622a", "#2f6f6a", "#c9a24a"];
    const r = el.getBoundingClientRect();
    const fromLeft = Math.random() < 0.5, W = innerWidth, S = 58;
    const base = r.top < 90 ? innerHeight * 0.5 : Math.min(r.top, innerHeight - 90);
    const y = base - S + 14;
    const n = r.width > 500 ? 3 : 2;
    const x0 = fromLeft ? -90 : W + 40;
    const list = [];
    for (let i = 0; i < n; i++) {
      const c = make(colors[i % 3]); list.push(c);
      const tx = Math.min(Math.max(r.left + ((i + 1) / (n + 1)) * r.width, 20), W - S - 20);
      c._tx = tx;
    }
    await Promise.all(list.map(async (c, i) => {
      await sleep(i * 220);
      pose(c, "carry"); c.classList.add("run", "carry");
      await move(c, x0, c._tx, y, rnd(950, 1250));
      c.classList.remove("run", "carry"); pose(c, "build"); c.classList.add("build");
      if (i === 0) setTimeout(done, 420);
      for (let k = 0; k < 3; k++) { await sleep(380); dust(c._tx + S / 2 + rnd(-8, 20), y + S - 6); }
      c.classList.remove("build"); pose(c, "wave"); c.classList.add("wave");
      await sleep(650);
      c.classList.remove("wave");
      if (i % 2 === 0) { pose(c, "run"); c.classList.add("run"); await move(c, c._tx, x0, y, 900); }
      else { c.classList.add("poof"); dust(c._tx + S / 2, y + S - 10); await sleep(420); }
      clearInterval(c._t); c.remove();
    }));
    busy = false;
  }

  // ----- hooks -----
  window.__builders = {
    on: () => enabled && !reduce,
    // called by script.js instead of revealing at once
    build(el, done) {
      if (!this.on() || busy) { setTimeout(done, busy ? 350 : 0); return; }
      crew(el, done);
    },
    demo() {
      if (busy) return;
      const hit = document.elementFromPoint(innerWidth / 2, innerHeight * 0.6);
      const el = (hit && hit.closest("section, .role-card, .work, header, .reel")) || document.body;
      crew(el, () => {});
    }
  };
  window.applyBuilders = function (S) {
    S = S || (window.getSite ? window.getSite() : {});
    const fx = S.fx || {};
    enabled = "builders" in fx ? !!fx.builders : true;
    kind = S.creature || "sprites";
  };
  window.applyBuilders();
})();
