/* VIEWS: what each section shows. One function per section,
   then ACTIONS (button clicks) and INPUTS (typing / sliders). */
const sum = list => Object.values(list).reduce((a, b) => a + Number(b || 0), 0);
const allocTotal = () => db.categories.reduce((s, c) => s + (Number(db.plan.alloc[c.id]) || 0), 0);
const catIndex = id => Math.max(0, db.categories.findIndex(c => c.id === id));
const percent = p => (p.goal ? Math.min(100, Math.round(p.raised / p.goal * 100)) : 0);
const tag = kind => `<span class="tag ${kind}">${t('k_' + kind)}</span>`;

let projectTab = 'active';
let openProject = null;
let adminTab = 'projects';

/* ---------- DASHBOARD (fully working) ---------- */
function dashboardView() {
  const { plan, projects, categories } = db;
  const total = allocTotal();
  const parts = categories.filter(c => plan.alloc[c.id] > 0);
  const steps = [
    [!!profile.name, t('step1'), 'profile'],
    [plan.confirmed, t('step2'), 'investments'],
    [false, t('step3'), 'projects']
  ];
  const stat = (label, value, cls = '') => `<div class="stat ${cls}"><small>${label}</small><b>${value}</b></div>`;

  return `
    <section class="hero">
      <h2>${t('welcome')}${profile.name ? ', ' + esc(profile.name) : ''}</h2>
      <p>${t('heroText')}</p>
      <a class="btn light" href="#investments">${t('editPlan')}</a>
    </section>

    <div class="stats">
      ${stat(t('totalCapital'), eur(plan.capital), 'big')}
      ${stat(t('allocated'), total + '%')}
      ${stat(t('planStatus'), plan.confirmed ? t('confirmed') : t('draft'))}
      ${stat(t('activeProjects'), projects.filter(p => p.status === 'active').length)}
    </div>

    <div class="split">
      <article class="card">
        <h3>${t('yourAllocation')}</h3>
        ${parts.length ? `
          <div class="stack">${parts.map(c => `<i class="s${catIndex(c.id) % 4}" style="width:${plan.alloc[c.id]}%"></i>`).join('')}</div>
          <ul class="legend">${parts.map(c => `
            <li><i class="dot s${catIndex(c.id) % 4}"></i><span>${c[ui.lang]}</span>
            <b>${plan.alloc[c.id]}%</b><em>${eur(plan.capital * plan.alloc[c.id] / 100)}</em></li>`).join('')}</ul>`
          : `<p class="empty">${t('noAlloc')}</p>`}
      </article>
      <article class="card">
        <h3>${t('nextSteps')}</h3>
        <ul class="steps">${steps.map(([done, label, link]) => `
          <li class="${done ? 'done' : ''}"><a href="#${link}"><span class="check"></span>${label}</a></li>`).join('')}</ul>
      </article>
    </div>

    <article class="card">
      <h3>${t('featured')}</h3>
      <div class="mini-list">${projects.filter(p => p.status === 'active').slice(0, 3).map(p => `
        <a class="mini" href="#projects" data-action="open-project" data-v="${p.id}">
          <div><b>${esc(p.title)}</b><small>${catName(p.category)}, ${esc(p.location)}</small></div>
          <div class="bar"><i style="width:${percent(p)}%"></i></div>
          <span>${percent(p)}% ${t('funded')}</span>
        </a>`).join('')}</div>
    </article>`;
}

