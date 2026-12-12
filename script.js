const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---------- Read a YouTube or Vimeo link (or a plain YouTube ID) ----------
function parseVideo(v) {
  v = (v || "").trim();
  if (!v) return null;
  let m = v.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (m) return { src: `https://player.vimeo.com/video/${m[1]}`, thumb: "" };
  m = v.match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([\w-]{11})/);
  const id = m ? m[1] : v;
  return { src: `https://www.youtube.com/embed/${id}?rel=0`, thumb: `https://img.youtube.com/vi/${id}/hqdefault.jpg` };
}


// Phones have no hover, so preview clips play while they are on screen
const touchIO = window.matchMedia("(hover: none)").matches
  ? new IntersectionObserver((es) => es.forEach((e) => (e.isIntersecting ? e.target.play().catch(() => {}) : e.target.pause())), { threshold: 0.5 })
  : null;
const tg2 = (t) => (t || "").split(",").map((x) => x.trim()).filter(Boolean);

// ---------- Project page (opens over the site): video, pictures and text in the order you set ----------
const PV = document.getElementById("pv");
// ---------- Reel player that looks like part of the site (YouTube controls hidden, our own bar) ----------
let ytReady;
function loadYT() {
  if (!ytReady) ytReady = new Promise((res) => {
    if (window.YT && YT.Player) return res();
    window.onYouTubeIframeAPIReady = res;
    const t = document.createElement("script"); t.src = "https://www.youtube.com/iframe_api"; document.head.appendChild(t);
  });
  return ytReady;
}
const fmt = (n) => Math.floor(n / 60) + ":" + String(Math.floor(n % 60)).padStart(2, "0");
function ytPlayer(id) {
  const w = document.createElement("div");
  w.className = "yp";
  w.innerHTML = `<img class="yp-poster" alt="" src="https://img.youtube.com/vi/${id}/maxresdefault.jpg" onerror="this.onerror=null;this.src='https://img.youtube.com/vi/${id}/hqdefault.jpg'"><div class="yp-slot"></div><div class="yp-hit"></div><button class="yp-big" aria-label="Play">▶</button><div class="yp-bar"><button class="yp-pp" aria-label="Play or pause">▶</button><input class="yp-seek" type="range" min="0" max="1000" value="0" aria-label="Seek"><span class="yp-t">0:00</span><button class="yp-mute" aria-label="Sound">♪</button><button class="yp-fs" aria-label="Full screen">⛶</button></div>`;
  const q = (c) => w.querySelector(c);
  let p = null;
  const start = async () => {
    await loadYT();
    w.classList.add("on");
    p = new YT.Player(q(".yp-slot"), { videoId: id, playerVars: { controls: 0, modestbranding: 1, rel: 0, iv_load_policy: 3, disablekb: 1, playsinline: 1, fs: 0, autoplay: 1 },
      events: { onReady: (e) => e.target.playVideo(), onStateChange: (e) => {
        w.classList.toggle("playing", e.data === 1);
        q(".yp-pp").textContent = e.data === 1 ? "❚❚" : "▶";
        if (e.data === 0) { w.classList.remove("on", "playing"); p.destroy(); p = null; const sl = document.createElement("div"); sl.className = "yp-slot"; w.prepend(sl); w.prepend(q(".yp-poster")); }
      } } });
    const tick = setInterval(() => {
      if (!w.isConnected) { clearInterval(tick); try { p && p.destroy(); } catch (e) {} return; }
      if (!p || !p.getDuration) return;
      const d = p.getDuration() || 1, c = p.getCurrentTime() || 0;
      q(".yp-seek").value = (c / d) * 1000; q(".yp-t").textContent = fmt(c) + " / " + fmt(d);
    }, 300);
  };
  const toggle = () => { if (!p) return start(); p.getPlayerState() === 1 ? p.pauseVideo() : p.playVideo(); };
  q(".yp-big").addEventListener("click", toggle); q(".yp-hit").addEventListener("click", toggle); q(".yp-pp").addEventListener("click", toggle);
  q(".yp-seek").addEventListener("input", (e) => { if (p) p.seekTo((e.target.value / 1000) * p.getDuration(), true); });
  q(".yp-mute").addEventListener("click", (e) => { if (!p) return; p.isMuted() ? p.unMute() : p.mute(); e.target.style.opacity = p.isMuted() ? 0.4 : 1; });
  q(".yp-fs").addEventListener("click", () => { document.fullscreenElement ? document.exitFullscreen() : w.requestFullscreen && w.requestFullscreen(); });
  return w;
}
function playerFor(src) {
  src = (src || "").trim();
  if (/\.(mp4|webm|mov)$/i.test(src)) { const v = document.createElement("video"); v.controls = true; v.playsInline = true; v.src = src; return v; }
  const v = parseVideo(src);
  const yt = v && v.src.match(/embed\/([\w-]{11})/);
  if (yt) return ytPlayer(yt[1]);
  const f = document.createElement("iframe");
  f.src = v ? v.src + "?title=0&byline=0&portrait=0" : ""; f.allow = "autoplay; fullscreen"; f.referrerPolicy = "strict-origin-when-cross-origin";
  return f;
}
function openProject(w) {
  const body = PV.querySelector(".pv-body");
  body.textContent = "";
  const h = document.createElement("h2"); h.textContent = w.title || ""; body.appendChild(h);
  if (w.note) { const p = document.createElement("p"); p.className = "lead"; p.textContent = w.note; body.appendChild(p); }
  const tg = (w.tags || "").split(",").map((t) => t.trim()).filter(Boolean);
  if (tg.length) { const d = document.createElement("div"); d.className = "tags"; tg.forEach((t) => { const sp = document.createElement("span"); sp.textContent = t; d.appendChild(sp); }); body.appendChild(d); }
  const blocks = (w.video ? [{ t: "video", src: w.video }] : []).concat(w.blocks || []);
  if (w.text) blocks.push({ t: "text", text: w.text });
  blocks.forEach((b) => {
    const d = document.createElement("div"); d.className = "blk";
    if (b.t === "image" && b.src) d.innerHTML = `<img alt="" src="${esc(b.src)}">`;
    else if (b.t === "video" && b.src) { const pl = playerFor(b.src); if (pl.tagName !== "VIDEO") d.className += " frame"; d.appendChild(pl); }
    else if (b.t === "text") { d.className += " txt"; d.textContent = b.text || ""; }
    if (d.innerHTML || d.textContent) body.appendChild(d);
  });
  PV.classList.add("open"); PV.setAttribute("aria-hidden", "false");
  document.documentElement.style.overflow = "hidden";
  PV.scrollTop = 0;
}
function closeProject() {
  PV.classList.remove("open"); PV.setAttribute("aria-hidden", "true");
  document.documentElement.style.overflow = "";
  PV.querySelector(".pv-body").textContent = ""; // also stops any playing video
}
PV.addEventListener("click", (e) => { if (e.target === PV || e.target.closest(".pv-x")) closeProject(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && PV.classList.contains("open")) closeProject(); });


