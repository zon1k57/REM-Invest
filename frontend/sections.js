import { DEMO } from "./data.js";
import { formatEuro, formatPercent, t } from "./shared.js";
import {
  getAdminSummary,
  investInProject,
  reviewPlan,
  savePlan as persistPlan,
  saveProfile,
  updateUserAccess,
  updateUserCapital,
} from "./api.js";

/* ==========================================================
   SECTIONS SCRIPT
   Draws and runs the pages other than the Dashboard.

   1. Small helpers
   2. My Investments
   3. Projects
   4. Analytics
   5. Profile and Privacy
   6. Admin Panel
   7. Start-up (called from main.js)
   ========================================================== */


/* ---------- 1. HELPERS ---------- */

function byId(id) { return document.getElementById(id); }

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, function (character) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[character];
  });
}

function initials(name) {
  return name.split(" ").filter(Boolean).slice(0, 2).map(function (w) { return w[0]; }).join("").toUpperCase();
}

function typeBadge(type) {
  return '<span class="type-badge type-badge--' + type + '">' + t("type_" + type) + "</span>";
}

function selectedCategories() {
  return DEMO.categories.filter(function (c) { return c.share > 0; });
}

function weightedReturn() {
  return selectedCategories().reduce(function (sum, c) { return sum + c.share * c.historical / 100; }, 0);
}


/* ---------- 2a. MY PROJECT INVESTMENTS ----------
   mine = { projectId: euros the investor put into that project }.
   Everything else (progress, completed status, remaining money) is calculated from it. */

const mine = {};
let dashboardRenderer;

function myAmount(id) { return mine[id] || 0; }

function totalInvested() {
  return Object.keys(mine).reduce(function (sum, id) { return sum + mine[id]; }, 0);
}

function investedInCategory(key) {
  return DEMO.projects.reduce(function (sum, p) { return p.cat === key ? sum + myAmount(p.id) : sum; }, 0);
}

function projectById(id) {
  return DEMO.projects.filter(function (p) { return p.id === Number(id); })[0];
}

// Money still needed to reach 100%
function projectNeed(p) { return Math.max(0, p.target - p.invested); }

// Budget the confirmed plan gave to a category
function categoryBudget(key) {
  const c = DEMO.categories.filter(function (x) { return x.key === key; })[0];
  return Math.round(DEMO.capital * (c ? c.share : 0) / 100);
}

// ...minus what is already invested there
function categoryAvailable(key) {
  return Math.max(0, categoryBudget(key) - investedInCategory(key));
}

// The most the investor can put into this project right now
function maxInvest(p) { return Math.min(projectNeed(p), categoryAvailable(p.cat)); }

function loadMine() {
  Object.keys(mine).forEach(function (id) { delete mine[id]; });
  DEMO.myInvestments.forEach(function (investment) {
    mine[investment.project_id] = investment.amount;
  });
}

function refreshAll() {
  if (!dashboardRenderer) throw new Error("Dashboard renderer has not been initialized");
  dashboardRenderer();
  renderProjects();
  renderInvestments();
  renderAnalytics();
  renderAdmin();
}


/* ---------- 2. MY INVESTMENTS ---------- */

// The plan the investor is editing (kept separate from DEMO until confirmed)
const plan = { capital: DEMO.capital, shares: {}, confirmed: false, flash: "" };

function loadPlan() {
  DEMO.categories.forEach(function (c) { plan.shares[c.key] = c.share; });
  plan.capital = DEMO.capital;
  plan.confirmed = DEMO.planConfirmed;
}

// Copy the confirmed plan into DEMO so the Dashboard and Analytics use it
function applyPlan() {
  DEMO.capital = plan.capital;
  DEMO.categories.forEach(function (c) { c.share = plan.shares[c.key] || 0; });
}

function planTotal() {
  return DEMO.categories.reduce(function (sum, c) { return sum + (plan.shares[c.key] || 0); }, 0);
}

