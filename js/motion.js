/* Choreography: GSAP timelines, scroll-linked scenes and the 3D stage. */
(() => {
  const root = document.documentElement;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const journey = $(".journey");
  const canvas = $(".stage-canvas");
  const header = $(".header");
  const { gsap, ScrollTrigger, SplitText } = window;
  // Matches the layouts in style.css where text sits below the roof instead of beside it
  const isStacked = () => innerWidth <= 900 && !(innerHeight <= 560 && innerWidth >= 600);
  const release = () => root.classList.remove("is-waiting");

  /* ---------- Header: tone, hide on the way down, current section ---------- */
  const toned = $$("section[data-tone], footer[data-tone]");
  const links = $$(".nav li a");
  let lastY = scrollY, queued = false;
  let tones = [];
  const measure = () => {
    tones = toned.map((el) => {
      const r = el.getBoundingClientRect();
      return { el, top: r.top + scrollY, bottom: r.bottom + scrollY };
    });
  };
  function readScroll() {
    queued = false;
    const y = scrollY;
    const line = y + 38;
    let current = tones[0];
    for (const t of tones) if (line >= t.top) current = t;
    if (current) {
      let tone = current.el.dataset.tone;
      // The canvas darkens a little after the story begins
      if (current.el.id === "anatomy" && y < innerHeight * 0.55) tone = "light";
      if (current.el.classList.contains("hero") && y > innerHeight * 0.45) tone = "dark";
      header.dataset.tone = tone;
      const id = current.el.id;
      links.forEach((a) => (a.hash === `#${id}` ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current")));
    }
    header.classList.toggle("is-solid", y > innerHeight * 0.8 && !insideStage(y));
    if (Math.abs(y - lastY) > 6) { header.classList.toggle("is-hidden", y > lastY && y > 160); lastY = y; }
  }
  const insideStage = (y) => y < journey.offsetHeight - innerHeight;
  addEventListener("scroll", () => { if (!queued) { queued = true; requestAnimationFrame(readScroll); } }, { passive: true });
  addEventListener("resize", () => { measure(); readScroll(); });
  addEventListener("load", () => { measure(); readScroll(); });
  measure();
  readScroll();

  /* ---------- 3D stage ---------- */
  let stage = null, story = null;

  const fallback = () => {
    root.classList.add("no-stage");
    if (!$(".stage-poster")) {
      const img = Object.assign(new Image(), { src: `assets/images/roof-poster${innerWidth / innerHeight < 0.9 ? "-tall" : ""}.webp`, alt: "", className: "stage-poster" });
      $(".stage").append(img);
    }
    measure();
    window.ScrollTrigger?.refresh();
  };

  function buildStory() {
    if (!stage || !gsap) return;
    const S = stage.state;
    const portrait = isStacked();
    story?.scrollTrigger?.kill();
    story?.kill();
    const hero = portrait ? { x: 0.05, y: -0.2, zoom: 0.94 } : { x: 0.272, y: -0.075, zoom: 1 };
    const side = portrait ? { x: 0, y: 0.17, zoom: 1.02 } : { x: 0.21, y: 0, zoom: 0.98 };
    // In the explorer, centre the roof in whatever space the panel leaves
    const room = portrait ? 1 - ($(".explore-panel").offsetHeight + 22) / innerHeight : 1;
    const last = portrait ? { y: 0.5 - room * 0.53, zoom: side.zoom * 1.16 * Math.max(1, 0.52 / room) } : { zoom: side.zoom * 1.16 };
    Object.assign(S, { y0: 0, y1: 0, y2: 0, y3: 0, y4: 0, y5: 0, open: 0.16, turn: -0.62, tilt: 0.42, night: 0, sheets: 1, lines: 0.45, reach: 1, ...hero });

    // One unit of timeline is one screen of scrolling
    const vh = innerHeight;
    const top = (sel) => ($(sel).getBoundingClientRect().top - journey.getBoundingClientRect().top) / vh;
    const [frame, deck, membrane, battens, metal, explore] = ["#layer-frame", "#layer-deck", "#layer-membrane", "#layer-battens", "#layer-metal", "#explore"].map(top);
    const end = journey.offsetHeight / vh - 1;

    const tl = gsap.timeline({ defaults: { ease: "power2.inOut" } });
    // The roof lifts apart and the page turns to night
    tl.to(S, { open: 1, duration: 0.5, ease: "power1.inOut" }, 0.02)
      .to(S, { night: 1, duration: 0.5, ease: "none" }, 0.18)
      .to(S, { sheets: 0, duration: 0.35, ease: "none" }, 0.05)
      .to(S, { ...side, zoom: side.zoom * 1.22, turn: -0.42, duration: 0.55 }, 0.02)
      .to(S, { reach: 0.4, duration: 0.4 }, 0.2);
    // Everything above the frame flies clear
    [5, 4, 3, 2, 1].forEach((n, i) => tl.to(S, { ["y" + n]: 13 + n, duration: 0.36, ease: "power2.in" }, 0.52 + i * 0.035));
    tl.to(S, { open: 0, zoom: side.zoom, turn: -0.3, tilt: 0.46, duration: 0.45 }, frame - 0.42);
    // Each layer lands as its chapter arrives
    const land = (keys, t) => keys.forEach((k, i) => tl.to(S, { [k]: 0, duration: 0.55, ease: "power3.out" }, t - 0.62 + i * 0.16));
    land(["y1"], deck);
    tl.to(S, { turn: -0.12, tilt: 0.5, duration: 0.8 }, deck - 0.7);
    land(["y2"], membrane);
    tl.to(S, { turn: 0.34, tilt: 0.4, duration: 0.8 }, membrane - 0.7);
    land(["y3"], battens);
    tl.to(S, { turn: 0.56, tilt: 0.36, zoom: side.zoom * 0.9, duration: 0.8 }, battens - 0.7);
    land(["y4", "y5"], metal);
    tl.to(S, { turn: -0.5, tilt: 0.42, zoom: side.zoom, duration: 0.85 }, metal - 0.75);
    tl.to(S, { open: 0.45, ...last, lines: 0.3, turn: -0.62, duration: 0.6 }, explore - 0.62);
    tl.to({}, { duration: 0.001 }, end - 0.001);

    const sync = (self) => {
      const time = self.progress * end;
      const free = time > explore - 0.12 && time < end + 0.5;
      root.classList.toggle("can-turn", free);
      stage.user.active = free;
      if (calm.matches) {
        // No tweening: show each chapter's finished state
        const stops = [0, frame, deck, membrane, battens, metal, explore];
        tl.time(stops.reduce((a, b) => (Math.abs(b - time) < Math.abs(a - time) ? b : a)));
        stage.settle();
      }
    };
    if (calm.matches) {
      tl.pause(0);
      const st = ScrollTrigger.create({ trigger: journey, start: "top top", end: "bottom bottom", onUpdate: sync, onRefresh: sync });
      story = Object.assign(tl, {});
      story.kill = ((kill) => () => { st.kill(); kill.call(tl); })(tl.kill);
    } else {
      ScrollTrigger.create({ animation: tl, trigger: journey, start: "top top", end: "bottom bottom", scrub: 0.7, onUpdate: sync, onRefresh: sync });
      story = tl;
    }
  }

  function startStage() {
    try {
      stage = window.SummitStage.create(canvas, { still: calm.matches });
    } catch (error) {
      return fallback();
    }
    window.summitStage = stage;
    buildStory();
    ScrollTrigger?.refresh();
    if (calm.matches) stage.settle();
    else {
      // The layers settle into place on arrival, bottom first
      if (scrollY < innerHeight * 0.2) {
        const lift = stage.entry;
        lift.forEach((_, i) => { lift[i] = 2.6 + i * 1.5; });
        gsap.to(lift, { endArray: [0, 0, 0, 0, 0, 0], duration: 1.9, ease: "expo.out", delay: 0.1 });
        gsap.from(stage.extra, { turn: -0.55, duration: 2.4, ease: "power3.out" });
      }
      new IntersectionObserver(([e]) => { visible = e.isIntersecting; run(); }, { rootMargin: "60px" }).observe(journey);
      document.addEventListener("visibilitychange", run);
      if (matchMedia("(hover: hover) and (pointer: fine)").matches) {
        addEventListener("pointermove", (e) => stage.point((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2), { passive: true });
        document.addEventListener("mouseleave", () => stage.point(0, 0));
      }
    }
    canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); stage.stop(); fallback(); });
    root.classList.add("has-stage");
    document.dispatchEvent(new CustomEvent("stage:ready", { detail: { stage, canvas } }));

    let w = innerWidth, h = innerHeight, timer = 0;
    addEventListener("resize", () => {
      // Phone browsers resize when the address bar hides; only follow real changes
      if (innerWidth === w && Math.abs(innerHeight - h) < 120) return;
      w = innerWidth; h = innerHeight;
      stage.resize();
      if (calm.matches) stage.settle();
      clearTimeout(timer);
      timer = setTimeout(() => { buildStory(); ScrollTrigger.refresh(); }, 180);
    });
  }
  let visible = true;
  const run = () => (visible && !document.hidden ? stage.start() : stage.stop());

  const load = (src) => new Promise((ok, no) => {
    const s = Object.assign(document.createElement("script"), { src, onload: ok, onerror: no });
    document.head.append(s);
  });
  function loadStage() {
    if (!gsap || !window.WebGL2RenderingContext) return fallback();
    load("assets/vendor/three.custom.min.js").then(() => load("js/stage.js")).then(startStage).catch(fallback);
  }

  if (!gsap || !ScrollTrigger) { release(); fallback(); return; }
  gsap.registerPlugin(ScrollTrigger, SplitText);
  gsap.config({ nullTargetWarn: false });
  ScrollTrigger.config({ ignoreMobileResize: true });
  document.readyState === "complete" ? loadStage() : addEventListener("load", loadStage);

  /* ---------- Page motion ---------- */
  if (calm.matches) { release(); drawing(1); return; }

  const glide = "expo.out";

  document.fonts.load("600 80px Manrope").catch(() => {}).then(() => {
    release();

    // Hero: lines rise from behind a mask, the rest follows
    const h1 = SplitText.create(".hero h1", { type: "lines", mask: "lines", linesClass: "line" });
    gsap.timeline({ defaults: { ease: glide }, onComplete: () => h1.revert() })
      .from(h1.lines, { yPercent: 112, rotate: 2.5, transformOrigin: "0 100%", duration: 1.25, stagger: 0.12 }, 0.05)
      .from(".hero-lede", { y: 26, autoAlpha: 0, duration: 1 }, 0.5)
      .from(".hero-actions > *", { y: 26, autoAlpha: 0, duration: 1, stagger: 0.1, clearProps: "all" }, 0.62)
      .from(".logo, .nav li, .nav > .button, .menu-toggle", { y: -18, autoAlpha: 0, duration: 0.8, stagger: 0.045, clearProps: "all" }, 0.35)
      .from(".hero-note span", { autoAlpha: 0, duration: 0.9 }, 0.9);

    // The headline leaves upwards a little faster than the page
    gsap.to(".hero-copy", { yPercent: -22, autoAlpha: 0, ease: "none", scrollTrigger: { trigger: ".hero", start: "18% top", end: "72% top", scrub: true } });
    gsap.to(".hero-note", { autoAlpha: 0, ease: "none", scrollTrigger: { trigger: ".hero", start: "4% top", end: "22% top", scrub: true } });

    // Section titles, line by line
    $$(".title, .materials-title").forEach((el) => {
      SplitText.create(el, {
        type: "lines", mask: "lines", autoSplit: true,
        onSplit: (self) => gsap.from(self.lines, {
          yPercent: 115, rotate: 2, transformOrigin: "0 100%", duration: 1.15, stagger: 0.09, ease: glide,
          scrollTrigger: { trigger: el, start: "top 86%", once: true }
        })
      });
    });
    ScrollTrigger.refresh();
    measure();
    readScroll();
  });

  // Chapters come and go with the scroll
  const portrait = isStacked();
  $$(".chapter-text").forEach((el) => {
    const parts = [...el.children];
    gsap.fromTo(parts, { y: 70, autoAlpha: 0 }, { y: 0, autoAlpha: 1, stagger: 0.18, ease: "power2.out", scrollTrigger: { trigger: el, start: portrait ? "top 98%" : "top 92%", end: portrait ? "top 72%" : "top 52%", scrub: 0.4 } });
    gsap.to(el, { autoAlpha: 0, y: -40, ease: "power1.in", scrollTrigger: { trigger: el, start: portrait ? "top 54%" : "bottom 40%", end: portrait ? "top 40%" : "bottom 14%", scrub: 0.3 } });
  });
  gsap.from(".explore-panel > *", { x: -50, autoAlpha: 0, duration: 0.9, stagger: 0.06, ease: "power3.out", clearProps: "all", scrollTrigger: { trigger: ".explore", start: "top 45%", once: true } });

  // Bento tiles open along the roof angle, each from its own side
  const shut = { left: "polygon(0% 0%, 0% 0%, -30% 100%, -30% 100%)", right: "polygon(130% 0%, 130% 0%, 100% 100%, 100% 100%)", up: "polygon(0% 100%, 100% 118%, 100% 118%, 0% 100%)" };
  const open = { left: "polygon(0% 0%, 130% 0%, 100% 100%, -30% 100%)", right: "polygon(-30% 0%, 130% 0%, 100% 100%, -60% 100%)", up: "polygon(0% 0%, 100% 0%, 100% 118%, 0% 100%)" };
  const unveil = (el, side, start = "top 80%") =>
    gsap.fromTo(el, { clipPath: shut[side] }, { clipPath: open[side], duration: 1.35, ease: "power4.inOut", clearProps: "clipPath", scrollTrigger: { trigger: el, start, once: true } });
  unveil(".install", "left");
  unveil(".repair", "right");
  unveil(".inspect", "left");
  gsap.from(".inspect-text > *, .checks li", { x: 40, autoAlpha: 0, duration: 0.9, stagger: 0.05, delay: 0.55, ease: "power3.out", clearProps: "all", scrollTrigger: { trigger: ".inspect", start: "top 72%", once: true } });

  gsap.matchMedia().add("(min-width: 901px)", () => {
    gsap.fromTo(".repair", { y: 70 }, { y: -40, ease: "none", scrollTrigger: { trigger: ".bento", start: "top bottom", end: "bottom top", scrub: 0.6 } });
    gsap.fromTo(".concept-gables", { y: 120 }, { y: -90, ease: "none", scrollTrigger: { trigger: ".concept-gables", start: "top bottom", end: "bottom top", scrub: 0.6 } });
    gsap.fromTo(".about-text", { y: 60 }, { y: -30, ease: "none", scrollTrigger: { trigger: ".about", start: "top bottom", end: "bottom top", scrub: 0.6 } });
  });

  // The comparison shows it can move, then hands over
  const range = $(".compare input");
  const frame = $(".compare-frame");
  const hint = { v: 96 };
  const demo = gsap.timeline({ paused: true });
  const nudge = () => { frame.style.setProperty("--p", hint.v); };
  demo.to(hint, { v: 26, duration: 1.5, ease: "power3.inOut", onUpdate: nudge }).to(hint, { v: 50, duration: 1.1, ease: "back.out(1.3)", onUpdate: nudge });
  frame.style.setProperty("--p", 96);
  const showing = ScrollTrigger.create({ trigger: frame, start: "top 62%", once: true, onEnter: () => demo.play() });
  frame.addEventListener("taken", () => { demo.kill(); showing.kill(); }, { once: true });
  range.addEventListener("focus", () => { if (demo.progress() < 1) { demo.kill(); showing.kill(); frame.style.setProperty("--p", range.value); } });

  // Materials: the names slide in from alternate sides, the picture drifts
  gsap.from(".swatches label", { xPercent: (i) => (i % 2 ? 30 : -30), autoAlpha: 0, duration: 1.2, stagger: 0.08, ease: glide, clearProps: "all", scrollTrigger: { trigger: ".swatches", start: "top 88%", once: true } });
  gsap.fromTo(".materials-view", { yPercent: 9 }, { yPercent: 0, ease: "none", scrollTrigger: { trigger: ".materials", start: "top bottom", end: "top top", scrub: true } });

  // Concepts: angled reveals, slow drift inside each frame, and the roof profile drawn in
  $$(".concept").forEach((el, i) => {
    unveil($(".frame", el), ["left", "right", "up"][i]);
    gsap.fromTo($("img", el), { yPercent: -4, scale: 1.1 }, { yPercent: 4, scale: 1.1, ease: "none", scrollTrigger: { trigger: el, start: "top bottom", end: "bottom top", scrub: true } });
    const tl = gsap.timeline({ scrollTrigger: { trigger: $("figcaption", el), start: "top 90%", once: true } });
    tl.fromTo($(".profile path", el), { strokeDasharray: 1, strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 1.5, ease: "power2.inOut" })
      .from($$("figcaption > :not(svg)", el), { y: 22, autoAlpha: 0, duration: 0.7, stagger: 0.08, ease: "power3.out" }, 0.25);
  });

  gsap.from(".quote-panel", { y: 90, duration: 1.2, ease: glide, clearProps: "all", scrollTrigger: { trigger: ".quote", start: "top 65%", once: true } });
  gsap.from(".wordmark span", { yPercent: 85, ease: "none", scrollTrigger: { trigger: ".footer", start: "top 80%", end: "bottom bottom", scrub: 0.5 } });

  /* ---------- About: a line drawing becomes the house ---------- */
  function drawing(fixed) {
    const box = $(".about-visual");
    const c = $("canvas", box);
    const data = window.SUMMIT_DRAWING;
    if (!data || fixed) { box.style.setProperty("--built", "100%"); return; }
    const ctx = c.getContext("2d");
    const { width: W, height: H, lines } = data;
    const total = lines.length / 4;
    let scale = 1, last = -1;
    const size = () => {
      const r = box.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2);
      c.width = r.width * d; c.height = r.height * d; scale = c.width / W; last = -1;
    };
    const paint = (p) => {
      const t = Math.min(1, p / 0.62);
      const built = Math.max(0, (p - 0.56) / 0.44);
      if (Math.abs(p - last) < 0.0005) return;
      last = p;
      box.style.setProperty("--built", `${(built * 100).toFixed(2)}%`);
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.strokeStyle = "#4a42e0";
      ctx.globalAlpha = 1 - Math.max(0, (built - 0.55) / 0.45);
      ctx.lineWidth = Math.max(1.4, 1.1 / scale);
      ctx.beginPath();
      for (let i = 0; i < total; i++) {
        const k = i * 4;
        const q = Math.min(1, Math.max(0, (t * 1.25 - i / total) / 0.25));
        if (!q) break;
        ctx.moveTo(lines[k], lines[k + 1]);
        ctx.lineTo(lines[k] + (lines[k + 2] - lines[k]) * q, lines[k + 1] + (lines[k + 3] - lines[k + 1]) * q);
      }
      ctx.stroke();
    };
    size();
    paint(0);
    const state = { p: 0 };
    gsap.to(state, { p: 1, ease: "none", onUpdate: () => paint(state.p), scrollTrigger: { trigger: box, start: "top 82%", end: innerWidth > 900 ? "center 42%" : "center 38%", scrub: 0.5, onRefresh: () => { size(); paint(state.p); } } });
  }
  load("js/drawing.js").then(() => drawing()).catch(() => drawing(1));
})();
