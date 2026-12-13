import { getProperties, getProperty } from './api.js';
import { getLanguage, translate } from './i18n.js';

const DEAL_LABELS = {
  sale: 'For Sale',
  long_term: 'Long-Term Rental',
  short_term: 'Short-Term Rental'
};
const ANY_LOCATIONS = new Set(['All locations', 'Anywhere']);

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[char]);
}

function formatPrice(price) {
  return new Intl.NumberFormat(getLanguage() === 'mk' ? 'mk-MK' : 'en-IE', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0
  }).format(price);
}

function propertyImage(property) {
  const image = String(property.image || '').trim();
  if (!image || (/^[a-z][a-z\d+.-]*:/i.test(image) && !/^https?:\/\//i.test(image))) return '';
  const localPropertyImage = image.match(/^assets\/img\/(?:prop-(\d)|properties\/apartment-0?(\d))\.jpg$/);
  const imageNumber = localPropertyImage?.[1] || localPropertyImage?.[2];
  if (imageNumber) return `assets/img/properties/listing-${imageNumber.padStart(2, '0')}.jpg`;
  return image;
}

function propertyPrice(property) {
  const period = property.deal_type === 'long_term'
    ? ' / month'
    : property.deal_type === 'short_term' ? ' / night' : '';
  return `${formatPrice(property.price)}${period}`;
}

function propertyMeta(property) {
  const occupancy = property.deal_type === 'short_term'
    ? `${property.guest_capacity ?? 0} Guests`
    : `${property.bedrooms} Beds`;
  return `
    <span>${escapeHtml(occupancy)}</span>
    <span>${escapeHtml(property.bathrooms)} Bath</span>
    <span>${escapeHtml(property.area_sqm)} m²</span>
    <span>${escapeHtml(property.property_type)}</span>`;
}

function propertyMedia(property) {
  const image = propertyImage(property);
  const imageMarkup = image
    ? `<img src="${escapeHtml(image)}" alt="${escapeHtml(property.title)}" loading="lazy">`
    : `<div class="pc-empty-image">${escapeHtml(property.property_type)}</div>`;
  return `${imageMarkup}<div class="badges"><span class="badge badge-solid">${escapeHtml(translate(DEAL_LABELS[property.deal_type]))}</span></div>`;
}

function propertyCard(property) {
  return `
    <article class="prop-card">
      <div class="pc-media">
        ${propertyMedia(property)}
        <div class="pc-overlay">
          <h3 class="pc-title">${escapeHtml(property.title)}</h3>
          <div class="pc-meta">${propertyMeta(property)}</div>
        </div>
      </div>
      <div class="pc-foot">
        <span class="pc-price">${escapeHtml(propertyPrice(property))}</span>
        <a class="pc-link" href="property-details.html?id=${encodeURIComponent(property.id)}">${escapeHtml(translate('View property'))} <span class="arr">→</span></a>
      </div>
    </article>`;
}

function propertyRow(property) {
  return `
    <article class="pl-row">
      <div class="pl-media">${propertyMedia(property)}</div>
      <div class="pl-info">
        <span class="pl-eyebrow">${escapeHtml(property.location)}</span>
        <h3 class="pc-title">${escapeHtml(property.title)}</h3>
        <div class="pc-meta">${propertyMeta(property)}</div>
      </div>
      <div class="pl-foot">
        <span class="pc-price">${escapeHtml(propertyPrice(property))}</span>
        <a class="pc-link" href="property-details.html?id=${encodeURIComponent(property.id)}">${escapeHtml(translate('View property'))} <span class="arr">→</span></a>
      </div>
    </article>`;
}

function selectedPriceRange() {
  const value = document.getElementById('priceVal')?.textContent || '';
  const matches = [...value.matchAll(/([\d,.]+)\s*([kKmM]?)/g)];
  if (!matches.length) return {};
  const parse = match => {
    const number = Number.parseFloat(match[1].replace(/,/g, ''));
    const multiplier = match[2].toLowerCase() === 'm' ? 1000000
      : match[2].toLowerCase() === 'k' ? 1000 : 1;
    return number * multiplier;
  };
  const amounts = matches.map(parse);
  if (value.includes('+')) return { min_price: amounts[0] };
  return {
    min_price: amounts[0],
    max_price: amounts.length > 1 ? amounts[amounts.length - 1] : undefined
  };
}

function selectedSort() {
  const value = (document.getElementById('sortVal')?.textContent || '').toLowerCase();
  if (value.includes('low to high')) return 'price_asc';
  if (value.includes('high to low')) return 'price_desc';
  if (value.includes('largest')) return 'area_desc';
  return 'newest';
}

function replaceFilterOptions(propertyTypes, locations) {
  const typePop = document.getElementById('typePop');
  if (typePop && propertyTypes.length) {
    const selected = new Set([...typePop.querySelectorAll('input:checked')].map(input => input.value));
    typePop.querySelectorAll('label.opt').forEach(option => option.remove());
    const actions = typePop.querySelector('.pop-actions');
    propertyTypes.forEach(type => {
      const label = document.createElement('label');
      label.className = 'opt';
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.value = type;
      input.checked = selected.has(type);
      label.append(input, ` ${type}`);
      typePop.insertBefore(label, actions);
    });
  }

  const locationPop = document.getElementById('locPop');
  if (locationPop && locations.length) {
    const selected = document.getElementById('locVal')?.textContent.trim();
    locationPop.querySelectorAll('.price-opt').forEach(option => {
      if (!ANY_LOCATIONS.has(option.dataset.val)) option.remove();
    });
    locations.forEach(location => {
      const option = document.createElement('div');
      option.className = 'price-opt';
      option.dataset.val = location;
      option.textContent = location;
      locationPop.appendChild(option);
    });
    if (!ANY_LOCATIONS.has(selected) && !locations.includes(selected)) {
      const value = document.getElementById('locVal');
      if (value) value.textContent = locationPop.closest('.ff')?.dataset.default || 'Anywhere';
    }
  }
}

function renderGuestFilter(dealType) {
  const slot = document.querySelector('[data-slot="guests"]');
  if (!slot) return;
  const shortTerm = dealType === 'short_term';
  const label = shortTerm ? 'Guests' : 'Bedrooms';
  const defaultValue = shortTerm ? '2 guests' : 'Any beds';
  const options = shortTerm
    ? ['1 guest', '2 guests', '3 guests', '4+ guests']
    : ['Any beds', '1+ beds', '2+ beds', '3+ beds', '4+ beds'];
  slot.innerHTML = `
    <div class="ff" data-dd data-default="${defaultValue}">
      <label>${label}</label>
      <button class="ff-field" type="button"><span class="ff-val" id="guestsVal">${defaultValue}</span><span class="chev"><svg width="9" height="9" viewBox="0 0 10 6" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M1 1l4 4 4-4"/></svg></span></button>
      <div class="pop" id="guestsPop">${options.map(option => `<div class="price-opt" data-val="${option}">${option}</div>`).join('')}</div>
    </div>`;
}

function selectedOccupancy(dealType) {
  const value = document.getElementById('guestsVal')?.textContent || '';
  const minimum = Number.parseInt(value, 10);
  if (!Number.isInteger(minimum) || minimum <= 0 || value.startsWith('Any')) return {};
  return dealType === 'short_term'
    ? { min_guests: minimum }
    : { min_bedrooms: minimum };
}

function renderPagination(container, result, onPage) {
  container.replaceChildren();
  const totalPages = Math.ceil(result.total / result.page_size);
  if (totalPages <= 1) return;

  const addButton = (label, page, active = false, disabled = false) => {
    const button = document.createElement('button');
    button.className = `page-btn${active ? ' active' : ''}`;
    button.textContent = label;
    button.disabled = disabled;
    button.addEventListener('click', () => onPage(page));
    container.appendChild(button);
  };

  addButton('←', result.page - 1, false, result.page === 1);
  for (let page = 1; page <= totalPages; page++) {
    addButton(String(page), page, page === result.page);
  }
  addButton('→', result.page + 1, false, result.page === totalPages);
}

export function initPropertyListings() {
  const grid = document.getElementById('propGrid');
  if (!grid) return;

  const list = document.getElementById('propList');
  const pageButtons = document.getElementById('pageBtns');
  const count = document.getElementById('resCount');
  const noResults = document.getElementById('noResults');
  const form = document.querySelector('.filter-bar');
  const chips = document.getElementById('rentChips');
  let dealType = chips
    ? (chips.querySelector('.cat-chip.active')?.dataset.mode === 'short' ? 'short_term' : 'long_term')
    : 'sale';
  let page = 1;
  let requestNumber = 0;

  async function load() {
    const currentRequest = ++requestNumber;
    if (count) count.textContent = translate('Loading properties…');
    if (noResults) noResults.style.display = 'none';
    grid.innerHTML = '';
    try {
      const type = document.querySelectorAll('#typePop input:checked');
      const location = document.getElementById('locVal')?.textContent.trim();
      const result = await getProperties({
        deal_type: dealType,
        property_type: [...type].map(input => input.value),
        location: location && !ANY_LOCATIONS.has(location) ? location : undefined,
        ...selectedPriceRange(),
        ...selectedOccupancy(dealType),
        sort: selectedSort(),
        page,
        page_size: 9
      });
      if (currentRequest !== requestNumber) return;

      replaceFilterOptions(result.property_types, result.locations);
      grid.innerHTML = result.items.map(propertyCard).join('');
      if (list) list.innerHTML = result.items.map(propertyRow).join('');
      if (count) count.textContent = `${result.total} ${result.total === 1 ? 'property' : 'properties'} available`;
      if (noResults) noResults.style.display = result.items.length ? 'none' : 'block';
      if (pageButtons) {
        renderPagination(pageButtons, result, nextPage => {
          page = nextPage;
          load();
          window.scrollTo({ top: 380, behavior: 'smooth' });
        });
      }
    } catch (error) {
      if (currentRequest !== requestNumber) return;
      grid.innerHTML = `<p role="alert">${escapeHtml(translate('Unable to load properties:'))} ${escapeHtml(error.message)}</p>`;
      if (list) list.replaceChildren();
      if (pageButtons) pageButtons.replaceChildren();
      if (count) count.textContent = translate('Properties unavailable');
    }
  }

  form?.addEventListener('submit', event => {
    event.preventDefault();
    page = 1;
    load();
  });
  document.addEventListener('rem:filter', () => {
    page = 1;
    load();
  });
  chips?.querySelectorAll('.cat-chip').forEach(chip => chip.addEventListener('click', () => {
    dealType = chip.dataset.mode === 'short' ? 'short_term' : 'long_term';
    renderGuestFilter(dealType);
    page = 1;
    load();
  }));
  document.querySelectorAll('.vt-btn').forEach(button => button.addEventListener('click', () => {
    document.querySelectorAll('.vt-btn').forEach(item => item.classList.toggle('active', item === button));
    document.getElementById('resultsWrap')?.classList.toggle('view-mode-list', button.dataset.view === 'list');
  }));
  document.getElementById('resetFilters')?.addEventListener('click', () => {
    document.querySelectorAll('#typePop input').forEach(input => { input.checked = false; });
    document.querySelectorAll('.filter-bar .ff').forEach(field => {
      const value = field.querySelector('.ff-val');
      if (value) value.textContent = field.dataset.default || '';
      field.querySelectorAll('.price-opt').forEach(option => option.classList.remove('sel'));
    });
    const sort = document.getElementById('sortVal');
    if (sort) sort.textContent = ' Newest';
    page = 1;
    load();
  });

  if (chips) renderGuestFilter(dealType);
  load();
}

export function initPropertyDetails() {
  const title = document.getElementById('detTitle');
  const propertyId = new URLSearchParams(window.location.search).get('id');
  if (!title || !propertyId) return;

  const gallery = document.querySelector('.gallery');
  const detailHead = document.querySelector('.det-head');
  const detailMeta = document.querySelector('.det-meta');
  const detailBody = document.querySelector('.det-body');
  const similar = document.querySelector('.similar');
  const status = document.createElement('p');
  status.className = 'property-detail-status';
  status.setAttribute('role', 'status');
  status.textContent = translate('Loading property…');
  detailHead?.after(status);
  const setDetailsVisible = visible => [gallery, detailHead, detailMeta, detailBody].forEach(element => {
    if (element) {
      element.hidden = !visible;
      element.style.display = visible ? '' : 'none';
    }
  });
  setDetailsVisible(false);
  if (similar) {
    similar.hidden = true;
    similar.style.display = 'none';
  }
  const dealToggle = document.getElementById('dealToggle');
  if (dealToggle?.parentElement) dealToggle.parentElement.style.display = 'none';

  getProperty(propertyId).then(async property => {
    status.hidden = true;
    setDetailsVisible(true);
    const seoTitle = `${property.title} | REM Real Estate`;
    const seoDescription = (property.description || `${property.property_type} in ${property.location}. Contact REM Real Estate for price and availability.`)
      .replace(/\s+/g, ' ')
      .trim();
    const metaDescription = seoDescription.length > 160
      ? `${seoDescription.slice(0, 157).trimEnd()}...`
      : seoDescription;
    const setMetaContent = (selector, content) => {
      document.querySelector(selector)?.setAttribute('content', content);
    };
    document.title = seoTitle;
    setMetaContent('meta[name="description"]', metaDescription);
    setMetaContent('meta[name="robots"]', 'index,follow');
    setMetaContent('meta[property="og:title"]', seoTitle);
    setMetaContent('meta[property="og:description"]', metaDescription);
    setMetaContent('meta[name="twitter:title"]', seoTitle);
    setMetaContent('meta[name="twitter:description"]', metaDescription);
    const canonical = document.querySelector('link[rel="canonical"]');
    if (canonical) {
      const canonicalUrl = new URL(canonical.href);
      canonicalUrl.searchParams.set('id', String(property.id));
      canonical.href = canonicalUrl.href;
      setMetaContent('meta[property="og:url"]', canonicalUrl.href);
    }
    title.textContent = property.title;
    document.getElementById('detTag').textContent = translate(DEAL_LABELS[property.deal_type]);
    document.getElementById('detPrice').textContent = propertyPrice(property);
    document.getElementById('crumbDeal').textContent = translate(DEAL_LABELS[property.deal_type]);

    const meta = [
      [property.location, 'Location'],
      [property.property_type, 'Type'],
      [`${property.bedrooms}`, 'Bedrooms'],
      [`${property.bathrooms}`, 'Bathrooms'],
      [`${property.area_sqm} m²`, 'Size']
    ];
    if (property.guest_capacity) meta.push([String(property.guest_capacity), 'Guests']);
    document.getElementById('detMeta').innerHTML = meta.map(([value, label]) => `
      <div class="dm-cell"><div class="dm-l">${escapeHtml(translate(label))}</div><div class="dm-v">${escapeHtml(value)}</div></div>`).join('');

    const description = document.querySelector('.det-desc p');
    if (description) description.textContent = property.description || translate('Contact REM for more details about this property.');
    const features = document.querySelector('.feat-list');
    if (features) features.style.display = 'none';
    const mapLabel = document.querySelector('.map-label');
    if (mapLabel) mapLabel.textContent = `${translate('Approximate location')}: ${property.location}`;

    const mainImage = document.getElementById('gMainImg');
    const image = propertyImage(property);
    if (mainImage && image) {
      const imageUrl = new URL(image, document.baseURI).href;
      setMetaContent('meta[property="og:image"]', imageUrl);
      setMetaContent('meta[property="og:image:alt"]', property.title);
      setMetaContent('meta[name="twitter:image"]', imageUrl);
      mainImage.style.display = '';
      mainImage.src = image;
      mainImage.alt = property.title;
      document.querySelectorAll('.g-th').forEach(thumbnail => { thumbnail.style.display = ''; });
      document.querySelectorAll('.g-th img').forEach(thumbnail => {
        thumbnail.src = image;
        thumbnail.alt = property.title;
      });
    } else {
      if (mainImage) mainImage.style.display = 'none';
      document.querySelectorAll('.g-th').forEach(thumbnail => { thumbnail.style.display = 'none'; });
    }

    const leaseRow = document.getElementById('leaseRow');
    if (leaseRow) {
      const lease = property.deal_type === 'long_term' && property.lease_months
        ? [[`${property.lease_months} months`, 'Minimum lease']]
        : property.deal_type === 'short_term' ? [['Short stay', 'Rental term']] : [];
      leaseRow.innerHTML = lease.map(([value, label]) => `
        <div class="lease-cell"><div class="l-l">${escapeHtml(translate(label))}</div><div class="l-v">${escapeHtml(value)}</div></div>`).join('');
    }
    const carRow = document.getElementById('carRow');
    if (carRow) carRow.style.display = property.deal_type === 'short_term' ? 'flex' : 'none';
    const formTitle = document.getElementById('formTitle');
    if (formTitle) formTitle.textContent = translate('Interested in this property?');
    const formSub = document.getElementById('formSub');
    if (formSub) formSub.textContent = translate('Send an inquiry and a REM agent will confirm availability.');

    const similarGrid = similar?.querySelector('.prop-grid');
    if (similarGrid && similar) {
      try {
        const result = await getProperties({ deal_type: property.deal_type, page_size: 9 });
        const similarProperties = result.items.filter(item => item.id !== property.id).slice(0, 3);
        similarGrid.innerHTML = similarProperties.map(propertyCard).join('');
        similar.hidden = !similarProperties.length;
        similar.style.display = similarProperties.length ? '' : 'none';
      } catch (error) {
        similarGrid.innerHTML = `<p role="alert">${escapeHtml(translate('Unable to load similar properties:'))} ${escapeHtml(error.message)}</p>`;
        similar.hidden = false;
        similar.style.display = '';
      }
    }
  }).catch(error => {
    status.setAttribute('role', 'alert');
    status.textContent = `${translate('Unable to load this property:')} ${error.message}`;
    document.title = `${translate('Property unavailable')} | REM Real Estate`;
  });
}
