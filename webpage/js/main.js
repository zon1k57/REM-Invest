/* ============================================================
   REM Real Estate — shared interactions v2.0
   ============================================================ */
import { getProject, getProjects } from './api.js';
import { applyLanguage, getLanguage, setLanguage, translate } from './i18n.js';
import { initPropertyDetails, initPropertyListings } from './properties.js';

/* ---------- Header scroll state ---------- */
const siteHeader = document.querySelector('.site-header');
window.addEventListener('scroll', () => {
  if (siteHeader) siteHeader.classList.toggle('scrolled', window.scrollY > 8);
}, { passive: true });

document.querySelectorAll('.crumb-back').forEach(back => {
  back.addEventListener('click', event => {
    if (!document.referrer) return;
    const previousPage = new URL(document.referrer, window.location.href);
    if (previousPage.origin === window.location.origin) {
      event.preventDefault();
      window.history.back();
    }
  });
});

/* ---------- Mobile menu ---------- */
const burger = document.querySelector('.burger');
const mobileMenu = document.getElementById('mobileMenu');
if (burger && mobileMenu) {
  burger.addEventListener('click', () => {
    const open = mobileMenu.classList.toggle('open');
    burger.classList.toggle('open', open);
    document.body.style.overflow = open ? 'hidden' : '';
  });
  mobileMenu.querySelectorAll('.mm-nav a').forEach(a => a.addEventListener('click', () => {
    mobileMenu.classList.remove('open');
    burger.classList.remove('open');
    document.body.style.overflow = '';
  }));
}

