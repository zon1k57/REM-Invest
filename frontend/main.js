import { getAdminSummary, getCurrentUser, getPortal, login, logout, register } from "./api.js";
import { DEMO } from "./data.js";
import { formatEuro, formatPercent, setCurrentLang, t } from "./shared.js";
import { initSections, renderSections } from "./sections.js";

let authenticated = false;
let sectionsInitialized = false;
let authMode = "login";

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, function (character) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[character];
  });
}

function setLanguage(lang) {
  setCurrentLang(lang);
  document.documentElement.lang = lang;
  try { localStorage.setItem("rem-lang", lang); } catch (e) { /* storage blocked – ignore */ }

  document.querySelectorAll("[data-i18n]").forEach(function (el) {
    el.textContent = t(el.dataset.i18n);
  });

  // Labels read by screen readers
  document.querySelectorAll("[data-i18n-aria]").forEach(function (el) {
    el.setAttribute("aria-label", t(el.dataset.i18nAria));
  });

  // Highlight the active language button
  document.querySelectorAll(".lang-btn").forEach(function (btn) {
    btn.classList.toggle("is-active", btn.dataset.lang === lang);
  });
  updateAuthMode();

  if (authenticated) {
    renderDashboard();
    renderSections();
  }
}

document.querySelectorAll(".lang-btn").forEach(function (btn) {
  btn.addEventListener("click", function () { setLanguage(btn.dataset.lang); });
});

const drawer = document.getElementById("drawer");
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
document.addEventListener("keydown", function (event) {
  if (event.key === "Escape") closeDrawer();
});

function showView(name) {
  if (name === "admin" && !DEMO.admin) name = "dashboard";
  if (!document.getElementById("view-" + name)) name = "dashboard";
  document.querySelectorAll(".view").forEach(function (view) {
    view.hidden = view.id !== "view-" + name;
  });
  document.querySelectorAll("[data-view]").forEach(function (link) {
    link.classList.toggle("is-active", link.dataset.view === name);
  });
  try { localStorage.setItem("rem-view", name); } catch (e) { /* ignore */ }
  if (location.hash !== "#" + name) history.replaceState(null, "", "#" + name);
  closeDrawer();
  window.scrollTo(0, 0);
}

window.addEventListener("hashchange", function () {
  if (authenticated) showView(location.hash.replace("#", ""));
});

function renderDashboard() {
  if (!authenticated) return;
  const selected = DEMO.categories.filter(function (category) { return category.share > 0; });
  const weighted = selected.reduce(function (sum, category) {
    return sum + category.share * category.historical / 100;
  }, 0);
  const profit = DEMO.capital * weighted / 100;

  document.getElementById("investorName").textContent = DEMO.investor;
  document.getElementById("capitalValue").textContent = formatEuro(DEMO.capital);
  document.getElementById("weightedReturn").textContent = formatPercent(weighted);
  document.getElementById("statActive").textContent = DEMO.projects.filter(function (project) { return project.status === "active"; }).length;
  document.getElementById("statCompleted").textContent = DEMO.projects.filter(function (project) { return project.status === "completed"; }).length;
  document.getElementById("statCategories").textContent = selected.length;
  document.getElementById("statProfit").textContent     = formatEuro(profit);

  renderAllocation();
  renderReturns();
  renderActivity();
}

// Segmented bar + legend: % of the TOTAL capital allocated to each section
function renderAllocation() {
  const bar    = document.getElementById("allocBar");
  const legend = document.getElementById("allocLegend");
  bar.innerHTML = "";
  legend.innerHTML = "";

  let allocated = 0;

  function row(dot, label, share, amount, muted) {
    const li = document.createElement("li");
    li.className = muted ? "is-muted" : "";
    li.innerHTML =
      '<span class="dot ' + dot + '"></span>' +
      "<span>" + label + "</span>" +
      "<strong>" + formatShare(share) + " · " + formatEuro(amount) + "</strong>";
    legend.appendChild(li);
  }

  DEMO.categories.forEach(function (c, i) {
    const amount = (DEMO.categoryAmounts || {})[c.key] || 0;
    const share = DEMO.capital > 0 ? amount / DEMO.capital * 100 : 0;
    allocated += amount;

    if (amount > 0) {
      const seg = document.createElement("span");
      seg.className = "alloc-seg alloc-seg--" + (i + 1);
      seg.style.width = share + "%";
      bar.appendChild(seg);
    }
    row("alloc-seg--" + (i + 1), t(c.key), share, amount, amount === 0);
  });

  const rest = Math.max(0, DEMO.capital - allocated);
  row("dot--rest", t("not_allocated"), DEMO.capital > 0 ? rest / DEMO.capital * 100 : 0, rest, false);
}

function formatShare(value) {
  const locale = document.documentElement.lang === "mk" ? "mk-MK" : "en-IE";
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(value) + "%";
}

function renderReturns() {
  const list = document.getElementById("returnsList");
  const best = Math.max(0, ...DEMO.categories.map(function (category) { return category.historical; }));
  list.innerHTML = "";
  DEMO.categories.slice().sort(function (a, b) { return b.historical - a.historical; }).forEach(function (category) {
    const item = document.createElement("li");
    item.className = category.share > 0 ? "" : "is-muted";
    const row = document.createElement("div");
    row.className = "returns-row";
    const name = document.createElement("span");
    name.textContent = t(category.key);
    const value = document.createElement("strong");
    value.textContent = formatPercent(category.historical);
    row.append(name, value);
    const track = document.createElement("div");
    track.className = "track";
    const fill = document.createElement("div");
    fill.className = "fill";
    fill.style.width = best ? (category.historical / best * 100) + "%" : "0%";
    track.appendChild(fill);
    item.append(row, track);
    list.appendChild(item);
  });
}