// ---------- Skill chips: show the software logo if art/logos/<name>.png (or svg, webp) exists ----------
const LOGO_CACHE = {};
const slugOf = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
function findLogo(slug) {
  if (LOGO_CACHE[slug] !== undefined) return Promise.resolve(LOGO_CACHE[slug]);
  const tries = ["png", "svg", "webp"].map((x) => `art/logos/${slug}.${x}`);
  return tries.reduce((p, url) => p.then((found) => found || new Promise((res) => { const im = new Image(); im.onload = () => res(url); im.onerror = () => res(""); im.src = url; })), Promise.resolve("")).then((u) => (LOGO_CACHE[slug] = u));
}
function skillChip(name) {
  const sp = document.createElement("span");
  sp.className = "skill"; sp.title = name;
  const w = name.trim().split(/\s+/);
  const ini = (w.length > 1 ? w[0][0] + w[1][0] : name.slice(0, 2)).toUpperCase();
  sp.innerHTML = '<b class="sk-badge"></b><em class="sk-name"></em>';
  sp.querySelector(".sk-badge").textContent = ini;
  sp.querySelector(".sk-name").textContent = name;
  findLogo(slugOf(name)).then((url) => {
    if (!url) return;
    sp.classList.add("logo");
    const im = document.createElement("img"); im.src = url; im.alt = name;
    sp.replaceChild(im, sp.querySelector(".sk-badge"));
  });
  return sp;
}
// ---------- Settings: settings.js, plus live edits saved by the Edit panel ----------
const BASE_JSON = JSON.stringify(window.SITE || {}); // an untouched copy of settings.js
let S = JSON.parse(BASE_JSON);
try {
  const saved = JSON.parse(localStorage.getItem("site-edits") || "null");
  if (saved && saved.base === BASE_JSON) S = saved.data; // ignore old edits if settings.js changed
  else if (saved) localStorage.removeItem("site-edits");
} catch (e) {}
window.__SITE_BASE_JSON = BASE_JSON;
window.SITE = S;
window.getSite = () => S;

// ---------- Things fade in when you scroll to them ----------
const io = new IntersectionObserver((entries) => {
  entries.forEach((e) => {
    if (!e.isIntersecting) return;
    const t = e.target; io.unobserve(t);
    const show = () => t.classList.add("in");
    if (window.__builders) window.__builders.build(t, show); else show();
  });
}, { threshold: 0.15 });

