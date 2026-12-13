import { DEMO } from "./data.js";
import { formatEuro, formatPercent, t } from "./shared.js";
import {
  getAdminSummary,
  investInProject,
  reviewPlan,
  saveInvestmentSettings,
  saveProjectSplits,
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

/* The investor first chooses what % of the account can be invested. */
let investPct = DEMO.investablePercent;
let savedInvestPct = investPct;

function investLimit() { return Math.round(DEMO.capital * investPct / 100); }
function investLeft()  { return Math.max(0, investLimit() - totalInvested()); }

// The lowest % allowed: money already in properties cannot be taken back here
function minInvestPct() {
  return DEMO.capital > 0 ? Math.min(100, Math.ceil(totalInvested() * 100 / DEMO.capital)) : 0;
}

// The most the investor can put into this project right now
function maxInvest(p) { return Math.min(projectNeed(p), investLeft()); }

/* splits = { projectId: { categoryKey: % of MY money in that property } } */
const splits = {};
const savedSplits = {};
const splitSaveQueues = {};

function splitOf(id) { return splits[id] || {}; }

function splitTotal(id) {
  return DEMO.categories.reduce(function (sum, c) { return sum + (splitOf(id)[c.key] || 0); }, 0);
}

// Euros from all properties that are assigned to one category
function categoryAmount(key) {
  return Object.keys(mine).reduce(function (sum, id) { return sum + mine[id] * (splitOf(id)[key] || 0) / 100; }, 0);
}

// share = % of the TOTAL capital. The Dashboard and Analytics read it.
function applySplits() {
  const amounts = {};
  DEMO.categories.forEach(function (c) {
    amounts[c.key] = categoryAmount(c.key);
    c.share = DEMO.capital > 0 ? Math.round(amounts[c.key] / DEMO.capital * 1000) / 10 : 0;
  });
  DEMO.categoryAmounts = amounts;
}

function loadMine() {
  Object.keys(mine).forEach(function (id) { delete mine[id]; });
  Object.keys(splits).forEach(function (id) { delete splits[id]; });
  Object.keys(savedSplits).forEach(function (id) { delete savedSplits[id]; });
  (DEMO.myInvestments || []).forEach(function (investment) {
    mine[investment.project_id] = Number(investment.amount);
    splits[investment.project_id] = { ...(investment.splits || {}) };
    savedSplits[investment.project_id] = { ...(investment.splits || {}) };
  });
  investPct = Number(DEMO.investablePercent);
  if (!Number.isFinite(investPct)) investPct = 50;
  investPct = Math.max(investPct, minInvestPct());
  savedInvestPct = investPct;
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

let openSplit = null;        // id of the property whose split is open

function formatShare(value) {
  const locale = document.documentElement.lang === "mk" ? "mk-MK" : "en-IE";
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(value) + "%";
}

// One category row (checkbox, slider, number) inside an open property
function splitRow(c) {
  return '<div class="cat-card" data-key="' + c.key + '">' +
    '<label class="cat-head">' +
      '<input type="checkbox" class="cat-check">' +
      '<span class="cat-box"><svg class="icon"><use href="#i-check"/></svg></span>' +
      '<span class="cat-name">' + t(c.key) + "</span>" +
      '<span class="cat-hist">' + t("inv_hist") + " " + formatPercent(c.historical) + "</span>" +
    "</label>" +
    '<div class="cat-controls">' +
      '<input type="range" class="cat-range" min="0" max="100" step="1" aria-label="' + t(c.key) + '">' +
      '<label class="pct-field"><input type="number" class="cat-number" min="0" max="100" aria-label="' + t(c.key) + ' %"> %</label>' +
    "</div>" +
    '<p class="cat-amount"></p>' +
  "</div>";
}

// Draw the list of properties the investor has put money into
function renderInvestments() {
  const owned = DEMO.projects.filter(function (p) { return myAmount(p.id) > 0; });
  const list = byId("myInvestList");

  list.innerHTML = owned.map(function (p) {
    const open = p.id === openSplit;
    return '<article class="card prop' + (open ? " is-open" : "") + '" data-id="' + p.id + '">' +
      '<button class="prop-head" type="button" aria-expanded="' + open + '">' +
        '<span class="prop-name"><strong>' + p.name + "</strong>" +
          "<span>" + t(p.place) + " · " + t("status_" + p.status) + "</span></span>" +
        '<span class="prop-money"><strong>' + formatEuro(myAmount(p.id)) + '</strong><span class="prop-done"></span></span>' +
        '<svg class="icon prop-arrow"><use href="#i-arrow"/></svg>' +
      "</button>" +
      (open ? '<div class="prop-body"><p class="fineprint">' + t("split_hint").replace("{v}", formatEuro(myAmount(p.id))) + "</p>" +
        '<div class="unit-summary"></div>' +
        '<div class="cat-list">' + DEMO.categories.map(splitRow).join("") + "</div>" +
        '<p class="plan-status" role="status"></p></div>' : "") +
    "</article>";
  }).join("") ||
    '<div class="card empty"><p>' + t("my_empty") + '</p><a class="btn" href="#projects">' + t("review_projects") + "</a></div>";

  byId("capitalFixed").textContent = formatEuro(DEMO.capital);
  updateInvestments();
}

// Summary of ONE property: how its money is split between the categories
function unitSummary(id) {
  const amount = myAmount(id);
  let bar = "";
  let rows = "";

  function row(dot, label, share) {
    return "<li" + (share ? "" : ' class="is-muted"') + '><span class="dot ' + dot + '"></span><span>' + label + "</span>" +
      "<strong>" + formatShare(share) + " · " + formatEuro(amount * share / 100) + "</strong></li>";
  }

  DEMO.categories.forEach(function (c, i) {
    const share = splitOf(id)[c.key] || 0;
    if (share) bar += '<span class="alloc-seg alloc-seg--' + (i + 1) + '" style="width:' + share + '%"></span>';
    rows += row("alloc-seg--" + (i + 1), t(c.key), share);
  });
  rows += row("dot--rest", t("unit_rest"), 100 - splitTotal(id));

  return '<h3 class="mini-title">' + t("unit_summary") + "</h3>" +
    '<div class="alloc-bar" aria-hidden="true">' + bar + "</div>" +
    '<ul class="alloc-legend">' + rows + "</ul>";
}

// Refresh every number on the page (keeps the sliders in place while dragging)
function updateInvestments() {
  const invested = totalInvested();

  // how much of the account can be invested
  const range = byId("pctRange");
  const number = byId("pctNumber");
  range.value = investPct;
  if (document.activeElement !== number || Number(number.value) > 100) number.value = investPct;
  byId("pctAmount").innerHTML = "= <strong>" + formatEuro(investLimit()) + "</strong>";

  // summary
  const used = investLimit() ? Math.min(100, Math.round(invested / investLimit() * 100)) : 0;
  byId("totalPct").textContent = used + "%";
  byId("ringFill").style.strokeDashoffset = 276.46 * (1 - used / 100);
  byId("sumAllocated").textContent = formatEuro(invested);
  byId("sumRemaining").textContent = formatEuro(investLeft());
  byId("sumInvested").textContent = formatEuro(DEMO.capital - investLimit());
  byId("sumSections").innerHTML = DEMO.categories.map(function (c) {
    return "<li" + (c.share ? "" : ' class="is-muted"') + "><span>" + t(c.key) + "</span><strong>" + formatShare(c.share) + "</strong></li>";
  }).join("");

  // each property
  document.querySelectorAll(".prop").forEach(function (card) {
    const id = Number(card.dataset.id);
    const total = splitTotal(id);
    card.querySelector(".prop-done").textContent = t("split_done").replace("{v}", total);

    card.querySelectorAll(".cat-card").forEach(function (row) {
      const share = splitOf(id)[row.dataset.key] || 0;
      row.classList.toggle("is-on", share > 0);
      row.querySelector(".cat-check").checked = share > 0;
      row.querySelector(".cat-check").disabled = share === 0 && total >= 100;
      row.querySelector(".cat-range").value = share;
      const field = row.querySelector(".cat-number");
      if (document.activeElement !== field) field.value = share;
      row.querySelector(".cat-amount").innerHTML = "= <strong>" + formatEuro(myAmount(id) * share / 100) + "</strong>";
    });

    const summary = card.querySelector(".unit-summary");
    if (summary) summary.innerHTML = unitSummary(id);

    const status = card.querySelector(".plan-status");
    if (status) {
      status.classList.toggle("is-valid", total === 100);
      status.textContent = total === 100 ? t("split_full")
        : t("split_left").replace("{v}", 100 - total).replace("{e}", formatEuro(myAmount(id) * (100 - total) / 100));
    }
  });
}

// One property can never be split into more than 100%
function setSplit(id, key, value, persist) {
  const others = splitTotal(id) - (splitOf(id)[key] || 0);
  const share = Math.max(0, Math.min(100 - others, Math.round(Number(value) || 0)));
  if (!splits[id]) splits[id] = {};
  splits[id][key] = share;
  applySplits();
  dashboardRenderer();
  renderAnalytics();
  updateInvestments();
  if (persist) void persistSplits(id);
}

function setInvestPct(value) {
  investPct = Math.max(minInvestPct(), Math.min(100, Math.round(Number(value) || 0)));
  updateInvestments();
}

function persistSplits(id) {
  const snapshot = { ...splitOf(id) };
  const allocations = DEMO.categories.map(function (category) {
    return { category_id: category.id, allocated: snapshot[category.key] || 0 };
  });
  splitSaveQueues[id] = (splitSaveQueues[id] || Promise.resolve()).then(async function () {
    const previous = { ...savedSplits[id] };
    try {
      await saveProjectSplits(id, allocations);
      savedSplits[id] = snapshot;
      byId("appFeedback").textContent = "";
    } catch (error) {
      if (JSON.stringify(splitOf(id)) === JSON.stringify(snapshot)) {
        splits[id] = previous;
        applySplits();
        dashboardRenderer();
        renderAnalytics();
        updateInvestments();
      }
      byId("appFeedback").textContent = error.message;
    }
  });
}

async function persistInvestPct() {
  const snapshot = investPct;
  try {
    const saved = await saveInvestmentSettings(snapshot);
    savedInvestPct = saved.investable_percent;
    DEMO.investablePercent = savedInvestPct;
    byId("appFeedback").textContent = "";
  } catch (error) {
    if (investPct === snapshot) {
      investPct = savedInvestPct;
      updateInvestments();
    }
    byId("appFeedback").textContent = error.message;
  }
}

function initInvestments() {
  byId("pctRange").addEventListener("input", function (e) { setInvestPct(e.target.value); });
  byId("pctRange").addEventListener("change", persistInvestPct);
  byId("pctNumber").addEventListener("input", function (e) { setInvestPct(e.target.value); });
  byId("pctNumber").addEventListener("change", function () {
    updateInvestments();
    void persistInvestPct();
  });

  const list = byId("myInvestList");

  list.addEventListener("click", function (e) {
    const head = e.target.closest(".prop-head");
    if (!head) return;
    const id = Number(head.closest(".prop").dataset.id);
    openSplit = openSplit === id ? null : id;
    renderInvestments();
    list.querySelector('.prop[data-id="' + id + '"] .prop-head').focus();
  });

  function changed(e, persist) {
    const id = Number(e.target.closest(".prop").dataset.id);
    const key = e.target.closest(".cat-card").dataset.key;
    setSplit(id, key, e.target.value, persist);
  }
  list.addEventListener("input", function (e) {
    if (e.target.matches(".cat-range, .cat-number")) changed(e, false);
  });
  list.addEventListener("change", function (e) {
    if (e.target.matches(".cat-range, .cat-number")) {
      const id = Number(e.target.closest(".prop").dataset.id);
      const key = e.target.closest(".cat-card").dataset.key;
      setSplit(id, key, e.target.value, true);
      e.target.value = splitOf(id)[key] || 0;
    }
    if (!e.target.matches(".cat-check")) return;
    const id = Number(e.target.closest(".prop").dataset.id);
    const key = e.target.closest(".cat-card").dataset.key;
    setSplit(id, key, e.target.checked ? 100 - splitTotal(id) : 0, true);   // ticking takes what is left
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
  const locked = investLeft() <= 0;
  return '<form class="invest-form" data-project="' + p.id + '" novalidate>' +
    '<h3 class="mini-title">' + t("inv_form_title") + "</h3>" +
    '<p class="fineprint">' + t("inv_form_limit").replace("{need}", formatEuro(need)).replace("{max}", formatEuro(max)) + "</p>" +
    (locked
      ? '<p class="invest-msg is-error">' + t("err_full") + "</p>"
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
  const submit = form.querySelector('[type="submit"]');
  const amount = Number(form.querySelector(".invest-amount").value.replace(/\D/g, ""));
  const need = projectNeed(p);
  const available = investLeft();
  let error = "";

  if (!amount) error = t("err_empty");
  else if (amount > need) error = t("err_need").replace("{v}", formatEuro(need));          // never above the required amount
  else if (amount > available) error = t("err_limit").replace("{v}", formatEuro(available));

  if (error) { msg.textContent = error; msg.className = "invest-msg is-error"; return; }

  submit.disabled = true;
  try {
    const result = await investInProject(p.id, amount);
    mine[p.id] = result.my_invested;
    p.invested = result.invested;
    p.progress = result.progress;
    p.status = result.status;
    if (!splits[p.id]) splits[p.id] = {};
    applySplits();
    openSplit = p.id;
    refreshAll();

    let note = t("ok_invest").replace("{v}", formatEuro(amount));
    if (p.status === "completed") note += " " + t("ok_completed");
    openProject(p.id, note);
  } catch (requestError) {
    msg.textContent = requestError.message;
    msg.className = "invest-msg is-error";
    submit.disabled = false;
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
    const actionKeys = {
      "user.created": "aud_user_created",
      "user.investable_percent.updated": "aud_user_investable_updated",
      "user.profile.updated": "aud_user_profile_updated",
      "plan.created": "aud_plan_created",
      "plan.status.updated": "aud_plan_status_updated",
      "plan.confirmed": "aud_plan_status_updated",
      "plan.cancelled": "aud_plan_status_updated",
      "project.investment.created": "aud_project_investment_created",
      "project.investment.splits.updated": "aud_project_splits_updated",
      "user.access.updated": "aud_user_access_updated",
      "user.capital.updated": "aud_user_capital_updated",
    };
    const action = actionKeys[x.action] ? t(actionKeys[x.action]) : t(x.action);
    const subject = x.subject ? ' <span class="audit-subject">· ' + escapeHtml(x.subject) + "</span>" : "";
    const details = auditDetails(x.action, x.changes || {});
    return "<li><div class=\"audit-entry\"><span><strong>" + escapeHtml(x.who) + "</strong> " +
      escapeHtml(action) + subject + "</span>" +
      (details ? '<small class="audit-details">' + escapeHtml(details) + "</small>" : "") +
      "</div><time>" + escapeHtml(x.when) + "</time></li>";
  }).join("");
}

function auditDetails(action, changes) {
  function value(name, raw) {
    if (name === "capital" || name === "amount" || name === "project_total") return formatEuro(raw);
    if (name === "status") return t("audit_" + raw);
    if (name === "access") return t(raw ? "audit_enabled" : "audit_disabled");
    return String(raw);
  }

  function transition(label, before, after, formatAs) {
    if (before === undefined) {
      return t(label) + ": " + value(formatAs, after);
    }
    return t(label) + ": " + value(formatAs, before) + " → " + value(formatAs, after);
  }

  if (action === "user.created") {
    return t("audit_capital") + ": " + formatEuro(changes.capital || 0);
  }
  if (action === "user.capital.updated") {
    return transition("audit_capital", changes.before, changes.after ?? changes.capital, "capital");
  }
  if (action === "user.investable_percent.updated") {
    return transition(
      "audit_limit",
      changes.before === undefined ? undefined : changes.before + "%",
      (changes.after ?? changes.investable_percent) + "%",
      "plain",
    );
  }
  if (action === "user.access.updated") {
    return transition("audit_status", changes.before, changes.after ?? changes.is_active, "access");
  }
  if (action === "user.profile.updated") {
    const before = changes.before || {};
    const after = changes.after || {};
    const nameBefore = [before.first_name, before.last_name].filter(Boolean).join(" ");
    const nameAfter = [after.first_name, after.last_name].filter(Boolean).join(" ");
    const details = [];
    if (nameBefore !== nameAfter) details.push(nameBefore + " → " + nameAfter);
    if (before.privacy !== after.privacy) {
      details.push(
        t("audit_status") + ": " +
          t(before.privacy ? "audit_privacy_public" : "audit_privacy_private") +
          " → " + t(after.privacy ? "audit_privacy_public" : "audit_privacy_private"),
      );
    }
    return details.join(" · ");
  }
  if (action === "plan.created") {
    const allocations = Object.entries(changes.allocations || {})
      .map(function (entry) { return t(entry[0]) + " " + entry[1] + "%"; })
      .join(", ");
    return [
      t("audit_status") + ": " + value("status", changes.status),
      t("audit_capital") + ": " + formatEuro(changes.capital),
      t("audit_allocation") + ": " + allocations,
    ].join(" · ");
  }
  if (action === "plan.status.updated" || action === "plan.confirmed" || action === "plan.cancelled") {
    return [
      transition("audit_status", changes.before, changes.after ?? changes.status ?? action.split(".")[1], "status"),
      changes.capital === undefined ? "" : t("audit_capital") + ": " + formatEuro(changes.capital),
    ].join(" · ");
  }
  if (action === "project.investment.created") {
    const details = [t("audit_amount") + ": " + formatEuro(changes.amount)];
    if (changes.project_invested_after !== undefined) {
      details.push(
        t("audit_project_total") + ": " + formatEuro(changes.project_invested_before) +
          " → " + formatEuro(changes.project_invested_after),
      );
    }
    if (changes.progress_after !== undefined) details.push(t("audit_progress") + ": " + changes.progress_after + "%");
    return details.join(" · ");
  }
  if (action === "project.investment.splits.updated") {
    const before = changes.before || {};
    const after = changes.after || {};
    const categories = new Set([...Object.keys(before), ...Object.keys(after)]);
    const differences = Array.from(categories).filter(function (category) {
      return (before[category] || 0) !== (after[category] || 0);
    }).map(function (category) {
      return t(category) + ": " + (before[category] || 0) + "% → " + (after[category] || 0) + "%";
    });
    return differences.join(", ") || (changes.allocation_total === undefined
      ? t("audit_no_change")
      : t("audit_allocation") + ": " + changes.allocation_total + "%");
  }
  return "";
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
  applySplits();
  initInvestments();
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