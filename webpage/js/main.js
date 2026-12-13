/* ============================================================
   REM Real Estate — shared interactions
   ============================================================ */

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

/* ---------- Data: listings (placeholder content, as in the design) ---------- */
const LOCS = ['Central Skopje', 'Karpoš IV', 'Aerodrom', 'Novo Lisiče', 'Kisela Voda', 'Centar', 'Butel', 'Gazi Baba', 'Karpoš III'];
const TYPES = ['Apartment', 'House', 'Villa', 'Apartment', 'Commercial', 'Land', 'Apartment', 'House', 'Apartment'];
const META = [
  [3, 2, 145], [4, 2, 210], [2, 1, 86], [5, 3, 218], [2, 2, 96],
  [3, 1, 132], [4, 3, 250], [1, 1, 64], [2, 1, 85]
];
const PRICES = ['€ 000.000', '€ 000.000', '€ 000.000', '€ 000.000', '€ 000.000', '€ 000.000', '€ 000.000', '€ 000.000', '€ 000.000'];
const IMG = n => `assets/img/prop-${(n % 9) + 1}.jpg`;

const ICONS = {
  pin: '<svg viewBox="0 0 24 24"><path d="M12 2C8.1 2 5 5.1 5 9c0 5.2 7 13 7 13s7-7.8 7-13c0-3.9-3.1-7-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z"/></svg>',
  bed: '<svg viewBox="0 0 24 24"><path d="M3 7v11h2v-2h14v2h2v-8a3 3 0 0 0-3-3h-6v5H5V7H3zm4 1.5A1.75 1.75 0 1 1 5.25 10.25 1.75 1.75 0 0 1 7 8.5z"/></svg>',
  bath: '<svg viewBox="0 0 24 24"><path d="M7 7a3 3 0 0 1 6 0v1h-2V7a1 1 0 0 0-2 0v1H7V7zM4 10h16v4a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4v-4zm2 4h12v-2H6v2z"/></svg>',
  area: '<svg viewBox="0 0 24 24"><path d="M4 4h16v16H4V4zm2 2v12h12V6H6zm2 2h8v2H8V8zm0 4h5v2H8v-2z"/></svg>',
  car: '<svg viewBox="0 0 24 24"><path d="M5 11l1.5-4.5A2 2 0 0 1 8.4 5h7.2a2 2 0 0 1 1.9 1.5L19 11h1v2h-1v4h-2v-2H7v2H5v-4H4v-2h1zm2.1 0h9.8l-1-3H8.1l-1 3zM7.5 15a1 1 0 1 0 0-2 1 1 0 0 0 0 2zm9 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2z"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="M9 16.2l-3.5-3.5L4 14.2 9 19.2 20 8.2l-1.4-1.4z"/></svg>'
};

function propCardHTML(l) {
  const m = l.meta;
  return `
  <article class="prop-card reveal in">
    <div class="pc-media">
      <img src="${l.img}" alt="${l.title}" loading="lazy">
      <div class="badges">
        <span class="badge badge-solid">${l.deal}</span>
        <span class="badge badge-ghost">Sample</span>
      </div>
    </div>
    <div class="pc-body">
      <span class="pc-loc">${ICONS.pin}${l.loc}</span>
      <h3 class="pc-title">${l.title}</h3>
      <div class="pc-meta">
        <span>${ICONS.bed}${m[0]} Beds</span>
        <span>${ICONS.bath}${m[1]} Bath</span>
        <span>${ICONS.area}${m[2]} m²</span>
        <span>${ICONS.car}${l.type}</span>
      </div>
      <div class="pc-foot">
        <span class="pc-price">${l.price}</span>
        <a class="pc-link" href="property-details.html">View property <span class="arr">→</span></a>
      </div>
    </div>
  </article>`;
}

function propRowHTML(l) {
  const m = l.meta;
  return `
  <article class="pl-row">
    <div class="pl-media">
      <img src="${l.img}" alt="${l.title}" loading="lazy">
      <div class="badges"><span class="badge badge-solid">${l.deal}</span></div>
    </div>
    <div class="pl-info">
      <span class="pc-loc">${ICONS.pin}${l.loc} · ${l.deal}</span>
      <h3 class="pc-title">${l.title}</h3>
      <div class="pc-meta">
        <span>${ICONS.bed}${m[0]} Beds</span>
        <span>${ICONS.bath}${m[1]} Bath</span>
        <span>${ICONS.area}${m[2]} m²</span>
        <span>${ICONS.car}${l.type}</span>
      </div>
    </div>
    <div class="pl-foot">
      <span class="pc-price">${l.price}</span>
      <a class="pc-link" href="property-details.html">View property <span class="arr">→</span></a>
    </div>
  </article>`;
}