// ---------- Video pop-up ----------
const lb = document.createElement("div");
lb.className = "lightbox";
lb.innerHTML = `<div class="lb-inner"><button class="lb-close" aria-label="Close">×</button><div class="lb-video"></div></div>`;
document.body.appendChild(lb);
const lbVideo = lb.querySelector(".lb-video");
const openVideo = (src) => {
  lbVideo.innerHTML = `<iframe src="${src}${src.includes("?") ? "&" : "?"}autoplay=1" title="Video" allow="autoplay; encrypted-media; picture-in-picture; fullscreen"></iframe>`;
  lb.classList.add("open");
};
const closeVideo = () => { lb.classList.remove("open"); setTimeout(() => (lbVideo.innerHTML = ""), 350); };
lb.addEventListener("click", (e) => { if (e.target === lb || e.target.classList.contains("lb-close")) closeVideo(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeVideo(); });

// ---------- Big titles: each word rises in, one by one ----------
function splitTitle(el, name) {
  el.innerHTML = el.dataset.tpl;
  const nameEl = el.querySelector('[data-site="name"]');
  if (nameEl) nameEl.textContent = name;
  const frag = document.createDocumentFragment();
  let i = 0;
  Array.from(el.childNodes).forEach((node) => {
    const tag = node.nodeType === 1 ? node.tagName.toLowerCase() : null;
    (node.textContent || "").split(/\s+/).filter(Boolean).forEach((word) => {
      const outer = document.createElement("span");
      outer.className = "word";
      const inner = document.createElement("span");
      inner.style.animationDelay = 0.15 + i * 0.12 + "s";
      inner.textContent = word;
      if (tag) {
        const wrap = document.createElement(tag);
        wrap.appendChild(inner);
        outer.appendChild(wrap);
      } else {
        outer.appendChild(inner);
      }
      if (frag.childNodes.length) frag.appendChild(document.createTextNode(" "));
      frag.appendChild(outer);
      i++;
    });
  });
  el.textContent = "";
  el.appendChild(frag);
}

// ---------- Put the settings onto the page (runs at start, and again on every live edit) ----------
const VIEW_META = {
  home: ["YOUR NAME | Animator and Rigging Artist", "Portfolio of YOUR NAME, 3D animator and rigging artist."],
  animation: ["Animation | YOUR NAME", "3D animation reel by YOUR NAME."],
  rigging: ["Rigging | YOUR NAME", "Rigging reel by YOUR NAME."],
};
const metaDesc = document.querySelector('meta[name="description"]');
const viewFromHash = () => {
  const h = location.hash.replace("#", "").toLowerCase();
  return h === "animation" || h === "rigging" ? h : "home";
};
let currentView = viewFromHash();
function setMeta() {
  const name = (S.name || "").trim() || "YOUR NAME";
  const m = VIEW_META[currentView];
  document.title = m[0].replace("YOUR NAME", name);
  if (metaDesc) metaDesc.content = m[1].replace("YOUR NAME", name);
}
$$("[data-split]").forEach((el) => (el.dataset.tpl = el.innerHTML));
const DOODLES = { home: ["cat", "fish", "eye"], animation: ["ball", "clapper", "pencil"], rigging: ["rig", "spark", "sketchbook"] };
let firstRun = true;

function applySite() {
  const name = (S.name || "").trim() || "YOUR NAME";
  setMeta();

  // Texts
  $$("[data-site]").forEach((el) => {
    const key = el.dataset.site;
    if (key === "logo") {
      const parts = name.split(/\s+/);
      el.innerHTML = parts.length > 1
        ? `${esc(parts[0])}<span>.</span>${esc(parts.slice(1).join(" "))}`
        : `${esc(name)}<span>.</span>`;
    } else if (key === "name") {
      el.textContent = name;
    } else if (key === "email") {
      if (S.email) { el.textContent = S.email; el.href = "mailto:" + S.email; }
    } else if (key in S) {
      el.textContent = S[key];
    }
  });

  // Texts you can change by clicking them in edit mode
  $$("[data-t]").forEach((el) => {
    if (el.dataset.def === undefined) el.dataset.def = el.innerHTML;
    const v = (S.texts || {})[el.dataset.t];
    if (v) { if (el.textContent !== v) el.textContent = v; el.dataset.over = "1"; }
    else if (el.dataset.over) { el.innerHTML = el.dataset.def; el.dataset.over = ""; }
  });
  document.documentElement.dataset.font = S.fontStyle || "classic";

  // Big titles (only redo when the name changed, so the animation does not replay while you type)
  $$("[data-split]").forEach((el) => {
    const key = el.dataset.tpl.includes('data-site="name"') ? name : "-";
    if (el.dataset.splitKey === key) return;
    el.dataset.splitKey = key;
    splitTitle(el, name);
  });

  // Photo (S.photo can be a file name like art/hari.jpg, or a picture dropped in the Edit panel)
  const PHOTO = S.photo || "art/hari.jpg";
  const pz = Math.max(1, Math.min(3, Number(S.photoZoom) || 1)), px = Number.isFinite(Number(S.photoX)) && S.photoX !== "" && S.photoX != null ? Number(S.photoX) : 50, py = Number.isFinite(Number(S.photoY)) && S.photoY !== "" && S.photoY != null ? Number(S.photoY) : 50;
  $$("[data-portrait]").forEach((box) => {
    const ph = box.querySelector(".ph");
    let img = box.querySelector(".photo");
    if (!PHOTO) {
      if (img) img.remove();
      const f0 = box.querySelector(".photo-frame"); if (f0) f0.remove();
      box.classList.remove("has-photo");
      if (ph) ph.innerHTML = "Your photo here<br>(optional)";
      return;
    }
    if (!img) {
      const frame = document.createElement("div");
      frame.className = "photo-frame";
      img = document.createElement("img");
      img.className = "photo";
      img.alt = S.name || "";
      frame.appendChild(img);
      box.prepend(frame);
    }
    // zoom and position inside the frame
    img.style.width = pz * 100 + "%";
    img.style.height = pz * 100 + "%";
    img.style.left = -(pz - 1) * px + "%";
    img.style.top = -(pz - 1) * py + "%";
    img.style.objectPosition = `${px}% ${py}%`;
    if (img.getAttribute("src") !== PHOTO) {
      img.onload = () => box.classList.add("has-photo");
      img.onerror = () => {
        const fr = img.parentElement; if (fr) fr.remove(); else img.remove();
        box.classList.remove("has-photo");
        if (ph) ph.innerHTML = `I cannot find<br><b>${esc(PHOTO.slice(0, 40))}</b><br>Check the file name and the art folder.`;
      };
      img.src = PHOTO;
    }
  });

  // Social links
  $$("[data-socials]").forEach((box) => {
    box.textContent = "";
    const L = S.links || {};
    const names = { artstation: "ArtStation", youtube: "YouTube", instagram: "Instagram" };
    Object.keys(names).forEach((k) => {
      if (!L[k]) return;
      const a = document.createElement("a");
      a.href = L[k]; a.target = "_blank"; a.rel = "noopener"; a.textContent = names[k];
      box.appendChild(a);
    });
  });

  // Reels
  $$(".reel[data-reel]").forEach((box) => {
    if (box.dataset.empty === undefined) box.dataset.empty = box.innerHTML;
    const link = ((S.reels || {})[box.dataset.reel] || "").trim();
    if (box.dataset.cur === link) return;
    box.dataset.cur = link;
    box.innerHTML = box.dataset.empty;
    if (parseVideo(link)) { box.textContent = ""; box.appendChild(playerFor(link)); }
  });

  // Skills strip under the hero
  $$("[data-marq] .marq-in").forEach((m) => {
    const list = (S.skills && S.skills.length) ? S.skills : ["Animation", "Rigging", "Maya"];
    const key = list.join("|");
    if (m.dataset.key === key) return;
    m.dataset.key = key;
    m.innerHTML = "";
    for (let r = 0; r < 4; r++) list.forEach((t) => { const sp = document.createElement("span"); sp.textContent = t; m.appendChild(sp); });
  });

  document.documentElement.dataset.bg = S.bg || "grid";
  if (window.applyFx) window.applyFx(S);
  if (window.applyBuilders) window.applyBuilders(S);
  $$(".roles").forEach((r) => (r.dataset.style = S.cardStyle || "background"));
  // Reel preview clips on the Home cards
  $$("[data-prev]").forEach((card) => {
    const src = ((S.previews || {})[card.dataset.prev] || "").trim();
    let v = card.querySelector("video.rc-prev");
    if (!src) { if (v) v.remove(); return; }
    if (!v) { v = document.createElement("video"); v.className = "rc-prev"; v.muted = true; v.loop = true; v.autoplay = true; v.playsInline = true; card.prepend(v); }
    if (v.dataset.p !== src) { v.dataset.p = src; v.src = (window.__blobs || {})[src] || src; v.play().catch(() => {}); }
  });

  // Skills tags
  $$("[data-skills]").forEach((box) => {
    if (!(S.skills && S.skills.length)) return;
    box.textContent = "";
    S.skills.forEach((t) => box.appendChild(skillChip(t)));
  });

  // Project cards (only rebuilt when that list changed)
  $$("[data-work]").forEach((box) => {
    const key = box.dataset.work;
    const items = (S.work && S.work[key]) || [];
    const js = JSON.stringify(items); let hh = 7; for (let k = 0; k < js.length; k++) hh = (hh * 31 + js.charCodeAt(k)) | 0;
    const sig = js.length + ":" + hh;
    if (box.dataset.sig === sig) return;
    const wasBuilt = box.dataset.sig !== undefined;
    box.dataset.sig = sig;
    box.textContent = "";
    items.forEach((w, i) => {
      const v = parseVideo(w.video);
      const firstImg = ((w.blocks || []).find((b) => b.t === "image") || {}).src;
      const cover = w.cover || firstImg || (v && v.thumb) || "";
      const art = (DOODLES[key] || DOODLES.home)[i % 3];
      const card = document.createElement("div");
      card.className = "work reveal" + (i % 3 ? " d" + (i % 3) : "") + (wasBuilt ? " in" : "");
      card.tabIndex = 0;
      card.setAttribute("role", "button");
      card.innerHTML = `<div class="thumb">${cover ? `<img class="cover" loading="lazy" alt="" src="${esc(cover)}">` : `<img class="st" alt="" src="art/${art}.svg" style="--r:${i % 2 ? 6 : -6}deg;--t:${(4.6 + i * 0.7).toFixed(1)}s;--d:-${i}s">`}${w.preview ? `<video class="prev" muted loop playsinline preload="none" src="${esc((window.__blobs || {})[w.preview] || w.preview)}"></video>` : ""}<div class="play">▶</div></div><div class="info"><h3></h3><p></p><div class="mini"></div></div>`;
      card.querySelector("h3").textContent = w.title || "";
      card.querySelector("p").textContent = w.note || "";
      const mini = card.querySelector(".mini");
      (w.tags || "").split(",").map((t) => t.trim()).filter(Boolean).forEach((t) => { const sp = document.createElement("span"); sp.textContent = t; mini.appendChild(sp); });
      // Preview running on hover: a short clip if you gave one, otherwise the YouTube video muted
      const pv = card.querySelector("video.prev");
      if (pv && touchIO) touchIO.observe(pv);
      let ifr = null;
      card.addEventListener("mouseenter", () => {
        if (pv) { pv.play().catch(() => {}); return; }
        if (v && v.thumb) {
          ifr = document.createElement("iframe");
          ifr.className = "prev";
          ifr.allow = "autoplay"; ifr.referrerPolicy = "strict-origin-when-cross-origin";
          ifr.src = v.src.replace("?rel=0", "") + `?autoplay=1&mute=1&controls=0&loop=1&rel=0&playlist=${v.src.split("/embed/")[1].split("?")[0]}`;
          card.querySelector(".thumb").appendChild(ifr);
        }
      });
      card.addEventListener("mouseleave", () => { if (pv) pv.pause(); if (ifr) { ifr.remove(); ifr = null; } });
      const open = () => openProject(w);
      card.addEventListener("click", open);
      card.addEventListener("keydown", (e) => { if (e.key === "Enter") open(); });
      card.dataset.tags = tg2(w.tags).join("|");
      box.appendChild(card);
      if (!wasBuilt) io.observe(card);
    });
    // Filter chips made from the tags
    let fb = box.previousElementSibling;
    if (!fb || !fb.classList.contains("filters")) { fb = document.createElement("div"); fb.className = "filters"; box.before(fb); }
    const all = [...new Set(items.flatMap((w) => tg2(w.tags)))];
    fb.textContent = "";
    if (all.length > 1) ["All", ...all].forEach((t, k) => {
      const b = document.createElement("button");
      b.textContent = t; if (!k) b.className = "on";
      b.addEventListener("click", () => {
        fb.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
        box.querySelectorAll(".work").forEach((c) => { c.style.display = !k || c.dataset.tags.split("|").includes(t) ? "" : "none"; });
      });
      fb.appendChild(b);
    });
  });
  // Free images (dropped in the Edit panel and placed anywhere)
  const imgs = S.images || [];
  window.__freeSigOf = () => JSON.stringify((S.images || []).map((i) => [i.id, i.view, i.x, i.y, i.w, i.r, i.src.length, i.src.slice(-20)]));
  if (window.__freeSig !== window.__freeSigOf()) {
    window.__freeSig = window.__freeSigOf();
    $$(".free-layer").forEach((l) => l.remove());
    $$(".view").forEach((v) => {
      const layer = document.createElement("div");
      layer.className = "free-layer";
      imgs.filter((i) => i.view === v.dataset.view).forEach((i) => {
        const d = document.createElement("div");
        d.className = "free-img";
        d.dataset.id = i.id;
        d.style.cssText = `left:${i.x}%;top:${i.y}px;width:${i.w}%;transform:rotate(${i.r || 0}deg)`;
        const im = document.createElement("img");
        im.src = i.src; im.alt = ""; im.draggable = false;
        d.appendChild(im);
        layer.appendChild(d);
      });
      v.prepend(layer);
    });
  }
  document.dispatchEvent(new Event("site-applied"));
  firstRun = false;
}
window.applySite = applySite;
applySite();
$$(".reveal").forEach((el) => { if (!el.classList.contains("in")) io.observe(el); });

// ---------- Nav gets a soft glass look after you scroll ----------
const nav = document.querySelector("nav");
const onScroll = () => nav && nav.classList.toggle("scrolled", window.scrollY > 40);
window.addEventListener("scroll", onScroll, { passive: true });
onScroll();

// ---------- Soft glow follows the mouse ----------
const cursor = document.querySelector(".cursor");
if (cursor) {
  let cx = 0, cy = 0, queued = false;
  window.addEventListener("mousemove", (e) => {
    cx = e.clientX; cy = e.clientY;
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { cursor.style.transform = `translate3d(${cx}px,${cy}px,0)`; queued = false; });
  }, { passive: true });
}