function renderInvestments() {
  const list = byId("catList");
  list.innerHTML = "";

  DEMO.categories.forEach(function (c) {
    const card = document.createElement("article");
    card.className = "cat-card";
    card.dataset.key = c.key;
    card.innerHTML =
      '<label class="cat-head">' +
        '<input type="checkbox" class="cat-check">' +
        '<span class="cat-box"><svg class="icon"><use href="#i-check"/></svg></span>' +
        '<span class="cat-name">' + escapeHtml(t(c.key)) + "</span>" +
        '<span class="cat-hist">' + escapeHtml(t("inv_hist")) + " " + formatPercent(c.historical) + "</span>" +
      "</label>" +
      '<div class="cat-controls">' +
        '<input type="range" class="cat-range" min="0" max="100" step="5" aria-label="' + escapeHtml(t(c.key)) + '">' +
        '<label class="pct-field"><input type="number" class="cat-number" min="0" max="100"> %</label>' +
      "</div>" +
      '<p class="cat-amount"></p>';
    list.appendChild(card);
  });

  byId("capitalFixed").textContent = formatEuro(DEMO.capital);
  updatePlan();
  renderMyInvestments();
}

// Refresh every number on the page from the plan
function updatePlan() {
  document.querySelectorAll(".cat-card").forEach(function (card) {
    const share = plan.shares[card.dataset.key] || 0;
    card.classList.toggle("is-on", share > 0);
    card.querySelector(".cat-check").checked = share > 0;
    card.querySelector(".cat-range").value = share;
    const number = card.querySelector(".cat-number");
    if (document.activeElement !== number) number.value = share;
    const inCat = investedInCategory(card.dataset.key);
    card.querySelector(".cat-amount").innerHTML = "= <strong>" + formatEuro(plan.capital * share / 100) + "</strong>" +
      (inCat ? '<span class="cat-invested">' + t("inv_cat_invested").replace("{v}", formatEuro(inCat)) + "</span>" : "");
  });

  const total = planTotal();
  const allocationValid = total > 0 && total <= 100;
  const valid = allocationValid && plan.capital > 0;
  const summary = document.querySelector(".plan-summary");

  byId("totalPct").textContent = total + "%";
  byId("ringFill").style.strokeDashoffset = 276.46 * (1 - Math.min(total, 100) / 100);
  byId("sumAllocated").textContent = formatEuro(plan.capital * total / 100);
  byId("sumRemaining").textContent = formatEuro(plan.capital * Math.max(100 - total, 0) / 100);
  byId("sumInvested").textContent = formatEuro(totalInvested());
  summary.classList.toggle("is-valid", valid);

  let status = t("inv_status_ok");
  if (total === 0) status = t("inv_status_under").replace("{v}", 100);
  else if (total < 100) status = t("inv_status_rest").replace("{v}", 100 - total);
  if (total > 100) status = t("inv_status_over").replace("{v}", total - 100);
  if (allocationValid && plan.capital === 0) status = t("inv_no_capital");
  if (valid && plan.confirmed) status = t("inv_status_confirmed");
  if (plan.flash) status = plan.flash;
  byId("planStatus").textContent = status;

  byId("confirmBtn").disabled = !valid;
}

function setShare(key, value) {
  const floor = plan.capital ? Math.ceil(investedInCategory(key) / plan.capital * 100) : 0;
  plan.shares[key] = Math.max(floor, Math.min(100, Math.round(Number(value) || 0)));
  plan.confirmed = false;
  plan.flash = "";
  updatePlan();
}

async function submitPlan(status, onPlanConfirmed) {
  const allocations = DEMO.categories.map(function (category) {
    return { category_id: category.id, allocated: plan.shares[category.key] || 0 };
  });
  try {
    await persistPlan({ status: status, allocations: allocations });
    plan.confirmed = status === "confirmed";
    plan.flash = status === "draft" ? t("inv_saved") : "";
    applyPlan();
    if (plan.confirmed) onPlanConfirmed();
    renderAnalytics();
  } catch (error) {
    plan.flash = error.message;
  }
  updatePlan();
}