/* ---------- MY INVESTMENTS ---------- */
function planFooter(total) {
  const ok = total === 100;
  return `<div class="total ${ok ? 'ok' : 'bad'}"><span>${t('totalAlloc')}</span><b>${total}%</b></div>
          <p class="hint">${ok ? t('ready') : t('mustBe100')}</p>`;
}
function investmentsView() {
  const { plan, categories } = db;
  const total = allocTotal();
  return `
    <article class="card">
      <label class="field">${t('capitalEur')}
        <input type="number" min="0" step="100" value="${plan.capital}" data-input="capital"></label>
    </article>
    <article class="card">
      ${categories.map(c => `
        <div class="alloc-row">
          <b>${c[ui.lang]}</b>
          <input type="range" min="0" max="100" value="${plan.alloc[c.id] || 0}" data-input="alloc" data-cat="${c.id}">
          <input type="number" min="0" max="100" value="${plan.alloc[c.id] || 0}" data-input="alloc" data-cat="${c.id}">
          <span data-eur="${c.id}">${eur(plan.capital * (plan.alloc[c.id] || 0) / 100)}</span>
        </div>`).join('')}
      <div id="planFooter">${planFooter(total)}</div>
      <div class="actions">
        <button class="btn" id="confirmBtn" data-action="confirm-plan" ${total === 100 ? '' : 'disabled'}>${t('confirmPlan')}</button>
        ${plan.confirmed ? `<span class="badge ok">${t('confirmed')}</span>` : `<span class="hint">${t('autosave')}</span>`}
      </div>
    </article>`;
}
function refreshPlan() {
  db.categories.forEach(c => {
    const el = $(`[data-eur="${c.id}"]`);
    if (el) el.textContent = eur(db.plan.capital * (db.plan.alloc[c.id] || 0) / 100);
  });
  $('#planFooter').innerHTML = planFooter(allocTotal());
  $('#confirmBtn').disabled = allocTotal() !== 100;
}

/* ---------- PROJECTS ---------- */
function projectCard(p) {
  return `
    <article class="project" role="button" tabindex="0" data-action="open-project" data-v="${p.id}">
      <div class="thumb t${catIndex(p.category) % 4}"><span class="chip">${catName(p.category)}</span></div>
      <div class="body">
        <h3>${esc(p.title)}</h3>
        <p class="muted">${esc(p.location)}</p>
        <dl>
          <div><dt>${t('invested')}</dt><dd>${eur(p.raised)}</dd></div>
          <div><dt>${t('targetReturn')}</dt><dd>${p.target}%</dd></div>
        </dl>
        <div class="bar"><i style="width:${percent(p)}%"></i></div>
        <small>${percent(p)}% ${t('funded')}</small>
      </div>
    </article>`;
}
function projectDetail(p) {
  const ups = db.updates.filter(u => u.project === p.id);
  return `
    <button class="btn ghost" data-action="back">${t('back')}</button>
    <article class="card detail">
      <div class="thumb big t${catIndex(p.category) % 4}"></div>
      <span class="badge ${p.status === 'active' ? 'ok' : 'warn'}">${t('status')}: ${t(p.status)}</span>
      <h2>${esc(p.title)}</h2>
      <p class="muted">${catName(p.category)}, ${esc(p.location)}</p>
      <dl class="facts">
        <div><dt>${t('invested')}</dt><dd>${eur(p.raised)}</dd></div>
        <div><dt>${t('goal')}</dt><dd>${eur(p.goal)}</dd></div>
        <div><dt>${t('targetReturn')}</dt><dd>${p.target}% ${tag('target')}</dd></div>
      </dl>
      <div class="bar"><i style="width:${percent(p)}%"></i></div>
      <h3>${t('updates')}</h3>
      <ul class="timeline">${ups.map(u => `<li><b>${esc(u.title)}</b><small>${esc(u.date)}</small></li>`).join('') || `<li class="empty">${t('noUpdates')}</li>`}</ul>
    </article>`;
}
function projectsView() {
  const p = db.projects.find(x => x.id === openProject);
  if (p) return projectDetail(p);
  openProject = null;
  const list = db.projects.filter(x => x.status === projectTab);
  return `
    <div class="tabs">${['active', 'completed'].map(k =>
      `<button class="${k === projectTab ? 'on' : ''}" data-action="project-tab" data-v="${k}">${t(k)}</button>`).join('')}</div>
    <div class="cards">${list.map(projectCard).join('') || `<p class="empty">${t('noProjects')}</p>`}</div>`;
}