// ---------- Stickers that are out of view stand still (saves work while you scroll) ----------
const stickIO = new IntersectionObserver((entries) => {
  entries.forEach((e) => e.target.classList.toggle("off", !e.isIntersecting));
}, { rootMargin: "100px" });
const watchStickers = () => $$(".st:not([data-w]), .char:not([data-w])").forEach((s) => { s.dataset.w = "1"; stickIO.observe(s); });
watchStickers();
const _apply = window.applySite;
window.applySite = function () { _apply(); watchStickers(); };

// ---------- Cards get a light spot where the mouse is ----------
$$(".role-card").forEach((card) => {
  card.addEventListener("mousemove", (e) => {
    const r = card.getBoundingClientRect();
    card.style.setProperty("--mx", e.clientX - r.left + "px");
    card.style.setProperty("--my", e.clientY - r.top + "px");
  });
});

// =====================================================================
//  STICKER WIPE: stickers fly up from below and cover the screen,
//  the page changes, then the stickers carry on up and reveal the new page.
// =====================================================================
const WIPE_ART = ["star", "fish", "burst", "sketchbook", "cat", "sun", "spiral", "eye", "pencil", "spark", "ball", "clapper", "rig", "squiggle"];
WIPE_ART.forEach((n) => { const im = new Image(); im.src = `art/${n}.svg`; }); // load early