function initInvestments(onPlanConfirmed) {
  const list = byId("catList");

  list.addEventListener("input", function (e) {
    const key = e.target.closest(".cat-card").dataset.key;
    if (e.target.matches(".cat-range, .cat-number")) setShare(key, e.target.value);
  });
  list.addEventListener("change", function (e) {
    if (!e.target.matches(".cat-check")) return;
    const key = e.target.closest(".cat-card").dataset.key;
    setShare(key, e.target.checked ? 10 : 0);
  });

  byId("confirmBtn").addEventListener("click", async function () {
    this.disabled = true;
    await submitPlan("confirmed", onPlanConfirmed);
    this.disabled = false;
  });

  byId("saveBtn").addEventListener("click", async function () {
    this.disabled = true;
    await submitPlan("draft", onPlanConfirmed);
    this.disabled = false;
  });
}


/* ---------- 3. PROJECTS ---------- */

const projectView = { tab: "active", filter: "all" };

// Drawn building pictures (swap for real photos with  image: "img/x.jpg"  in data.js)
function windows(x, y, w, h, cols, rows, color) {
  let out = "";
  const gw = w / cols, gh = h / rows;
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      out += '<rect x="' + (x + c * gw + gw * 0.2) + '" y="' + (y + r * gh + gh * 0.22) +
             '" width="' + gw * 0.6 + '" height="' + gh * 0.5 + '" rx="1.5" style="fill:' + color + '"/>';
    }
  }
  return out;
}

function projectArt(p) {
  if (p.image) {
    let imageUrl;
    try {
      imageUrl = new URL(p.image, window.location.origin);
    } catch (error) {
      if (!(error instanceof TypeError)) throw error;
    }
    if (imageUrl && (imageUrl.protocol === "http:" || imageUrl.protocol === "https:")) {
      return '<img src="' + escapeHtml(imageUrl.href) + '" alt="' + escapeHtml(p.name) + '">';
    }
  }

  const tones = [
    { sky: "color-mix(in srgb, var(--cta) 22%, var(--section))",    sun: "var(--cta)",     main: "var(--accent)", side: "color-mix(in srgb, var(--accent) 50%, var(--section))" },
    { sky: "color-mix(in srgb, var(--accent) 24%, var(--section))", sun: "var(--section)", main: "var(--text)",   side: "color-mix(in srgb, var(--text) 45%, var(--section))" },
    { sky: "var(--bg)",                                             sun: "var(--cta)",     main: "var(--cta)",    side: "color-mix(in srgb, var(--cta) 45%, var(--section))" },
    { sky: "color-mix(in srgb, var(--text) 16%, var(--bg))",        sun: "var(--section)", main: "var(--accent)", side: "color-mix(in srgb, var(--text) 40%, var(--section))" }
  ];
  const c = tones[p.id % 4];
  const win = "var(--section)";
  let shapes = "";

  if (p.art === 1) {            // tower with two side blocks
    shapes =
      '<rect x="55" y="120" width="80" height="100" style="fill:' + c.side + '"/>' + windows(55, 120, 80, 100, 4, 4, win) +
      '<rect x="265" y="100" width="80" height="120" style="fill:' + c.side + '"/>' + windows(265, 100, 80, 120, 4, 5, win) +
      '<rect x="150" y="30" width="100" height="190" style="fill:' + c.main + '"/>' + windows(150, 30, 100, 190, 4, 8, win);
  } else if (p.art === 2) {     // wide apartment block
    shapes =
      '<rect x="70" y="85" width="260" height="135" style="fill:' + c.main + '"/>' +
      '<rect x="150" y="62" width="100" height="23" style="fill:' + c.side + '"/>' +
      windows(70, 85, 260, 135, 9, 4, win);
  } else if (p.art === 3) {     // two gabled houses
    shapes =
      '<rect x="60" y="130" width="130" height="90" style="fill:' + c.main + '"/>' +
      '<polygon points="50,132 125,80 200,132" style="fill:' + c.side + '"/>' + windows(60, 130, 130, 90, 3, 2, win) +
      '<rect x="215" y="115" width="130" height="105" style="fill:' + c.side + '"/>' +
      '<polygon points="205,117 280,62 355,117" style="fill:' + c.main + '"/>' + windows(215, 115, 130, 105, 3, 2, win);
  } else {                      // building under construction with a crane
    shapes =
      '<rect x="90" y="110" width="150" height="110" style="fill:none;stroke:' + c.main + ';stroke-width:5"/>' +
      '<rect x="90" y="110" width="150" height="55" style="fill:' + c.main + '"/>' + windows(90, 110, 150, 55, 5, 2, win) +
      '<path d="M290 220V40M290 40h-130M290 40l60 22M178 40v40" style="fill:none;stroke:' + c.side + ';stroke-width:5"/>' +
      '<rect x="168" y="80" width="20" height="14" style="fill:' + c.main + '"/>';
  }

  return '<svg class="art" viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice" role="img" aria-label="' + escapeHtml(p.name) + '">' +
    '<rect width="400" height="240" style="fill:' + c.sky + '"/>' +
    '<circle cx="335" cy="55" r="22" style="fill:' + c.sun + '"/>' +
    shapes +
    '<rect y="218" width="400" height="22" style="fill:' + c.side + '"/></svg>';
}

