<<<<<<< HEAD
import { DEMO } from "./data.js";
import { TEXT } from "./i18n.js";
<<<<<<< HEAD
=======
import { createStatCard } from "./components/stat-card.js";
>>>>>>> feature/david

=======
>>>>>>> origin/feature/david
/* ==========================================================
   MAIN SCRIPT
   1. Language switch (EN / MK)
   2. Side drawer
   3. Page routing (which section is visible)
   4. Dashboard rendering
   ========================================================== */

/* ---------- 1. LANGUAGE ---------- */

let currentLang = "en";

function t(key) {
  return TEXT[currentLang][key] || key;
}

function formatEuro(amount) {
  const locale = currentLang === "mk" ? "de-DE" : "en-IE";   // de-DE gives 200.000 like the video
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(amount) + " €";
}

function formatPercent(value) {
  const locale = currentLang === "mk" ? "mk-MK" : "en-IE";
  return "+" + new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(value) + "%";
}

function setLanguage(lang) {
  currentLang = lang;
  document.documentElement.lang = lang;

  try { localStorage.setItem("rem-lang", lang); } catch (e) { /* storage blocked – ignore */ }

  // Static texts
  document.querySelectorAll("[data-i18n]").forEach(function (el) {
    el.textContent = t(el.dataset.i18n);
  });

  // Highlight the active language button
  document.querySelectorAll(".lang-btn").forEach(function (btn) {
    btn.classList.toggle("is-active", btn.dataset.lang === lang);
  });

  renderDashboard();
  renderSections();          // see sections.js
}

document.querySelectorAll(".lang-btn").forEach(function (btn) {
  btn.addEventListener("click", function () { setLanguage(btn.dataset.lang); });
});


/* ---------- 2. SIDE DRAWER ---------- */

const drawer  = document.getElementById("drawer");
const overlay = document.getElementById("overlay");
const menuBtn = document.getElementById("menuBtn");

function openDrawer() {
  document.body.classList.add("drawer-open");
  drawer.setAttribute("aria-hidden", "false");
  menuBtn.setAttribute("aria-expanded", "true");
}

function closeDrawer() {
  document.body.classList.remove("drawer-open");
  drawer.setAttribute("aria-hidden", "true");
  menuBtn.setAttribute("aria-expanded", "false");
}

menuBtn.addEventListener("click", openDrawer);
document.getElementById("closeBtn").addEventListener("click", closeDrawer);
overlay.addEventListener("click", closeDrawer);
document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeDrawer(); });

document.getElementById("profile-settings").addEventListener("submit", function (e) {
  e.preventDefault();
  document.getElementById("profile-feedback").textContent = t("profile_demo_note");
});


/* ---------- 3. ROUTING ---------- */

function showView(name) {
  if (!document.getElementById("view-" + name)) name = "dashboard";

  document.querySelectorAll(".view").forEach(function (view) {
    view.hidden = view.id !== "view-" + name;
  });

  document.querySelectorAll("[data-view]").forEach(function (link) {
    link.classList.toggle("is-active", link.dataset.view === name);
  });

  // remember the open section, so a refresh or a new visit returns to it
  try { localStorage.setItem("rem-view", name); } catch (e) { /* ignore */ }
  if (location.hash !== "#" + name) history.replaceState(null, "", "#" + name);

  closeDrawer();
  window.scrollTo(0, 0);
}

window.addEventListener("hashchange", function () {
  showView(location.hash.replace("#", ""));
});


/* ---------- 4. DASHBOARD ---------- */

function renderDashboard() {
  const selected = DEMO.categories.filter(function (c) { return c.share > 0; });

  // Weighted return = sum(share × historical return) / 100
  const weighted = selected.reduce(function (sum, c) {
    return sum + (c.share * c.historical) / 100;
  }, 0);
  const profit = DEMO.capital * weighted / 100;

  // Hero
  document.getElementById("investorName").textContent = DEMO.investor;
  document.getElementById("capitalValue").textContent = formatEuro(DEMO.capital);
  document.getElementById("weightedReturn").textContent = formatPercent(weighted);

  // Stats
  document.getElementById("statActive").textContent     = DEMO.activeProjects;
  document.getElementById("statCompleted").textContent  = DEMO.completedProjects;
  document.getElementById("statCategories").textContent = selected.length;
  document.getElementById("statProfit").textContent     = formatEuro(profit);

  renderAllocation(selected);
  renderReturns();
  renderActivity();
}

// Segmented bar + legend showing how the capital is split
function renderAllocation(selected) {
  const bar    = document.getElementById("allocBar");
  const legend = document.getElementById("allocLegend");
  bar.innerHTML = "";
  legend.innerHTML = "";

  selected.forEach(function (c, i) {
    const seg = document.createElement("span");
    seg.className = "alloc-seg alloc-seg--" + (i + 1);
    seg.style.width = c.share + "%";
    bar.appendChild(seg);

    const li = document.createElement("li");
    li.innerHTML =
      '<span class="dot alloc-seg--' + (i + 1) + '"></span>' +
      "<span>" + t(c.key) + "</span>" +
      "<strong>" + c.share + "% · " + formatEuro(DEMO.capital * c.share / 100) + "</strong>";
    legend.appendChild(li);
  });
}

// One progress row per category, longest bar = best return
function renderReturns() {
  const list = document.getElementById("returnsList");
  const best = Math.max.apply(null, DEMO.categories.map(function (c) { return c.historical; }));
  list.innerHTML = "";

  DEMO.categories
    .slice()
    .sort(function (a, b) { return b.historical - a.historical; })
    .forEach(function (c) {
      const li = document.createElement("li");
      li.className = c.share > 0 ? "" : "is-muted";
      li.innerHTML =
        '<div class="returns-row"><span>' + t(c.key) + "</span><strong>" + formatPercent(c.historical) + "</strong></div>" +
        '<div class="track"><div class="fill" style="width:' + (c.historical / best * 100) + '%"></div></div>';
      list.appendChild(li);
    });
}

function renderActivity() {
  const list = document.getElementById("activityList");
  list.innerHTML = "";

  DEMO.activity.forEach(function (item) {
    const li = document.createElement("li");
    li.className = "activity-item activity-item--" + item.type;
    li.innerHTML =
      '<span class="activity-dot"></span>' +
      "<div><strong>" + t(item.text) + "</strong>" +
      "<span>" + t(item.detail).replace("{v}", item.value) + "</span></div>";
    list.appendChild(li);
  });
}


/* ---------- START ---------- */

let savedLang = "en";
let savedView = "dashboard";
try {
  savedLang = localStorage.getItem("rem-lang") || "en";
  savedView = localStorage.getItem("rem-view") || "dashboard";
} catch (e) { /* ignore */ }

initSections();                                   // see sections.js
setLanguage(savedLang === "mk" ? "mk" : "en");
showView(location.hash.replace("#", "") || savedView);