/* ---------- ANALYTICS ---------- */
function analyticsView() {
  const mean = list => (list.length ? sum(list) / list.length : 0);
  const rows = db.categories.map(c => ({
    c,
    hist: mean(db.performance.filter(x => x.category === c.id).map(x => +x.ret)),
    goal: mean(db.projects.filter(p => p.category === c.id).map(p => +p.target)),
    weight: Number(db.plan.alloc[c.id]) || 0
  }));
  const weighted = rows.reduce((s, r) => s + r.hist * r.weight / 100, 0);
  const best = rows.slice().sort((a, b) => b.hist - a.hist)[0];
  return `
    <article class="card">
      <h3>${t('weighted')} ${tag('simulated')}</h3>
      <p class="big-number">${weighted.toFixed(2)}%</p>
      <p class="hint">${t('weightedNote')}</p>
    </article>
    <article class="card">
      ${rows.map(r => `
        <div class="perf">
          <b>${r.c[ui.lang]}</b>
          <div class="bars">
            <div class="bar"><i style="width:${r.hist * 10}%"></i></div>
            <div class="bar alt"><i style="width:${r.goal * 10}%"></i></div>
          </div>
          <span>${r.hist.toFixed(1)}% ${tag('historical')}<br>${r.goal.toFixed(1)}% ${tag('target')}</span>
        </div>`).join('')}
    </article>
    <div class="split">
      <article class="card">
        <h3>${t('insights')}</h3>
        <ul class="plain">
          ${best ? `<li>${t('insightBest')} <b>${best.c[ui.lang]}</b> (${best.hist.toFixed(1)}%).</li>` : ''}
          <li>${t('insightPlan')} <b>${allocTotal()}%</b>.</li>
          <li>${tag('actual')} ${t('noActual')}</li>
        </ul>
      </article>
      <article class="card">
        <ul class="plain">${['actual', 'historical', 'target', 'simulated'].map(k => `<li>${tag(k)} ${t('d_' + k)}</li>`).join('')}</ul>
      </article>
    </div>`;
}

/* ---------- PROFILE AND PRIVACY (starts empty) ---------- */
function profileView() {
  const radio = (v, label) => `<label class="choice"><input type="radio" name="vis" value="${v}" ${profile.visibility === v ? 'checked' : ''}> ${label}</label>`;
  return `
    <article class="card form">
      <label class="field">${t('displayName')}
        <input id="pName" value="${esc(profile.name)}" placeholder="${t('namePh')}"></label>
      <fieldset><legend>${t('visibility')}</legend>${radio('visible', t('visible'))}${radio('anonymous', t('anonymous'))}</fieldset>
      <p class="note">${t('privacyNote')}</p>
      <div class="actions">
        <button class="btn" data-action="save-profile">${t('saveProfile')}</button>
        <button class="btn ghost" data-action="delete-profile">${t('deleteProfile')}</button>
      </div>
      <p class="hint">${t('deleteNote')}</p>
    </article>`;
}

/* ---------- ADMIN PANEL (fully editable) ----------
   Each tab = the fields to edit [name, type] and a blank new row.
   Types: text, number, date, 'cat' (category list), 'proj' (project list), or an array of choices. */
const ADMIN = {
  projects: { fields: [['title', 'text'], ['location', 'text'], ['category', 'cat'], ['status', ['active', 'completed']], ['raised', 'number'], ['goal', 'number'], ['target', 'number']],
              blank: () => ({ title: 'New project', location: '', category: db.categories[0] && db.categories[0].id, status: 'active', raised: 0, goal: 0, target: 0 }) },
  plans:    { review: true },
  users:    { fields: [['name', 'text'], ['email', 'text'], ['access', ['allowed', 'blocked']]],
              blank: () => ({ name: 'New user', email: '', access: 'allowed' }) },
  categories: { fields: [['en', 'text'], ['mk', 'text']], blank: () => ({ en: 'New category', mk: 'Нова категорија' }) },
  updates:  { fields: [['project', 'proj'], ['title', 'text'], ['date', 'date']],
              blank: () => ({ project: db.projects[0] && db.projects[0].id, title: 'New update', date: new Date().toISOString().slice(0, 10) }) },
  performance: { fields: [['category', 'cat'], ['year', 'number'], ['ret', 'number']],
              blank: () => ({ category: db.categories[0] && db.categories[0].id, year: new Date().getFullYear(), ret: 0 }) }
};