function statusLabel(p) {
  return '<span class="status status--' + p.status + '">' + t("status_" + p.status) + "</span>";
}

function figure(label, value, type) {
  return '<div class="figure"><small>' + label + " " + typeBadge(type) + "</small><strong>" + value + "</strong></div>";
}

function renderProjects() {
  const all = DEMO.projects;
  byId("countActive").textContent = all.filter(function (p) { return p.status === "active"; }).length;
  byId("countCompleted").textContent = all.filter(function (p) { return p.status === "completed"; }).length;

  document.querySelectorAll(".tab").forEach(function (tab) {
    tab.classList.toggle("is-active", tab.dataset.tab === projectView.tab);
    tab.setAttribute("aria-selected", tab.dataset.tab === projectView.tab);
  });

  // category filter
  const select = byId("projectFilter");
  select.innerHTML = '<option value="all">' + t("filter_all") + "</option>" +
    DEMO.categories.map(function (c) { return '<option value="' + escapeHtml(c.key) + '">' + escapeHtml(t(c.key)) + "</option>"; }).join("");
  select.value = projectView.filter;

  const shown = all.filter(function (p) {
    return p.status === projectView.tab && (projectView.filter === "all" || p.cat === projectView.filter);
  });

  byId("projectGrid").innerHTML = shown.map(function (p) {
    const done = p.status === "completed";
    return '<article class="card project-card">' +
      '<div class="project-media">' + projectArt(p) + statusLabel(p) + "</div>" +
      '<div class="project-body">' +
        '<span class="project-cat">' + escapeHtml(t(p.cat)) + "</span>" +
        "<h3>" + escapeHtml(p.name) + "</h3>" +
        '<p class="project-place"><svg class="icon"><use href="#i-pin"/></svg>' + escapeHtml(t(p.place)) + "</p>" +
        '<div class="figures">' +
          figure(t("proj_invested"), formatEuro(p.invested), "actual") +
          (done ? figure(t("proj_final_value"), formatEuro(p.target), "actual")
                : figure(t("proj_target_value"), formatEuro(p.target), "target")) +
        "</div>" +
        '<div><div class="progress-row"><span>' + (done ? t("proj_realized") : t("proj_progress")) + "</span><strong>" +
          (done ? formatPercent(p.ret) : p.progress + "%") + '</strong></div>' +
          '<div class="track"><div class="fill" style="width:' + p.progress + '%"></div></div></div>' +
        '<div class="card-actions">' +
          '<button class="btn btn--ghost" type="button" data-project="' + p.id + '">' + t("proj_view") + "</button>" +
          (done ? "" : '<button class="btn" type="button" data-project="' + p.id + '" data-invest="1">' + t("btn_invest") + "</button>") +
        "</div>" +
      "</div></article>";
  }).join("") || '<p class="empty card">–</p>';
}

