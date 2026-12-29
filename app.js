(() => {
  const DEFAULT_ACCENT = '#C84324';
  const DEFAULT_TITLE = 'คัดแล้วว่าคุ้ม · รวมพิกัดของดี Shopee แยกตามหมวดเพจ';
  const DEFAULT_DESCRIPTION =
    'รวมพิกัดของดีขายดีเรตติ้งสูงจาก 16 เพจในเครือ มีรูปและราคาจริง กดเทียบแล้วไปซื้อบน Shopee ได้ทันที';

  const state = {
    catalog: null,
    productMap: new Map(),
    pageMap: new Map(),
    pageKey: '',
    budget: 'all',
    sort: 'sold',
    query: '',
    heroAnimatedOnce: false,
    collectionsExpandedInBranded: false,
    activeQuickLookId: null,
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
  };

  let toastTimer = null;
  let closeDrawerTimer = null;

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

  function readPageFromUrl() {
    const params = new URLSearchParams(window.location.search);
    const queryPage = (params.get('page') || '').trim();
    if (queryPage) return queryPage;
    if (typeof window.__INITIAL_PAGE_SLUG__ === 'string' && window.__INITIAL_PAGE_SLUG__.trim()) {
      return window.__INITIAL_PAGE_SLUG__.trim();
    }
    return '';
  }

  function syncUrlPage(pageKey) {
    const url = new URL(window.location.href);
    const isStaticCategoryPage =
      /\/[^/]+\.html$/i.test(url.pathname) && !/\/index\.html$/i.test(url.pathname);
    if (isStaticCategoryPage) {
      url.pathname = url.pathname.replace(/[^/]+\.html$/i, '');
    }
    if (pageKey) {
      url.searchParams.set('page', pageKey);
    } else {
      url.searchParams.delete('page');
    }
    window.history.replaceState({}, '', url.toString());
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

  function getScopedProducts() {
    if (!state.catalog) return [];
    const base =
      state.pageKey && state.catalog.products_by_page[state.pageKey]
        ? [...state.catalog.products_by_page[state.pageKey]]
        : [...state.catalog.products];

    base.sort((a, b) => {
      const sd = (Number(b.monthly_sold_count) || 0) - (Number(a.monthly_sold_count) || 0);
      if (sd !== 0) return sd;
      return (Number(b.rating_star) || 0) - (Number(a.rating_star) || 0);
    });
    return base;
  }

  function getFilteredProducts() {
    const base = getScopedProducts();
    const q = state.query.trim().toLowerCase();

    const filtered = base.filter((item) => {
      const price = Number(item.unit_price) || 0;
      if (state.budget === 'under199' && price > 199) return false;
      if (state.budget === '200to499' && (price < 200 || price > 499)) return false;
      if (state.budget === '500plus' && price < 500) return false;

      if (q) {
        const hay = `${item.name} ${item.category_name || ''} ${item.subcategory || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    filtered.sort((a, b) => {
      if (state.sort === 'rating') {
        const rd = (Number(b.rating_star) || 0) - (Number(a.rating_star) || 0);
        if (rd !== 0) return rd;
        return (Number(b.monthly_sold_count) || 0) - (Number(a.monthly_sold_count) || 0);
      }
      if (state.sort === 'price_asc') {
        const pd = (Number(a.unit_price) || 0) - (Number(b.unit_price) || 0);
        if (pd !== 0) return pd;
        return (Number(b.monthly_sold_count) || 0) - (Number(a.monthly_sold_count) || 0);
      }
      const sd = (Number(b.monthly_sold_count) || 0) - (Number(a.monthly_sold_count) || 0);
      if (sd !== 0) return sd;
      return (Number(b.rating_star) || 0) - (Number(a.rating_star) || 0);
    });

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

    const withAvatar = state.catalog.pages.filter((p) => p.product_count > 0 && p.avatar_file);
    const withoutAvatar = state.catalog.pages.filter((p) => p.product_count > 0 && !p.avatar_file);

    els.storeGrid.innerHTML = withAvatar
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

    if (withoutAvatar.length > 0) {
      els.extraCatsRow.hidden = false;
      els.extraCatsChips.innerHTML = withoutAvatar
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
    const heroId = scoped[0]?.product_id;

    if (state.pageKey) {
      return scoped.slice(1, 4);
    }

    // Home mode: 3 diverse-category top sellers excluding Hero #1
    const picked = [];
    const usedPages = new Set([scoped[0]?.page_key]);
    for (const item of scoped) {
      if (item.product_id === heroId) continue;
      if (usedPages.has(item.page_key)) continue;
      picked.push(item);
      usedPages.add(item.page_key);
      if (picked.length === 3) break;
    }
    if (picked.length < 3) {
      const pickedIds = new Set([heroId, ...picked.map((x) => x.product_id)]);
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
    const shouldShow =
      !state.query.trim() &&
      state.budget === 'all' &&
      state.sort === 'sold' &&
      scoped.length >= 4;

    if (!shouldShow) {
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
        ${renderSideCard(side1, state.pageKey ? 'ขายดี #3' : 'ยอดนิยม')}
        ${renderSideCard(side2, state.pageKey ? 'ขายดี #4' : 'ยอดนิยม')}
      </div>
    `;
  }

  function renderBudgetBand(scoped) {
    const under199 = scoped.filter((p) => (Number(p.unit_price) || 0) <= 199);
    const shouldShow =
      !state.query.trim() &&
      state.budget === 'all' &&
      under199.length >= 2;

    if (!shouldShow) {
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

    let tagHtml = '';
    if (rankNum && rankNum <= 3) {
      tagHtml = `<span class="product-tag rank">ขายดี #${rankNum}</span>`;
    } else if (price > 0 && price <= 199) {
      tagHtml = `<span class="product-tag value">คุ้มงบ</span>`;
    }

    const proofHtml = formatProofHtml(item);

    return `
      <article class="product-card">
        <div class="card-media" data-quick-look="${escapeHtml(item.product_id)}" role="button" tabindex="0" aria-label="ดูรายละเอียด ${escapeHtml(item.name)}">
          <img src="${escapeHtml(item.image_url)}" alt="${escapeHtml(item.name)}" loading="lazy" decoding="async" />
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

  function renderCatalog() {
    if (!state.catalog) return;
    els.stateLoading.hidden = true;
    els.stateError.hidden = true;

    const scoped = getScopedProducts();
    renderBento(scoped);
    renderBudgetBand(scoped);

    const list = getFilteredProducts();
    const meta = getActivePageMeta();

    els.sectionCatalog.hidden = false;
    els.catalogHeading.textContent = meta
      ? `คลังสินค้าคัดแล้ว · ${meta.short || meta.name}`
      : 'คลังสินค้าคัดแล้วทั้งหมด';
    els.catalogCount.textContent = `แสดง ${list.length.toLocaleString('th-TH')} รายการ`;

    if (list.length === 0) {
      els.stateEmpty.hidden = false;
      els.gridProducts.innerHTML = '';
      return;
    }

    els.stateEmpty.hidden = true;
    els.gridProducts.innerHTML = list
      .map((item, idx) => renderCardHtml(item, state.sort === 'sold' && idx < 3 ? idx + 1 : null))
      .join('');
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
     QUICK-LOOK DRAWER
     ========================================================= */
  function openQuickLook(productId, triggerEl) {
    const item = state.productMap.get(productId);
    if (!item) return;

    if (closeDrawerTimer) {
      clearTimeout(closeDrawerTimer);
      closeDrawerTimer = null;
    }

    state.activeQuickLookId = productId;
    state.lastFocusedEl = triggerEl || document.activeElement;

    const pageMeta = state.pageMap.get(item.page_key);
    const accent = pageMeta?.accent_color || DEFAULT_ACCENT;

    els.qlCatDot.style.background = accent;
    els.qlCatText.textContent = pageMeta ? pageMeta.short || pageMeta.name : item.category_name || 'สินค้าคัดแล้ว';

    const pageAvatarHtml = pageMeta?.avatar_file
      ? `<img src="./avatars/${encodeURIComponent(pageMeta.avatar_file)}" alt="" />`
      : escapeHtml(getInitialChar(pageMeta?.short || item.category_name));

    const categoryLine = [item.category_name, item.subcategory].filter(Boolean).join(' · ') || 'สินค้าคัดแล้ว';
    const proofHtml = formatProofHtml(item);

    els.qlBody.innerHTML = `
      <div class="ql-media">
        <img id="ql-img" src="${escapeHtml(item.image_url)}" alt="${escapeHtml(item.name)}" />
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
    for (const b of els.budgetChips.querySelectorAll('button[data-budget]')) {
      b.classList.toggle('active', b.getAttribute('data-budget') === nextBudget);
    }
    renderCatalog();
    if (scrollToCatalog) {
      els.sectionCatalog.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function setPageKey(nextKey) {
    state.pageKey = nextKey;
    state.collectionsExpandedInBranded = false;
    syncUrlPage(nextKey);
    renderTopbarAndTheme();
    renderHero();
    renderCollections();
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

      state.productMap.clear();
      for (const p of data.products || []) {
        state.productMap.set(p.product_id, p);
      }
      state.pageMap.clear();
      for (const pg of data.pages || []) {
        state.pageMap.set(pg.page_key, pg);
      }

      const requestedPage = readPageFromUrl();
      state.pageKey = requestedPage && state.pageMap.has(requestedPage) ? requestedPage : '';

      renderTopbarAndTheme();
      renderHero();
      renderCollections();
      renderCatalog();
      renderFooter();
      clearSeoPrerender();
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
    state.query = e.target.value || '';
    els.searchClear.hidden = !state.query;
    renderCatalog();
  });

  els.searchClear.addEventListener('click', () => {
    state.query = '';
    els.searchInput.value = '';
    els.searchClear.hidden = true;
    renderCatalog();
  });

  els.budgetChips.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-budget]');
    if (!btn) return;
    setBudgetFilter(btn.getAttribute('data-budget') || 'all', false);
  });

  els.sortSelect.addEventListener('change', (e) => {
    state.sort = e.target.value || 'sold';
    renderCatalog();
  });

  els.btnResetFilters.addEventListener('click', () => {
    state.query = '';
    state.budget = 'all';
    state.sort = 'sold';
    els.searchInput.value = '';
    els.searchClear.hidden = true;
    els.sortSelect.value = 'sold';
    for (const b of els.budgetChips.querySelectorAll('button[data-budget]')) {
      b.classList.toggle('active', b.getAttribute('data-budget') === 'all');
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

  // Keyboard support for [role="button"][data-quick-look]
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !els.qlBackdrop.hidden) {
      closeQuickLook();
      return;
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
    const nextPage = readPageFromUrl();
    state.pageKey = nextPage && state.pageMap.has(nextPage) ? nextPage : '';
    renderTopbarAndTheme();
    renderHero();
    renderCollections();
    renderCatalog();
  });

  void loadCatalog();
})();
