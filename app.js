(() => {
  const DEFAULT_ACCENT = '#C84324';
  const DEFAULT_TITLE = 'คัดแล้วว่าคุ้ม · รวมพิกัดของดี Shopee แยกตามหมวดเพจ';
  const DEFAULT_DESCRIPTION =
    'รวมพิกัดของดีขายดีเรตติ้งสูงจาก 16 เพจในเครือ มีรูปและราคาจริง กดเทียบแล้วไปซื้อบน Shopee ได้ทันที';
  const CATALOG_PAGE_SIZE = 24;
  const SEARCH_DEBOUNCE_MS = 150;
  const MAX_VISIBLE_AVATAR_STORES = 10;
  const MAX_VISIBLE_EXTRA_CATS = 12;

  const state = {
    catalog: null,
    productMap: new Map(),
    pageMap: new Map(),
    scopedProducts: [],
    filteredProducts: [],
    pageKey: '',
    budget: 'all',
    subcategory: 'all',
    sort: 'sold',
    query: '',
    visibleCount: CATALOG_PAGE_SIZE,
    heroAnimatedOnce: false,
    collectionsExpandedInBranded: false,
    allCategoriesExpanded: false,
    activeQuickLookId: null,
    qlImages: [],
    qlIndex: 0,
    lastFocusedEl: null,
  };

  const els = {
    brandMark: document.getElementById('brand-mark'),
    btnAllPages: document.getElementById('btn-all-pages'),
    btnCopyLink: document.getElementById('btn-copy-link'),
    heroSection: document.getElementById('hero-section'),
    heroSkeleton: document.getElementById('hero-skeleton'),
    heroGrid: document.getElementById('hero-grid'),
    stateLoading: document.getElementById('state-loading'),
    stateError: document.getElementById('state-error'),
    errorDetail: document.getElementById('error-detail'),
    btnRetry: document.getElementById('btn-retry'),
    sectionCollections: document.getElementById('section-collections'),
    collectionsHeading: document.getElementById('collections-heading'),
    btnToggleCollections: document.getElementById('btn-toggle-collections'),
    btnCollectionAll: document.getElementById('btn-collection-all'),
    collectionAllCount: document.getElementById('collection-all-count'),
    collectionsBody: document.getElementById('collections-body'),
    storeGrid: document.getElementById('store-grid'),
    extraCatsRow: document.getElementById('extra-cats-row'),
    extraCatsChips: document.getElementById('extra-cats-chips'),
    sectionBento: document.getElementById('section-bento'),
    bentoHeading: document.getElementById('bento-heading'),
    bentoMeta: document.getElementById('bento-meta'),
    bentoGrid: document.getElementById('bento-grid'),
    sectionBudgetBand: document.getElementById('section-budget-band'),
    obsidianTitle: document.getElementById('obsidian-title'),
    btnObsidianMore: document.getElementById('btn-obsidian-more'),
    obsidianGrid: document.getElementById('obsidian-grid'),
    sectionCatalog: document.getElementById('section-catalog'),
    catalogHeading: document.getElementById('catalog-heading'),
    catalogCount: document.getElementById('catalog-count'),
    filterBar: document.getElementById('filter-bar'),
    searchInput: document.getElementById('search-input'),
    searchClear: document.getElementById('search-clear'),
    budgetChips: document.getElementById('budget-chips'),
    sortSelect: document.getElementById('sort-select'),
    stateEmpty: document.getElementById('state-empty'),
    btnResetFilters: document.getElementById('btn-reset-filters'),
    gridProducts: document.getElementById('grid-products'),
    footerStats: document.getElementById('footer-stats'),
    footerSeoLinks: document.getElementById('footer-seo-links'),
    qlBackdrop: document.getElementById('ql-backdrop'),
    qlDrawer: document.getElementById('ql-drawer'),
    qlCatDot: document.getElementById('ql-cat-dot'),
    qlCatText: document.getElementById('ql-cat-text'),
    qlClose: document.getElementById('ql-close'),
    qlBody: document.getElementById('ql-body'),
    qlFooter: document.getElementById('ql-footer'),
    toast: document.getElementById('toast'),
    // Dynamically injected scalable UI controls
    btnExpandCategories: null,
    subcatBar: null,
    subcatChips: null,
    catalogPagination: null,
    paginationStatus: null,
    btnLoadMore: null,
    btnBackToTop: null,
  };

  let toastTimer = null;
  let closeDrawerTimer = null;
  let searchDebounceTimer = null;
  let scrollRafId = null;

  function initDynamicUi() {
    // 1. Add "ใหม่ล่าสุด" option to sortSelect if not already present
    if (els.sortSelect && !els.sortSelect.querySelector('option[value="newest"]')) {
      const opt = document.createElement('option');
      opt.value = 'newest';
      opt.textContent = 'เรียง: ใหม่ล่าสุด';
      els.sortSelect.appendChild(opt);
    }

    // 2. Collapsible categories toggle button inside collectionsBody
    if (els.collectionsBody && !document.getElementById('btn-expand-categories')) {
      const wrap = document.createElement('div');
      wrap.className = 'collections-expand-row';
      wrap.id = 'collections-expand-row';
      wrap.hidden = true;
      wrap.innerHTML =
        '<button type="button" class="btn-subtle btn-expand-categories" id="btn-expand-categories" aria-expanded="false"></button>';
      els.collectionsBody.appendChild(wrap);
      els.btnExpandCategories = wrap.querySelector('#btn-expand-categories');
    }

    // 3. Subcategory horizontal chips bar above catalog grid
    if (els.filterBar && !document.getElementById('subcat-bar')) {
      const bar = document.createElement('div');
      bar.id = 'subcat-bar';
      bar.className = 'subcat-bar';
      bar.hidden = true;
      bar.setAttribute('aria-label', 'กรองตามหมวดย่อย');
      bar.innerHTML =
        '<span class="subcat-bar-label">หมวดย่อย</span><div class="subcat-chips" id="subcat-chips" role="group" aria-label="ตัวกรองหมวดย่อย"></div>';
      els.filterBar.insertAdjacentElement('afterend', bar);
      els.subcatBar = bar;
      els.subcatChips = bar.querySelector('#subcat-chips');
    }

    // 4. Progressive rendering / Load More footer below product grid
    if (els.gridProducts && !document.getElementById('catalog-pagination')) {
      const pag = document.createElement('div');
      pag.id = 'catalog-pagination';
      pag.className = 'catalog-pagination';
      pag.hidden = true;
      pag.innerHTML = `
        <p class="pagination-status mono" id="pagination-status"></p>
        <button type="button" class="btn-nav-secondary btn-load-more" id="btn-load-more"></button>
      `;
      els.gridProducts.insertAdjacentElement('afterend', pag);
      els.catalogPagination = pag;
      els.paginationStatus = pag.querySelector('#pagination-status');
      els.btnLoadMore = pag.querySelector('#btn-load-more');
    }

    // 5. Floating Back-to-Top button
    if (!document.getElementById('btn-back-to-top')) {
      const btt = document.createElement('button');
      btt.type = 'button';
      btt.id = 'btn-back-to-top';
      btt.className = 'btn-back-to-top';
      btt.setAttribute('aria-label', 'กลับขึ้นด้านบน');
      btt.textContent = '↑ ขึ้นด้านบน';
      document.body.appendChild(btt);
      els.btnBackToTop = btt;
    }
  }

  function showToast(msg) {
    if (!els.toast) return;
    els.toast.textContent = msg;
    els.toast.setAttribute('aria-hidden', 'false');
    els.toast.classList.add('is-visible');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.toast.classList.remove('is-visible');
      els.toast.setAttribute('aria-hidden', 'true');
    }, 2400);
  }

  function formatBaht(n) {
    const num = Math.round(Number(n) || 0);
    return `${num.toLocaleString('th-TH')} บาท`;
  }

  function formatSold(n) {
    const num = Number(n) || 0;
    if (num <= 0) return '';
    if (num >= 1000) {
      return `ขายแล้ว ${(num / 1000).toFixed(1).replace(/\.0$/, '')}k/ด.`;
    }
    return `ขายแล้ว ${num.toLocaleString('th-TH')}/ด.`;
  }

  function formatProofHtml(item) {
    const ratingNum = Number(item.rating_star) || 0;
    const soldText = formatSold(item.monthly_sold_count);
    const parts = [];
    if (ratingNum > 0) {
      parts.push(`<span class="star-text">★ ${ratingNum.toFixed(1)}</span>`);
    }
    if (soldText) {
      parts.push(`<span>${escapeHtml(soldText)}</span>`);
    }
    return parts.join(' · ');
  }

  function getMonogram(text) {
    const clean = String(text || '').replace(/[^\p{L}\p{N}]/gu, '');
    return clean.slice(0, 2) || 'คัด';
  }

  function getInitialChar(text) {
    const clean = String(text || '').replace(/[^\p{L}\p{N}]/gu, '');
    const noLeadVowel = clean.replace(/^[เแโใไ]+/, '');
    return (noLeadVowel || clean).slice(0, 1) || 'ค';
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getBuyUrl(item) {
    return item.short_url || item.short_link || '#';
  }

  function getProductImages(item) {
    if (!item || typeof item !== 'object') return [];
    const seen = new Set();
    const out = [];
    const addUrl = (raw) => {
      if (typeof raw !== 'string') return;
      const trimmed = raw.trim();
      if (!trimmed || seen.has(trimmed)) return;
      seen.add(trimmed);
      out.push(trimmed);
    };
    if (Array.isArray(item.images) && item.images.length > 0) {
      for (const u of item.images) {
        addUrl(u);
        if (out.length >= 5) break;
      }
    }
    const primary = typeof item.image_url === 'string' ? item.image_url.trim() : '';
    if (out.length === 0 && primary) {
      addUrl(primary);
    } else if (primary && !seen.has(primary)) {
      out.unshift(primary);
      if (out.length > 5) out.length = 5;
    }
    return out;
  }

  function getSafeHttpsUrl(raw) {
    if (typeof raw !== 'string') return '';
    const trimmed = raw.trim();
    return /^https:\/\/\S+/i.test(trimmed) ? trimmed : '';
  }

  async function copyText(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      // fallback below
    }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }

  function isStaticCategoryPathname(pathname) {
    return /\/[^/]+\.html$/i.test(pathname) && !/\/index\.html$/i.test(pathname);
  }

  function readPageFromUrl() {
    const params = new URLSearchParams(window.location.search);
    const queryPage = (params.get('page') || '').trim();
    if (queryPage) return queryPage;
    if (
      isStaticCategoryPathname(window.location.pathname) &&
      typeof window.__INITIAL_PAGE_SLUG__ === 'string' &&
      window.__INITIAL_PAGE_SLUG__.trim()
    ) {
      return window.__INITIAL_PAGE_SLUG__.trim();
    }
    return '';
  }

  function syncUrlPage(pageKey, { replace = false } = {}) {
    const url = new URL(window.location.href);
    if (isStaticCategoryPathname(url.pathname)) {
      url.pathname = url.pathname.replace(/[^/]+\.html$/i, '');
    }
    if (pageKey) {
      url.searchParams.set('page', pageKey);
    } else {
      url.searchParams.delete('page');
    }
    const nextUrl = url.toString();
    if (replace) {
      window.history.replaceState({ pageKey }, '', nextUrl);
    } else if (nextUrl !== window.location.href) {
      window.history.pushState({ pageKey }, '', nextUrl);
    }
  }

  function updateMetaDescription(text) {
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) {
      metaDesc.setAttribute('content', text);
    }
  }

  function clearSeoPrerender() {
    const prerenderEl = document.getElementById('seo-prerender');
    if (prerenderEl) {
      prerenderEl.hidden = true;
      prerenderEl.innerHTML = '';
    }
  }

  function getActivePageMeta() {
    if (!state.pageKey) return null;
    return state.pageMap.get(state.pageKey) || null;
  }

  function parseAddedTimestamp(item) {
    const raw = item.added_at || item.updated_at || item.created_at || '';
    if (!raw) return 0;
    const ts = Date.parse(String(raw));
    return Number.isFinite(ts) ? ts : 0;
  }

  function preIndexProduct(item, idx) {
    if (!item || typeof item !== 'object') return;
    const pageMeta = state.pageMap.get(item.page_key);
    item._origIndex = idx;
    item._addedTs = parseAddedTimestamp(item);
    item._searchText = [
      item.name || '',
      item.category_name || '',
      item.subcategory || '',
      pageMeta?.name || '',
      pageMeta?.short || '',
    ]
      .join(' ')
      .toLowerCase();
  }

  function computeScopedProducts() {
    if (!state.catalog) {
      state.scopedProducts = [];
      return state.scopedProducts;
    }
    const base =
      state.pageKey && state.catalog.products_by_page && state.catalog.products_by_page[state.pageKey]
        ? [...state.catalog.products_by_page[state.pageKey]]
        : [...(state.catalog.products || [])];

    base.sort((a, b) => {
      const sd = (Number(b.monthly_sold_count) || 0) - (Number(a.monthly_sold_count) || 0);
      if (sd !== 0) return sd;
      return (Number(b.rating_star) || 0) - (Number(a.rating_star) || 0);
    });
    state.scopedProducts = base;
    return base;
  }

  function getScopedProducts() {
    return state.scopedProducts;
  }

  function getFilteredProducts() {
    const base = state.scopedProducts;
    const q = state.query.trim().toLowerCase();

    const filtered = base.filter((item) => {
      const price = Number(item.unit_price) || 0;
      if (state.budget === 'under199' && price > 199) return false;
      if (state.budget === '200to499' && (price < 200 || price > 499)) return false;
      if (state.budget === '500plus' && price < 500) return false;

      if (state.subcategory !== 'all') {
        const sub = (item.subcategory || '').trim();
        if (sub !== state.subcategory) return false;
      }

      if (q) {
        const hay =
          item._searchText ||
          `${item.name || ''} ${item.category_name || ''} ${item.subcategory || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (state.sort === 'rating') {
      filtered.sort((a, b) => {
        const rd = (Number(b.rating_star) || 0) - (Number(a.rating_star) || 0);
        if (rd !== 0) return rd;
        return (Number(b.monthly_sold_count) || 0) - (Number(a.monthly_sold_count) || 0);
      });
    } else if (state.sort === 'price_asc') {
      filtered.sort((a, b) => {
        const pd = (Number(a.unit_price) || 0) - (Number(b.unit_price) || 0);
        if (pd !== 0) return pd;
        return (Number(b.monthly_sold_count) || 0) - (Number(a.monthly_sold_count) || 0);
      });
    } else if (state.sort === 'newest') {
      filtered.sort((a, b) => {
        const td = (b._addedTs || 0) - (a._addedTs || 0);
        if (td !== 0) return td;
        return (b._origIndex ?? 0) - (a._origIndex ?? 0);
      });
    }
    // Note: default 'sold' order is already preserved from state.scopedProducts

    return filtered;
  }

  function renderTopbarAndTheme() {
    const meta = getActivePageMeta();
    const accent = meta?.accent_color || DEFAULT_ACCENT;
    document.documentElement.style.setProperty('--page-accent', accent);

    if (meta) {
      document.title = `${meta.name} · คัดแล้วว่าคุ้ม`;
      updateMetaDescription(
        meta.tagline
          ? `${meta.name} — ${meta.tagline} (${meta.product_count} ชิ้นคัดแล้ว ราคาจริงหน่วยบาท)`
          : DEFAULT_DESCRIPTION,
      );
      els.brandMark.hidden = true;
      els.btnAllPages.hidden = false;
      els.heroSection.classList.add('is-branded');
    } else {
      document.title = DEFAULT_TITLE;
      updateMetaDescription(DEFAULT_DESCRIPTION);
      els.brandMark.hidden = false;
      els.btnAllPages.hidden = true;
      els.heroSection.classList.remove('is-branded');
    }
  }

  function renderHero() {
    if (!state.catalog) return;
    const scoped = getScopedProducts();
    const meta = getActivePageMeta();
    const top1 = scoped[0];
    if (!top1) {
      els.heroSkeleton.hidden = true;
      els.heroGrid.hidden = true;
      els.heroGrid.innerHTML = '';
      return;
    }

    const totalProducts = state.catalog.total_unique_products || state.catalog.products.length;
    const totalCats = state.catalog.total_categories || state.catalog.pages.length;
    const under199Count = scoped.filter((p) => (Number(p.unit_price) || 0) <= 199).length;

    let leftHtml = '';
    if (meta) {
      const avatarHtml = meta.avatar_file
        ? `<img src="./avatars/${encodeURIComponent(meta.avatar_file)}" alt="${escapeHtml(meta.name)}" />`
        : escapeHtml(getMonogram(meta.short || meta.name));
      const fbUrl = getSafeHttpsUrl(meta.facebook_url);
      const fbBtnHtml = fbUrl
        ? `
          <div class="branded-fb-row">
            <a class="btn-fb-page" href="${escapeHtml(fbUrl)}" target="_blank" rel="noopener noreferrer">
              ไปที่เพจ Facebook ↗
            </a>
          </div>
        `
        : '';

      leftHtml = `
        <div class="hero-copy" data-enter="1">
          <div class="branded-identity">
            <div class="branded-avatar">${avatarHtml}</div>
            <div class="branded-heading-group">
              <span class="branded-count-pill mono">${scoped.length.toLocaleString('th-TH')} ชิ้นคัดแล้วในหมวดนี้</span>
              <h1 class="branded-title">${escapeHtml(meta.name)}</h1>
            </div>
          </div>
          <p class="hero-sub">${escapeHtml(meta.tagline || 'สินค้าคัดแล้วเรตติ้งสูง กดเทียบแล้วไปซื้อบน Shopee ได้ทันที')}</p>
          ${fbBtnHtml}
          <div class="hero-actions">
            <button type="button" class="btn-nav-primary" data-scroll-catalog>ดูทั้งหมดในหมวด ↓</button>
            ${
              under199Count > 0
                ? `<button type="button" class="btn-nav-secondary" data-jump-under199>งบไม่เกิน 199 บาท (${under199Count} ชิ้น)</button>`
                : ''
            }
          </div>
          <p class="hero-trust mono">${scoped.length.toLocaleString('th-TH')} ชิ้นคัดแล้ว · ราคาจริงหน่วยบาท · ลิงก์ตรง Shopee</p>
        </div>
      `;
    } else {
      leftHtml = `
        <div class="hero-copy" data-enter="1">
          <span class="hero-eyebrow">
            <span class="hero-eyebrow-dot" aria-hidden="true"></span>
            คัดจาก ${totalCats} เพจในเครือ · อัปเดตสินค้าขายดีจริง
          </span>
          <h1 class="hero-title">ของดีคัดแล้ว ไม่ต้องสุ่มซื้อเอง</h1>
          <p class="hero-sub">
            รวม ${totalProducts.toLocaleString('th-TH')} พิกัดขายดีเรตติ้งสูงจาก ${totalCats} เพจในเครือ มีรูปและราคาจริง กดเทียบแล้วไปซื้อบน Shopee ได้ทันที
          </p>
          <div class="hero-actions">
            <button type="button" class="btn-nav-primary" data-scroll-catalog>ดูสินค้าทั้งหมด ↓</button>
            <button type="button" class="btn-nav-secondary" data-jump-under199>งบไม่เกิน 199 บาท (${under199Count} ชิ้น)</button>
          </div>
          <p class="hero-trust mono">${totalProducts.toLocaleString('th-TH')} ชิ้นคัดแล้ว · ${totalCats} หมวดเพจ · ราคาจริงหน่วยบาท · ลิงก์ตรง Shopee</p>
        </div>
      `;
    }

    const top1Subcat = top1.subcategory || top1.category_name || (meta ? meta.short : 'สินค้าคัดแล้ว');
    const top1Proof = formatProofHtml(top1);
    const minis = scoped.slice(1, 3);
    const minisHtml =
      minis.length > 0
        ? `
          <div class="hero-mini-row" data-enter="3">
            ${minis
              .map(
                (item, idx) => `
                  <button type="button" class="hero-mini-card" data-quick-look="${escapeHtml(item.product_id)}">
                    <span class="hero-mini-thumb">
                      <img src="${escapeHtml(item.image_url)}" alt="${escapeHtml(item.name)}" loading="eager" decoding="async" />
                    </span>
                    <span class="hero-mini-info">
                      <span class="hero-mini-rank mono">ขายดี #${idx + 2} · ดูรายละเอียด</span>
                      <span class="hero-mini-name">${escapeHtml(item.name)}</span>
                      <span class="hero-mini-price mono">${escapeHtml(formatBaht(item.unit_price))}</span>
                    </span>
                  </button>
                `,
              )
              .join('')}
          </div>
        `
        : '';

    const rightHtml = `
      <div class="hero-showcase-col">
        <article class="hero-card" data-enter="2">
          <div class="hero-card-media" data-quick-look="${escapeHtml(top1.product_id)}" role="button" tabindex="0" aria-label="ดูรายละเอียด ${escapeHtml(top1.name)}">
            <img src="${escapeHtml(top1.image_url)}" alt="${escapeHtml(top1.name)}" fetchpriority="high" decoding="async" />
          </div>
          <div class="hero-card-body">
            <div class="hero-card-meta">
              <span class="product-subcat">${escapeHtml(top1Subcat)}</span>
              <span class="product-tag rank">ขายดีอันดับ 1</span>
            </div>
            <h2 class="hero-card-title" data-quick-look="${escapeHtml(top1.product_id)}" role="button" tabindex="0">
              ${escapeHtml(top1.name)}
            </h2>
            <div class="hero-card-price-row">
              <span class="hero-card-price mono">${escapeHtml(formatBaht(top1.unit_price))}</span>
              ${top1Proof ? `<span class="product-proof mono">${top1Proof}</span>` : ''}
            </div>
            <div class="hero-card-actions">
              <a class="btn-buy" href="${escapeHtml(getBuyUrl(top1))}" target="_blank" rel="noopener noreferrer">
                ซื้อบน Shopee ↗
              </a>
            </div>
          </div>
        </article>
        ${minisHtml}
      </div>
    `;

    els.heroSkeleton.hidden = true;
    els.heroGrid.hidden = false;
    els.heroGrid.innerHTML = leftHtml + rightHtml;

    if (!state.heroAnimatedOnce) {
      els.heroGrid.classList.add('hero-animate');
      state.heroAnimatedOnce = true;
    } else {
      els.heroGrid.classList.remove('hero-animate');
    }
  }

  function renderCollections() {
    if (!state.catalog) return;
    els.sectionCollections.hidden = false;
    const total = state.catalog.total_unique_products || state.catalog.products.length;
    els.collectionAllCount.textContent = total.toLocaleString('th-TH');
    els.btnCollectionAll.classList.toggle('active', state.pageKey === '');

    const activePages = state.catalog.pages.filter((p) => p.product_count > 0);
    const withAvatar = activePages.filter((p) => p.avatar_file);
    const withoutAvatar = activePages.filter((p) => !p.avatar_file);

    const hiddenAvatarCount = Math.max(0, withAvatar.length - MAX_VISIBLE_AVATAR_STORES);
    const hiddenExtraCount = Math.max(0, withoutAvatar.length - MAX_VISIBLE_EXTRA_CATS);
    const totalHiddenCats = hiddenAvatarCount + hiddenExtraCount;

    const visibleWithAvatar = state.allCategoriesExpanded
      ? withAvatar
      : withAvatar.slice(0, MAX_VISIBLE_AVATAR_STORES);
    const visibleWithoutAvatar = state.allCategoriesExpanded
      ? withoutAvatar
      : withoutAvatar.slice(0, MAX_VISIBLE_EXTRA_CATS);

    els.storeGrid.innerHTML = visibleWithAvatar
      .map((p) => {
        const isActive = state.pageKey === p.page_key;
        const accent = p.accent_color || DEFAULT_ACCENT;
        return `
          <button
            type="button"
            class="store-card ${isActive ? 'active' : ''}"
            data-page="${escapeHtml(p.page_key)}"
            role="tab"
            aria-selected="${isActive ? 'true' : 'false'}"
            style="--store-accent:${escapeHtml(accent)}"
          >
            <span class="store-avatar">
              <img src="./avatars/${encodeURIComponent(p.avatar_file)}" alt="${escapeHtml(p.short || p.name)}" loading="lazy" decoding="async" />
            </span>
            <span class="store-meta">
              <span class="store-name">${escapeHtml(p.short || p.name)}</span>
              <span class="store-count mono">${p.product_count.toLocaleString('th-TH')} ชิ้น</span>
            </span>
          </button>
        `;
      })
      .join('');

    if (visibleWithoutAvatar.length > 0) {
      els.extraCatsRow.hidden = false;
      els.extraCatsChips.innerHTML = visibleWithoutAvatar
        .map((p) => {
          const isActive = state.pageKey === p.page_key;
          const accent = p.accent_color || DEFAULT_ACCENT;
          return `
            <button
              type="button"
              class="extra-cat-chip ${isActive ? 'active' : ''}"
              data-page="${escapeHtml(p.page_key)}"
              role="tab"
              aria-selected="${isActive ? 'true' : 'false'}"
              style="--chip-accent:${escapeHtml(accent)}"
            >
              <span class="extra-cat-dot" aria-hidden="true">${escapeHtml(getInitialChar(p.short || p.name))}</span>
              <span>${escapeHtml(p.short || p.name)}</span>
              <span class="extra-cat-count mono">${p.product_count}</span>
            </button>
          `;
        })
        .join('');
    } else {
      els.extraCatsRow.hidden = true;
      els.extraCatsChips.innerHTML = '';
    }

    const expandRow = document.getElementById('collections-expand-row');
    if (expandRow && els.btnExpandCategories) {
      if (totalHiddenCats > 0) {
        expandRow.hidden = false;
        els.btnExpandCategories.setAttribute(
          'aria-expanded',
          state.allCategoriesExpanded ? 'true' : 'false',
        );
        els.btnExpandCategories.textContent = state.allCategoriesExpanded
          ? 'ย่อหมวด'
          : `ดูหมวดทั้งหมด (+${totalHiddenCats.toLocaleString('th-TH')} หมวด)`;
      } else {
        expandRow.hidden = true;
      }
    }

    els.btnToggleCollections.textContent = `เปลี่ยนร้าน / ดูหมวดอื่น (${activePages.length.toLocaleString('th-TH')})`;

    if (state.pageKey) {
      els.collectionsHeading.textContent = 'เปลี่ยนร้านหรือดูหมวดอื่น';
      els.btnToggleCollections.hidden = false;
      els.btnCollectionAll.hidden = true;
      els.btnToggleCollections.setAttribute('aria-expanded', state.collectionsExpandedInBranded ? 'true' : 'false');
      els.collectionsBody.hidden = !state.collectionsExpandedInBranded;
    } else {
      els.collectionsHeading.textContent = 'เดินดูตามร้านในเครือ';
      els.btnToggleCollections.hidden = true;
      els.btnCollectionAll.hidden = false;
      els.collectionsBody.hidden = false;
    }
  }

  function pickBentoItems(scoped) {
    if (scoped.length < 4) return [];
    const heroTopIds = new Set(scoped.slice(0, 3).map((x) => x.product_id));

    if (state.pageKey) {
      if (scoped.length >= 6) {
        return scoped.slice(3, 6);
      }
      return scoped.filter((item) => !heroTopIds.has(item.product_id)).slice(0, 3);
    }

    // Home mode: 3 diverse-category top sellers excluding Hero top 3
    const picked = [];
    const usedPages = new Set([scoped[0]?.page_key]);
    for (const item of scoped) {
      if (heroTopIds.has(item.product_id)) continue;
      if (usedPages.has(item.page_key)) continue;
      picked.push(item);
      usedPages.add(item.page_key);
      if (picked.length === 3) break;
    }
    if (picked.length < 3) {
      const pickedIds = new Set([...heroTopIds, ...picked.map((x) => x.product_id)]);
      for (const item of scoped) {
        if (pickedIds.has(item.product_id)) continue;
        picked.push(item);
        pickedIds.add(item.product_id);
        if (picked.length === 3) break;
      }
    }
    return picked;
  }

  function renderBento(scoped) {
    if (scoped.length < 4) {
      els.sectionBento.hidden = true;
      els.bentoGrid.innerHTML = '';
      return;
    }

    const items = pickBentoItems(scoped);
    if (items.length < 3) {
      els.sectionBento.hidden = true;
      els.bentoGrid.innerHTML = '';
      return;
    }

    const meta = getActivePageMeta();
    els.sectionBento.hidden = false;
    els.bentoHeading.textContent = meta
      ? `ตัวท็อปน่าช้อปต่อในหมวด ${meta.short || meta.name}`
      : 'ตัวท็อปคัดพิเศษจากหลายหมวด';
    els.bentoMeta.textContent = '3 ชิ้นเด่นไม่ซ้ำด้านบน';

    const [lead, side1, side2] = items;
    const leadPage = state.pageMap.get(lead.page_key);
    const leadSub = leadPage ? `${leadPage.short} · ${lead.subcategory || lead.category_name}` : lead.subcategory || lead.category_name;
    const leadProof = formatProofHtml(lead);

    const renderSideCard = (item, rankLabel) => {
      const pMeta = state.pageMap.get(item.page_key);
      const sub = pMeta ? `${pMeta.short} · ${item.subcategory || item.category_name}` : item.subcategory || item.category_name;
      const proof = formatProofHtml(item);
      return `
        <article class="bento-side">
          <div class="bento-side-media" data-quick-look="${escapeHtml(item.product_id)}" role="button" tabindex="0" aria-label="ดูรายละเอียด ${escapeHtml(item.name)}">
            <img src="${escapeHtml(item.image_url)}" alt="${escapeHtml(item.name)}" loading="lazy" decoding="async" />
          </div>
          <div class="bento-side-body">
            <div class="product-meta-row">
              <span class="product-subcat">${escapeHtml(sub)}</span>
              <span class="product-tag rank">${escapeHtml(rankLabel)}</span>
            </div>
            <h3 class="product-title" data-quick-look="${escapeHtml(item.product_id)}" role="button" tabindex="0">
              ${escapeHtml(item.name)}
            </h3>
            <div class="product-price-row">
              <span class="product-price mono">${escapeHtml(formatBaht(item.unit_price))}</span>
              ${proof ? `<span class="product-proof mono">${proof}</span>` : ''}
            </div>
            <a class="btn-buy" href="${escapeHtml(getBuyUrl(item))}" target="_blank" rel="noopener noreferrer">
              ซื้อบน Shopee ↗
            </a>
          </div>
        </article>
      `;
    };

    els.bentoGrid.innerHTML = `
      <article class="bento-lead">
        <div class="bento-lead-media" data-quick-look="${escapeHtml(lead.product_id)}" role="button" tabindex="0" aria-label="ดูรายละเอียด ${escapeHtml(lead.name)}">
          <img src="${escapeHtml(lead.image_url)}" alt="${escapeHtml(lead.name)}" loading="lazy" decoding="async" />
        </div>
        <div class="bento-lead-body">
          <div class="product-meta-row">
            <span class="product-subcat">${escapeHtml(leadSub)}</span>
            <span class="product-tag rank">คัดพิเศษ</span>
          </div>
          <h3 class="bento-lead-title" data-quick-look="${escapeHtml(lead.product_id)}" role="button" tabindex="0">
            ${escapeHtml(lead.name)}
          </h3>
          <div class="product-price-row">
            <span class="bento-lead-price mono">${escapeHtml(formatBaht(lead.unit_price))}</span>
            ${leadProof ? `<span class="product-proof mono">${leadProof}</span>` : ''}
          </div>
          <div class="bento-lead-actions">
            <a class="btn-buy" href="${escapeHtml(getBuyUrl(lead))}" target="_blank" rel="noopener noreferrer">
              ซื้อบน Shopee ↗
            </a>
            <button type="button" class="btn-nav-secondary" data-quick-look="${escapeHtml(lead.product_id)}">
              ดูรายละเอียด
            </button>
          </div>
        </div>
      </article>
      <div class="bento-stack">
        ${renderSideCard(side1, state.pageKey ? 'ขายดี #5' : 'ยอดนิยม')}
        ${renderSideCard(side2, state.pageKey ? 'ขายดี #6' : 'ยอดนิยม')}
      </div>
    `;
  }

  function renderBudgetBand(scoped) {
    const under199 = scoped.filter((p) => (Number(p.unit_price) || 0) <= 199);
    if (under199.length < 2) {
      els.sectionBudgetBand.hidden = true;
      els.obsidianGrid.innerHTML = '';
      return;
    }

    const top4 = under199.slice(0, 4);
    els.sectionBudgetBand.hidden = false;
    els.obsidianTitle.textContent = 'ของดีหลักสิบ–ร้อย · งบไม่เกิน 199 บาท';
    els.btnObsidianMore.textContent = `ดูทั้งหมด ${under199.length.toLocaleString('th-TH')} ชิ้น →`;

    els.obsidianGrid.innerHTML = top4
      .map((item) => {
        const sub = item.subcategory || item.category_name || 'คุ้มงบ';
        const proof = formatProofHtml(item);
        return `
          <article class="dark-card">
            <div class="dark-card-media" data-quick-look="${escapeHtml(item.product_id)}" role="button" tabindex="0" aria-label="ดูรายละเอียด ${escapeHtml(item.name)}">
              <img src="${escapeHtml(item.image_url)}" alt="${escapeHtml(item.name)}" loading="lazy" decoding="async" />
            </div>
            <div class="dark-card-body">
              <span class="dark-card-sub">${escapeHtml(sub)}</span>
              <h3 class="dark-card-title" data-quick-look="${escapeHtml(item.product_id)}" role="button" tabindex="0">
                ${escapeHtml(item.name)}
              </h3>
              <div class="dark-card-price-row">
                <span class="dark-card-price mono">${escapeHtml(formatBaht(item.unit_price))}</span>
                ${proof ? `<span class="dark-card-proof mono">${proof}</span>` : ''}
              </div>
              <a class="btn-buy" href="${escapeHtml(getBuyUrl(item))}" target="_blank" rel="noopener noreferrer">
                ซื้อบน Shopee ↗
              </a>
            </div>
          </article>
        `;
      })
      .join('');
  }

  function renderCardHtml(item, rankNum) {
    const buyUrl = getBuyUrl(item);
    const subcat = item.subcategory || item.category_name || 'สินค้าคัดแล้ว';
    const price = Number(item.unit_price) || 0;
    const images = getProductImages(item);
    const primaryImg = images[0] || item.image_url || '';
    const hoverImg = images.length >= 2 ? images[1] : '';

    let tagHtml = '';
    if (rankNum && rankNum <= 3) {
      tagHtml = `<span class="product-tag rank">ขายดี #${rankNum}</span>`;
    } else if (price > 0 && price <= 199) {
      tagHtml = `<span class="product-tag value">คุ้มงบ</span>`;
    }

    const proofHtml = formatProofHtml(item);
    const photoCountHtml =
      images.length >= 2
        ? `<span class="card-photo-count mono" aria-hidden="true">${images.length} รูป</span>`
        : '';

    return `
      <article class="product-card">
        <div class="card-media${hoverImg ? ' has-hover-swap' : ''}" data-quick-look="${escapeHtml(item.product_id)}"${hoverImg ? ` data-hover-img="${escapeHtml(hoverImg)}"` : ''} role="button" tabindex="0" aria-label="ดูรายละเอียด ${escapeHtml(item.name)}">
          <img class="card-img-primary" src="${escapeHtml(primaryImg)}" alt="${escapeHtml(item.name)}" loading="lazy" decoding="async" />
          ${photoCountHtml}
        </div>
        <div class="product-body">
          <div class="product-meta-row">
            <span class="product-subcat">${escapeHtml(subcat)}</span>
            ${tagHtml}
          </div>
          <h3 class="product-title" data-quick-look="${escapeHtml(item.product_id)}" role="button" tabindex="0">
            ${escapeHtml(item.name)}
          </h3>
          <div class="product-price-row">
            <span class="product-price mono">${escapeHtml(formatBaht(price))}</span>
            ${proofHtml ? `<span class="product-proof mono">${proofHtml}</span>` : ''}
          </div>
          <a class="btn-buy" href="${escapeHtml(buyUrl)}" target="_blank" rel="noopener noreferrer">
            ซื้อบน Shopee ↗
          </a>
        </div>
      </article>
    `;
  }

  function renderPageHighlights() {
    if (!state.catalog) return;
    const scoped = state.scopedProducts;
    renderBento(scoped);
    renderBudgetBand(scoped);
  }

  function renderSubcategoryChips() {
    if (!els.subcatBar || !els.subcatChips) return;
    const scoped = state.scopedProducts;
    const counts = new Map();
    for (const item of scoped) {
      const sub = (item.subcategory || '').trim();
      if (!sub) continue;
      counts.set(sub, (counts.get(sub) || 0) + 1);
    }

    if (counts.size < 2) {
      els.subcatBar.hidden = true;
      els.subcatChips.innerHTML = '';
      if (state.subcategory !== 'all') state.subcategory = 'all';
      return;
    }

    const sortedSubs = [...counts.entries()].sort((a, b) => {
      if (b[1] !== a[1]) return b[1] - a[1];
      return a[0].localeCompare(b[0], 'th');
    });

    if (state.subcategory !== 'all' && !counts.has(state.subcategory)) {
      state.subcategory = 'all';
    }

    els.subcatBar.hidden = false;
    els.subcatChips.innerHTML = [
      `<button type="button" class="chip subcat-chip ${state.subcategory === 'all' ? 'active' : ''}" data-subcat="all">ทั้งหมด <span class="subcat-count mono">${scoped.length.toLocaleString('th-TH')}</span></button>`,
      ...sortedSubs.map(([sub, cnt]) => {
        const isActive = state.subcategory === sub;
        return `<button type="button" class="chip subcat-chip ${isActive ? 'active' : ''}" data-subcat="${escapeHtml(sub)}">${escapeHtml(sub)} <span class="subcat-count mono">${cnt.toLocaleString('th-TH')}</span></button>`;
      }),
    ].join('');
  }

  function updatePaginationUi(shown, total) {
    if (!els.catalogPagination || !els.paginationStatus || !els.btnLoadMore) return;
    if (total === 0) {
      els.catalogPagination.hidden = true;
      return;
    }

    els.catalogPagination.hidden = false;
    els.paginationStatus.textContent = `แสดงแล้ว ${shown.toLocaleString('th-TH')} จาก ${total.toLocaleString('th-TH')} รายการ`;

    const remaining = total - shown;
    if (remaining > 0) {
      const nextBatch = Math.min(CATALOG_PAGE_SIZE, remaining);
      els.btnLoadMore.hidden = false;
      els.btnLoadMore.textContent = `ดูสินค้าเพิ่มอีก ${nextBatch.toLocaleString('th-TH')} รายการ`;
    } else {
      els.btnLoadMore.hidden = true;
    }
  }

  function renderCatalog({ append = false, startFrom = 0 } = {}) {
    if (!state.catalog) return;
    els.stateLoading.hidden = true;
    els.stateError.hidden = true;

    if (!append) {
      state.filteredProducts = getFilteredProducts();
    }

    const list = state.filteredProducts;
    const meta = getActivePageMeta();

    els.sectionCatalog.hidden = false;
    els.catalogHeading.textContent = meta
      ? `คลังสินค้าคัดแล้ว · ${meta.short || meta.name}`
      : 'คลังสินค้าคัดแล้วทั้งหมด';
    els.catalogCount.textContent = `แสดง ${list.length.toLocaleString('th-TH')} รายการ`;

    if (list.length === 0) {
      els.stateEmpty.hidden = false;
      els.gridProducts.innerHTML = '';
      updatePaginationUi(0, 0);
      return;
    }

    els.stateEmpty.hidden = true;
    const endIdx = Math.min(state.visibleCount, list.length);

    if (append) {
      const startIdx = Math.max(0, startFrom);
      const chunkHtml = list
        .slice(startIdx, endIdx)
        .map((item, offset) => {
          const idx = startIdx + offset;
          return renderCardHtml(item, state.sort === 'sold' && idx < 3 ? idx + 1 : null);
        })
        .join('');
      els.gridProducts.insertAdjacentHTML('beforeend', chunkHtml);
    } else {
      els.gridProducts.innerHTML = list
        .slice(0, endIdx)
        .map((item, idx) => renderCardHtml(item, state.sort === 'sold' && idx < 3 ? idx + 1 : null))
        .join('');
    }

    updatePaginationUi(endIdx, list.length);
  }

  function renderFooter() {
    if (!state.catalog) return;
    const dateStr = (state.catalog.generated_at || state.catalog.source_updated_at || '').slice(0, 10);
    els.footerStats.textContent = `สินค้าคัดแล้ว ${state.catalog.total_unique_products.toLocaleString('th-TH')} ชิ้น · ${state.catalog.total_categories} หมวดเพจ · อัปเดตล่าสุด ${dateStr || '-'}`;

    if (els.footerSeoLinks) {
      const links = (state.catalog.pages || [])
        .filter((p) => p.product_count > 0)
        .map(
          (p) =>
            `<a class="footer-seo-link" href="./${encodeURIComponent(p.page_key)}.html">${escapeHtml(p.short || p.name)}</a>`,
        );
      els.footerSeoLinks.innerHTML = links.join('');
    }
  }

  /* =========================================================
     QUICK-LOOK DRAWER (MULTI-PHOTO GALLERY)
     ========================================================= */
  function syncQuickLookGalleryControls() {
    const len = state.qlImages.length;
    const prevBtn = els.qlBody.querySelector('#ql-nav-prev');
    const nextBtn = els.qlBody.querySelector('#ql-nav-next');
    const counterEl = els.qlBody.querySelector('#ql-counter');
    const thumbsWrap = els.qlBody.querySelector('#ql-thumbs');

    if (len <= 1) {
      if (prevBtn) prevBtn.hidden = true;
      if (nextBtn) nextBtn.hidden = true;
      if (counterEl) counterEl.hidden = true;
      if (thumbsWrap) thumbsWrap.hidden = true;
      return;
    }

    if (prevBtn) prevBtn.hidden = false;
    if (nextBtn) nextBtn.hidden = false;
    if (counterEl) {
      counterEl.hidden = false;
      counterEl.textContent = `${state.qlIndex + 1} / ${len}`;
    }
    if (thumbsWrap) {
      thumbsWrap.hidden = false;
      const thumbBtns = thumbsWrap.querySelectorAll('button[data-ql-thumb]');
      thumbBtns.forEach((btn, i) => {
        btn.setAttribute('data-ql-thumb', String(i));
        btn.setAttribute('aria-label', `ดูรูปที่ ${i + 1}`);
        const isActive = i === state.qlIndex;
        btn.classList.toggle('is-active', isActive);
        btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
      });
    }
  }

  function setQuickLookImage(nextIdx) {
    const len = state.qlImages.length;
    if (len === 0) return;
    const normalized = ((nextIdx % len) + len) % len;
    state.qlIndex = normalized;

    const mainImg = els.qlBody.querySelector('#ql-img');
    if (mainImg) {
      const nextUrl = state.qlImages[normalized];
      if (mainImg.getAttribute('src') !== nextUrl) {
        mainImg.src = nextUrl;
      }
    }

    syncQuickLookGalleryControls();

    const activeThumb = els.qlBody.querySelector(`.ql-thumb[data-ql-thumb="${normalized}"]`);
    if (activeThumb && typeof activeThumb.scrollIntoView === 'function') {
      activeThumb.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
    }
  }

  function removeBrokenQuickLookImage(brokenUrl) {
    const idx = state.qlImages.indexOf(brokenUrl);
    if (idx === -1 || state.qlImages.length <= 1) return;

    state.qlImages.splice(idx, 1);
    const thumbsWrap = els.qlBody.querySelector('#ql-thumbs');
    if (thumbsWrap) {
      const thumbBtn = thumbsWrap.querySelectorAll('button[data-ql-thumb]')[idx];
      if (thumbBtn) thumbBtn.remove();
    }

    if (state.qlIndex >= state.qlImages.length) {
      state.qlIndex = 0;
    } else if (idx < state.qlIndex) {
      state.qlIndex = Math.max(0, state.qlIndex - 1);
    }

    setQuickLookImage(state.qlIndex);
  }

  function openQuickLook(productId, triggerEl) {
    const item = state.productMap.get(productId);
    if (!item) return;

    if (closeDrawerTimer) {
      clearTimeout(closeDrawerTimer);
      closeDrawerTimer = null;
    }

    state.activeQuickLookId = productId;
    state.lastFocusedEl = triggerEl || document.activeElement;
    const images = getProductImages(item);
    state.qlImages = [...images];
    state.qlIndex = 0;

    const pageMeta = state.pageMap.get(item.page_key);
    const accent = pageMeta?.accent_color || DEFAULT_ACCENT;

    els.qlCatDot.style.background = accent;
    els.qlCatText.textContent = pageMeta ? pageMeta.short || pageMeta.name : item.category_name || 'สินค้าคัดแล้ว';

    const pageAvatarHtml = pageMeta?.avatar_file
      ? `<img src="./avatars/${encodeURIComponent(pageMeta.avatar_file)}" alt="" />`
      : escapeHtml(getInitialChar(pageMeta?.short || item.category_name));

    const categoryLine = [item.category_name, item.subcategory].filter(Boolean).join(' · ') || 'สินค้าคัดแล้ว';
    const proofHtml = formatProofHtml(item);
    const hasMulti = images.length >= 2;
    const primaryImg = images[0] || item.image_url || '';

    const galleryNavHtml = hasMulti
      ? `
        <button type="button" class="ql-nav-btn ql-nav-prev" id="ql-nav-prev" data-ql-nav="-1" aria-label="รูปก่อนหน้า">‹</button>
        <button type="button" class="ql-nav-btn ql-nav-next" id="ql-nav-next" data-ql-nav="1" aria-label="รูปถัดไป">›</button>
        <span class="ql-counter mono" id="ql-counter" aria-live="polite">1 / ${images.length}</span>
      `
      : '';

    const thumbsHtml = hasMulti
      ? `
        <div class="ql-thumbs" id="ql-thumbs" role="tablist" aria-label="รูปสินค้าหลายมุม">
          ${images
            .map(
              (url, idx) => `
                <button
                  type="button"
                  class="ql-thumb${idx === 0 ? ' is-active' : ''}"
                  data-ql-thumb="${idx}"
                  role="tab"
                  aria-selected="${idx === 0 ? 'true' : 'false'}"
                  aria-label="ดูรูปที่ ${idx + 1}"
                >
                  <img src="${escapeHtml(url)}" alt="" loading="lazy" decoding="async" />
                </button>
              `,
            )
            .join('')}
        </div>
      `
      : '';

    els.qlBody.innerHTML = `
      <div class="ql-gallery" id="ql-gallery">
        <div class="ql-media" id="ql-media">
          <img id="ql-img" class="ql-main-img" src="${escapeHtml(primaryImg)}" alt="${escapeHtml(item.name)}" decoding="async" />
          ${galleryNavHtml}
        </div>
        ${thumbsHtml}
      </div>
      <h2 class="ql-title" id="ql-title">${escapeHtml(item.name)}</h2>
      <div class="ql-price-block">
        <span class="ql-price mono" id="ql-price">${escapeHtml(formatBaht(item.unit_price))}</span>
        ${proofHtml ? `<span class="ql-proof mono" id="ql-proof">${proofHtml}</span>` : ''}
      </div>
      <dl class="ql-specs" id="ql-specs">
        <div class="ql-spec-row">
          <dt>หมวดหมู่</dt>
          <dd>${escapeHtml(categoryLine)}</dd>
        </div>
        ${
          pageMeta
            ? `
          <div class="ql-spec-row">
            <dt>คัดโดยเพจ</dt>
            <dd>
              <button type="button" class="ql-page-link" data-ql-goto-page="${escapeHtml(pageMeta.page_key)}">
                <span class="ql-page-avatar" style="background:${escapeHtml(accent)}">${pageAvatarHtml}</span>
                <span>${escapeHtml(pageMeta.short || pageMeta.name)}</span>
              </button>
            </dd>
          </div>
        `
            : ''
        }
        <div class="ql-spec-row">
          <dt>ปลายทาง</dt>
          <dd>Shopee Thailand (ลิงก์ Affiliate อย่างเป็นทางการ)</dd>
        </div>
      </dl>
    `;

    const mainImgEl = els.qlBody.querySelector('#ql-img');
    if (mainImgEl) {
      mainImgEl.addEventListener('error', () => {
        const failedUrl = state.qlImages[state.qlIndex];
        if (state.qlImages.length > 1 && failedUrl) {
          removeBrokenQuickLookImage(failedUrl);
        }
      });
    }

    if (hasMulti) {
      els.qlBody.querySelectorAll('.ql-thumb img').forEach((thumbImg) => {
        thumbImg.addEventListener('error', () => {
          const brokenUrl = thumbImg.getAttribute('src');
          if (brokenUrl) removeBrokenQuickLookImage(brokenUrl);
        });
      });
    }

    els.qlFooter.innerHTML = `
      <a class="btn-buy ql-buy-btn" id="ql-buy-btn" href="${escapeHtml(getBuyUrl(item))}" target="_blank" rel="noopener noreferrer">
        ซื้อบน Shopee ↗
      </a>
      <button type="button" class="btn-subtle ql-copy-btn" id="ql-copy-btn" data-ql-copy>
        คัดลอกลิงก์หน้านี้
      </button>
    `;

    els.qlBackdrop.hidden = false;
    document.body.classList.add('drawer-open');
    requestAnimationFrame(() => {
      els.qlBackdrop.classList.add('is-open');
      els.qlClose.focus();
    });
  }

  function closeQuickLook() {
    if (els.qlBackdrop.hidden) return;
    els.qlBackdrop.classList.remove('is-open');
    document.body.classList.remove('drawer-open');
    state.activeQuickLookId = null;
    state.qlImages = [];
    state.qlIndex = 0;

    closeDrawerTimer = setTimeout(() => {
      els.qlBackdrop.hidden = true;
      els.qlBody.innerHTML = '';
      els.qlFooter.innerHTML = '';
      closeDrawerTimer = null;
      if (state.lastFocusedEl && typeof state.lastFocusedEl.focus === 'function') {
        state.lastFocusedEl.focus();
      }
      state.lastFocusedEl = null;
    }, 300);
  }

  /* =========================================================
     STATE ACTIONS
     ========================================================= */
  function setBudgetFilter(nextBudget, scrollToCatalog) {
    state.budget = nextBudget;
    state.visibleCount = CATALOG_PAGE_SIZE;
    for (const b of els.budgetChips.querySelectorAll('button[data-budget]')) {
      b.classList.toggle('active', b.getAttribute('data-budget') === nextBudget);
    }
    renderCatalog();
    if (scrollToCatalog) {
      els.sectionCatalog.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function resetCategoryFilters() {
    if (searchDebounceTimer) {
      clearTimeout(searchDebounceTimer);
      searchDebounceTimer = null;
    }
    state.query = '';
    state.budget = 'all';
    state.subcategory = 'all';
    state.visibleCount = CATALOG_PAGE_SIZE;
    if (els.searchInput) els.searchInput.value = '';
    if (els.searchClear) els.searchClear.hidden = true;
    if (els.budgetChips) {
      for (const b of els.budgetChips.querySelectorAll('button[data-budget]')) {
        b.classList.toggle('active', b.getAttribute('data-budget') === 'all');
      }
    }
  }

  function setPageKey(nextKey) {
    const pageChanged = nextKey !== state.pageKey;
    state.pageKey = nextKey;
    state.collectionsExpandedInBranded = false;
    if (pageChanged) {
      resetCategoryFilters();
    }
    syncUrlPage(nextKey);
    computeScopedProducts();
    renderTopbarAndTheme();
    renderHero();
    renderCollections();
    renderPageHighlights();
    renderSubcategoryChips();
    renderCatalog();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function loadCatalog() {
    els.heroSkeleton.hidden = false;
    els.heroGrid.hidden = true;
    els.stateLoading.hidden = false;
    els.stateError.hidden = true;
    els.stateEmpty.hidden = true;
    els.sectionCollections.hidden = true;
    els.sectionBento.hidden = true;
    els.sectionBudgetBand.hidden = true;
    els.sectionCatalog.hidden = true;

    try {
      const res = await fetch('./catalog_clean.json', { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      state.catalog = data;

      state.pageMap.clear();
      for (const pg of data.pages || []) {
        state.pageMap.set(pg.page_key, pg);
      }

      state.productMap.clear();
      (data.products || []).forEach((p, idx) => {
        preIndexProduct(p, idx);
        state.productMap.set(p.product_id, p);
      });

      if (data.products_by_page && typeof data.products_by_page === 'object') {
        for (const list of Object.values(data.products_by_page)) {
          if (!Array.isArray(list)) continue;
          list.forEach((p, idx) => {
            if (!p._searchText) preIndexProduct(p, idx);
          });
        }
      }

      const requestedPage = readPageFromUrl();
      const isValidRequestedPage = Boolean(requestedPage && state.pageMap.has(requestedPage));
      state.pageKey = isValidRequestedPage ? requestedPage : '';
      state.visibleCount = CATALOG_PAGE_SIZE;
      state.subcategory = 'all';
      if (requestedPage && !isValidRequestedPage) {
        syncUrlPage('', { replace: true });
      }

      computeScopedProducts();
      renderTopbarAndTheme();
      renderHero();
      renderCollections();
      renderPageHighlights();
      renderSubcategoryChips();
      renderCatalog();
      renderFooter();
      clearSeoPrerender();

      if (requestedPage && !isValidRequestedPage) {
        showToast('ไม่พบหมวดที่ระบุ แสดงสินค้าทั้งหมดแทน');
      }
    } catch (err) {
      els.heroSkeleton.hidden = true;
      els.stateLoading.hidden = true;
      els.stateError.hidden = false;
      els.errorDetail.textContent = err instanceof Error ? err.message : 'ไม่สามารถโหลดไฟล์ข้อมูลได้';
    }
  }

  /* =========================================================
     EVENT BINDINGS
     ========================================================= */
  initDynamicUi();

  els.brandMark.addEventListener('click', (e) => {
    if (state.pageKey) {
      e.preventDefault();
      setPageKey('');
    }
  });

  els.btnAllPages.addEventListener('click', () => {
    setPageKey('');
  });

  els.btnCopyLink.addEventListener('click', async () => {
    const ok = await copyText(window.location.href);
    if (ok) showToast('คัดลอกลิงก์หน้าร้านนี้แล้ว');
  });

  els.qlFooter.addEventListener('click', async (e) => {
    if (!e.target.closest('[data-ql-copy]')) return;
    const ok = await copyText(window.location.href);
    if (ok) showToast('คัดลอกลิงก์หน้าร้านนี้แล้ว');
  });

  els.btnToggleCollections.addEventListener('click', () => {
    state.collectionsExpandedInBranded = !state.collectionsExpandedInBranded;
    els.collectionsBody.hidden = !state.collectionsExpandedInBranded;
    els.btnToggleCollections.setAttribute('aria-expanded', state.collectionsExpandedInBranded ? 'true' : 'false');
  });

  if (els.btnExpandCategories) {
    els.btnExpandCategories.addEventListener('click', () => {
      state.allCategoriesExpanded = !state.allCategoriesExpanded;
      renderCollections();
    });
  }

  els.btnCollectionAll.addEventListener('click', () => {
    setPageKey('');
  });

  els.sectionCollections.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-page]');
    if (!btn) return;
    setPageKey(btn.getAttribute('data-page') || '');
  });

  els.btnObsidianMore.addEventListener('click', () => {
    setBudgetFilter('under199', true);
  });

  els.searchInput.addEventListener('input', (e) => {
    const val = e.target.value || '';
    els.searchClear.hidden = !val;
    if (searchDebounceTimer) clearTimeout(searchDebounceTimer);
    searchDebounceTimer = setTimeout(() => {
      searchDebounceTimer = null;
      state.query = val;
      state.visibleCount = CATALOG_PAGE_SIZE;
      renderCatalog();
    }, SEARCH_DEBOUNCE_MS);
  });

  els.searchClear.addEventListener('click', () => {
    if (searchDebounceTimer) {
      clearTimeout(searchDebounceTimer);
      searchDebounceTimer = null;
    }
    state.query = '';
    state.visibleCount = CATALOG_PAGE_SIZE;
    els.searchInput.value = '';
    els.searchClear.hidden = true;
    renderCatalog();
  });

  els.budgetChips.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-budget]');
    if (!btn) return;
    setBudgetFilter(btn.getAttribute('data-budget') || 'all', false);
  });

  if (els.subcatChips) {
    els.subcatChips.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-subcat]');
      if (!btn) return;
      const nextSub = btn.getAttribute('data-subcat') || 'all';
      if (nextSub === state.subcategory) return;
      state.subcategory = nextSub;
      state.visibleCount = CATALOG_PAGE_SIZE;
      for (const b of els.subcatChips.querySelectorAll('button[data-subcat]')) {
        b.classList.toggle('active', b.getAttribute('data-subcat') === nextSub);
      }
      renderCatalog();
    });
  }

  els.sortSelect.addEventListener('change', (e) => {
    state.sort = e.target.value || 'sold';
    state.visibleCount = CATALOG_PAGE_SIZE;
    renderCatalog();
  });

  if (els.btnLoadMore) {
    els.btnLoadMore.addEventListener('click', () => {
      const prevShown = Math.min(state.visibleCount, state.filteredProducts.length);
      state.visibleCount += CATALOG_PAGE_SIZE;
      renderCatalog({ append: true, startFrom: prevShown });
    });
  }

  if (els.btnBackToTop) {
    els.btnBackToTop.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  window.addEventListener(
    'scroll',
    () => {
      if (!els.btnBackToTop || scrollRafId !== null) return;
      scrollRafId = requestAnimationFrame(() => {
        scrollRafId = null;
        els.btnBackToTop.classList.toggle('is-visible', window.scrollY > 600);
      });
    },
    { passive: true },
  );

  els.btnResetFilters.addEventListener('click', () => {
    if (searchDebounceTimer) {
      clearTimeout(searchDebounceTimer);
      searchDebounceTimer = null;
    }
    state.query = '';
    state.budget = 'all';
    state.subcategory = 'all';
    state.sort = 'sold';
    state.visibleCount = CATALOG_PAGE_SIZE;
    els.searchInput.value = '';
    els.searchClear.hidden = true;
    els.sortSelect.value = 'sold';
    for (const b of els.budgetChips.querySelectorAll('button[data-budget]')) {
      b.classList.toggle('active', b.getAttribute('data-budget') === 'all');
    }
    if (els.subcatChips) {
      for (const b of els.subcatChips.querySelectorAll('button[data-subcat]')) {
        b.classList.toggle('active', b.getAttribute('data-subcat') === 'all');
      }
    }
    renderCatalog();
  });

  els.btnRetry.addEventListener('click', () => {
    void loadCatalog();
  });

  // Delegated clicks for Hero navigation + Quick-Look triggers
  document.addEventListener('click', (e) => {
    if (e.target.closest('a.btn-buy')) return;

    const scrollBtn = e.target.closest('[data-scroll-catalog]');
    if (scrollBtn) {
      els.sectionCatalog.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }

    const underBtn = e.target.closest('[data-jump-under199]');
    if (underBtn) {
      setBudgetFilter('under199', true);
      return;
    }

    const gotoPageBtn = e.target.closest('[data-ql-goto-page]');
    if (gotoPageBtn) {
      const targetPage = gotoPageBtn.getAttribute('data-ql-goto-page') || '';
      closeQuickLook();
      setPageKey(targetPage);
      return;
    }

    const qlTrigger = e.target.closest('[data-quick-look]');
    if (qlTrigger) {
      const pid = qlTrigger.getAttribute('data-quick-look');
      if (pid) openQuickLook(pid, qlTrigger);
    }
  });

  // Desktop Hover Swap (On-Demand lazy load of 2nd image only when hovered on hover-capable pointers)
  const canHoverFine = () =>
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  function ensureCardHoverImage(mediaEl) {
    if (!mediaEl || mediaEl.dataset.hoverLoaded === '1' || mediaEl.dataset.hoverFailed === '1') return;
    const hoverUrl = mediaEl.getAttribute('data-hover-img');
    if (!hoverUrl) return;

    mediaEl.dataset.hoverLoaded = '1';
    const img2 = document.createElement('img');
    img2.className = 'card-img-secondary';
    img2.alt = '';
    img2.setAttribute('aria-hidden', 'true');
    img2.loading = 'lazy';
    img2.decoding = 'async';
    img2.addEventListener('load', () => {
      img2.classList.add('is-loaded');
    });
    img2.addEventListener('error', () => {
      mediaEl.dataset.hoverFailed = '1';
      img2.remove();
    });
    const primaryImg = mediaEl.querySelector('.card-img-primary');
    if (primaryImg && primaryImg.nextSibling) {
      mediaEl.insertBefore(img2, primaryImg.nextSibling);
    } else {
      mediaEl.appendChild(img2);
    }
    img2.src = hoverUrl;
  }

  if (els.gridProducts) {
    els.gridProducts.addEventListener('mouseover', (e) => {
      if (!canHoverFine()) return;
      const card = e.target.closest('.product-card');
      if (!card) return;
      const mediaEl = card.querySelector('.card-media[data-hover-img]');
      if (mediaEl) ensureCardHoverImage(mediaEl);
    });
  }

  // Quick-Look Gallery interactions (thumbnails, prev/next arrows, mobile touch swipe)
  if (els.qlBody) {
    els.qlBody.addEventListener('click', (e) => {
      const navBtn = e.target.closest('[data-ql-nav]');
      if (navBtn) {
        const delta = Number(navBtn.getAttribute('data-ql-nav')) || 0;
        if (delta !== 0) setQuickLookImage(state.qlIndex + delta);
        return;
      }
      const thumbBtn = e.target.closest('[data-ql-thumb]');
      if (thumbBtn) {
        const idx = Number(thumbBtn.getAttribute('data-ql-thumb'));
        if (Number.isInteger(idx)) setQuickLookImage(idx);
      }
    });

    let qlTouchStartX = 0;
    let qlTouchStartY = 0;
    let qlTouchActive = false;

    els.qlBody.addEventListener(
      'touchstart',
      (e) => {
        if (state.qlImages.length < 2) return;
        if (!e.target.closest('.ql-media')) return;
        const t = e.touches && e.touches[0];
        if (!t) return;
        qlTouchStartX = t.clientX;
        qlTouchStartY = t.clientY;
        qlTouchActive = true;
      },
      { passive: true },
    );

    els.qlBody.addEventListener(
      'touchend',
      (e) => {
        if (!qlTouchActive) return;
        qlTouchActive = false;
        if (state.qlImages.length < 2) return;
        const t = e.changedTouches && e.changedTouches[0];
        if (!t) return;
        const dx = t.clientX - qlTouchStartX;
        const dy = t.clientY - qlTouchStartY;
        if (Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy)) {
          setQuickLookImage(dx < 0 ? state.qlIndex + 1 : state.qlIndex - 1);
        }
      },
      { passive: true },
    );
  }

  // Keyboard support for [role="button"][data-quick-look] + Quick-Look ArrowLeft/ArrowRight
  document.addEventListener('keydown', (e) => {
    if (!els.qlBackdrop.hidden) {
      if (e.key === 'Escape') {
        closeQuickLook();
        return;
      }
      if (state.qlImages.length >= 2) {
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          setQuickLookImage(state.qlIndex - 1);
          return;
        }
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          setQuickLookImage(state.qlIndex + 1);
          return;
        }
      }
    }
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-quick-look][role="button"]')) {
      e.preventDefault();
      const pid = e.target.getAttribute('data-quick-look');
      if (pid) openQuickLook(pid, e.target);
    }
  });

  els.qlClose.addEventListener('click', closeQuickLook);

  els.qlBackdrop.addEventListener('click', (e) => {
    if (e.target === els.qlBackdrop) {
      closeQuickLook();
    }
  });

  window.addEventListener('popstate', () => {
    if (!state.catalog) return;
    const requestedPage = readPageFromUrl();
    const isValidRequestedPage = Boolean(requestedPage && state.pageMap.has(requestedPage));
    const nextPageKey = isValidRequestedPage ? requestedPage : '';
    const pageChanged = nextPageKey !== state.pageKey;
    state.pageKey = nextPageKey;
    state.collectionsExpandedInBranded = false;
    if (pageChanged) {
      resetCategoryFilters();
    }
    if (requestedPage && !isValidRequestedPage) {
      syncUrlPage('', { replace: true });
      showToast('ไม่พบหมวดที่ระบุ แสดงสินค้าทั้งหมดแทน');
    }
    computeScopedProducts();
    renderTopbarAndTheme();
    renderHero();
    renderCollections();
    renderPageHighlights();
    renderSubcategoryChips();
    renderCatalog();
  });

  void loadCatalog();
})();