function openProject(id, flash, focusInvest) {
  const p = projectById(id);
  if (!p) return;
  const done = p.status === "completed";
  const dialog = byId("projectDialog");
  const updates = p.updates || [];

  dialog.innerHTML =
    '<div class="dialog-media">' + projectArt(p) + statusLabel(p) +
      '<button class="dialog-close" type="button" aria-label="' + t("proj_close") + '"><svg class="icon"><use href="#i-close"/></svg></button></div>' +
    '<div class="dialog-body">' + (flash ? '<p class="flash" role="status">' + escapeHtml(flash) + "</p>" : "") +
      '<div><span class="project-cat">' + escapeHtml(t(p.cat)) + "</span><h2>" + escapeHtml(p.name) + "</h2>" +
        '<p class="project-place"><svg class="icon"><use href="#i-pin"/></svg>' + escapeHtml(t(p.place)) + "</p></div>" +
      '<div class="dialog-figures">' +
        figure(t("proj_invested"), formatEuro(p.invested), "actual") +
        (done ? figure(t("proj_final_value"), formatEuro(p.target), "actual")
              : figure(t("proj_target_value"), formatEuro(p.target), "target")) +
        (done ? figure(t("proj_realized"), formatPercent(p.ret), "actual")
              : figure(t("proj_target_return"), formatPercent(p.ret), "target")) +
        figure(t("proj_status"), t("status_" + p.status), done ? "actual" : "target").replace(typeBadge(done ? "actual" : "target"), "") +
      "</div>" +
      "<div><div class=\"progress-row\"><span>" + t("proj_progress") + "</span><strong>" + p.progress + '%</strong></div>' +
        '<div class="track"><div class="fill" style="width:' + p.progress + '%"></div></div></div>' +
      (done ? "" : investForm(p)) +
      "<div><h3 class=\"mini-title\">" + t("proj_updates") + "</h3><ul class=\"timeline\">" +
        updates.map(function (update) {
          return "<li><div>" + escapeHtml(update.title) + "<span>" + escapeHtml(new Date(update.created_at).toLocaleDateString()) + "</span>" +
            (update.details ? "<p>" + escapeHtml(update.details) + "</p>" : "") + "</div></li>";
        }).join("") +
      "</ul></div>" +
      '<p class="fineprint">' + t("proj_note") + "</p>" +
    "</div>";

  if (!dialog.open) dialog.showModal();
  const field = dialog.querySelector(".invest-amount");
  if (focusInvest && field) field.focus();
}

// The "Invest in this project" form inside the project window
function investForm(p) {
  const need = projectNeed(p);
  const max = maxInvest(p);
  const locked = !plan.confirmed || categoryAvailable(p.cat) <= 0;
  return '<form class="invest-form" data-project="' + p.id + '" novalidate>' +
    '<h3 class="mini-title">' + t("inv_form_title") + "</h3>" +
    '<p class="fineprint">' + t("inv_form_limit").replace("{need}", formatEuro(need)).replace("{max}", formatEuro(max)) + "</p>" +
    (locked
      ? '<p class="invest-msg is-error">' + t(!plan.confirmed ? "err_plan_unconfirmed" : categoryBudget(p.cat) > 0 ? "err_full" : "err_nocat").replace("{c}", escapeHtml(t(p.cat))) + "</p>"
      : '<div class="invest-row">' +
          '<label class="money-field"><span>€</span><input class="invest-amount" type="text" inputmode="numeric" autocomplete="off" aria-label="' + t("inv_form_amount") + '"></label>' +
          '<button class="btn btn--ghost btn--small invest-max" type="button">' + t("inv_form_max") + "</button>" +
          '<button class="btn" type="submit">' + t("btn_invest") + "</button>" +
        "</div>" +
        '<p class="invest-msg" role="status"></p>') +
    '<p class="fineprint">' + t("inv_form_note") + "</p></form>";
}

// Check the amount, then save it
async function submitInvestment(p, form) {
  const msg = form.querySelector(".invest-msg");
  const amount = Number(form.querySelector(".invest-amount").value.replace(/\D/g, ""));
  const need = projectNeed(p);
  const available = categoryAvailable(p.cat);
  let error = "";

  if (!plan.confirmed) error = t("err_plan_unconfirmed");
  else if (!amount) error = t("err_empty");
  else if (amount > need) error = t("err_need").replace("{v}", formatEuro(need));          // never above the required amount
  else if (amount > available) error = t("err_cat").replace("{c}", t(p.cat)).replace("{v}", formatEuro(available));

  if (error) { msg.textContent = error; msg.className = "invest-msg is-error"; return; }

  const button = form.querySelector('[type="submit"]');
  button.disabled = true;
  try {
    const result = await investInProject(p.id, amount);
    mine[p.id] = result.my_invested;
    p.invested = result.invested;
    p.progress = result.progress;
    p.status = result.status;
    refreshAll();
    let note = t("ok_invest").replace("{v}", formatEuro(amount));
    if (p.status === "completed") note += " " + t("ok_completed");
    openProject(p.id, note);
  } catch (error) {
    msg.textContent = error.message;
    msg.className = "invest-msg is-error";
    button.disabled = false;
  }
}