function makeListings(count, deal, priceFmt, offset = 0) {
  const out = [];
  for (let i = 0; i < count; i++) {
    const n = i + offset;
    out.push({
      id: n + 1,
      title: `Sample listing ${n + 1} — ${TYPES[n % TYPES.length].toLowerCase()} title`,
      loc: LOCS[n % LOCS.length],
      type: TYPES[n % TYPES.length],
      meta: META[n % META.length],
      price: priceFmt,
      deal,
      img: IMG(n)
    });
  }
  return out;
}

/* ---------- Buy page ---------- */
function initBuyPage() {
  const grid = document.getElementById('propGrid');
  const pageBtns = document.getElementById('pageBtns');
  if (!grid || !pageBtns) return;

  const ALL = makeListings(27, 'For Sale', '€ 000.000');
  const PER = 9;
  let page = 1;
  let viewList = false;

  function render() {
    const start = (page - 1) * PER;
    const slice = ALL.slice(start, start + PER);
    grid.innerHTML = slice.map(propCardHTML).join('');
    list.innerHTML = slice.map(propRowHTML).join('');
    document.getElementById('resCount').textContent =
      `Showing ${start + 1}–${start + slice.length} of ${ALL.length} listings`;
    const pagesEl = document.getElementById('pageBtns');
    const totalPages = Math.ceil(ALL.length / PER);
    pagesEl.innerHTML = '';
    const prev = document.createElement('button');
    prev.className = 'page-btn'; prev.innerHTML = '←'; prev.disabled = page === 1;
    prev.onclick = () => { page--; render(); window.scrollTo({ top: 380, behavior: 'smooth' }); };
    pagesEl.appendChild(prev);
    for (let p = 1; p <= totalPages; p++) {
      const b = document.createElement('button');
      b.className = 'page-btn' + (p === page ? ' active' : '');
      b.textContent = p;
      b.onclick = () => { page = p; render(); window.scrollTo({ top: 380, behavior: 'smooth' }); };
      pagesEl.appendChild(b);
    }
    const next = document.createElement('button');
    next.className = 'page-btn'; next.innerHTML = '→'; next.disabled = page === totalPages;
    next.onclick = () => { page++; render(); window.scrollTo({ top: 380, behavior: 'smooth' }); };
    pagesEl.appendChild(next);
  }

  /* view toggle */
  document.querySelectorAll('.vt-btn').forEach(b => b.addEventListener('click', () => {
    document.querySelectorAll('.vt-btn').forEach(x => x.classList.remove('active'));
    b.classList.add('active');
    viewList = b.dataset.view === 'list';
    document.getElementById('resultsWrap').classList.toggle('view-mode-list', viewList);
  }));

  /* dropdowns */
  bindDropdown('ddType', 'popType', v => { document.getElementById('typeVal').textContent = v || 'Any Type'; });
  bindDropdown('ddPrice', 'popPrice', v => { document.getElementById('priceVal').textContent = v || '€0 – €6M'; });
  bindDropdown('ddBeds', 'popBeds', v => { document.getElementById('bedsVal').textContent = v || 'Any beds'; });
  bindDropdown('ddSort', 'popSort', v => { document.getElementById('sortVal').textContent = v || 'Newest'; });

  /* property type overlay (mirrors the Figma prototype overlay) */
  const overlay = document.getElementById('typeOverlay');
  if (overlay) {
    document.getElementById('openTypeOverlay').addEventListener('click', e => {
      e.preventDefault(); overlay.classList.add('open');
    });
    overlay.addEventListener('click', e => { if (e.target === overlay) overlay.classList.remove('open'); });
    overlay.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => overlay.classList.remove('open')));
  }

  render();
}