/* ---------- Language selector (desktop dropdown + mobile menu) ---------- */
(function initLang() {
  const wrap = document.querySelector('.lang-wrap');
  const selectBtn = wrap ? wrap.querySelector('.lang-select') : null;

  function setOpen(open) {
    if (!wrap) return;
    wrap.classList.toggle('open', open);
    if (selectBtn) selectBtn.setAttribute('aria-expanded', String(open));
  }

  if (selectBtn) {
    selectBtn.addEventListener('click', e => {
      e.stopPropagation();
      setOpen(!wrap.classList.contains('open'));
    });
  }
  document.addEventListener('click', e => {
    if (wrap && !wrap.contains(e.target)) setOpen(false);
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') setOpen(false); });

  const opts = document.querySelectorAll('.lang-opt, .mm-lang-opt');
  opts.forEach(opt => opt.addEventListener('click', () => {
    setOpen(false);
    setLanguage(opt.dataset.code.toLowerCase());
  }));
})();

/* ---------- Reveal on scroll ---------- */
const io = new IntersectionObserver(entries => {
  entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
}, { threshold: 0.12 });
document.querySelectorAll('.reveal').forEach(el => io.observe(el));

/* ============================================================
   Generic dropdowns (filter fields, sort) — floating menu only,
   NO dim overlay. Delegated so re-rendered fields keep working.
   ============================================================ */
document.addEventListener('click', e => {
  const field = e.target.closest('.ff-field');
  if (field) {
    const ff = field.closest('.ff');
    const wasOpen = ff.classList.contains('open');
    document.querySelectorAll('.ff.open').forEach(x => x.classList.remove('open'));
    ff.classList.toggle('open', !wasOpen);
    e.stopPropagation();
    return;
  }
  /* clicks inside a dropdown on rows/checkboxes must NOT close it */
  if (e.target.closest('.pop') && (e.target.closest('.opt') || e.target.tagName === 'INPUT')) return;
  const opt = e.target.closest('.price-opt');
  if (opt) {
    const pop = opt.closest('.pop');
    const ff = pop.closest('.ff');
    pop.querySelectorAll('.price-opt').forEach(x => x.classList.remove('sel'));
    opt.classList.add('sel');
    const val = opt.dataset.val || opt.textContent.trim();
    const valEl = ff.querySelector('.ff-val');
    if (valEl) valEl.textContent = val;
    ff.classList.remove('open');
    document.dispatchEvent(new CustomEvent('rem:filter'));
    return;
  }
  const apply = e.target.closest('[data-apply]');
  if (apply) {
    const pop = document.getElementById(apply.dataset.apply + 'Pop');
    const ff = pop ? pop.closest('.ff') : null;
    if (ff) {
      const checked = [...pop.querySelectorAll('input[type=checkbox]:checked')].map(c => c.value);
      const valEl = ff.querySelector('.ff-val');
      const def = ff.dataset.default || 'Any';
      if (valEl) valEl.textContent = checked.length ? checked.join(', ') : def;
      ff.classList.remove('open');
      document.dispatchEvent(new CustomEvent('rem:filter'));
    }
    return;
  }
  const clear = e.target.closest('[data-clear]');
  if (clear) {
    const pop = document.getElementById(clear.dataset.clear + 'Pop');
    const ff = pop ? pop.closest('.ff') : null;
    if (ff) {
      pop.querySelectorAll('input[type=checkbox]').forEach(c => c.checked = false);
      const valEl = ff.querySelector('.ff-val');
      if (valEl) valEl.textContent = ff.dataset.default || 'Any';
    }
    return;
  }
  /* click outside closes every open dropdown */
  document.querySelectorAll('.ff.open').forEach(x => x.classList.remove('open'));
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') document.querySelectorAll('.ff.open').forEach(x => x.classList.remove('open'));
});

/* ============================================================
   Data: listings (placeholder content, as in the design)
   ============================================================ */
const LOCS = ['Central Skopje', 'Centar', 'Karpoš IV', 'Aerodrom', 'Novo Lisiče', 'Kisela Voda', 'Butel', 'Gazi Baba', 'Karpoš III'];
const TYPES = ['Apartment', 'House', 'Villa', 'Apartment', 'Commercial Property', 'Land', 'Apartment', 'House', 'Apartment'];
const META = [
  [3, 2, 145], [4, 2, 210], [2, 1, 86], [5, 3, 218], [2, 2, 96],
  [3, 1, 132], [4, 3, 250], [1, 1, 64], [2, 1, 85]
];
const SVG = {
  bed: '<svg viewBox="0 0 24 24"><path d="M3 7v11h2v-2h14v2h2v-8a3 3 0 0 0-3-3h-6v5H5V7H3z"/><circle cx="6.7" cy="9.6" r="1.4"/></svg>',
  bath: '<svg viewBox="0 0 24 24"><path d="M7 7a3 3 0 0 1 6 0v1H4v6a4 4 0 0 0 4 4h8a4 4 0 0 0 4-4v-2M4 10h16M7 19l-1 2m12-2 1 2"/></svg>',
  area: '<svg viewBox="0 0 24 24"><path d="M4 4h16v16H4V4zm0 5h5V4m11 5h-5V4M4 15h5v5m11-5h-5v5"/></svg>',
  type: '<svg viewBox="0 0 24 24"><path d="M3 10.5 12 3l9 7.5M5.5 9.5V20h13V9.5"/></svg>'
};

function metaRow(l) {
  return `<span>${SVG.bed}${l.meta[0]} Beds</span><span>${SVG.bath}${l.meta[1]} Bath</span><span>${SVG.area}${l.meta[2]} m²</span><span>${SVG.type}${l.type}</span>`;
}

function projectMoney(amount) {
  return new Intl.NumberFormat(getLanguage() === 'mk' ? 'mk-MK' : 'en-IE', {
    style: 'currency', currency: 'EUR', maximumFractionDigits: 0
  }).format(amount);
}

function projectCategoryName(category) {
  const name = String(category || '')
    .replace(/^cat_/, '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, char => char.toUpperCase());
  return translate(name);
}

function projectImage(project) {
  const image = String(project.image || '');
  if (!image || (/^[a-z][a-z\d+.-]*:/i.test(image) && !/^https?:\/\//i.test(image))) return '';
  return image;
}

function projectCardHTML(project) {
  const image = projectImage(project);
  const media = image
    ? `<img src="${escapeHtml(image)}" alt="${escapeHtml(project.name)}" loading="lazy">`
    : `<div class="pc-empty-image">${escapeHtml(projectCategoryName(project.category))}</div>`;
  const returnText = project.return_pct === null
    ? '' : `<span>${escapeHtml(translate(project.return_label))}: ${escapeHtml(project.return_pct)}%</span>`;
  return `
  <article class="prop-card">
    <div class="pc-media">
      <img src="${l.img}" alt="${l.title}" loading="lazy">
      <div class="badges">
        <span class="badge badge-solid">${l.deal}</span>
        <span class="badge badge-ghost">Featured</span>
      </div>
      <div class="pc-overlay">
        <h3 class="pc-title">${l.title}</h3>
        <div class="pc-meta">${metaRow(l)}</div>
      </div>
    </div>
    <div class="pc-body">
      <span class="pc-loc">${ICONS.pin}${escapeHtml(translate(project.location))}</span>
      <h3 class="pc-title">${escapeHtml(project.name)}</h3>
      <div class="pc-meta">
        <span>${escapeHtml(translate('Target:'))} ${escapeHtml(projectMoney(project.price))}</span>
        <span>${escapeHtml(translate('Funded:'))} ${escapeHtml(projectMoney(project.invested))}</span>
        ${returnText}
      </div>
      <div class="project-progress" aria-label="${escapeHtml(translate('Funding progress'))} ${project.progress}%">
        <span style="width:${project.progress}%"></span>
      </div>
      <div class="pc-foot">
          <span class="pc-price">${escapeHtml(project.progress)}% ${escapeHtml(translate('funded'))}</span>
          <a class="pc-link" href="property-details.html?id=${encodeURIComponent(project.id)}">${escapeHtml(translate('View project'))} <span class="arr">→</span></a>
      </div>
    </div>
  </article>`;
}

function propRowHTML(l) {
  return `
  <article class="pl-row">
    <div class="pl-media">
      <img src="${l.img}" alt="${l.title}" loading="lazy">
      <div class="badges"><span class="badge badge-solid">${l.deal}</span></div>
    </div>
    <div class="pl-info">
      <span class="pc-loc">${ICONS.pin}${escapeHtml(translate(project.location))}</span>
      <h3 class="pc-title">${escapeHtml(project.name)}</h3>
      <div class="pc-meta">
        <span>${escapeHtml(translate('Target:'))} ${escapeHtml(projectMoney(project.price))}</span>
        <span>${escapeHtml(translate('Funded:'))} ${escapeHtml(projectMoney(project.invested))}</span>
        <span>${escapeHtml(project.progress)}% ${escapeHtml(translate('funded'))}</span>
      </div>
    </div>
    <div class="pl-foot">
      <span class="pc-price">${project.return_pct === null ? '—' : `${escapeHtml(project.return_pct)}% ${escapeHtml(translate('return'))}`}</span>
      <a class="pc-link" href="property-details.html?id=${encodeURIComponent(project.id)}">${escapeHtml(translate('View project'))} <span class="arr">→</span></a>
    </div>
  </article>`;
}

function renderProjectResults(grid, list, pageBtns, count, result, onPage) {
  grid.innerHTML = result.items.length
    ? result.items.map(projectCardHTML).join('')
    : `<p>${escapeHtml(translate('No investment projects match these filters.'))}</p>`;
  list.innerHTML = result.items.map(projectRowHTML).join('');
  const first = result.total ? (result.page - 1) * result.page_size + 1 : 0;
  const last = Math.min(result.page * result.page_size, result.total);
  count.textContent = getLanguage() === 'mk'
    ? `Прикажани ${first}–${last} од ${result.total} проекти`
    : `Showing ${first}–${last} of ${result.total} projects`;
  pageBtns.innerHTML = '';
  const totalPages = Math.ceil(result.total / result.page_size);
  if (totalPages <= 1) return;

  const addButton = (label, page, active = false, disabled = false) => {
    const button = document.createElement('button');
    button.className = `page-btn${active ? ' active' : ''}`;
    button.textContent = label;
    button.disabled = disabled;
    button.addEventListener('click', () => onPage(page));
    pageBtns.appendChild(button);
  };
  addButton('←', result.page - 1, false, result.page === 1);
  for (let page = 1; page <= totalPages; page++) addButton(String(page), page, page === result.page);
  addButton('→', result.page + 1, false, result.page === totalPages);
}

/* ---------- Filtering helpers ---------- */
function priceBounds(val) {
  const nums = [...(val || '').matchAll(/([\d.,]+)\s*([kM])?/g)].map(m => {
    let v = parseFloat(m[1].replace(/[.,](?=\d{3}\b)/g, '').replace(',', '.')) || 0;
    if (m[2] === 'k' || m[2] === 'K') v *= 1e3;
    if (m[2] === 'M') v *= 1e6;
    return v;
  });
  if (nums.length === 0) return [0, Infinity];
  return [nums[0] || 0, nums[1] !== undefined ? nums[1] : Infinity];
}
function sizeBounds(val) {
  const range = (val || '').match(/(\d+)[–-](\d+)/);
  if (range) return [Number(range[1]), Number(range[2])];
  const limit = (val || '').match(/(\d+)/);
  if (!limit || /any size/i.test(val)) return [0, Infinity];
  const size = Number(limit[1]);
  return /under/i.test(val) ? [0, size - 1] : [size, Infinity];
}

/* ============================================================
   BUY PAGE
   ============================================================ */
function initBuyPage() {
  const grid = document.getElementById('propGrid');
  if (!grid) return;
  const list = document.getElementById('propList');
  const pageBtns = document.getElementById('pageBtns');
  const wrap = document.getElementById('resultsWrap');
  const PER = 9;

  const ALL = makeListings(27, 'For Sale', '€ 000.000');
  let page = 1;

  function setCategories(categories) {
    const checkedCategory = state.category;
    categoryPop.querySelectorAll('.opt').forEach(option => option.remove());
    categories.forEach(category => {
      const label = document.createElement('label');
      label.className = 'opt';
      label.innerHTML = `<input type="checkbox" value="${escapeHtml(category)}"${category === checkedCategory ? ' checked' : ''}> ${escapeHtml(projectCategoryName(category))}`;
      categoryPop.insertBefore(label, categoryPop.querySelector('.pop-actions'));
    });
    document.getElementById('typeVal').textContent = state.category
      ? projectCategoryName(state.category)
      : translate('All categories');
    categoryPop.querySelectorAll('input').forEach(input => input.addEventListener('change', () => {
      if (input.checked) categoryPop.querySelectorAll('input').forEach(other => {
        if (other !== input) other.checked = false;
      });
    }));
  }

  async function load() {
    const currentRequest = ++requestNumber;
    count.textContent = translate('Loading projects…');
    try {
      const result = await getProjects({
        category: state.category || undefined,
        min_price: state.minPrice,
        max_price: state.maxPrice,
        sort: state.sort,
        page,
        page_size: 9
      });
      if (currentRequest !== requestNumber) return;
      setCategories(result.categories);
      renderProjectResults(grid, list, pageBtns, count, result, nextPage => {
        page = nextPage;
        load();
        window.scrollTo({ top: 380, behavior: 'smooth' });
      });
    } catch (error) {
      if (currentRequest !== requestNumber) return;
      grid.innerHTML = `<p role="alert">${escapeHtml(translate('Unable to load investment projects:'))} ${escapeHtml(error.message)}</p>`;
      list.innerHTML = '';
      pageBtns.innerHTML = '';
      count.textContent = translate('Projects unavailable');
    }
  }

  bindDropdown('ddType', 'popType', value => {
    state.category = value || '';
    document.getElementById('typeVal').textContent = value
      ? projectCategoryName(value)
      : translate('All categories');
  });
  bindDropdown('ddPrice', 'popPrice', value => {
    const parse = text => {
      const normalized = text.trim().replace(/[€,\s]/g, '').toLowerCase();
      const multiplier = normalized.endsWith('m') ? 1000000 : normalized.endsWith('k') ? 1000 : 1;
      return Number.parseFloat(normalized.replace(/[km]$/, '')) * multiplier;
    };
    if (value && value !== 'Any target') {
      [state.minPrice, state.maxPrice] = value.split('–').map(parse);
    } else {
      state.minPrice = undefined;
      state.maxPrice = undefined;
    }
    document.getElementById('priceVal').textContent = translate(
      value && value !== 'Any target' ? value : 'Any target'
    );
  });
  bindDropdown('ddSort', 'popSort', value => {
    state.sort = ({
      'Target — low to high': 'price_asc',
      'Target — high to low': 'price_desc',
      'Most funded': 'invested_desc'
    })[value] || 'newest';
    document.getElementById('sortVal').textContent = translate(value || 'Newest');
    page = 1;
    load();
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    page = 1;
    load();
  });
  categoryPop.querySelector('.pop-clear').addEventListener('click', () => {
    state.category = '';
    categoryPop.querySelectorAll('input').forEach(input => { input.checked = false; });
    document.getElementById('typeVal').textContent = translate('All categories');
  });
  document.querySelectorAll('.vt-btn').forEach(button => button.addEventListener('click', () => {
    document.querySelectorAll('.vt-btn').forEach(item => item.classList.remove('active'));
    button.classList.add('active');
    document.getElementById('resultsWrap').classList.toggle('view-mode-list', button.dataset.view === 'list');
  }));
  load();
}

function initInvestmentProjectDetailsPage() {
  const title = document.getElementById('detTitle');
  if (!title) return;
  const projectId = new URLSearchParams(location.search).get('id');
  const statusEl = document.getElementById('projectStatus');
  const content = document.querySelectorAll('.gallery, .det-head, .det-meta, .det-body, .similar');
  const setStatus = message => {
    statusEl.hidden = false;
    statusEl.textContent = message;
  };
  const hideContent = () => content.forEach(element => { element.hidden = true; });
  if (!projectId) {
    hideContent();
    setStatus(translate('This project link is missing its ID. Browse the investment projects and select one.'));
    return;
  }

  hideContent();
  setStatus(translate('Loading investment project…'));
  getProject(projectId).then(async project => {
    statusEl.hidden = true;
    content.forEach(element => { element.hidden = false; });
    document.title = `${project.name} — ${translate('Investment project')} | REM Real Estate`;
    title.textContent = project.name;
    document.getElementById('detTag').textContent = projectCategoryName(project.category);
    document.getElementById('detPrice').textContent = projectMoney(project.price);
    document.getElementById('crumbDeal').textContent = project.name;
    document.getElementById('projectSummary').textContent = getLanguage() === 'mk'
      ? `${translate(project.location)} · ${project.progress}% финансиран · ${translate(project.status === 'completed' ? 'Funding complete' : 'Funding in progress')}.`
      : `${translate(project.location)} · ${project.progress}% funded · ${translate(project.status === 'completed' ? 'Funding complete' : 'Funding in progress')}.`;
    document.getElementById('detMeta').innerHTML = [
      [translate(project.location), translate('Location')],
      [projectCategoryName(project.category), translate('Category')],
      [projectMoney(project.invested), translate('Amount funded')],
      [`${project.progress}%`, translate('Funding progress')]
    ].map(([value, label]) => `
      <div class="dm-cell"><div class="dm-l">${escapeHtml(label)}</div><div class="dm-v">${escapeHtml(value)}</div></div>`).join('');
    const returnValue = project.return_pct === null
      ? translate('Not available') : `${project.return_pct}% (${translate(project.return_label)})`;
    document.getElementById('projectTarget').textContent = projectMoney(project.price);
    document.getElementById('projectInvested').textContent = projectMoney(project.invested);
    document.getElementById('projectReturn').textContent = returnValue;
    document.getElementById('projectStatusValue').textContent =
      translate(project.status === 'completed' ? 'Funding complete' : 'Funding in progress');

  function render() {
    const items = filtered();
    const totalPages = Math.max(1, Math.ceil(items.length / PER));
    if (page > totalPages) page = totalPages;
    const start = (page - 1) * PER;
    const slice = items.slice(start, start + PER);

    grid.innerHTML = slice.map(propCardHTML).join('');
    if (list) list.innerHTML = slice.map(propRowHTML).join('');
    const noRes = document.getElementById('noResults');
    if (noRes) noRes.style.display = items.length ? 'none' : 'block';
    const count = document.getElementById('resCount');
    if (count) count.textContent = `${items.length} listing${items.length === 1 ? '' : 's'} available`;

    if (pageBtns) {
      pageBtns.innerHTML = '';
      if (totalPages > 1) {
        const prev = document.createElement('button');
        prev.className = 'page-btn'; prev.innerHTML = '←'; prev.disabled = page === 1;
        prev.onclick = () => { page--; render(); };
        pageBtns.appendChild(prev);
        for (let p = 1; p <= totalPages; p++) {
          const b = document.createElement('button');
          b.className = 'page-btn' + (p === page ? ' active' : '');
          b.textContent = p;
          b.onclick = () => { page = p; render(); };
          pageBtns.appendChild(b);
        }
        const next = document.createElement('button');
        next.className = 'page-btn'; next.innerHTML = '→'; next.disabled = page === totalPages;
        next.onclick = () => { page++; render(); };
        pageBtns.appendChild(next);
      }
    }
  }

    const updates = document.getElementById('projectUpdates');
    updates.innerHTML = project.updates.length
      ? project.updates.map(update => `
        <article class="project-update">
          <h3>${escapeHtml(update.title)}</h3>
          <p>${escapeHtml(update.details)}</p>
        </article>`).join('')
      : `<p>${escapeHtml(translate('No project updates have been published yet.'))}</p>`;

    const similarGrid = document.getElementById('similarProjects');
    try {
      const similar = await getProjects({ page_size: 9 });
      similarGrid.innerHTML = similar.items
        .filter(item => item.id !== project.id)
        .slice(0, 3)
        .map(projectCardHTML)
        .join('');
    } catch (error) {
      similarGrid.innerHTML = `<p role="alert">${escapeHtml(translate('Unable to load related projects:'))} ${escapeHtml(error.message)}</p>`;
    }
  }).catch(error => {
    hideContent();
    setStatus(`${translate('Unable to load this investment project:')} ${error.message}`);
  });

  document.addEventListener('rem:filter', () => { page = 1; render(); });
  const form = document.querySelector('.filter-bar');
  if (form) form.addEventListener('submit', e => { e.preventDefault(); page = 1; render(); });

  render();
}

/* ============================================================
   RENT PAGE — Long-Term ⇄ Short-Term chips
   ============================================================ */
function initRentPage() {
  const chips = document.getElementById('rentChips');
  if (!chips) return;
  const grid = document.getElementById('propGrid');
  const list = document.getElementById('propList');
  const wrap = document.getElementById('resultsWrap');

  const DATA = {
    long: {
      deal: 'Long-Term',
      price: '€ 000 / month',
      countWord: 'homes',
      cta: 'Own a property? REM finds tenants and manages it — from €59 / month.',
      items: makeListings(6, 'Long-Term', '€ 000 / month', 0, 250, 95)
    },
    short: {
      deal: 'Short-Term',
      price: '€ 000 / night',
      countWord: 'stays',
      cta: 'Own an apartment? REM runs it as a short-term rental on a 70/30 profit share.',
      items: makeListings(6, 'Short-Term', '€ 000 / night', 9, 30, 28)
    }
  };

  let mode = 'long';

  function currentFilters() {
    const val = id => (document.getElementById(id + 'Val') || {}).textContent || '';
    const checked = [...document.querySelectorAll('#typePop input:checked')].map(c => c.value);
    return {
      types: checked,
      price: priceBounds(val('price')),
      size: sizeBounds(val('size')),
      loc: val('loc'),
      sort: (document.getElementById('sortVal') || {}).textContent || 'Newest'
    };
  }

  function filtered() {
    const f = currentFilters();
    let items = DATA[mode].items.filter(l =>
      (f.types.length === 0 || f.types.includes(l.type)) &&
      l.meta[2] >= f.size[0] && l.meta[2] <= f.size[1] &&
      l.num >= f.price[0] && l.num <= f.price[1] &&
      ((f.loc === 'Anywhere' || f.loc === 'All locations') || l.loc === f.loc)
    );
    if (/low to high/i.test(f.sort)) items = [...items].sort((a, b) => a.num - b.num);
    else if (/high to low/i.test(f.sort)) items = [...items].sort((a, b) => b.num - a.num);
    else if (/largest/i.test(f.sort)) items = [...items].sort((a, b) => b.meta[2] - a.meta[2]);
    return items;
  }

  function render() {
    const items = filtered();
    grid.innerHTML = items.map(propCardHTML).join('');
    if (list) list.innerHTML = items.map(propRowHTML).join('');
    const noRes = document.getElementById('noResults');
    if (noRes) noRes.style.display = items.length ? 'none' : 'block';
    const count = document.getElementById('resCount');
    if (count) count.textContent = `${items.length} ${DATA[mode].countWord} available`;
    const cta = document.getElementById('rentCtaText');
    if (cta) cta.textContent = DATA[mode].cta;
  }

  /* category chips — the SHORT-TERM switch */
  chips.querySelectorAll('.cat-chip').forEach(chip => chip.addEventListener('click', () => {
    if (chip.dataset.mode === mode) return; /* clicking the active chip keeps it */
    mode = chip.dataset.mode;
    chips.querySelectorAll('.cat-chip').forEach(c => c.classList.toggle('active', c === chip));
    render();
  }));

  document.querySelectorAll('.vt-btn').forEach(b => b.addEventListener('click', () => {
    document.querySelectorAll('.vt-btn').forEach(x => x.classList.remove('active'));
    b.classList.add('active');
    if (wrap) wrap.classList.toggle('view-mode-list', b.dataset.view === 'list');
  }));

  const reset = document.getElementById('resetFilters');
  if (reset) reset.addEventListener('click', () => {
    document.querySelectorAll('#typePop input').forEach(c => c.checked = false);
    document.querySelectorAll('.filter-bar .ff').forEach(ff => {
      const valEl = ff.querySelector('.ff-val');
      if (valEl) valEl.textContent = ff.dataset.default || '';
      const pop = ff.querySelector('.pop');
      if (pop) pop.querySelectorAll('.price-opt').forEach(x => x.classList.remove('sel'));
    });
    document.getElementById('sortVal').textContent = ' Newest';
    render();
  });

  document.addEventListener('rem:filter', render);
  const form = document.getElementById('rentFilterBar');
  if (form) form.addEventListener('submit', e => { e.preventDefault(); render(); });

  render();
}

/* ============================================================
   DETAILS PAGE
   ============================================================ */
function initDetailsPage() {
  const modeSel = document.getElementById('dealToggle');
  if (!modeSel) return;

  const DATA = {
    sale: {
      title: 'Sample listing — two-bedroom apartment title',
      tag: 'For Sale',
      price: '€ 000.000',
      meta: [['1', 'Bedrooms'], ['1', 'Bathrooms'], ['85 m²', 'Size'], ['Date on request', 'Available from']],
      lease: [['Freehold', 'Ownership'], ['By appointment', 'Viewing']],
      formTitle: 'Interested in this home?',
      formSub: 'Send an inquiry and a REM agent will confirm availability and arrange a viewing.',
      dateLabel: 'Preferred viewing date',
      carRow: false,
      similar: 'Similar listings for sale'
    },
    rent: {
      title: 'Sample listing — two-bedroom apartment title',
      tag: 'Long-term rental',
      price: '€ 000 / month',
      meta: [['1', 'Bedrooms'], ['1', 'Bathrooms'], ['85 m²', 'Size'], ['Date on request', 'Available from']],
      lease: [['12 months', 'Minimum lease'], ['By appointment', 'Viewing']],
      formTitle: 'Interested in this home?',
      formSub: 'Send an inquiry and a REM agent will confirm availability and arrange a viewing.',
      dateLabel: 'Preferred move-in date',
      carRow: true,
      similar: 'Similar rentals'
    }
  };

  let mode = new URLSearchParams(location.search).get('type') === 'sale' ? 'sale' : 'rent';

  function render() {
    const d = DATA[mode];
    document.getElementById('detTitle').textContent = d.title;
    document.getElementById('detTag').textContent = d.tag;
    document.getElementById('detPrice').textContent = d.price;
    document.getElementById('detMeta').innerHTML = d.meta.map(m => `
      <div class="dm-cell"><div class="dm-l">${m[1]}</div><div class="dm-v">${m[0]}</div></div>`).join('');
    document.getElementById('leaseRow').innerHTML = d.lease.map(l => `
      <div class="lease-cell"><div class="l-l">${l[1]}</div><div class="l-v">${l[0]}</div></div>`).join('');
    document.getElementById('formTitle').textContent = d.formTitle;
    document.getElementById('formSub').textContent = d.formSub;
    document.getElementById('dateLabel').textContent = d.dateLabel;
    document.getElementById('carRow').style.display = d.carRow ? 'flex' : 'none';
    document.getElementById('similarTitle').textContent = d.similar;
    document.querySelectorAll('#dealToggle button').forEach(b =>
      b.classList.toggle('active', b.dataset.mode === mode));
    document.title = `Property Details — ${d.tag} | REM Real Estate`;
    const badge = mode === 'sale' ? 'For Sale' : 'Long-Term';
    const simPrice = mode === 'sale' ? '€ 000.000' : '€ 000 / month';
    for (let i = 1; i <= 3; i++) {
      const sb = document.getElementById('simBadge' + i);
      const sp = document.getElementById('simPrice' + i);
      if (sb) sb.textContent = badge;
      if (sp) sp.textContent = simPrice;
    }
    const crumb = document.getElementById('crumbDeal');
    if (crumb) crumb.textContent = 'Property details';
  }

  document.querySelectorAll('#dealToggle button').forEach(b => b.addEventListener('click', () => {
    mode = b.dataset.mode; render();
  }));

  document.querySelectorAll('.g-th img').forEach(t => t.addEventListener('click', () => {
    document.getElementById('gMainImg').src = t.src;
    document.querySelectorAll('.g-th').forEach(g => g.classList.remove('active'));
    t.closest('.g-th').classList.add('active');
  }));

  const car = document.getElementById('carToggle');
  if (car) car.addEventListener('change', () => {
    document.getElementById('carFields').classList.toggle('show', car.checked);
  });

  render();
  initInquiryForm('bookingForm');
}

/* ============================================================
   Forms
   ============================================================ */
function validateField(f) {
  const input = f.querySelector('input, select, textarea');
  if (!input) return true;
  let ok = true;
  if (input.required && !input.value.trim()) ok = false;
  if (ok && input.type === 'email' && input.value && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(input.value)) ok = false;
  f.classList.toggle('error', !ok);
  return ok;
}

function initInquiryForm(id, successId) {
  const form = document.getElementById(id);
  if (!form) return;
  form.querySelectorAll('.field').forEach(f => {
    const input = f.querySelector('input, select, textarea');
    if (input) input.addEventListener('input', () => validateField(f));
  });
  form.addEventListener('submit', e => {
    e.preventDefault();
    const fields = [...form.querySelectorAll('.field')];
    const allOk = fields.map(validateField).every(Boolean);
    if (!allOk) return;
    const success = successId ? document.getElementById(successId) : form.nextElementSibling;
    if (success) {
      form.style.display = 'none';
      success.style.display = 'block';
      success.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  });
}

/* ============================================================
   FAQ
   ============================================================ */
const pricingTabs = document.querySelectorAll('[data-pricing-tab]');
const pricingPanels = document.querySelectorAll('[data-pricing-panel]');
pricingTabs.forEach(tab => {
  tab.addEventListener('click', () => {
    const target = tab.dataset.pricingTab;
    pricingTabs.forEach(item => item.classList.toggle('active', item === tab));
    if (target === 'management') {
      document.querySelector('.pricing-hero')?.scrollIntoView({ behavior: 'smooth' });
    } else {
      document.getElementById(target)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });
});

document.querySelectorAll('.faq-item').forEach(item => {
  const q = item.querySelector('.faq-q');
  const a = item.querySelector('.faq-a');
  if (!q) return;
  if (item.classList.contains('open')) a.style.maxHeight = a.scrollHeight + 'px';
  q.addEventListener('click', () => {
    const open = item.classList.toggle('open');
    a.style.maxHeight = open ? a.scrollHeight + 'px' : 0;
  });
});

/* ============================================================
   Testimonial carousel
   ============================================================ */
function initTestimonials() {
  const track = document.getElementById('tstTrack');
  if (!track) return;
  const cards = [...track.children];
  let idx = 0;
  const visible = () => {
    if (window.innerWidth > 1080) return 3;
    if (window.innerWidth > 760) return 2;
    return 1;
  };
  function render() {
    const v = visible();
    cards.forEach((c, i) => { c.style.display = (i >= idx && i < idx + v) ? 'flex' : 'none'; });
    const prev = document.getElementById('tstPrev');
    const next = document.getElementById('tstNext');
    if (prev) prev.disabled = idx === 0;
    if (next) next.disabled = idx >= cards.length - v;
  }
  document.getElementById('tstPrev')?.addEventListener('click', () => { idx = Math.max(0, idx - 1); render(); });
  document.getElementById('tstNext')?.addEventListener('click', () => { idx = Math.min(cards.length - visible(), idx + 1); render(); });
  window.addEventListener('resize', render);
  render();
}

/* ============================================================
   360° orbit — position the node buttons around the ring
   ============================================================ */
function initOrbit() {
  const orbit = document.getElementById('orbit');
  if (!orbit) return;
  const nodes = orbit.querySelectorAll('.node');
  const n = nodes.length;
  nodes.forEach((node, i) => {
    const ang = (-90 + i * (360 / n)) * Math.PI / 180;
    const x = 50 + 37.5 * Math.cos(ang);
    const y = 50 + 37.5 * Math.sin(ang);
    node.style.left = x + '%';
    node.style.top = y + '%';
  });
}

/* ============================================================
   Boot
   ============================================================ */
document.addEventListener('DOMContentLoaded', () => {
  applyLanguage();
  initPropertyListings();
  if (typeof initProjectsPage === 'function') initProjectsPage();
  if (document.getElementById('detTitle') && new URLSearchParams(location.search).has('id')) {
    initPropertyDetails();
  } else if (typeof initDetailsPage === 'function') {
    initDetailsPage();
  }
  if (typeof initTestimonials === 'function') initTestimonials();
  if (typeof initInquiryForm === 'function') {
    initInquiryForm('homeInquiry', 'homeInquirySuccess');
    initInquiryForm('contactForm', 'contactSuccess');
  }
});