function rng(seed) { // same "random" every time, so both pages draw the same stickers
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildWipe() {
  const W = innerWidth, H = innerHeight;
  const size = Math.max(130, Math.min(W, H) * 0.26);
  const step = size * 0.7;
  const rnd = rng(11);
  const root = document.createElement("div");
  root.className = "wipe";
  const sheet = document.createElement("div");
  sheet.className = "wipe-sheet";
  root.appendChild(sheet);
  const items = [];
  for (let r = 0; r * step < H; r++) {
    for (let c = 0; c * step < W; c++) {
      const img = document.createElement("img");
      img.alt = "";
      img.src = `art/${WIPE_ART[Math.floor(rnd() * WIPE_ART.length)]}.svg`;
      const x = c * step - size * 0.25 + (rnd() - 0.5) * step * 0.5;
      const y = r * step - size * 0.25 + (rnd() - 0.5) * step * 0.5;
      const rot = (rnd() - 0.5) * 50;
      const sc = 0.85 + rnd() * 0.35;
      img.style.cssText = `left:${x}px;top:${y}px;width:${size}px;`;
      root.appendChild(img);
      items.push({ el: img, rot, sc, y: y + size / 2, jitter: rnd(), final: `translateY(0) rotate(${rot}deg) scale(${sc})` });
    }
  }
  return { root, sheet, items, W, H, size };
}

const lowFirst = (it, H, size, spread) => (1 - it.y / (H + size)) * spread + it.jitter * 100; // lower stickers go first

function wipeInClassic() {
  const { root, sheet, items, H, size } = buildWipe();
  document.body.appendChild(root);
  const anims = items.map((it) => it.el.animate(
    [{ transform: `translateY(${H + size * 1.5}px) rotate(${it.rot - 60}deg) scale(0.5)` }, { transform: it.final }],
    { duration: 650, delay: lowFirst(it, H, size, 300), easing: "cubic-bezier(.22,1.2,.36,1)", fill: "both" }
  ));
  anims.push(sheet.animate([{ transform: "translateY(100%)" }, { transform: "translateY(0)" }],
    { duration: 650, delay: 300, easing: "cubic-bezier(.65,0,.35,1)", fill: "both" }));
  return Promise.all(anims.map((a) => a.finished));
}

function wipeOutClassic(oldRoot) {
  const { root, sheet, items, H, size } = buildWipe();
  items.forEach((it) => (it.el.style.transform = it.final));
  document.body.appendChild(root);
  const imgs = Array.from(root.querySelectorAll("img"));
  const ready = Promise.race([
    Promise.all(imgs.map((i) => i.decode().catch(() => {}))),
    new Promise((res) => setTimeout(res, 700)),
  ]);
  return ready.then(() => {
    if (oldRoot) oldRoot.remove(); // same stickers sit exactly underneath, so the swap is invisible
    const anims = items.map((it) => it.el.animate(
      [{ transform: it.final }, { transform: `translateY(${-(H + size * 1.5)}px) rotate(${it.rot + 50}deg) scale(0.6)` }],
      { duration: 750, delay: lowFirst(it, H, size, 320), easing: "cubic-bezier(.4,0,.2,1)", fill: "both" }
    ));
    anims.push(sheet.animate([{ transform: "translateY(0)" }, { transform: "translateY(-100%)" }],
      { duration: 700, delay: 250, easing: "cubic-bezier(.65,0,.35,1)", fill: "both" }));
    return Promise.all(anims.map((a) => a.finished));
  }).then(() => root.remove());
}

// =====================================================================
//  SEAMLESS WIPE (new): the panel lives INSIDE the sticker layer, so they
//  move as one piece. Rows of stickers sit on the panel's top and bottom
//  edges and hide them. Inside, stickers lag a little and pop in.
// =====================================================================
function buildCover() {
  const W = innerWidth, H = innerHeight;
  const size = Math.max(130, Math.min(W, H) * 0.26);
  const step = size * 0.7;
  const top = size * 0.7;          // where the panel starts inside the edge group
  const Hg = H + size * 1.4;       // height of the panel + edge group
  const rnd = rng(23);
  const root = document.createElement("div");
  root.className = "wipe";

  // 1. Panel + two sticker rows on its top edge and two on its bottom edge. They move as one piece
  //    and hide the panel edge.
  const group = document.createElement("div");
  group.className = "wipe-group";
  group.style.height = Hg + "px";
  const panel = document.createElement("div");
  panel.className = "wipe-panel";
  panel.style.cssText = `top:${top}px;height:${Hg - top}px`;
  group.appendChild(panel);
  const edge = [];
  const cols = Math.ceil(W / step) + 1;
  [top - size * 0.05, top + size * 0.28, Hg - size * 0.45, Hg - size * 0.05].forEach((y, ri) => {
    for (let c = 0; c < cols; c++) {
      const x = c * step + (ri % 2) * step * 0.5 - step * 0.25 + (rnd() - 0.5) * step * 0.25;
      const img = document.createElement("img");
      img.alt = ""; img.src = `art/${WIPE_ART[Math.floor(rnd() * WIPE_ART.length)]}.svg`;
      const rot = (rnd() - 0.5) * 44, sc = 0.9 + rnd() * 0.3;
      const yy = y + (rnd() - 0.5) * size * 0.1;
      img.style.cssText = `left:${x - size / 2}px;top:${yy - size / 2}px;width:${size}px;transform:rotate(${rot}deg) scale(${sc})`;
      group.appendChild(img);
      edge.push({ el: img, rot, sc, x });
    }
  });
  root.appendChild(group);

  // 2. Loose stickers in 3 depth layers (back = small and slow, front = big and fast).
  //    They fly on their own, in screen space, so they can run ahead of or behind the panel.
  const LAYERS = [{ m: 0.8, dur: 820 }, { m: 1.0, dur: 700 }, { m: 1.25, dur: 600 }];
  const loose = [];
  for (let y = top + size * 0.8; y < Hg - size * 0.9; y += step) {
    for (let c = 0; c < cols; c++) {
      const layer = Math.floor(rnd() * 3), L = LAYERS[layer];
      const x = c * step + (rnd() - 0.5) * step * 0.4;
      const fy = y + (rnd() - 0.5) * step * 0.4 - top;            // final spot on screen (group sits at -top)
      loose.push({ layer, L, x, fy, rot: (rnd() - 0.5) * 50, sc: 0.9 + rnd() * 0.3, jit: rnd(), src: WIPE_ART[Math.floor(rnd() * WIPE_ART.length)] });
    }
  }
  loose.sort((a, b) => a.layer - b.layer);                          // bigger ones end up in front
  loose.forEach((it) => {
    const s = size * it.L.m;
    const img = document.createElement("img");
    img.alt = ""; img.src = `art/${it.src}.svg`;
    img.style.cssText = `left:${it.x - s / 2}px;top:${it.fy - s / 2}px;width:${s}px;transform:rotate(${it.rot}deg) scale(${it.sc})`;
    root.appendChild(img);
    it.el = img; it.s = s;
  });
  return { root, group, edge, loose, W, H, size, top, Hg };
}

let lastCover = null; // the cover that is on screen, reused for the way out (nothing rebuilt, nothing to flicker)
function wipeInSeamless() {
  const built = buildCover();
  lastCover = built;
  const { root, group, edge, loose, W, H, size, top } = built;
  document.body.appendChild(root);
  const anims = [group.animate([{ transform: `translateY(${H}px)` }, { transform: `translateY(${-top}px)` }],
    { duration: 800, easing: "cubic-bezier(.7,0,.3,1)", fill: "both" })];
  edge.forEach((it) => {
    const end = `rotate(${it.rot}deg) scale(${it.sc})`;
    anims.push(it.el.animate([{ transform: `translateY(${size * 0.2}px) rotate(${it.rot - 9}deg) scale(${it.sc})` }, { transform: end }],
      { duration: 640, delay: (it.x / W) * 160, easing: "cubic-bezier(.2,.9,.3,1)", fill: "both" }));
  });
  loose.forEach((it) => {
    const end = `rotate(${it.rot}deg) scale(${it.sc})`;
    const fromY = H - (it.fy - it.s / 2) + size * (0.2 + it.jit * 0.7);  // start just below the screen
    const delay = (1 - it.fy / H) * 80 + it.jit * 220;
    anims.push(it.el.animate(
      [{ transform: `translateY(${fromY}px) rotate(${it.rot - 70}deg) scale(${it.sc * 0.55})` }, { transform: end }],
      { duration: it.L.dur, delay, easing: "cubic-bezier(.22,1.15,.36,1)", fill: "both" }));
  });
  return Promise.all(anims.map((a) => a.finished));
}

function wipeOutSeamless() {
  const { root, group, edge, loose, H, size, top, Hg } = lastCover || buildCover();
  const run = () => {
    const anims = [group.animate([{ transform: `translateY(${-top}px)` }, { transform: `translateY(${-(Hg + size * 0.7)}px)` }],
      { duration: 820, easing: "cubic-bezier(.7,0,.3,1)", fill: "both" })];
    edge.forEach((it) => {
      anims.push(it.el.animate([{ transform: `rotate(${it.rot}deg) scale(${it.sc})` }, { transform: `rotate(${it.rot + 9}deg) scale(${it.sc})` }],
        { duration: 820, easing: "ease-in", fill: "both" }));
    });
    loose.forEach((it) => {
      const start = `rotate(${it.rot}deg) scale(${it.sc})`;
      const toY = -(it.fy + it.s * 1.2);                                  // fly off the top
      const delay = (it.fy / H) * 90 + it.jit * 240;
      anims.push(it.el.animate(
        [{ transform: start }, { transform: `translateY(${toY}px) rotate(${it.rot + 60}deg) scale(${it.sc * 0.7})` }],
        { duration: it.L.dur, delay, easing: "cubic-bezier(.5,0,.75,0)", fill: "both" }));
    });
    return Promise.all(anims.map((a) => a.finished));
  };
  lastCover = null;
  return run().then(() => root.remove());
}

// Which page-change style? Set "transition" in settings.js: "seamless" (new, default) or "classic" (old)
const wipeMode = () => ((window.SITE || {}).transition === "classic" ? "classic" : "seamless");

// =====================================================================
//  PAGE SWITCH: one document, three views. Stickers cover the screen,
//  the view is swapped behind them, stickers leave. No reload = no flash.
// =====================================================================
const NAV_ACTIVE = (view) => $$(".links a[data-nav]").forEach((a) => a.classList.toggle("active", a.dataset.nav === view));

function showView(view, anchor) {
  currentView = view;
  document.documentElement.setAttribute("data-view", view);
  NAV_ACTIVE(view);
  setMeta();
  const target = anchor && document.getElementById(anchor);
  window.scrollTo({ top: target ? target.getBoundingClientRect().top + scrollY - 70 : 0, behavior: "instant" });
  onScroll();
}

function targetFromHash(h) {
  h = (h || "").replace("#", "").toLowerCase();
  if (h === "animation" || h === "rigging") return { view: h };
  if (h === "about" || h === "contact") return { view: "home", anchor: h };
  return { view: "home" };
}

let busy = false;
function navigate(t) {
  if (t.view === currentView) { // same page: just scroll
    const el = t.anchor && document.getElementById(t.anchor);
    window.scrollTo({ top: el ? el.getBoundingClientRect().top + scrollY - 70 : 0, behavior: reduceMotion ? "instant" : "smooth" });
    return;
  }
  if (busy) return;
  if (reduceMotion) { showView(t.view, t.anchor); return; }
  busy = true;
  const classic = wipeMode() === "classic";
  let swapped = false;
  const swap = () => { if (swapped) return; swapped = true; showView(t.view, t.anchor); };
  const finish = () => { busy = false; $$(".wipe").forEach((w) => w.remove()); };
  const safety = setTimeout(() => { swap(); finish(); }, 3500);
  (classic ? wipeInClassic : wipeInSeamless)()
    .then(() => {
      const cover = document.querySelector(".wipe");
      swap();
      // wait two frames so the new page is painted under the cover before it leaves
      return new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res))).then(() =>
        (classic ? wipeOutClassic : wipeOutSeamless)(cover));
    })
    .then(() => { clearTimeout(safety); finish(); })
    .catch(() => { swap(); clearTimeout(safety); finish(); });
}

