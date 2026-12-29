const root = document.documentElement;

/* Hero entrance: start once the font and photograph are ready to paint */

const hero = document.querySelector(".hero");

document.fonts.load("500 1em Manrope").catch(() => {}).then(() => root.classList.add("is-ready"));
hero.querySelector("img").decode().catch(() => {}).then(() => root.classList.add("is-hero-loaded"));

/* Reveal content once as it scrolls into view */

const revealItems = document.querySelectorAll(".reveal");

// Decode photographs first, so that work never lands in the middle of a reveal
async function reveal(item, order) {
  const decoded = [...item.querySelectorAll("img")].map((image) => image.decode().catch(() => {}));
  await Promise.race([Promise.all(decoded), new Promise((done) => setTimeout(done, 1200))]);
  item.style.setProperty("--i", order);
  item.classList.add("is-visible");
}

if ("IntersectionObserver" in window) {
  const observer = new IntersectionObserver((entries) => {
    let order = 0;
    for (const entry of entries) {
      // Also reveal anything already scrolled past, such as after a jump link
      if (!entry.isIntersecting && entry.boundingClientRect.top > 0) continue;
      observer.unobserve(entry.target);
      reveal(entry.target, Math.min(order++, 4));
    }
  }, { rootMargin: "0px 0px -12% 0px" });
  revealItems.forEach((item) => observer.observe(item));

  // Rest the ambient hero movement while it is out of view
  new IntersectionObserver(([entry]) => {
    hero.classList.toggle("is-offscreen", !entry.isIntersecting);
  }).observe(hero);
} else {
  revealItems.forEach((item) => item.classList.add("is-visible"));
}

/* Mobile menu */

const menuToggle = document.querySelector(".menu-toggle");
const nav = document.querySelector("#nav");
const outsideMenu = document.querySelectorAll("main, footer");

function setMenu(open) {
  root.classList.toggle("menu-open", open);
  menuToggle.setAttribute("aria-expanded", String(open));
  menuToggle.textContent = open ? "Close" : "Menu";
  outsideMenu.forEach((element) => { element.inert = open; });
}

menuToggle.addEventListener("click", () => setMenu(!root.classList.contains("menu-open")));
nav.addEventListener("click", (event) => { if (event.target.closest("a")) setMenu(false); });
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && root.classList.contains("menu-open")) {
    setMenu(false);
    menuToggle.focus();
  }
});
matchMedia("(min-width: 821px)").addEventListener("change", () => setMenu(false));

/* Quote form prototype: checks the fields, sends nothing */

const form = document.querySelector("#quote-form");
const done = document.querySelector("#form-done");
const required = [...form.querySelectorAll("[required]")];

form.querySelector("[type=submit]").disabled = false;

function check(field) {
  let message = "";
  if (!field.value.trim()) message = field.dataset.missing;
  else if (!field.validity.valid) message = field.dataset.invalid;
  document.getElementById(`${field.id}-error`).textContent = message;
  if (message) field.setAttribute("aria-invalid", "true");
  else field.removeAttribute("aria-invalid");
  return !message;
}

for (const field of required) {
  // Correct an error as it is fixed, without interrupting the first attempt
  field.addEventListener("input", () => { if (field.hasAttribute("aria-invalid")) check(field); });
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const invalid = required.filter((field) => !check(field));
  if (invalid.length) {
    invalid[0].focus();
    return;
  }
  form.reset();
  form.hidden = true;
  done.hidden = false;
  done.focus();
});

document.querySelector("#form-reset").addEventListener("click", () => {
  done.hidden = true;
  form.hidden = false;
  form.elements.name.focus();
});

/* Choosing a service in the list fills it in on the form */

for (const link of document.querySelectorAll("[data-service]")) {
  link.addEventListener("click", () => {
    done.hidden = true;
    form.hidden = false;
    form.elements.service.value = link.dataset.service;
    check(form.elements.service);
  });
}