function initInvest() {
  const dialog = byId("projectDialog");
  dialog.addEventListener("click", function (e) {
    const max = e.target.closest(".invest-max");
    if (!max) return;
    const form = max.closest(".invest-form");
    form.querySelector(".invest-amount").value = maxInvest(projectById(form.dataset.project));
  });
  dialog.addEventListener("submit", function (e) {
    e.preventDefault();
    const form = e.target.closest(".invest-form");
    if (form) void submitInvestment(projectById(form.dataset.project), form);
  });
}

// List of everything the investor has put into projects
function renderMyInvestments() {
  const rows = DEMO.projects.filter(function (p) { return myAmount(p.id) > 0; });
  byId("myInvestList").innerHTML = rows.map(function (p) {
    return '<li><div class="grow"><strong>' + escapeHtml(p.name) + "</strong><span>" + escapeHtml(t(p.cat)) + "</span></div>" +
      '<div class="my-amount"><strong>' + formatEuro(myAmount(p.id)) + '</strong><span class="my-status">' + t("status_" + p.status) + "</span></div></li>";
  }).join("") || '<li class="empty-row">' + t("my_empty") + "</li>";
}

function initProjects() {
  document.querySelector(".tabs").addEventListener("click", function (e) {
    const tab = e.target.closest(".tab");
    if (!tab) return;
    projectView.tab = tab.dataset.tab;
    renderProjects();
  });
  byId("projectFilter").addEventListener("change", function (e) {
    projectView.filter = e.target.value;
    renderProjects();
  });
  byId("projectGrid").addEventListener("click", function (e) {
    const btn = e.target.closest("[data-project]");
    if (btn) openProject(btn.dataset.project, "", btn.hasAttribute("data-invest"));
  });

  const dialog = byId("projectDialog");
  dialog.addEventListener("click", function (e) {
    if (e.target === dialog || e.target.closest(".dialog-close")) dialog.close();
  });
}


/* ---------- 4. ANALYTICS ---------- */

function renderAnalytics() {
  const selected = selectedCategories();
  const weighted = weightedReturn();

  // the four figure types explained
  byId("typeLegend").innerHTML = ["actual", "historical", "target", "simulated"].map(function (type) {
    return '<div class="card">' + typeBadge(type) + "<p>" + t("type_" + type + "_desc") + "</p></div>";
  }).join("");

  byId("anaReturn").textContent = formatPercent(weighted);

  // contribution of each selected category = share × return
  const contribs = selected.map(function (c) { return { c: c, v: c.share * c.historical / 100 }; })
    .sort(function (a, b) { return b.v - a.v; });
  const top = contribs.length ? contribs[0].v : 1;
  byId("contribList").innerHTML = contribs.map(function (x) {
    return '<li><div class="returns-row"><span>' + t(x.c.key) + " · " + x.c.share + "%</span><strong>" + formatPercent(x.v) + "</strong></div>" +
      '<div class="track"><div class="fill fill--cta" style="width:' + x.v / top * 100 + '%"></div></div></li>';
  }).join("");

  // historical table
  byId("histTable").innerHTML =
    "<thead><tr><th>" + t("col_category") + "</th>" +
      DEMO.years.map(function (y) { return "<th>" + y + "</th>"; }).join("") +
      "<th>" + t("col_avg") + "</th><th>" + t("col_share") + "</th></tr></thead><tbody>" +
    DEMO.categories.map(function (c) {
      return '<tr class="' + (c.share ? "" : "is-muted") + '"><td>' + t(c.key) + "</td>" +
        c.history.map(function (v) { return "<td>" + formatPercent(v) + "</td>"; }).join("") +
        '<td class="avg">' + formatPercent(c.historical) + "</td>" +
        "<td>" + (c.share ? c.share + "%" : "–") + "</td></tr>";
    }).join("") + "</tbody>";

  // short explanations
  const best = selected.slice().sort(function (a, b) { return b.historical - a.historical; })[0];
  const insights = [
    { title: "ins_1_title", text: t("ins_1_text").replace("{best}", best ? t(best.key) : "–") },
    { title: "ins_2_title", text: t("ins_2_text").replace("{n}", selected.length) },
    { title: "ins_3_title", text: t("ins_3_text") }
  ];
  byId("insightList").innerHTML = insights.map(function (i, n) {
    return '<div class="card insight"><span class="insight-num">' + (n + 1) + "</span><h3>" + t(i.title) + "</h3><p>" + i.text + "</p></div>";
  }).join("");
}


