/* ============================================================
   REM Real Estate — shared interactions
   ============================================================ */
import { getProject, getProjects } from './api.js';
import { applyLanguage, getLanguage, translate } from './i18n.js';

/* ---------- Header ---------- */
const header = document.querySelector('.site-header');
window.addEventListener('scroll', () => {
  if (header) header.classList.toggle('scrolled', window.scrollY > 8);
});

/* Mobile menu */
const burger = document.querySelector('.burger');
const mobileMenu = document.querySelector('.mobile-menu');
if (burger && mobileMenu) {
  burger.addEventListener('click', () => {
    const open = mobileMenu.classList.toggle('open');
    burger.classList.toggle('open', open);
  });
  mobileMenu.querySelectorAll('a').forEach(a => a.addEventListener('click', () => {
    mobileMenu.classList.remove('open');
    burger.classList.remove('open');
  }));
}

/* Reveal on scroll */
const io = new IntersectionObserver(entries => {
  entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
}, { threshold: 0.12 });
document.querySelectorAll('.reveal').forEach(el => io.observe(el));

const ICONS = {
  pin: '<svg viewBox="0 0 24 24"><path d="M12 2C8.1 2 5 5.1 5 9c0 5.2 7 13 7 13s7-7.8 7-13c0-3.9-3.1-7-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z"/></svg>',
  bed: '<svg viewBox="0 0 24 24"><path d="M3 7v11h2v-2h14v2h2v-8a3 3 0 0 0-3-3h-6v5H5V7H3zm4 1.5A1.75 1.75 0 1 1 5.25 10.25 1.75 1.75 0 0 1 7 8.5z"/></svg>',
  bath: '<svg viewBox="0 0 24 24"><path d="M7 7a3 3 0 0 1 6 0v1h-2V7a1 1 0 0 0-2 0v1H7V7zM4 10h16v4a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4v-4zm2 4h12v-2H6v2z"/></svg>',
  area: '<svg viewBox="0 0 24 24"><path d="M4 4h16v16H4V4zm2 2v12h12V6H6zm2 2h8v2H8V8zm0 4h5v2H8v-2z"/></svg>',
  car: '<svg viewBox="0 0 24 24"><path d="M5 11l1.5-4.5A2 2 0 0 1 8.4 5h7.2a2 2 0 0 1 1.9 1.5L19 11h1v2h-1v4h-2v-2H7v2H5v-4H4v-2h1zm2.1 0h9.8l-1-3H8.1l-1 3zM7.5 15a1 1 0 1 0 0-2 1 1 0 0 0 0 2zm9 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2z"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="M9 16.2l-3.5-3.5L4 14.2 9 19.2 20 8.2l-1.4-1.4z"/></svg>'
};

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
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
  <article class="prop-card reveal in">
    <div class="pc-media">
      ${media}
      <div class="badges"><span class="badge badge-solid">${escapeHtml(projectCategoryName(project.category))}</span></div>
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

function projectRowHTML(project) {
  const image = projectImage(project);
  const media = image
    ? `<img src="${escapeHtml(image)}" alt="${escapeHtml(project.name)}" loading="lazy">`
    : `<div class="pc-empty-image">${escapeHtml(projectCategoryName(project.category))}</div>`;
  return `
  <article class="pl-row">
    <div class="pl-media">
      ${media}
      <div class="badges"><span class="badge badge-solid">${escapeHtml(projectCategoryName(project.category))}</span></div>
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

function initProjectsPage() {
  const grid = document.getElementById('propGrid');
  if (!grid) return;
  const list = document.getElementById('propList');
  const pageBtns = document.getElementById('pageBtns');
  const count = document.getElementById('resCount');
  const form = document.querySelector('.filter-bar');
  const categoryPop = document.getElementById('popType');
  const state = { category: '', minPrice: undefined, maxPrice: undefined, sort: 'newest' };
  let page = 1;
  let requestNumber = 0;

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

function initDetailsPage() {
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
    document.getElementById('crumbDeal').textContent = projectCategoryName(project.category);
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

    const gallery = document.querySelector('.gallery');
    const image = projectImage(project);
    if (image) {
      gallery.classList.add('single-image');
      gallery.innerHTML = `<div class="g-main"><img src="${escapeHtml(image)}" alt="${escapeHtml(project.name)}"></div>`;
    } else {
      gallery.hidden = true;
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
}

/* ---------- Forms ---------- */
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

/* ---------- FAQ ---------- */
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

/* ---------- Testimonial carousel ---------- */
function initTestimonials() {
  const track = document.getElementById('tstTrack');
  if (!track) return;
  const cards = [...track.children];
  let idx = 0;
  const visible = () => window.innerWidth > 960 ? 3 : (window.innerWidth > 620 ? 2 : 1);
  function render() {
    const v = visible();
    cards.forEach((c, i) => {
      c.style.display = (i >= idx && i < idx + v) ? 'flex' : 'none';
    });
  }
  document.getElementById('tstPrev')?.addEventListener('click', () => {
    idx = Math.max(0, idx - 1); render();
  });
  document.getElementById('tstNext')?.addEventListener('click', () => {
    idx = Math.min(cards.length - visible(), idx + 1); render();
  });
  render();
}

/* ---------- Generic dropdown binding ---------- */
function bindDropdown(btnId, popId, onApply) {
  const btn = document.getElementById(btnId);
  const pop = document.getElementById(popId);
  if (!btn || !pop) return;
  const trigger = btn.querySelector('.ff-field, .sort-btn') || btn;
  trigger.addEventListener('click', e => {
    e.stopPropagation();
    document.querySelectorAll('.pop.open').forEach(p => { if (p !== pop) p.classList.remove('open'); });
    pop.classList.toggle('open');
  });
  document.addEventListener('click', e => {
    if (!pop.contains(e.target)) pop.classList.remove('open');
  });
  const apply = pop.querySelector('.pop-apply');
  if (apply) apply.addEventListener('click', () => {
    const checked = [...pop.querySelectorAll('input[type=checkbox]:checked')].map(c => c.value);
    onApply(checked.length ? checked.join(', ') : null);
    pop.classList.remove('open');
  });
  pop.querySelectorAll('.price-opt').forEach(o => o.addEventListener('click', () => {
    pop.querySelectorAll('.price-opt').forEach(x => x.classList.remove('sel'));
    o.classList.add('sel');
    onApply(o.dataset.val || o.textContent.trim());
    pop.classList.remove('open');
  }));
}

/* ---------- Boot ---------- */
document.addEventListener('DOMContentLoaded', () => {
  applyLanguage();
  initProjectsPage();
  initDetailsPage();
  initTestimonials();
  initInquiryForm('homeInquiry', 'homeInquirySuccess');
  initInquiryForm('contactForm', 'contactSuccess');
});