function go(hash) {
  const t = targetFromHash(hash);
  const h = location.hash.replace("#", "");
  if (h !== hash.replace("#", "")) {
    try { history.pushState(null, "", hash === "#home" ? location.pathname + location.search : hash); }
    catch (e) { ignoreHash = true; location.hash = hash; }
  }
  navigate(t);
}
let ignoreHash = false;

document.addEventListener("click", (e) => {
  const a = e.target.closest && e.target.closest('a[href^="#"]');
  if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
  const href = a.getAttribute("href");
  if (!/^#(home|animation|rigging|about|contact)$/i.test(href)) return;
  e.preventDefault();
  go(href.toLowerCase());
});

// Back and forward buttons
window.addEventListener("hashchange", () => {
  if (ignoreHash) { ignoreHash = false; return; }
  navigate(targetFromHash(location.hash));
});
window.addEventListener("popstate", () => navigate(targetFromHash(location.hash)));

// First load
NAV_ACTIVE(currentView);
if (location.hash === "#about" || location.hash === "#contact") {
  setTimeout(() => showView("home", location.hash.slice(1)), 0);
}

// Back button from another site (page restored from memory): clear any cover left on screen
window.addEventListener("pageshow", (e) => {
  if (e.persisted) { busy = false; $$(".wipe").forEach((w) => w.remove()); }
});
