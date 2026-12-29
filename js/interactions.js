/* Controls and demonstrations. Everything here works without the animation libraries. */
(() => {
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  /* Moves values towards a target, and only runs frames while something is moving */
  function follower(start, apply, speed = 9) {
    const now = { ...start }, goal = { ...start };
    let raf = 0, last = 0;
    const step = (t) => {
      const dt = Math.min(0.05, (t - last) / 1000 || 0.016);
      last = t;
      let moving = false;
      for (const k in goal) {
        now[k] += (goal[k] - now[k]) * (1 - Math.exp(-speed * dt));
        if (Math.abs(goal[k] - now[k]) < 0.02) now[k] = goal[k]; else moving = true;
      }
      apply(now);
      raf = moving ? requestAnimationFrame(step) : 0;
    };
    return {
      goal, now,
      to(values, instant = false) {
        Object.assign(goal, values);
        if (instant || calm.matches) { Object.assign(now, goal); apply(now); return; }
        if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); }
      }
    };
  }

  /* ---------- Menu ---------- */
  const header = $(".header");
  const toggle = $(".menu-toggle");
  const nav = $(".nav");
  const small = matchMedia("(max-width: 900px)");
  $$("a", nav).forEach((a, i) => a.style.setProperty("--i", i));

  function setMenu(open, refocus = true) {
    header.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", open);
    toggle.firstElementChild.textContent = open ? "Close" : "Menu";
    document.body.style.overflow = open ? "hidden" : "";
    $$("main, .footer, .skip").forEach((el) => { el.inert = open; });
    if (!open && refocus) toggle.focus({ preventScroll: true });
  }
  toggle.addEventListener("click", () => setMenu(toggle.getAttribute("aria-expanded") !== "true"));
  nav.addEventListener("click", (e) => { if (e.target.closest("a") && header.classList.contains("is-open")) setMenu(false, false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && header.classList.contains("is-open")) setMenu(false); });
  small.addEventListener("change", () => { if (header.classList.contains("is-open")) setMenu(false, false); });

  /* ---------- Installation: build the roof in stages ---------- */
  const install = $(".install-view");
  const stages = $$('input[name="stage"]');
  let playing = 0;
  const setStage = (n) => {
    install.dataset.stage = n;
    stages[n - 1].checked = true;
    $$("img", install).forEach((img, i) => { img.setAttribute("aria-hidden", i !== n - 1); });
  };
  stages.forEach((input) => input.addEventListener("change", () => { clearInterval(playing); setStage(+input.value); }));
  setStage(4);

  // Builds itself once on arrival, unless the visitor has already taken over
  if (!calm.matches && "IntersectionObserver" in window) {
    let touched = false;
    $(".steps").addEventListener("pointerdown", () => { touched = true; });
    $(".steps").addEventListener("keydown", () => { touched = true; });
    new IntersectionObserver(([entry], io) => {
      if (!entry.isIntersecting) return;
      io.disconnect();
      if (touched) return;
      const [first, ...rest] = $$("img", install);
      Promise.allSettled([first, ...rest].map((img) => img.decode())).then(() => {
        if (touched) return;
        let n = 1;
        setStage(1);
        playing = setInterval(() => { if (touched || n >= 4) return clearInterval(playing); setStage(++n); }, 1150);
      });
    }, { threshold: 0.45 }).observe(install);
  }

  /* ---------- Repair: replace the damaged shingles ---------- */
  const repair = $(".repair-view");
  const status = $(".repair-status");
  const damaged = [[1, 2], [3, 5], [4, 1]];

  function buildRepair() {
    const W = 74, H = 50, top = 24, left = -26;
    let tiles = "", gaps = "", leaks = "";
    let s = 5;
    const random = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const shape = (x, y) => `M${x + 1.5} ${y}h${W - 3}v${H + 5}l-6 3h${-(W - 15)}l-6 -3z`;
    for (let r = 6; r >= 0; r--) {
      for (let c = -1; c < 9; c++) {
        const x = left + c * W + (r % 2 ? W / 2 : 0), y = top + r * H;
        const broken = damaged.findIndex(([a, b]) => a === r && b === c);
        const tone = ["", " alt", " pale"][Math.floor(random() * 3)];
        if (broken < 0) tiles += `<path class="shingle${tone}" d="${shape(x, y)}"/>`;
        else {
          const cx = x + W / 2;
          gaps += `<g class="spot" data-spot="${broken}"><path class="gap" d="${shape(x, y)}"/><path class="patch" d="${shape(x, y)}"/></g>`;
          leaks += `<g class="leak" data-leak="${broken}" style="--d:${broken * -0.55}s;--fall:118px"><path class="drop" d="M${cx} 402q-7 11 0 16 7-5 0-16z"/><ellipse class="puddle" cx="${cx}" cy="536" rx="30" ry="6"/></g>`;
        }
      }
    }
    repair.innerHTML =
      `<svg viewBox="0 0 560 560" aria-hidden="true"><defs><clipPath id="slope"><path d="M46 24h468l46 356H0z"/></clipPath></defs>
        <g clip-path="url(#slope)">${tiles}${gaps}</g>
        <path fill="#a7a4ff" d="M0 380h560v14H0zM40 14h480v12H40z"/><path fill="none" stroke="#4d5fa3" stroke-width="2" d="M0 536h560"/>${leaks}</svg>` +
      damaged.map(([r, c], i) => {
        const x = left + c * W + (r % 2 ? W / 2 : 0) + W / 2, y = top + r * H + H / 2;
        return `<button class="repair-pin" type="button" data-pin="${i}" style="left:${(x / 560) * 100}%;top:${(y / 560) * 100}%" aria-label="Replace damaged shingle ${i + 1} of ${damaged.length}"></button>`;
      }).join("");
  }
  const showStatus = () => {
    const left = $$(".repair-pin:not([hidden])", repair).length;
    status.textContent = left ? `${left} ${left === 1 ? "leak" : "leaks"} to fix. Select a hole.` : "Dry again.";
    if (!left) {
      const again = Object.assign(document.createElement("button"), { type: "button", textContent: "Start over" });
      again.addEventListener("click", () => { resetRepair(); $(".repair-pin", repair).focus({ preventScroll: true }); });
      status.append(" ", again);
    }
  };
  function resetRepair() {
    $$(".spot", repair).forEach((g) => g.classList.remove("is-fixed"));
    $$(".leak", repair).forEach((g) => g.classList.remove("is-dry"));
    $$(".repair-pin", repair).forEach((b) => { b.hidden = false; });
    showStatus();
  }
  buildRepair();
  showStatus();
  repair.addEventListener("click", (e) => {
    const pin = e.target.closest(".repair-pin");
    if (!pin) return;
    const keyboard = pin.matches(":focus-visible");
    $(`[data-spot="${pin.dataset.pin}"]`, repair).classList.add("is-fixed");
    $(`[data-leak="${pin.dataset.pin}"]`, repair).classList.add("is-dry");
    pin.hidden = true;
    showStatus();
    if (keyboard) ($(".repair-pin:not([hidden])", repair) || $("button", status)).focus({ preventScroll: true });
  });
  // Drips only run while they can be seen
  if ("IntersectionObserver" in window) new IntersectionObserver(([e]) => repair.classList.toggle("is-live", e.isIntersecting)).observe(repair);

  /* ---------- Inspection: move the lens ---------- */
  const view = $(".inspect-view");
  const lens = $(".lens");
  const checks = $$(".checks button");
  const lensMove = follower({ x: 64, y: 42 }, ({ x, y }) => {
    view.style.setProperty("--x", x.toFixed(2));
    view.style.setProperty("--y", y.toFixed(2));
  }, 10);
  const press = (button) => checks.forEach((b) => b.setAttribute("aria-pressed", b === button));
  const lensTo = (e) => {
    const r = view.getBoundingClientRect();
    lensMove.to({ x: clamp(((e.clientX - r.left) / r.width) * 100, 0, 100), y: clamp(((e.clientY - r.top) / r.height) * 100, 0, 100) });
    press(null);
  };
  press(null);
  view.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse" || lens.hasPointerCapture?.(e.pointerId)) lensTo(e); });
  view.addEventListener("pointerdown", (e) => {
    lensTo(e);
    if (e.pointerType !== "mouse" && e.target.closest(".lens")) lens.setPointerCapture(e.pointerId);
  });
  lens.addEventListener("keydown", (e) => {
    const move = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, -7], ArrowDown: [0, 7] }[e.key];
    if (!move) return;
    e.preventDefault();
    press(null);
    lensMove.to({ x: clamp(lensMove.goal.x + move[0], 5, 95), y: clamp(lensMove.goal.y + move[1], 5, 95) });
  });
  checks.forEach((b) => b.addEventListener("click", () => { press(b); lensMove.to({ x: +b.dataset.x, y: +b.dataset.y }); }));

  /* ---------- Before and after ---------- */
  const compare = $(".compare-frame");
  const range = $("input", compare);
  const split = follower({ p: 50 }, ({ p }) => compare.style.setProperty("--p", p.toFixed(2)), 14);
  let dragging = false, begin = null;
  const describe = (v) => (v <= 2 ? "All after" : v >= 98 ? "All before" : `${v}% before, ${100 - v}% after`);
  function setSplit(v, instant) {
    v = clamp(v, 0, 100);
    range.value = Math.round(v);
    range.setAttribute("aria-valuetext", describe(Math.round(v)));
    // Travels a little past the edges so the slanted divider clears the picture
    split.to({ p: v < 2 ? -8 : v > 98 ? 108 : v }, instant);
  }
  const splitAt = (e) => { const r = compare.getBoundingClientRect(); const y = (e.clientY - r.top) / r.height; setSplit(((e.clientX - r.left) / r.width) * 100 + (y - 0.5) * 14); };
  compare.addEventListener("pointerdown", (e) => {
    if (e.button) return;
    begin = [e.clientX, e.clientY];
    dragging = e.pointerType === "mouse";
    if (dragging) { compare.setPointerCapture(e.pointerId); compare.classList.add("is-dragging"); splitAt(e); e.preventDefault(); range.focus({ preventScroll: true, focusVisible: false }); }
    compare.dispatchEvent(new Event("taken"));
  });
  compare.addEventListener("pointermove", (e) => {
    if (!begin) return;
    // On touch, wait for a sideways move so vertical swipes still scroll the page
    if (!dragging && Math.abs(e.clientX - begin[0]) > 6) { dragging = true; compare.setPointerCapture(e.pointerId); compare.classList.add("is-dragging"); }
    if (dragging) splitAt(e);
  });
  const drop = (e) => { if (begin && !dragging && e.type === "pointerup") splitAt(e); begin = null; dragging = false; compare.classList.remove("is-dragging"); };
  compare.addEventListener("pointerup", drop);
  compare.addEventListener("pointercancel", drop);
  range.addEventListener("input", () => { compare.dispatchEvent(new Event("taken")); setSplit(+range.value); });
  setSplit(50, true);

  /* ---------- Materials ---------- */
  const pictures = $$(".materials-view img");
  const notes = $$(".material-notes p");
  function setMaterial(name) {
    pictures.forEach((img) => {
      const on = img.dataset.material === name;
      if (img.classList.contains("is-on") && !on) { pictures.forEach((i) => i.classList.remove("was-on")); img.classList.add("was-on"); }
      img.classList.toggle("is-on", on);
      if (on) img.classList.remove("was-on");
      img.setAttribute("aria-hidden", !on);
    });
    notes.forEach((p) => p.classList.toggle("is-on", p.dataset.material === name));
  }
  $$('input[name="material"]').forEach((i) => i.addEventListener("change", () => setMaterial(i.value)));
  setMaterial("metal");

  /* ---------- Explore: separate the layers, turn the roof ---------- */
  const partText = {
    ridge: "Covers the joint where the two slopes meet, the highest and most exposed line on the roof.",
    metal: "Panels run unbroken from ridge to gutter. Their raised seams sit above the water.",
    battens: "The gap behind the metal lets warm, damp air escape instead of settling on the timber.",
    membrane: "Lapped like the shingles on a roof, so each strip drains onto the one below it.",
    gutter: "Collects everything the roof sheds and moves it away from the walls.",
    frame: "Pairs of rafters meet at the ridge beam and pass the weight of the roof to the walls."
  };
  const separate = $("#separate");
  const parts = $$(".parts button");
  const note = $(".part-note");
  const spots = $(".hotspots");
  let stage = null;

  function choosePart(name) {
    parts.forEach((b) => b.setAttribute("aria-pressed", b.dataset.part === name));
    $$(".hotspot", spots).forEach((b) => b.classList.toggle("is-on", b.dataset.part === name));
    note.textContent = partText[name];
    // Open the roof enough to show the part, if it is closed
    if (stage && +separate.value < 30 && name !== "ridge" && name !== "metal") { separate.value = 55; setOpen(); }
  }
  function setOpen() {
    separate.style.setProperty("--fill", `${separate.value}%`);
    separate.setAttribute("aria-valuetext", +separate.value === 0 ? "Assembled" : `${separate.value}% separated`);
    if (stage) { stage.user.open = separate.value / 100; if (calm.matches) stage.settle(); }
  }
  separate.addEventListener("input", setOpen);
  parts.forEach((b) => b.addEventListener("click", () => choosePart(b.dataset.part)));
  setOpen();

  document.addEventListener("stage:ready", ({ detail }) => {
    stage = detail.stage;
    const { canvas } = detail;
    const root = document.documentElement;
    parts.forEach(({ dataset, textContent }) => {
      const dot = document.createElement("button");
      dot.type = "button";
      dot.tabIndex = -1;
      dot.className = "hotspot";
      dot.dataset.part = dataset.part;
      dot.innerHTML = `<b>${textContent}</b>`;
      dot.addEventListener("click", () => choosePart(dataset.part));
      spots.append(dot);
    });
    choosePart("ridge");
    setOpen();
    stage.onFrame(() => {
      if (!root.classList.contains("can-turn")) return;
      for (const dot of spots.children) {
        const { x, y } = stage.locate(dot.dataset.part);
        dot.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      }
    });

    const surface = canvas.parentElement;
    let from = null, turning = false, lastX = 0, lastT = 0, speed = 0;
    surface.addEventListener("pointerdown", (e) => {
      if (!root.classList.contains("can-turn")) return;
      from = e.clientX; lastX = e.clientX; lastT = e.timeStamp; speed = 0;
    });
    surface.addEventListener("pointermove", (e) => {
      if (from === null) return;
      // A small threshold, so a press on a hotspot is still a press
      if (!turning) {
        if (Math.abs(e.clientX - from) < 5) return;
        turning = stage.user.dragging = true;
        surface.setPointerCapture(e.pointerId);
      }
      const move = (e.clientX - lastX) * 0.0075;
      stage.user.turn += move;
      speed = move / Math.max(0.008, (e.timeStamp - lastT) / 1000);
      lastX = e.clientX; lastT = e.timeStamp;
      if (calm.matches) stage.settle();
    });
    const release = () => { from = null; if (!turning) return; turning = stage.user.dragging = false; if (!calm.matches) stage.spin(clamp(speed, -5, 5)); };
    surface.addEventListener("pointerup", release);
    surface.addEventListener("pointercancel", release);
  });

  /* ---------- Quote form ---------- */
  const form = $("#quote-form");
  const done = $("#form-done");
  const house = $(".quote-house");
  const rules = {
    service: () => (form.elements.service.value ? "" : "Choose what you need, or select Not sure yet."),
    name: () => (form.elements.name.value.trim() ? "" : "Enter your name."),
    email: () => {
      const value = form.elements.email.value.trim();
      if (!value) return "Enter your email address.";
      return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value) ? "" : "Enter an email address like name@example.com.";
    }
  };
  const first = (key) => (key === "service" ? form.elements.service[0] : form.elements[key]);
  function check(key) {
    const message = rules[key]();
    const error = $(`#${key}-error`);
    error.textContent = message;
    error.hidden = !message;
    if (key === "service") $$('input[name="service"]', form).forEach((i) => (message ? i.setAttribute("aria-invalid", "true") : i.removeAttribute("aria-invalid")));
    else message ? first(key).setAttribute("aria-invalid", "true") : first(key).removeAttribute("aria-invalid");
    return !message;
  }
  // The roofline draws itself as the form is completed
  const progress = () => house.style.setProperty("--ready", Object.values(rules).filter((r) => !r()).length / 3);

  form.addEventListener("input", (e) => {
    progress();
    const key = e.target.name;
    if (rules[key] && !$(`#${key}-error`).hidden) check(key);
  });
  form.addEventListener("focusout", (e) => { const key = e.target.name; if (rules[key] && key !== "service" && e.target.value) check(key); });
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const failed = Object.keys(rules).filter((key) => !check(key));
    if (failed.length) return first(failed[0]).focus();
    form.hidden = true;
    done.hidden = false;
    done.focus({ preventScroll: true });
    done.scrollIntoView({ block: "nearest" });
  });
  $("#form-again").addEventListener("click", () => {
    form.reset();
    progress();
    done.hidden = true;
    form.hidden = false;
    first("service").focus();
  });
  $$("[data-service]").forEach((a) => a.addEventListener("click", () => {
    form.elements.service.value = a.dataset.service;
    if (!done.hidden) { done.hidden = true; form.hidden = false; }
    check("service");
    progress();
  }));
  $('[type="submit"]', form).disabled = false;
  progress();
})();