function renderActivity() {
  const list = document.getElementById("activityList");
  list.innerHTML = "";
  DEMO.activity.forEach(function (activity) {
    const item = document.createElement("li");
    item.className = "activity-item activity-item--" + (activity.type === "done" ? "done" : "progress");
    const dot = document.createElement("span");
    dot.className = "activity-dot";
    const body = document.createElement("div");
    const title = document.createElement("strong");
    title.textContent = t(activity.text);
    const detail = document.createElement("span");
    detail.textContent = t(activity.detail).replace("{v}", activity.value);
    body.append(title, detail);
    item.append(dot, body);
    list.appendChild(item);
  });
}

function hydratePortal(portal) {
  const user = portal.user;
  DEMO.investor = user.first_name;
  DEMO.fullName = user.first_name + " " + user.last_name;
  DEMO.email = user.email;
  DEMO.anonymousId = user.id;
  DEMO.privacy = user.privacy;
  DEMO.capital = portal.capital;
  DEMO.investablePercent = portal.investable_percent;
  DEMO.categories = portal.categories;
  DEMO.years = portal.years;
  DEMO.projects = portal.projects;
  DEMO.activity = portal.activity;
  DEMO.myInvestments = portal.my_investments;
  DEMO.planConfirmed = portal.plan.confirmed;
  DEMO.admin = null;
}

function updateAuthMode() {
  const registering = authMode === "register";
  document.getElementById("registerFields").hidden = !registering;
  document.getElementById("authFirstName").required = registering;
  document.getElementById("authLastName").required = registering;
  document.getElementById("authPassword").autocomplete = registering ? "new-password" : "current-password";
  document.getElementById("authPassword").minLength = registering ? 8 : 1;
  document.getElementById("authSubmit").textContent = t(registering ? "auth_register" : "auth_signin");
  document.getElementById("loginTab").classList.toggle("is-active", !registering);
  document.getElementById("registerTab").classList.toggle("is-active", registering);
  document.getElementById("loginTab").classList.toggle("btn--ghost", registering);
  document.getElementById("registerTab").classList.toggle("btn--ghost", !registering);
}

function setAuthVisible(visible) {
  document.body.classList.toggle("auth-required", visible);
  document.getElementById("authGate").hidden = !visible;
  document.getElementById("logoutBtn").hidden = visible;
  if (!visible) document.getElementById("appFeedback").textContent = "";
  document.querySelectorAll('[data-view="admin"]').forEach(function (link) {
    link.hidden = visible || !DEMO.admin;
  });
}

async function startPortal() {
  const user = await getCurrentUser();
  if (!user) {
    authenticated = false;
    setAuthVisible(true);
    return false;
  }

  const portal = await getPortal();
  hydratePortal(portal);
  if (user.is_admin) DEMO.admin = await getAdminSummary();

  authenticated = true;
  setAuthVisible(false);
  document.querySelectorAll('[data-view="admin"]').forEach(function (link) {
    link.hidden = !DEMO.admin;
  });
  if (!sectionsInitialized) {
    initSections(renderDashboard);
    sectionsInitialized = true;
  }

  setLanguage(document.documentElement.lang === "mk" ? "mk" : "en");
  showView(location.hash.replace("#", "") || savedView);
  return true;
}

const authForm = document.getElementById("authForm");
document.getElementById("loginTab").addEventListener("click", function () {
  authMode = "login";
  updateAuthMode();
});
document.getElementById("registerTab").addEventListener("click", function () {
  authMode = "register";
  updateAuthMode();
});
authForm.addEventListener("submit", async function (event) {
  event.preventDefault();
  const feedback = document.getElementById("authFeedback");
  const submit = document.getElementById("authSubmit");
  feedback.textContent = "";
  submit.disabled = true;
  const credentials = {
    email: document.getElementById("authEmail").value,
    password: document.getElementById("authPassword").value,
  };
  try {
    if (authMode === "register") {
      await register({
        ...credentials,
        first_name: document.getElementById("authFirstName").value,
        last_name: document.getElementById("authLastName").value,
      });
    } else {
      await login(credentials);
    }
    await startPortal();
  } catch (error) {
    feedback.textContent = error.message;
  } finally {
    submit.disabled = false;
  }
});

document.getElementById("logoutBtn").addEventListener("click", async function () {
  const button = this;
  button.disabled = true;
  try {
    await logout();
    window.location.reload();
  } catch (error) {
    document.getElementById("appFeedback").textContent = error.message;
    button.disabled = false;
  }
});

const profileSettings = document.getElementById("profile-settings");
if (profileSettings) {
  profileSettings.addEventListener("submit", function (event) {
    event.preventDefault();
    document.getElementById("profile-feedback").textContent = t("profile_saved");
  });
}

let savedLang = "en";
let savedView = "dashboard";
try {
  savedLang = localStorage.getItem("rem-lang") || "en";
  savedView = localStorage.getItem("rem-view") || "dashboard";
} catch (e) { /* ignore */ }

setLanguage(savedLang === "mk" ? "mk" : "en");
startPortal().catch(function (error) {
  setAuthVisible(true);
  document.getElementById("authFeedback").textContent = error.message;
});