/* ---------- 5. PROFILE AND PRIVACY ---------- */

function renderProfile() {
  const name = byId("nameInput").value.trim() || DEMO.fullName;
  const visible = document.querySelector('input[name="visibility"]:checked').value === "public";

  byId("avatar").textContent = initials(name);
  byId("profileName").textContent = name;
  byId("previewName").textContent = visible ? name : t("vis_anon_label").replace("{v}", DEMO.anonymousId);
}

function initProfile() {
  byId("nameInput").value = DEMO.fullName;
  byId("emailInput").value = DEMO.email;
  document.querySelector('input[name="visibility"][value="' + (DEMO.privacy ? "public" : "anon") + '"]').checked = true;
  byId("nameInput").addEventListener("input", renderProfile);
  document.querySelectorAll('input[name="visibility"]').forEach(function (r) {
    r.addEventListener("change", renderProfile);
  });
  byId("profileSave").addEventListener("click", async function () {
    const names = byId("nameInput").value.trim().split(/\s+/);
    if (names.length < 2) {
      byId("profile-feedback").textContent = t("profile_name_error");
      return;
    }
    const firstName = names.shift();
    const lastName = names.join(" ");
    this.disabled = true;
    try {
      const profile = await saveProfile({
        first_name: firstName,
        last_name: lastName,
        privacy: document.querySelector('input[name="visibility"]:checked').value === "public",
      });
      DEMO.fullName = profile.first_name + " " + profile.last_name;
      DEMO.investor = profile.first_name;
      DEMO.privacy = profile.privacy;
      renderProfile();
      byId("profile-feedback").textContent = t("profile_saved");
    } catch (error) {
      byId("profile-feedback").textContent = error.message;
    } finally {
      this.disabled = false;
    }
  });
}


/* ---------- 6. ADMIN PANEL ---------- */

