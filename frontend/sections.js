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

function investLimit() { return Math.round(DEMO.capital * investPct / 100); }
function investLeft()  { return Math.max(0, investLimit() - totalInvested()); }

// The lowest % allowed: money already in properties cannot be taken back here
function minInvestPct() { return Math.ceil(totalInvested() * 100 / DEMO.capital); }

// The most the investor can put into this project right now
function maxInvest(p) { return Math.min(projectNeed(p), investLeft()); }

/* splits = { projectId: { categoryKey: % of MY money in that property } } */
const splits = {};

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
  DEMO.categories.forEach(function (c) {
    c.share = Math.round(categoryAmount(c.key) / DEMO.capital * 1000) / 10;
  });
}

function loadMine() {
  try {
    const saved = JSON.parse(localStorage.getItem("rem-mine"));
    if (saved) Object.keys(saved).forEach(function (id) { mine[id] = saved[id]; });
  } catch (e) { /* nothing saved yet */ }
  try {
    const savedSplits = JSON.parse(localStorage.getItem("rem-splits"));
    if (savedSplits) Object.keys(savedSplits).forEach(function (id) { splits[id] = savedSplits[id]; });
    const savedPct = localStorage.getItem("rem-invest-pct");
    if (savedPct !== null) investPct = Number(savedPct);
  } catch (e) { /* nothing saved yet */ }
  investPct = Math.max(investPct, minInvestPct());
}

function saveMine() {
  try {
    localStorage.setItem("rem-mine", JSON.stringify(mine));
    localStorage.setItem("rem-splits", JSON.stringify(splits));
    localStorage.setItem("rem-invest-pct", investPct);
  } catch (e) { /* ignore */ }
}

// Recalculate every project from its starting numbers + my investments.
// An active project that reaches 100% moves to Completed automatically.
function syncProjects() {
  DEMO.projects.forEach(function (p) {
    if (p.startStatus === undefined) { p.startStatus = p.status; p.startInvested = p.invested; }
    if (p.startStatus !== "active") return;

    p.invested = p.startInvested + myAmount(p.id);
    p.progress = Math.min(100, Math.floor(p.invested / p.target * 100));
    p.status = p.invested >= p.target ? "completed" : "active";
    if (p.status === "completed") p.progress = 100;
  });
}

function refreshAll() {
  renderDashboard();
  renderProjects();
  renderInvestments();
  renderAnalytics();
  renderAdmin();
}


/* ---------- 2. MY INVESTMENTS ---------- */

let openSplit = null;        // id of the property whose split is open