function adminField(tab, row, [name, type]) {
  const attrs = `data-input="admin" data-tab="${tab}" data-id="${row.id}" data-f="${name}"`;
  let control;
  if (type === 'cat' || type === 'proj' || Array.isArray(type)) {
    const options = type === 'cat' ? db.categories.map(c => [c.id, c[ui.lang]])
      : type === 'proj' ? db.projects.map(p => [p.id, p.title])
      : type.map(o => [o, t(o)]);
    control = `<select ${attrs}>${options.map(([v, l]) => `<option value="${v}" ${row[name] === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  } else {
    control = `<input type="${type}" ${attrs} value="${esc(row[name])}">`;
  }
  return `<label class="field">${t('f_' + name)}${control}</label>`;
}
function adminView() {
  const cfg = ADMIN[adminTab];
  const rows = db[adminTab];
  const body = cfg.review
    ? rows.map(r => `
        <div class="row review">
          <div><b>${esc(r.user)}</b><small>${eur(r.capital)}: ${esc(r.summary)}</small></div>
          <span class="badge ${r.status === 'approved' ? 'ok' : r.status === 'rejected' ? 'warn' : ''}">${t(r.status)}</span>
          <div class="actions">
            <button class="btn small" data-action="plan-status" data-id="${r.id}" data-v="approved">${t('approve')}</button>
            <button class="btn small ghost" data-action="plan-status" data-id="${r.id}" data-v="rejected">${t('reject')}</button>
          </div>
        </div>`).join('')
    : rows.map(r => `
        <div class="row">
          <div class="fields">${cfg.fields.map(f => adminField(adminTab, r, f)).join('')}</div>
          <button class="btn small ghost" data-action="remove-row" data-id="${r.id}">${t('remove')}</button>
        </div>`).join('');
  return `
    <div class="tabs scroll">${Object.keys(ADMIN).map(k =>
      `<button class="${k === adminTab ? 'on' : ''}" data-action="admin-tab" data-v="${k}">${t('a_' + k)}</button>`).join('')}</div>
    <article class="card admin">
      ${body || `<p class="empty">${t('noRows')}</p>`}
      ${cfg.review ? '' : `<button class="btn" data-action="add-row">${t('add')}</button>`}
    </article>`;
}

const VIEWS = {
  dashboard: dashboardView, investments: investmentsView, projects: projectsView,
  analytics: analyticsView, profile: profileView, admin: adminView
};

/* ---------- BUTTON CLICKS ---------- */
const ACTIONS = {
  'confirm-plan'() {
    db.plan.confirmed = true;
    const summary = db.categories.filter(c => db.plan.alloc[c.id] > 0).map(c => `${c.en} ${db.plan.alloc[c.id]}`).join(', ');
    db.plans = db.plans.filter(p => !p.mine);
    db.plans.push({ id: uid(), mine: true, user: profile.name || t('you'), capital: db.plan.capital, summary, status: 'pending' });
    saveDb(); render();
  },
  'project-tab'(el) { projectTab = el.dataset.v; render(); },
  'open-project'(el) { openProject = el.dataset.v; if (current !== 'projects') location.hash = 'projects'; else render(); },
  back() { openProject = null; render(); },
  'save-profile'() {
    const chosen = document.querySelector('input[name="vis"]:checked');
    profile = { name: $('#pName').value.trim(), visibility: chosen ? chosen.value : '' };
    saveProfile(); toast(t('saved'));
  },
  'delete-profile'() {
    if (!confirm(t('confirmDelete'))) return;
    profile = { name: '', visibility: '' };   // only the profile is cleared, db stays untouched
    saveProfile(); render(); toast(t('deleted'));
  },
  'admin-tab'(el) { adminTab = el.dataset.v; render(); },
  'add-row'() { db[adminTab].push({ id: uid(), ...ADMIN[adminTab].blank() }); saveDb(); render(); },
  'remove-row'(el) { db[adminTab] = db[adminTab].filter(r => r.id !== el.dataset.id); saveDb(); render(); },
  'plan-status'(el) { db.plans.find(p => p.id === el.dataset.id).status = el.dataset.v; saveDb(); render(); }
};

/* ---------- TYPING AND SLIDERS ---------- */
const INPUTS = {
  capital(el) {
    db.plan.capital = Math.max(0, Number(el.value) || 0);
    db.plan.confirmed = false; saveDb(); refreshPlan();
  },
  alloc(el) {
    const v = Math.min(100, Math.max(0, Number(el.value) || 0));
    db.plan.alloc[el.dataset.cat] = v;
    document.querySelectorAll(`[data-cat="${el.dataset.cat}"]`).forEach(x => { if (x !== el) x.value = v; });
    db.plan.confirmed = false; saveDb(); refreshPlan();
  },
  admin(el) {
    const row = db[el.dataset.tab].find(r => r.id === el.dataset.id);
    if (row) { row[el.dataset.f] = el.type === 'number' ? Number(el.value) : el.value; saveDb(); }
  }
};