function renderAdmin() {
  const a = DEMO.admin;
  if (!a) {
    ["adminStats", "planRows", "userRows", "categoryRows", "projectRows", "auditList"].forEach(function (id) {
      byId(id).innerHTML = "";
    });
    return;
  }

  byId("adminStats").innerHTML = [
    ["adm_stat_users", a.stats.users],
    ["adm_stat_plans", a.stats.plans],
    ["adm_stat_projects", a.stats.projects],
    ["adm_stat_cats", a.stats.categories]
  ].map(function (s) {
    return '<div class="stat card"><p class="label">' + t(s[0]) + '</p><p class="stat-value">' + s[1] + "</p></div>";
  }).join("");

  byId("planRows").innerHTML = a.plans.map(function (p) {
    return '<li><span class="row-avatar">' + escapeHtml(initials(p.who)) + "</span>" +
      '<div class="grow"><strong>' + escapeHtml(p.who) + "</strong><span>" + formatEuro(p.capital) + " · " + t("adm_cats_n").replace("{n}", p.cats) + "</span></div>" +
      '<div class="actions"><button class="btn btn--small" type="button" data-review-plan="' + p.id + '" data-status="confirmed">' + t("adm_approve") + "</button>" +
      '<button class="btn btn--small btn--ghost" type="button" data-review-plan="' + p.id + '" data-status="cancelled">' + t("adm_reject") + "</button></div></li>";
  }).join("");

  byId("userRows").innerHTML = a.users.map(function (u) {
    return '<li><span class="row-avatar">' + escapeHtml(initials(u.name)) + "</span>" +
      '<div class="grow"><strong>' + escapeHtml(u.name) + '</strong><span>' + t(u.role) + " · " + formatEuro(u.capital) + "</span></div>" +
      '<button class="link-btn" type="button" data-user-capital="' + u.id + '" data-capital="' + u.capital + '">' + t("adm_set_capital") + "</button>" +
      '<label class="switch"><input type="checkbox" data-user-access="' + u.id + '" ' + (u.access ? "checked" : "") +
      (u.id === DEMO.anonymousId ? " disabled" : "") + ' aria-label="' + escapeHtml(u.name) + '"><span></span></label></li>';
  }).join("");

  byId("categoryRows").innerHTML = DEMO.categories.map(function (c) {
    return '<li><div class="grow"><strong>' + escapeHtml(t(c.key)) + "</strong><span>" + t("inv_hist") + " " + formatPercent(c.historical) + "</span></div>" +
      '<button class="link-btn" type="button">' + t("adm_edit") + "</button></li>";
  }).join("");

  byId("projectRows").innerHTML = DEMO.projects.slice(0, 5).map(function (p) {
    return '<li><div class="grow"><strong>' + escapeHtml(p.name) + "</strong><span>" + t("status_" + p.status) + "</span></div>" +
      '<button class="link-btn" type="button">' + t("adm_edit") + "</button></li>";
  }).join("");

  byId("auditList").innerHTML = a.audit.map(function (x) {
    return "<li><span><strong>" + escapeHtml(x.who) + "</strong> " + escapeHtml(t(x.text)) + "</span><time>" + escapeHtml(x.when) + "</time></li>";
  }).join("");
}

async function refreshAdmin() {
  try {
    DEMO.admin = await getAdminSummary();
    byId("adminFeedback").textContent = "";
    renderAdmin();
  } catch (error) {
    byId("adminFeedback").textContent = error.message;
  }
}

function initAdmin() {
  byId("planRows").addEventListener("click", async function (event) {
    const button = event.target.closest("[data-review-plan]");
    if (!button) return;
    button.disabled = true;
    try {
      await reviewPlan(Number(button.dataset.reviewPlan), button.dataset.status);
      await refreshAdmin();
    } catch (error) {
      byId("adminFeedback").textContent = error.message;
      button.disabled = false;
    }
  });

  byId("userRows").addEventListener("change", async function (event) {
    const checkbox = event.target.closest("[data-user-access]");
    if (!checkbox) return;
    const desired = checkbox.checked;
    checkbox.checked = !desired;
    checkbox.disabled = true;
    try {
      await updateUserAccess(Number(checkbox.dataset.userAccess), desired);
      await refreshAdmin();
    } catch (error) {
      byId("adminFeedback").textContent = error.message;
      checkbox.disabled = false;
    }
  });

  byId("userRows").addEventListener("click", async function (event) {
    const button = event.target.closest("[data-user-capital]");
    if (!button) return;
    const entered = window.prompt(t("adm_capital_prompt"), button.dataset.capital);
    if (entered === null) return;
    const capital = Number(entered);
    if (!/^\d+$/.test(entered.trim()) || !Number.isSafeInteger(capital)) {
      byId("adminFeedback").textContent = t("adm_capital_error");
      return;
    }
    button.disabled = true;
    try {
      await updateUserCapital(Number(button.dataset.userCapital), capital);
      await refreshAdmin();
    } catch (error) {
      byId("adminFeedback").textContent = error.message;
      button.disabled = false;
    }
  });
}


/* ---------- 7. START-UP ---------- */

// Run once, before the first draw
export function initSections(renderDashboard) {
  dashboardRenderer = renderDashboard;
  loadMine();
  loadPlan();
  initInvestments(renderDashboard);
  initProjects();
  initInvest();
  initProfile();
  initAdmin();
}

// Run on every language change
export function renderSections() {
  renderInvestments();
  renderProjects();
  renderAnalytics();
  renderProfile();
  renderAdmin();
}