function formatShare(value) {
  const locale = currentLang === "mk" ? "mk-MK" : "en-IE";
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
      if (document.activeElement !== field || Number(field.value) > share) field.value = share;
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
function setSplit(id, key, value) {
  const others = splitTotal(id) - (splitOf(id)[key] || 0);
  const share = Math.max(0, Math.min(100 - others, Math.round(Number(value) || 0)));
  if (!splits[id]) splits[id] = {};
  splits[id][key] = share;
  saveMine();
  applySplits();
  renderDashboard();
  renderAnalytics();
  updateInvestments();
}

function setInvestPct(value) {
  investPct = Math.max(minInvestPct(), Math.min(100, Math.round(Number(value) || 0)));
  saveMine();
  updateInvestments();
}

function initInvestments() {
  byId("pctRange").addEventListener("input", function (e) { setInvestPct(e.target.value); });
  byId("pctNumber").addEventListener("input", function (e) { setInvestPct(e.target.value); });
  byId("pctNumber").addEventListener("change", function (e) { e.target.value = investPct; });

  const list = byId("myInvestList");

  list.addEventListener("click", function (e) {
    const head = e.target.closest(".prop-head");
    if (!head) return;
    const id = Number(head.closest(".prop").dataset.id);
    openSplit = openSplit === id ? null : id;
    renderInvestments();
    list.querySelector('.prop[data-id="' + id + '"] .prop-head').focus();
  });

  function changed(e) {
    const id = Number(e.target.closest(".prop").dataset.id);
    const key = e.target.closest(".cat-card").dataset.key;
    setSplit(id, key, e.target.value);
  }
  list.addEventListener("input", function (e) {
    if (e.target.matches(".cat-range, .cat-number")) changed(e);
  });
  list.addEventListener("change", function (e) {
    if (e.target.matches(".cat-number")) {          // show the value that was really saved
      const id = Number(e.target.closest(".prop").dataset.id);
      e.target.value = splitOf(id)[e.target.closest(".cat-card").dataset.key] || 0;
    }
    if (!e.target.matches(".cat-check")) return;
    const id = Number(e.target.closest(".prop").dataset.id);
    const key = e.target.closest(".cat-card").dataset.key;
    setSplit(id, key, e.target.checked ? 100 - splitTotal(id) : 0);   // ticking takes what is left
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
  if (p.image) return '<img src="' + p.image + '" alt="' + p.name + '">';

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

  return '<svg class="art" viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice" role="img" aria-label="' + p.name + '">' +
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
    DEMO.categories.map(function (c) { return '<option value="' + c.key + '">' + t(c.key) + "</option>"; }).join("");
  select.value = projectView.filter;

  const shown = all.filter(function (p) {
    return p.status === projectView.tab && (projectView.filter === "all" || p.cat === projectView.filter);
  });

  byId("projectGrid").innerHTML = shown.map(function (p) {
    const done = p.status === "completed";
    return '<article class="card project-card">' +
      '<div class="project-media">' + projectArt(p) + statusLabel(p) + "</div>" +
      '<div class="project-body">' +
        '<span class="project-cat">' + t(p.cat) + "</span>" +
        "<h3>" + p.name + "</h3>" +
        '<p class="project-place"><svg class="icon"><use href="#i-pin"/></svg>' + t(p.place) + "</p>" +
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
  const done = p.status === "completed";
  const dialog = byId("projectDialog");

  dialog.innerHTML =
    '<div class="dialog-media">' + projectArt(p) + statusLabel(p) +
      '<button class="dialog-close" type="button" aria-label="' + t("proj_close") + '"><svg class="icon"><use href="#i-close"/></svg></button></div>' +
    '<div class="dialog-body">' + (flash ? '<p class="flash" role="status">' + flash + "</p>" : "") +
      '<div><span class="project-cat">' + t(p.cat) + "</span><h2>" + p.name + "</h2>" +
        '<p class="project-place"><svg class="icon"><use href="#i-pin"/></svg>' + t(p.place) + "</p></div>" +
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
        [1, 2, 3].map(function (n) { return "<li><div>" + t("upd_" + n) + "<span>" + t("when_" + n) + "</span></div></li>"; }).join("") +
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
function submitInvestment(p, form) {
  const msg = form.querySelector(".invest-msg");
  const amount = Number(form.querySelector(".invest-amount").value.replace(/\D/g, ""));
  const need = projectNeed(p);
  const available = investLeft();
  let error = "";

  if (!amount) error = t("err_empty");
  else if (amount > need) error = t("err_need").replace("{v}", formatEuro(need));          // never above the required amount
  else if (amount > available) error = t("err_limit").replace("{v}", formatEuro(available));

  if (error) { msg.textContent = error; msg.className = "invest-msg is-error"; return; }

  mine[p.id] = myAmount(p.id) + amount;
  saveMine();
  syncProjects();                         // moves the project to Completed at 100%
  applySplits();                          // the split % now covers a bigger amount
  openSplit = p.id;                       // ready to split in My Investments
  refreshAll();                           // counts, bars and numbers everywhere

  let note = t("ok_invest").replace("{v}", formatEuro(amount));
  if (p.status === "completed") note += " " + t("ok_completed");
  openProject(p.id, note);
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
    if (form) submitInvestment(projectById(form.dataset.project), form);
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
  byId("nameInput").addEventListener("input", renderProfile);
  document.querySelectorAll('input[name="visibility"]').forEach(function (r) {
    r.addEventListener("change", renderProfile);
  });
}


/* ---------- 6. ADMIN PANEL ---------- */

function renderAdmin() {
  const a = DEMO.admin;

  byId("adminStats").innerHTML = [
    ["adm_stat_users", a.users.length],
    ["adm_stat_plans", a.plans.length],
    ["adm_stat_projects", DEMO.projects.length],
    ["adm_stat_cats", DEMO.categories.length]
  ].map(function (s) {
    return '<div class="stat card"><p class="label">' + t(s[0]) + '</p><p class="stat-value">' + s[1] + "</p></div>";
  }).join("");

  byId("planRows").innerHTML = a.plans.map(function (p) {
    return '<li><span class="row-avatar">' + initials(p.who) + "</span>" +
      '<div class="grow"><strong>' + p.who + "</strong><span>" + formatEuro(p.capital) + " · " + t("adm_cats_n").replace("{n}", p.cats) + "</span></div>" +
      '<div class="actions"><button class="btn btn--small" type="button">' + t("adm_approve") + "</button>" +
      '<button class="btn btn--small btn--ghost" type="button">' + t("adm_changes") + "</button></div></li>";
  }).join("");

  byId("userRows").innerHTML = a.users.map(function (u) {
    return '<li><span class="row-avatar">' + initials(u.name) + "</span>" +
      '<div class="grow"><strong>' + u.name + "</strong><span>" + t(u.role) + "</span></div>" +
      '<label class="switch"><input type="checkbox" ' + (u.access ? "checked" : "") + ' aria-label="' + u.name + '"><span></span></label></li>';
  }).join("");

  byId("categoryRows").innerHTML = DEMO.categories.map(function (c) {
    return '<li><div class="grow"><strong>' + t(c.key) + "</strong><span>" + t("inv_hist") + " " + formatPercent(c.historical) + "</span></div>" +
      '<button class="link-btn" type="button">' + t("adm_edit") + "</button></li>";
  }).join("");

  byId("projectRows").innerHTML = DEMO.projects.slice(0, 5).map(function (p) {
    return '<li><div class="grow"><strong>' + p.name + "</strong><span>" + t("status_" + p.status) + "</span></div>" +
      '<button class="link-btn" type="button">' + t("adm_edit") + "</button></li>";
  }).join("");

  byId("auditList").innerHTML = a.audit.map(function (x) {
    return "<li><span><strong>" + x.who + "</strong> " + t(x.text) + "</span><time>" + x.when + "</time></li>";
  }).join("");
}


/* ---------- 7. START-UP ---------- */

// Run once, before the first draw
function initSections() {
  loadMine();
  syncProjects();
  applySplits();
  initInvestments();
  initProjects();
  initInvest();
  initProfile();
}

// Run on every language change
function renderSections() {
  renderInvestments();
  renderProjects();
  renderAnalytics();
  renderProfile();
  renderAdmin();
}