/* ---------- Rent page ---------- */
function initRentPage() {
  const rentToggle = document.getElementById('rentToggle');
  if (!rentToggle) return;
  const grid = document.getElementById('propGrid');
  const list = document.getElementById('propList');
  const RENTALS = {
    long: {
      badge: 'For Rent',
      price: '€ 000 / month',
      eyebrow: 'Own a property?',
      cta: 'Own a property? REM finds tenants and manages it — from €59 / month.',
      items: makeListings(9, 'For Rent', '€ 000 / month')
    },
    short: {
      badge: 'Short Stay',
      price: '€ 000 / night',
      eyebrow: 'Own an apartment?',
      cta: 'Own an apartment? REM runs it as a short-term rental on a 70/30 profit share.',
      items: makeListings(9, 'Short Stay', '€ 000 / night', 9)
    }
  };
  let mode = 'long';
  function render() {
    const d = RENTALS[mode];
    grid.innerHTML = d.items.map(propCardHTML).join('');
    list.innerHTML = d.items.map(propRowHTML).join('');
    document.getElementById('resCount').textContent = `Showing ${d.items.length} of ${d.items.length} listings`;
    document.getElementById('rentCtaText').textContent = d.cta;
    document.getElementById('rentCtaEyebrow').textContent = d.eyebrow;
  }
  document.querySelectorAll('#rentToggle button').forEach(b => b.addEventListener('click', () => {
    document.querySelectorAll('#rentToggle button').forEach(x => x.classList.remove('active'));
    b.classList.add('active');
    mode = b.dataset.mode;
    render();
  }));
  document.querySelectorAll('.vt-btn').forEach(b => b.addEventListener('click', () => {
    document.querySelectorAll('.vt-btn').forEach(x => x.classList.remove('active'));
    b.classList.add('active');
    document.getElementById('resultsWrap').classList.toggle('view-mode-list', b.dataset.view === 'list');
  }));
  bindDropdown('ddType', 'popType', v => { document.getElementById('typeVal').textContent = v || 'Any Type'; });
  bindDropdown('ddPrice', 'popPrice', v => { document.getElementById('priceVal').textContent = v || 'Any price'; });
  bindDropdown('ddBeds', 'popBeds', v => { document.getElementById('bedsVal').textContent = v || 'Any beds'; });
  render();
}

/* ---------- Details page ---------- */
function initDetailsPage() {
  const modeSel = document.getElementById('dealToggle');
  if (!modeSel) return;

  const DATA = {
    sale: {
      title: 'Sample listing — two-bedroom apartment title',
      tag: 'Sale',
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
    const metaEl = document.getElementById('detMeta');
    metaEl.innerHTML = d.meta.map(m => `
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
    /* sync similar-card badges, prices and breadcrumb with the active deal mode */
    const badge = mode === 'sale' ? 'For Sale' : 'Long-Term';
    const simPrice = mode === 'sale' ? '€ 000.000' : '€ 000 / month';
    for (let i = 1; i <= 3; i++) {
      const sb = document.getElementById('simBadge' + i);
      const sp = document.getElementById('simPrice' + i);
      if (sb) sb.textContent = badge;
      if (sp) sp.textContent = simPrice;
    }
    const crumb = document.getElementById('crumbDeal');
    if (crumb) crumb.textContent = mode === 'sale' ? 'Sale' : 'Long-term rental';
  }

  document.querySelectorAll('#dealToggle button').forEach(b => b.addEventListener('click', () => {
    mode = b.dataset.mode; render();
  }));

  /* gallery thumbs */
  document.querySelectorAll('.g-th img').forEach(t => t.addEventListener('click', () => {
    const main = document.getElementById('gMainImg');
    main.src = t.src;
    document.querySelectorAll('.g-th').forEach(g => g.classList.remove('active'));
    t.closest('.g-th').classList.add('active');
  }));

  /* car toggle */
  const car = document.getElementById('carToggle');
  if (car) car.addEventListener('change', () => {
    document.getElementById('carFields').classList.toggle('show', car.checked);
  });

  render();
  initInquiryForm('bookingForm');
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
  btn.addEventListener('click', e => {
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
  initBuyPage();
  initRentPage();
  initDetailsPage();
  initTestimonials();
  initInquiryForm('homeInquiry', 'homeInquirySuccess');
  initInquiryForm('contactForm', 'contactSuccess');
});
