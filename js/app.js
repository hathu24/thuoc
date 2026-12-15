import {
  HERO_MEDIA,
  PLANTS,
  ORIGINS,
  ORIGIN_ECOLOGY_ZONES,
  CLASSICS,
  PREPARATION_METHODS,
  CLASSICAL_PASSAGES
} from './plants-data.js';

const STORAGE_KEY = 'traditional_herbs_apothecary_v1';
const ARCHIVE_NOTES_KEY = 'traditional_herbs_archive_notes_v1';

const state = {
  route: 'catalog',
  plantId: null,
  searchQuery: '',
  natureFilter: 'all',
  partFilter: 'all',
  originTableFilter: 'all',
  selectedOriginZoneId: 'changbai',
  compareA: 'ginseng',
  compareB: 'astragalus',
  compareNextSlot: 'B',
  archiveSearchQuery: '',
  archiveBookFilter: 'all',
  archiveTagFilter: 'all',
  archiveEditingId: null,
  archiveNotesMap: loadArchiveNotesFromStorage(),
  savedMap: loadSavedFromStorage(),
  confirmClearDrawer: false
};

const appView = document.getElementById('app-view');
const savedCountEl = document.getElementById('saved-count');
const drawerEl = document.getElementById('apothecary-drawer');
const drawerBackdropEl = document.getElementById('drawer-backdrop');
const drawerBodyEl = document.getElementById('drawer-body');
const openApothecaryBtn = document.getElementById('open-apothecary-btn');
const closeApothecaryBtn = document.getElementById('close-apothecary-btn');
const exportNotesBtn = document.getElementById('export-notes-btn');
const clearApothecaryBtn = document.getElementById('clear-apothecary-btn');
const mobileMenuBtn = document.getElementById('mobile-menu-btn');
const mobileNavPanel = document.getElementById('mobile-nav-panel');
const lightboxModal = document.getElementById('lightbox-modal');
const lightboxImg = document.getElementById('lightbox-img');
const lightboxCaption = document.getElementById('lightbox-caption');
const closeLightboxBtn = document.getElementById('close-lightbox-btn');

/* ==========================================================================
   Utilities & Safe Escaping
   ========================================================================== */

function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function loadSavedFromStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function persistSavedToStorage() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.savedMap));
  } catch {
    // Storage unavailable in restricted browser context
  }
}

function loadArchiveNotesFromStorage() {
  try {
    const raw = localStorage.getItem(ARCHIVE_NOTES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function persistArchiveNotesToStorage() {
  try {
    localStorage.setItem(ARCHIVE_NOTES_KEY, JSON.stringify(state.archiveNotesMap));
  } catch {
    // Storage unavailable in restricted browser context
  }
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function highlightText(rawText, rawQuery) {
  const text = String(rawText == null ? '' : rawText);
  const terms = String(rawQuery || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (terms.length === 0) return escapeHtml(text);

  const uniqueTerms = Array.from(new Set(terms)).sort((a, b) => b.length - a.length);
  const pattern = new RegExp(`(${uniqueTerms.map(escapeRegExp).join('|')})`, 'gi');
  const parts = text.split(pattern);

  return parts
    .map((part, index) => {
      if (index % 2 === 1) {
        return `<mark class="text-highlight">${escapeHtml(part)}</mark>`;
      }
      return escapeHtml(part);
    })
    .join('');
}

function getSavedCount() {
  return Object.keys(state.savedMap).length;
}

function updateSavedCountBadge() {
  if (savedCountEl) {
    savedCountEl.textContent = String(getSavedCount());
  }
}

function toggleSavePlant(plantId) {
  if (state.savedMap[plantId]) {
    delete state.savedMap[plantId];
  } else {
    state.savedMap[plantId] = {
      note: '',
      savedAt: new Date().toISOString().slice(0, 10)
    };
  }
  state.confirmClearDrawer = false;
  persistSavedToStorage();
  updateSavedCountBadge();
  renderCurrentView(false);
  if (!drawerEl.hidden) {
    renderDrawerContent();
  }
}

function findPlant(id) {
  return PLANTS.find((item) => item.id === id) || null;
}

function parseMeridiansList(meridiansText) {
  return String(meridiansText || '')
    .replace(/經/g, '')
    .split('、')
    .map((item) => item.trim())
    .filter(Boolean);
}

function buildComparisonSynthesis(plantA, plantB) {
  if (!plantA || !plantB) return { natureRelation: '', sharedMeridians: '', decoctionAdvice: '' };

  if (plantA.id === plantB.id) {
    return {
      natureRelation: '目前甲、乙兩欄選定同一味藥材，請選擇另一味藥材進行差異對照。',
      sharedMeridians: `歸經：${plantA.meridians}`,
      decoctionAdvice: `煎法：${plantA.decoctionType}`
    };
  }

  let natureRelation = '';
  if (plantA.natureGroup === plantB.natureGroup) {
    natureRelation = `兩者同屬「${plantA.natureGroup}」類群，性味傾向相近，傳統配伍多見協同增效。`;
  } else if (
    (plantA.natureGroup === '溫熱補益' && plantB.natureGroup === '寒涼清熱') ||
    (plantA.natureGroup === '寒涼清熱' && plantB.natureGroup === '溫熱補益')
  ) {
    natureRelation = `一溫一寒（「${plantA.natureGroup}」對「${plantB.natureGroup}」），呈現寒熱互制、清溫並用之差異。`;
  } else {
    natureRelation = `「${plantA.natureGroup}」與「${plantB.natureGroup}」相互配對，屬於平性調和與偏性藥材之互補。`;
  }

  const merA = parseMeridiansList(plantA.meridians);
  const merB = parseMeridiansList(plantB.meridians);
  const shared = merA.filter((m) => merB.includes(m));
  const sharedMeridians =
    shared.length > 0
      ? `共同歸經：${shared.map((m) => `${m}經`).join('、')}`
      : '兩味藥材歸經各有側重，無重疊經絡。';

  const decoctionAdvice =
    plantA.decoctionType === plantB.decoctionType
      ? `兩者煎煮原則一致，均採「${plantA.decoctionType}」。`
      : `煎煮火候有別：${plantA.name}採「${plantA.decoctionType}」，${plantB.name}採「${plantB.decoctionType}」。`;

  return { natureRelation, sharedMeridians, decoctionAdvice };
}

function getCompareLabel(plantId) {
  if (state.compareA === plantId) return '對比中 · 甲';
  if (state.compareB === plantId) return '對比中 · 乙';
  return '加入對比';
}

function assignToCompare(plantId) {
  if (state.compareA === plantId || state.compareB === plantId) {
    const workbench = document.getElementById('compare-workbench');
    if (workbench) workbench.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }
  if (state.compareNextSlot === 'A') {
    state.compareA = plantId;
    state.compareNextSlot = 'B';
  } else {
    state.compareB = plantId;
    state.compareNextSlot = 'A';
  }
  renderCatalogView();
  const workbench = document.getElementById('compare-workbench');
  if (workbench) workbench.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function renderResilientImage(src, alt, titleText, latinText, extraClass = '') {
  return `
    <img
      src="${escapeHtml(src)}"
      alt="${escapeHtml(alt)}"
      referrerpolicy="no-referrer"
      class="${escapeHtml(extraClass)}"
      data-fallback-img="true"
    />
    <div class="img-fallback" aria-hidden="true">
      <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4">
        <path d="M12 21c-4.5-3.5-7-7.5-7-12a7 7 0 0 1 14 0c0 4.5-2.5 8.5-7 12Z"/>
        <path d="M12 9v9"/>
        <path d="M12 13l3-2.5"/>
        <path d="M12 15.5l-3-2.5"/>
      </svg>
      <strong>${escapeHtml(titleText)}</strong>
      <span style="font-family: var(--font-serif-latin); font-style: italic; font-size: 0.85rem;">${escapeHtml(latinText)}</span>
    </div>
  `;
}

function bindImageFallbacks(container) {
  const images = container.querySelectorAll('img[data-fallback-img="true"]');
  images.forEach((img) => {
    img.addEventListener('error', () => {
      img.style.display = 'none';
      const fallback = img.nextElementSibling;
      if (fallback && fallback.classList.contains('img-fallback')) {
        fallback.classList.add('is-visible');
      }
    });
  });
}

/* ==========================================================================
   SPA Hash Router
   ========================================================================== */

function parseHashRoute() {
  const rawHash = window.location.hash || '#/';
  const cleanHash = rawHash.startsWith('#') ? rawHash.slice(1) : rawHash;
  const parts = cleanHash.split('/').filter(Boolean);

  if (parts.length === 0) {
    state.route = 'catalog';
    state.plantId = null;
  } else if (parts[0] === 'plant' && parts[1]) {
    state.route = 'detail';
    state.plantId = parts[1];
  } else if (parts[0] === 'origins') {
    state.route = 'origins';
    state.plantId = null;
  } else if (parts[0] === 'archive') {
    state.route = 'archive';
    state.plantId = null;
  } else if (parts[0] === 'guide') {
    state.route = 'guide';
    state.plantId = null;
  } else {
    state.route = 'catalog';
    state.plantId = null;
  }
}

function navigateTo(hashPath) {
  if (window.location.hash === hashPath) {
    renderCurrentView(true);
  } else {
    window.location.hash = hashPath;
  }
  closeMobileMenu();
}

function updateActiveNavLinks() {
  const activeKey = state.route === 'detail' ? 'catalog' : state.route;
  document.querySelectorAll('[data-nav]').forEach((link) => {
    const key = link.getAttribute('data-nav');
    if (key === activeKey && !link.classList.contains('brand-mark')) {
      link.classList.add('is-active');
    } else {
      link.classList.remove('is-active');
    }
  });
}

/* ==========================================================================
   View 1: Catalog & Exhibition Home
   ========================================================================== */

function getFilteredPlants() {
  const q = state.searchQuery.trim().toLowerCase();
  return PLANTS.filter((plant) => {
    const matchesNature = state.natureFilter === 'all' || plant.natureGroup === state.natureFilter;
    const matchesPart = state.partFilter === 'all' || plant.part === state.partFilter;
    if (!matchesNature || !matchesPart) return false;
    if (!q) return true;
    const haystack = [
      plant.name,
      plant.vietnameseName,
      plant.latin,
      plant.family,
      plant.nature,
      plant.summary,
      plant.traditionalUses,
      plant.originText
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

function renderCatalogView() {
  const filtered = getFilteredPlants();
  const isUnfiltered =
    !state.searchQuery.trim() && state.natureFilter === 'all' && state.partFilter === 'all';
  const leadPlant = isUnfiltered ? PLANTS[0] : null;
  const gridPlants = leadPlant ? filtered.slice(1) : filtered;

  const natures = ['all', '溫熱補益', '平性調和', '寒涼清熱'];
  const parts = ['all', '根莖類', '葉花類', '果實種子', '全草類'];

  appView.innerHTML = `
    <section class="hero-split" aria-labelledby="hero-heading">
      <div class="hero-copy">
        <p class="editorial-kicker">典藏特展 · 東亞與東南亞本草植物圖譜</p>
        <p class="latin-subtitle">Thế giới cây thuốc truyền thống · Herbarium Compendium</p>
        <h1 id="hero-heading" class="hero-title">草木有靈：傳統藥用植物的世界</h1>
        <p class="hero-lead">
          從《神農本草經》的上品根莖到越南醫祖慧靜《南藥神效》的熱帶草木，本圖鑑收錄十二味跨越山川與氣候帶的經典藥用植物，整理其形態辨識、性味歸經、產地風土與煎煮炮製脈絡。
        </p>
        <div class="hero-actions">
          <button type="button" class="btn-primary" id="scroll-to-catalog">瀏覽植物圖譜</button>
          <a href="#/origins" class="btn-secondary">查閱性味與產地對照</a>
        </div>
      </div>
      <div class="hero-media">
        ${renderResilientImage(
          HERO_MEDIA.src,
          HERO_MEDIA.alt,
          '傳統藥用植物典藏案頭',
          'Thế giới cây thuốc truyền thống'
        )}
        <div class="hero-caption">${escapeHtml(HERO_MEDIA.caption)}</div>
      </div>
    </section>

    <section class="archive-strip" aria-label="圖鑑典藏概要">
      <div class="strip-cell">
        <span class="strip-label">典藏藥用標本</span>
        <span class="strip-value tabular-nums">${PLANTS.length} 味經典植物</span>
      </div>
      <div class="strip-cell">
        <span class="strip-label">地理與風土跨度</span>
        <span class="strip-value tabular-nums">東亞 · 越南南藥 · 絲路</span>
      </div>
      <div class="strip-cell">
        <span class="strip-label">收載傳統醫籍</span>
        <span class="strip-value tabular-nums">4 部核心本草典籍</span>
      </div>
      <div class="strip-cell">
        <span class="strip-label">個人研習典藏</span>
        <span class="strip-value tabular-nums" id="strip-saved-readout">${getSavedCount()} 味已收錄藥匣</span>
      </div>
    </section>

    <section id="catalog-section" aria-labelledby="catalog-heading">
      <div class="catalog-header">
        <div>
          <h2 id="catalog-heading" class="section-title">標本檢索與分類圖錄</h2>
          <p class="section-subtitle">依中文藥名、越南傳統名稱（Tên cây thuốc）、拉丁學名或功效檢索標本。</p>
        </div>
        <div class="search-box">
          <input
            type="search"
            id="catalog-search-input"
            class="search-input"
            value="${escapeHtml(state.searchQuery)}"
            placeholder="搜尋人參、Ngải cứu、清熱..."
            aria-label="搜尋藥用植物"
          />
          ${
            state.searchQuery
              ? '<button type="button" id="clear-search-btn" class="search-clear" aria-label="清除搜尋文字">清除</button>'
              : ''
          }
        </div>
      </div>

      <div class="filter-toolbar" role="region" aria-label="標本篩選工具">
        <div class="filter-group" role="group" aria-label="依四氣藥性篩選">
          <span class="filter-label">藥性分類</span>
          ${natures
            .map(
              (item) => `
              <button
                type="button"
                class="seg-btn ${state.natureFilter === item ? 'is-active' : ''}"
                data-nature-filter="${escapeHtml(item)}"
              >
                ${item === 'all' ? '全部藥性' : escapeHtml(item)}
              </button>
            `
            )
            .join('')}
        </div>

        <div class="filter-group">
          <label for="part-filter-select" class="filter-label">入藥部位</label>
          <select id="part-filter-select" class="select-control">
            ${parts
              .map(
                (p) => `
                <option value="${escapeHtml(p)}" ${state.partFilter === p ? 'selected' : ''}>
                  ${p === 'all' ? '全部入藥部位' : escapeHtml(p)}
                </option>
              `
              )
              .join('')}
          </select>
        </div>
      </div>

      <p class="catalog-status tabular-nums">
        共顯示 ${filtered.length} 筆標本（總收錄 ${PLANTS.length} 筆）
      </p>

      ${
        leadPlant
          ? `
        <article class="lead-specimen">
          <div class="lead-media card-thumb" data-open-plant="${escapeHtml(leadPlant.id)}">
            ${renderResilientImage(
              leadPlant.image,
              `${leadPlant.name} ${leadPlant.latin} 植物標本`,
              leadPlant.name,
              leadPlant.latin
            )}
          </div>
          <div class="lead-content">
            <div class="specimen-meta-line">
              <span>典藏首選 ${escapeHtml(leadPlant.accession)}</span>
              <span aria-hidden="true">·</span>
              <span>${escapeHtml(leadPlant.family)}</span>
              <span aria-hidden="true">·</span>
              <span>${escapeHtml(leadPlant.nature)}</span>
            </div>
            <h3 class="lead-title">${escapeHtml(leadPlant.name)}（${escapeHtml(leadPlant.vietnameseName)}）</h3>
            <p class="specimen-latin">${escapeHtml(leadPlant.latin)}</p>
            <p class="lead-summary">${escapeHtml(leadPlant.summary)}</p>
            <div class="card-actions">
              <button type="button" class="btn-primary" data-open-plant="${escapeHtml(leadPlant.id)}">
                閱讀完整本草誌
              </button>
              <button
                type="button"
                class="compare-toggle ${state.compareA === leadPlant.id || state.compareB === leadPlant.id ? 'is-selected' : ''}"
                data-compare-plant="${escapeHtml(leadPlant.id)}"
              >
                ${escapeHtml(getCompareLabel(leadPlant.id))}
              </button>
              <button
                type="button"
                class="save-toggle ${state.savedMap[leadPlant.id] ? 'is-saved' : ''}"
                data-save-plant="${escapeHtml(leadPlant.id)}"
              >
                ${state.savedMap[leadPlant.id] ? '已收錄至藥匣' : '收藏至藥匣'}
              </button>
            </div>
          </div>
        </article>
      `
          : ''
      }

      ${
        gridPlants.length > 0
          ? `
        <div class="specimen-grid">
          ${gridPlants
            .map((plant) => {
              const isSaved = Boolean(state.savedMap[plant.id]);
              const isCompared = state.compareA === plant.id || state.compareB === plant.id;
              return `
                <article class="specimen-card">
                  <div class="card-thumb" data-open-plant="${escapeHtml(plant.id)}">
                    ${renderResilientImage(
                      plant.image,
                      `${plant.name} ${plant.latin} 標本圖像`,
                      plant.name,
                      plant.latin
                    )}
                  </div>
                  <div class="card-body">
                    <div class="specimen-meta-line">
                      <span class="tabular-nums">${escapeHtml(plant.accession)}</span>
                      <span aria-hidden="true">·</span>
                      <span>${escapeHtml(plant.part)}</span>
                      <span aria-hidden="true">·</span>
                      <span>${escapeHtml(plant.natureGroup)}</span>
                    </div>
                    <button type="button" class="card-title-btn" data-open-plant="${escapeHtml(plant.id)}">
                      ${escapeHtml(plant.name)}（${escapeHtml(plant.vietnameseName)}）
                    </button>
                    <p class="card-latin">${escapeHtml(plant.latin)}</p>
                    <p class="card-excerpt">${escapeHtml(plant.summary)}</p>
                    <div class="card-footer">
                      <button type="button" class="card-link" data-open-plant="${escapeHtml(plant.id)}">
                        檢視詳情
                      </button>
                      <div class="card-footer-actions">
                        <button
                          type="button"
                          class="compare-toggle ${isCompared ? 'is-selected' : ''}"
                          data-compare-plant="${escapeHtml(plant.id)}"
                        >
                          ${escapeHtml(getCompareLabel(plant.id))}
                        </button>
                        <button
                          type="button"
                          class="save-toggle ${isSaved ? 'is-saved' : ''}"
                          data-save-plant="${escapeHtml(plant.id)}"
                        >
                          ${isSaved ? '已收錄' : '收藏'}
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              `;
            })
            .join('')}
        </div>
      `
          : !leadPlant
            ? `
        <div class="empty-state">
          <h3>查無符合條件的藥用植物標本</h3>
          <p>請嘗試更改搜尋關鍵字或重設藥性與入藥部位篩選條件。</p>
          <button type="button" class="btn-secondary" id="reset-filters-btn">顯示全部十二味標本</button>
        </div>
      `
            : ''
      }
    </section>

    ${renderComparisonWorkbench()}
  `;

  bindImageFallbacks(appView);
  bindCatalogEvents();
}

function renderComparisonWorkbench() {
  const plantA = findPlant(state.compareA) || PLANTS[0];
  const plantB = findPlant(state.compareB) || PLANTS[4];
  const synthesis = buildComparisonSynthesis(plantA, plantB);

  const presets = [
    { label: '人參 × 黃耆（補氣雙璧）', a: 'ginseng', b: 'astragalus' },
    { label: '薑黃 × 生薑（同科辛溫）', a: 'turmeric', b: 'ginger' },
    { label: '積雪草 × 金銀花（清熱解毒）', a: 'centella', b: 'honeysuckle' },
    { label: '人參 × 積雪草（溫補對寒涼）', a: 'ginseng', b: 'centella' }
  ];

  const renderOptions = (selectedId) =>
    PLANTS.map(
      (p) => `
      <option value="${escapeHtml(p.id)}" ${p.id === selectedId ? 'selected' : ''}>
        ${escapeHtml(p.accession)} · ${escapeHtml(p.name)}（${escapeHtml(p.vietnameseName)}）— ${escapeHtml(p.natureGroup)}
      </option>
    `
    ).join('');

  return `
    <section id="compare-workbench" class="compare-workbench" aria-labelledby="compare-heading">
      <div class="compare-header">
        <div>
          <p class="editorial-kicker" style="margin-bottom: 0.4rem;">研究對照工作臺</p>
          <h2 id="compare-heading" class="section-title">雙藥材性味功效並排對比</h2>
          <p class="section-subtitle">
            選定或於上方圖譜點選「加入對比」，即可並排檢視兩味藥材之四氣五味、歸經、傳統主治與現代藥理機制差異。
          </p>
        </div>
        <button type="button" class="btn-secondary" id="swap-compare-btn">交換甲乙位置</button>
      </div>

      <div class="compare-presets" role="group" aria-label="經典雙藥材對照組合">
        <span class="filter-label">經典對照：</span>
        ${presets
          .map((preset) => {
            const isActive = plantA.id === preset.a && plantB.id === preset.b;
            return `
              <button
                type="button"
                class="seg-btn ${isActive ? 'is-active' : ''}"
                data-compare-preset-a="${escapeHtml(preset.a)}"
                data-compare-preset-b="${escapeHtml(preset.b)}"
              >
                ${escapeHtml(preset.label)}
              </button>
            `;
          })
          .join('')}
      </div>

      <div class="compare-selectors">
        <div class="compare-select-box">
          <label for="compare-select-a" class="filter-label">藥材甲（對照基準）</label>
          <select id="compare-select-a" class="select-control" style="width: 100%;">
            ${renderOptions(plantA.id)}
          </select>
        </div>
        <div class="compare-select-box">
          <label for="compare-select-b" class="filter-label">藥材乙（比較對象）</label>
          <select id="compare-select-b" class="select-control" style="width: 100%;">
            ${renderOptions(plantB.id)}
          </select>
        </div>
      </div>

      <div class="compare-synthesis">
        <div class="synthesis-item">
          <span class="synthesis-label">性味關係</span>
          <p>${escapeHtml(synthesis.natureRelation)}</p>
        </div>
        <div class="synthesis-item">
          <span class="synthesis-label">歸經交集</span>
          <p>${escapeHtml(synthesis.sharedMeridians)}</p>
        </div>
        <div class="synthesis-item">
          <span class="synthesis-label">煎煮協調</span>
          <p>${escapeHtml(synthesis.decoctionAdvice)}</p>
        </div>
      </div>

      <div class="table-wrap">
        <table class="compare-table">
          <thead>
            <tr>
              <th style="width: 160px;">對比維度</th>
              <th>
                <div class="compare-col-head">
                  <div class="compare-thumb" data-open-plant="${escapeHtml(plantA.id)}">
                    ${renderResilientImage(
                      plantA.image,
                      `${plantA.name} 標本圖`,
                      plantA.name,
                      plantA.latin
                    )}
                  </div>
                  <div>
                    <div class="specimen-meta-line" style="margin-bottom: 0.2rem;">
                      <span>藥材甲</span>
                      <span aria-hidden="true">·</span>
                      <span class="tabular-nums">${escapeHtml(plantA.accession)}</span>
                    </div>
                    <button type="button" class="card-title-btn" data-open-plant="${escapeHtml(plantA.id)}" style="font-size: 1.15rem;">
                      ${escapeHtml(plantA.name)}（${escapeHtml(plantA.vietnameseName)}）
                    </button>
                    <div class="card-latin" style="margin: 0.1rem 0 0;">${escapeHtml(plantA.latin)}</div>
                  </div>
                </div>
              </th>
              <th>
                <div class="compare-col-head">
                  <div class="compare-thumb" data-open-plant="${escapeHtml(plantB.id)}">
                    ${renderResilientImage(
                      plantB.image,
                      `${plantB.name} 標本圖`,
                      plantB.name,
                      plantB.latin
                    )}
                  </div>
                  <div>
                    <div class="specimen-meta-line" style="margin-bottom: 0.2rem;">
                      <span>藥材乙</span>
                      <span aria-hidden="true">·</span>
                      <span class="tabular-nums">${escapeHtml(plantB.accession)}</span>
                    </div>
                    <button type="button" class="card-title-btn" data-open-plant="${escapeHtml(plantB.id)}" style="font-size: 1.15rem;">
                      ${escapeHtml(plantB.name)}（${escapeHtml(plantB.vietnameseName)}）
                    </button>
                    <div class="card-latin" style="margin: 0.1rem 0 0;">${escapeHtml(plantB.latin)}</div>
                  </div>
                </div>
              </th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th>科屬與入藥部位</th>
              <td>${escapeHtml(plantA.family)} · ${escapeHtml(plantA.partDetail)}</td>
              <td>${escapeHtml(plantB.family)} · ${escapeHtml(plantB.partDetail)}</td>
            </tr>
            <tr>
              <th>四氣五味與歸類</th>
              <td>
                <strong>${escapeHtml(plantA.nature)}</strong>
                <div class="compare-subnote">${escapeHtml(plantA.natureGroup)} · ${escapeHtml(plantA.classicSource)}</div>
              </td>
              <td>
                <strong>${escapeHtml(plantB.nature)}</strong>
                <div class="compare-subnote">${escapeHtml(plantB.natureGroup)} · ${escapeHtml(plantB.classicSource)}</div>
              </td>
            </tr>
            <tr>
              <th>傳統歸經</th>
              <td>${escapeHtml(plantA.meridians)}</td>
              <td>${escapeHtml(plantB.meridians)}</td>
            </tr>
            <tr>
              <th>核心傳統功效</th>
              <td>
                <strong>${escapeHtml(plantA.coreEfficacy)}</strong>
                <p class="compare-prose">${escapeHtml(plantA.traditionalUses)}</p>
              </td>
              <td>
                <strong>${escapeHtml(plantB.coreEfficacy)}</strong>
                <p class="compare-prose">${escapeHtml(plantB.traditionalUses)}</p>
              </td>
            </tr>
            <tr>
              <th>現代藥理與關鍵成分</th>
              <td>
                <p class="compare-prose" style="margin-top: 0;">${escapeHtml(plantA.pharmacology)}</p>
                <div class="compare-subnote">主要成分：${escapeHtml(plantA.compounds.join('、'))}</div>
              </td>
              <td>
                <p class="compare-prose" style="margin-top: 0;">${escapeHtml(plantB.pharmacology)}</p>
                <div class="compare-subnote">主要成分：${escapeHtml(plantB.compounds.join('、'))}</div>
              </td>
            </tr>
            <tr>
              <th>煎煮方式與參考量</th>
              <td class="tabular-nums">
                ${escapeHtml(plantA.decoctionType)} · 單人 ${plantA.baseDosageGrams} 公克 ／ 水 ${plantA.waterRatioMl} 毫升
              </td>
              <td class="tabular-nums">
                ${escapeHtml(plantB.decoctionType)} · 單人 ${plantB.baseDosageGrams} 公克 ／ 水 ${plantB.waterRatioMl} 毫升
              </td>
            </tr>
            <tr>
              <th>用藥宜忌與辨偽</th>
              <td>${escapeHtml(plantA.safety)}</td>
              <td>${escapeHtml(plantB.safety)}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  `;
}

function bindCatalogEvents() {
  const scrollBtn = document.getElementById('scroll-to-catalog');
  if (scrollBtn) {
    scrollBtn.addEventListener('click', () => {
      const target = document.getElementById('catalog-section');
      if (target) target.scrollIntoView({ behavior: 'smooth' });
    });
  }

  const searchInput = document.getElementById('catalog-search-input');
  if (searchInput) {
    searchInput.addEventListener('input', (event) => {
      state.searchQuery = event.target.value;
      const cursorPos = event.target.selectionStart;
      renderCatalogView();
      const refreshedInput = document.getElementById('catalog-search-input');
      if (refreshedInput) {
        refreshedInput.focus();
        if (typeof cursorPos === 'number') {
          refreshedInput.setSelectionRange(cursorPos, cursorPos);
        }
      }
    });
  }

  const clearBtn = document.getElementById('clear-search-btn');
  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      state.searchQuery = '';
      renderCatalogView();
    });
  }

  document.querySelectorAll('[data-nature-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.natureFilter = btn.getAttribute('data-nature-filter') || 'all';
      renderCatalogView();
    });
  });

  const partSelect = document.getElementById('part-filter-select');
  if (partSelect) {
    partSelect.addEventListener('change', (event) => {
      state.partFilter = event.target.value;
      renderCatalogView();
    });
  }

  const resetBtn = document.getElementById('reset-filters-btn');
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      state.searchQuery = '';
      state.natureFilter = 'all';
      state.partFilter = 'all';
      renderCatalogView();
    });
  }

  const selectA = document.getElementById('compare-select-a');
  if (selectA) {
    selectA.addEventListener('change', (event) => {
      state.compareA = event.target.value;
      renderCatalogView();
    });
  }

  const selectB = document.getElementById('compare-select-b');
  if (selectB) {
    selectB.addEventListener('change', (event) => {
      state.compareB = event.target.value;
      renderCatalogView();
    });
  }

  const swapBtn = document.getElementById('swap-compare-btn');
  if (swapBtn) {
    swapBtn.addEventListener('click', () => {
      const prevA = state.compareA;
      state.compareA = state.compareB;
      state.compareB = prevA;
      renderCatalogView();
    });
  }

  document.querySelectorAll('[data-compare-preset-a]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.compareA = btn.getAttribute('data-compare-preset-a') || 'ginseng';
      state.compareB = btn.getAttribute('data-compare-preset-b') || 'astragalus';
      renderCatalogView();
    });
  });

  bindSpecimenCardClicks(appView);
}

function bindSpecimenCardClicks(container) {
  container.querySelectorAll('[data-open-plant]').forEach((el) => {
    el.addEventListener('click', () => {
      const id = el.getAttribute('data-open-plant');
      if (id) navigateTo(`#/plant/${id}`);
    });
  });

  container.querySelectorAll('[data-save-plant]').forEach((btn) => {
    btn.addEventListener('click', (event) => {
      event.stopPropagation();
      const id = btn.getAttribute('data-save-plant');
      if (id) toggleSavePlant(id);
    });
  });

  container.querySelectorAll('[data-compare-plant]').forEach((btn) => {
    btn.addEventListener('click', (event) => {
      event.stopPropagation();
      const id = btn.getAttribute('data-compare-plant');
      if (id) assignToCompare(id);
    });
  });
}

/* ==========================================================================
   View 2: Specimen Monograph Detail View (Accession Layout)
   ========================================================================== */

function renderDetailView(plantId) {
  const plant = findPlant(plantId);
  if (!plant) {
    appView.innerHTML = `
      <div class="empty-state">
        <h3>找不到指定的標本檔案</h3>
        <p>該標本編號可能已移動或不存在於目前圖譜中。</p>
        <a href="#/" class="btn-primary">返回植物圖譜</a>
      </div>
    `;
    return;
  }

  const isSaved = Boolean(state.savedMap[plant.id]);
  const relatedPlants = (plant.relatedIds || []).map(findPlant).filter(Boolean);

  appView.innerHTML = `
    <nav class="breadcrumb" aria-label="麵包屑導覽">
      <a href="#/">植物圖譜</a>
      <span aria-hidden="true">/</span>
      <span>${escapeHtml(plant.family)}</span>
      <span aria-hidden="true">/</span>
      <span>${escapeHtml(plant.name)}</span>
    </nav>

    <section class="accession-grid" aria-labelledby="accession-heading">
      <div class="accession-viewer">
        <div class="accession-img-wrap">
          ${renderResilientImage(
            plant.image,
            `${plant.name} ${plant.latin} 植物標本圖像`,
            plant.name,
            plant.latin
          )}
        </div>
        <div class="viewer-caption-bar">
          <span>${escapeHtml(plant.imageCaption)}</span>
          <button type="button" class="btn-ghost" id="open-lightbox-btn">放大檢視標本</button>
        </div>
      </div>

      <div>
        <div class="specimen-meta-line">
          <span class="tabular-nums">館藏編號 ${escapeHtml(plant.accession)}</span>
          <span aria-hidden="true">·</span>
          <span>${escapeHtml(plant.classicSource)}</span>
        </div>
        <h1 id="accession-heading" class="accession-title">${escapeHtml(plant.name)}</h1>
        <p class="accession-latin">${escapeHtml(plant.latin)}</p>

        <dl class="accession-dl">
          <div class="accession-row">
            <dt>越南傳統名稱</dt>
            <dd>${escapeHtml(plant.vietnameseName)}</dd>
          </div>
          <div class="accession-row">
            <dt>植物科屬</dt>
            <dd>${escapeHtml(plant.family)}</dd>
          </div>
          <div class="accession-row">
            <dt>性味分類</dt>
            <dd>${escapeHtml(plant.nature)}</dd>
          </div>
          <div class="accession-row">
            <dt>傳統歸經</dt>
            <dd>${escapeHtml(plant.meridians)}</dd>
          </div>
          <div class="accession-row">
            <dt>入藥部位</dt>
            <dd>${escapeHtml(plant.partDetail)}</dd>
          </div>
          <div class="accession-row">
            <dt>主要道地產區</dt>
            <dd>${escapeHtml(plant.originText)}</dd>
          </div>
          <div class="accession-row">
            <dt>採收時節</dt>
            <dd>${escapeHtml(plant.harvestSeason)}</dd>
          </div>
        </dl>

        <div class="card-actions">
          <button type="button" class="btn-primary" data-save-plant="${escapeHtml(plant.id)}">
            ${isSaved ? '已收錄至我的藥匣' : '收藏標本至藥匣'}
          </button>
          <a href="#/guide" class="btn-secondary">前往煎煮劑量試算</a>
        </div>
      </div>
    </section>

    <section class="monograph-body" aria-label="植物學與本草詳論">
      <div class="prose-column">
        <div class="prose-section">
          <h2>一、植物形態辨識</h2>
          <p class="drop-cap">${escapeHtml(plant.morphology)}</p>
        </div>

        <div class="prose-section">
          <h2>二、傳統醫藥應用與效能</h2>
          <p>${escapeHtml(plant.traditionalUses)}</p>
        </div>

        <div class="prose-section">
          <h2>三、採製炮製與煎煮方法</h2>
          <p>${escapeHtml(plant.preparation)}</p>
        </div>
        <div class="prose-section">
          <h2>四、現代藥理研究與主要成分</h2>
          <p>${escapeHtml(plant.pharmacology)}</p>
        </div>
      </div>

      <aside class="margin-rail" aria-label="標本旁註與相關藥材">
        <div class="margin-note safety-note">
          <h3>用藥宜忌與辨偽提示</h3>
          <p style="margin: 0; font-size: 0.875rem; color: var(--text-primary); line-height: 1.7;">
            ${escapeHtml(plant.safety)}
          </p>
        </div>

        <div class="margin-note">
          <h3>主要植物化學成分</h3>
          <ul>
            ${plant.compounds.map((c) => `<li>${escapeHtml(c)}</li>`).join('')}
          </ul>
        </div>

        <div class="margin-note">
          <h3>煎煮與日常參考量</h3>
          <p style="margin: 0; font-size: 0.875rem; color: var(--text-secondary);" class="tabular-nums">
            建議煎法：${escapeHtml(plant.decoctionType)}<br />
            單人參考用量：${plant.baseDosageGrams} 公克 ／ 加水 ${plant.waterRatioMl} 毫升
          </p>
        </div>

        ${
          relatedPlants.length > 0
            ? `
          <div class="margin-note">
            <h3>常與配伍或同區藥材</h3>
            <div class="related-list">
              ${relatedPlants
                .map(
                  (rel) => `
                <button type="button" class="related-item-btn" data-open-plant="${escapeHtml(rel.id)}">
                  <span>${escapeHtml(rel.name)}（${escapeHtml(rel.vietnameseName)}）</span>
                  <span style="color: var(--text-muted); font-size: 0.8rem;">${escapeHtml(rel.natureGroup)}</span>
                </button>
              `
                )
                .join('')}
            </div>
          </div>
        `
            : ''
        }
      </aside>
    </section>
  `;

  bindImageFallbacks(appView);
  bindSpecimenCardClicks(appView);

  const lightboxBtn = document.getElementById('open-lightbox-btn');
  if (lightboxBtn) {
    lightboxBtn.addEventListener('click', () => {
      openLightbox(plant.image, `${plant.name} · ${plant.latin} — ${plant.imageCaption}`);
    });
  }
}

/* ==========================================================================
   View 3: Origins & Properties Matrix + Interactive SVG Map & Climate Chart
   ========================================================================== */

function renderOriginsMapSvg(selectedZone) {
  const zoneNodes = ORIGIN_ECOLOGY_ZONES.map((zone) => {
    const isActive = zone.id === selectedZone.id;
    const isLeftLabel = zone.labelX < zone.mapX;
    const textAnchor = isLeftLabel ? 'end' : zone.labelX > zone.mapX ? 'start' : 'middle';
    const boxWidth = 132;
    const boxX =
      textAnchor === 'end'
        ? zone.labelX - boxWidth
        : textAnchor === 'start'
          ? zone.labelX
          : zone.labelX - boxWidth / 2;
    const boxY = zone.labelY - 14;

    return `
      <g
        class="map-zone-node ${isActive ? 'is-active' : ''}"
        role="button"
        tabindex="0"
        aria-pressed="${isActive ? 'true' : 'false'}"
        aria-label="${escapeHtml(zone.code)} ${escapeHtml(zone.name)}"
        data-select-zone="${escapeHtml(zone.id)}"
      >
        <line
          x1="${zone.mapX}"
          y1="${zone.mapY}"
          x2="${zone.labelX}"
          y2="${zone.labelY}"
          stroke="${isActive ? '#1b4332' : '#78716c'}"
          stroke-width="${isActive ? '1.6' : '1'}"
          stroke-dasharray="${isActive ? 'none' : '3 2'}"
        />
        ${
          isActive
            ? `<circle cx="${zone.mapX}" cy="${zone.mapY}" r="22" fill="#1b4332" fill-opacity="0.12" stroke="#1b4332" stroke-width="1"/>`
            : ''
        }
        <circle
          cx="${zone.mapX}"
          cy="${zone.mapY}"
          r="${isActive ? '12' : '9.5'}"
          fill="${isActive ? '#1b4332' : '#9a3412'}"
          stroke="#fbf9f5"
          stroke-width="2"
        />
        <text
          x="${zone.mapX}"
          y="${zone.mapY + 3.5}"
          text-anchor="middle"
          font-size="9.5"
          font-weight="700"
          fill="#ffffff"
          class="tabular-nums"
        >${escapeHtml(zone.code)}</text>

        <rect
          x="${boxX}"
          y="${boxY}"
          width="${boxWidth}"
          height="24"
          rx="3"
          fill="${isActive ? '#1b4332' : '#fbf9f5'}"
          fill-opacity="${isActive ? '0.96' : '0.92'}"
          stroke="${isActive ? '#1b4332' : '#c8beae'}"
          stroke-width="1"
        />
        <text
          x="${boxX + boxWidth / 2}"
          y="${boxY + 15.5}"
          text-anchor="middle"
          font-size="11"
          font-weight="${isActive ? '600' : '500'}"
          fill="${isActive ? '#ffffff' : '#1c1917'}"
        >${escapeHtml(zone.shortLabel)}</text>
      </g>
    `;
  }).join('');

  return `
    <svg viewBox="0 0 760 480" class="origin-map-svg" role="img" aria-label="東亞與東南亞道地藥材產區互動分佈圖">
      <defs>
        <linearGradient id="sea-bg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#f3efe6"/>
          <stop offset="100%" stop-color="#eae4d7"/>
        </linearGradient>
      </defs>

      <!-- Sea backdrop -->
      <rect width="760" height="480" fill="url(#sea-bg)"/>

      <!-- Climate Latitude Bands -->
      <rect x="0" y="0" width="760" height="145" fill="#dce5df" fill-opacity="0.28"/>
      <rect x="0" y="145" width="760" height="125" fill="#e6decb" fill-opacity="0.26"/>
      <rect x="0" y="270" width="760" height="210" fill="#dfe6d5" fill-opacity="0.32"/>

      <!-- Graticule Grid -->
      <g stroke="#cfc6b5" stroke-width="0.7" stroke-dasharray="3 3">
        <line x1="0" y1="80" x2="760" y2="80"/>
        <line x1="0" y1="180" x2="760" y2="180"/>
        <line x1="0" y1="280" x2="760" y2="280"/>
        <line x1="0" y1="380" x2="760" y2="380"/>
        <line x1="160" y1="0" x2="160" y2="480"/>
        <line x1="340" y1="0" x2="340" y2="480"/>
        <line x1="520" y1="0" x2="520" y2="480"/>
        <line x1="680" y1="0" x2="680" y2="480"/>
      </g>

      <!-- Stylized East & Southeast Asia Landmass -->
      <g fill="#ede6d6" stroke="#b0a48e" stroke-width="1.3" stroke-linejoin="round">
        <!-- Main continental East Asia & Indochina -->
        <path d="M90 38 L310 30 L420 55 L505 42 L610 68 L628 118 L585 152 L552 138 L528 164 L495 162 L485 186 L520 212 L538 242 L512 278 L466 306 L426 312 L422 338 L442 372 L434 426 L398 446 L376 420 L372 374 L350 358 L322 384 L305 362 L322 318 L295 292 L252 310 L216 286 L160 274 L112 248 L88 188 L108 112 Z"/>
        <!-- Korean Peninsula -->
        <path d="M562 146 L588 150 L602 182 L582 206 L566 190 L560 165 Z"/>
        <!-- Hainan Island -->
        <ellipse cx="446" cy="340" rx="14" ry="10"/>
        <!-- Taiwan Island -->
        <path d="M548 274 C556 274, 560 296, 550 314 C542 306, 540 284, 548 274 Z"/>
        <!-- Japanese Archipelago hint -->
        <path d="M645 142 C666 132, 686 146, 682 174 C670 198, 646 208, 628 212 C632 192, 650 174, 645 142 Z"/>
      </g>

      <!-- Major River Systems (Yellow, Yangtze, Red & Mekong) -->
      <g fill="none" stroke="#9eb1b8" stroke-width="1.5" stroke-linecap="round" opacity="0.72">
        <path d="M245 186 C295 178, 336 148, 382 162 C422 174, 460 192, 488 188"/>
        <path d="M250 236 C318 244, 382 224, 444 236 C480 242, 504 232, 526 226"/>
        <path d="M320 276 C358 300, 388 314, 418 326"/>
        <path d="M312 284 C342 326, 366 368, 396 432"/>
      </g>

      <!-- Latitude / Climate Belt Labels -->
      <g font-size="10.5" fill="#78716c" class="tabular-nums">
        <text x="16" y="75">40°N · 寒溫帶林區</text>
        <text x="16" y="175">30°N · 溫帶與黃土高原</text>
        <text x="16" y="275">20°N · 亞熱帶季風帶</text>
        <text x="16" y="375">10°N · 熱帶季風與南藥帶</text>
        <text x="164" y="466">100°E</text>
        <text x="344" y="466">110°E</text>
        <text x="524" y="466">120°E</text>
      </g>

      <!-- Region Interactive Nodes -->
      ${zoneNodes}
    </svg>
  `;
}

function renderClimateChartSvg(zone) {
  const months = ['1月', '3月', '5月', '7月', '9月', '11月'];
  const chartLeft = 42;
  const chartRight = 376;
  const chartTop = 26;
  const chartBottom = 166;
  const width = chartRight - chartLeft;
  const height = chartBottom - chartTop;

  const minTemp = -15;
  const maxTemp = 35;
  const maxRain = 350;

  const stepX = width / (months.length - 1);

  const barsSvg = zone.rainSeries
    .map((rain, idx) => {
      const cx = chartLeft + idx * stepX;
      const barW = 22;
      const barH = Math.max(2, (rain / maxRain) * height);
      const y = chartBottom - barH;
      return `
        <rect
          x="${cx - barW / 2}"
          y="${y.toFixed(1)}"
          width="${barW}"
          height="${barH.toFixed(1)}"
          rx="2"
          fill="#84a38f"
          fill-opacity="0.58"
        />
        <text
          x="${cx}"
          y="${Math.max(chartTop + 10, y - 4).toFixed(1)}"
          text-anchor="middle"
          font-size="9"
          fill="#4a6453"
          class="tabular-nums"
        >${rain}</text>
      `;
    })
    .join('');

  const tempCoords = zone.tempSeries.map((temp, idx) => {
    const cx = chartLeft + idx * stepX;
    const norm = (temp - minTemp) / (maxTemp - minTemp);
    const cy = chartBottom - norm * height;
    return { cx, cy, temp };
  });

  const polylinePoints = tempCoords.map((pt) => `${pt.cx.toFixed(1)},${pt.cy.toFixed(1)}`).join(' ');

  const tempNodesSvg = tempCoords
    .map(
      (pt) => `
      <circle cx="${pt.cx.toFixed(1)}" cy="${pt.cy.toFixed(1)}" r="3.8" fill="#9a3412" stroke="#fbf9f5" stroke-width="1.5"/>
      <text
        x="${pt.cx.toFixed(1)}"
        y="${(pt.cy - 8).toFixed(1)}"
        text-anchor="middle"
        font-size="9.5"
        font-weight="600"
        fill="#9a3412"
        class="tabular-nums"
      >${pt.temp}°</text>
    `
    )
    .join('');

  const xLabelsSvg = months
    .map((m, idx) => {
      const cx = chartLeft + idx * stepX;
      return `<text x="${cx}" y="188" text-anchor="middle" font-size="10.5" fill="#57534e">${m}</text>`;
    })
    .join('');

  return `
    <svg viewBox="0 0 420 202" class="climate-chart-svg" role="img" aria-label="${escapeHtml(zone.name)}雙月氣溫與降水量生態圖表">
      <!-- Legend -->
      <g font-size="10" fill="#57534e">
        <rect x="42" y="6" width="10" height="10" rx="1.5" fill="#84a38f" fill-opacity="0.7"/>
        <text x="56" y="14.5">降水量 (mm)</text>
        <circle cx="152" cy="11" r="3.5" fill="#9a3412"/>
        <text x="160" y="14.5">雙月均溫 (°C)</text>
      </g>

      <!-- Horizontal gridlines -->
      <g stroke="#e5dfd3" stroke-width="0.8">
        <line x1="${chartLeft}" y1="${chartTop}" x2="${chartRight}" y2="${chartTop}"/>
        <line x1="${chartLeft}" y1="${chartTop + height * 0.33}" x2="${chartRight}" y2="${chartTop + height * 0.33}"/>
        <line x1="${chartLeft}" y1="${chartTop + height * 0.66}" x2="${chartRight}" y2="${chartTop + height * 0.66}"/>
        <line x1="${chartLeft}" y1="${chartBottom}" x2="${chartRight}" y2="${chartBottom}" stroke="#c8beae"/>
      </g>

      <!-- Axis tick labels -->
      <g font-size="9.5" fill="#78716c" class="tabular-nums">
        <text x="36" y="${chartTop + 3}" text-anchor="end">35°</text>
        <text x="36" y="${chartTop + height * 0.5 + 3}" text-anchor="end">10°</text>
        <text x="36" y="${chartBottom + 3}" text-anchor="end">-15°</text>

        <text x="${chartRight + 6}" y="${chartTop + 3}" text-anchor="start">350mm</text>
        <text x="${chartRight + 6}" y="${chartTop + height * 0.5 + 3}" text-anchor="start">175mm</text>
        <text x="${chartRight + 6}" y="${chartBottom + 3}" text-anchor="start">0mm</text>
      </g>

      <!-- Rainfall Bars -->
      ${barsSvg}

      <!-- Temperature Curve -->
      <polyline fill="none" stroke="#9a3412" stroke-width="2" points="${polylinePoints}"/>
      ${tempNodesSvg}

      <!-- X Axis Months -->
      ${xLabelsSvg}
    </svg>
  `;
}

function renderOriginsView() {
  const selectedZone =
    ORIGIN_ECOLOGY_ZONES.find((z) => z.id === state.selectedOriginZoneId) || ORIGIN_ECOLOGY_ZONES[0];
  const zoneHerbs = selectedZone.herbIds.map(findPlant).filter(Boolean);

  const filterOptions = [
    { id: 'all', label: '全部產區' },
    { id: 'east-asia', label: '東亞溫帶' },
    { id: 'southeast-asia', label: '東南亞與越南' },
    { id: 'silk-road', label: '西北乾旱帶' }
  ];

  const tablePlants =
    state.originTableFilter === 'all'
      ? PLANTS
      : PLANTS.filter((p) => p.originId === state.originTableFilter);

  appView.innerHTML = `
    <header class="page-header">
      <p class="editorial-kicker">地理風土與四氣五味</p>
      <h1 class="section-title">道地產區分布與性味歸經總表</h1>
      <p class="section-subtitle">
        藥用植物受日照、海拔與土壤微氣候塑造；點選下方互動產區圖譜節點，檢視各生態帶氣溫降水曲線與代表性道地藥材。
      </p>
    </header>

    <section class="ecology-exhibit" aria-labelledby="map-exhibit-heading">
      <div class="catalog-header" style="margin-bottom: 1rem;">
        <div>
          <h2 id="map-exhibit-heading" class="section-title" style="font-size: 1.55rem;">
            東亞與東南亞道地藥材產區互動圖譜與氣候生態
          </h2>
          <p class="section-subtitle">點擊圖面標註點或分區按鈕，切換檢視該產區之微氣候曲線與採收物候。</p>
        </div>
        <div class="filter-group" role="group" aria-label="快速切換道地產區">
          ${ORIGIN_ECOLOGY_ZONES.map(
            (z) => `
            <button
              type="button"
              class="seg-btn ${z.id === selectedZone.id ? 'is-active' : ''}"
              data-select-zone="${escapeHtml(z.id)}"
            >
              ${escapeHtml(z.code)} · ${escapeHtml(z.shortLabel)}
            </button>
          `
          ).join('')}
        </div>
      </div>

      <div class="ecology-grid">
        <div class="map-frame">
          ${renderOriginsMapSvg(selectedZone)}
          <div class="map-footnote">
            圖例：點選 01–05 產區標註檢視生態檔案 · 淡藍線標示黃河、長江、紅河與湄公河水系脈絡
          </div>
        </div>

        <aside class="ecology-panel" aria-live="polite">
          <div class="specimen-meta-line" style="margin-bottom: 0.35rem;">
            <span class="tabular-nums">產區 ${escapeHtml(selectedZone.code)}</span>
            <span aria-hidden="true">·</span>
            <span>${escapeHtml(selectedZone.belt)}</span>
          </div>
          <h3 class="ecology-title">${escapeHtml(selectedZone.name)}</h3>
          <p class="ecology-desc">${escapeHtml(selectedZone.ecologyNote)}</p>

          <div class="ecology-metrics tabular-nums">
            <div class="ecology-metric-cell">
              <span class="metric-label">年均氣溫</span>
              <strong>${escapeHtml(selectedZone.avgTemp)}</strong>
            </div>
            <div class="ecology-metric-cell">
              <span class="metric-label">年降水量</span>
              <strong>${escapeHtml(selectedZone.rainfall)}</strong>
            </div>
            <div class="ecology-metric-cell">
              <span class="metric-label">適生海拔</span>
              <strong>${escapeHtml(selectedZone.elevation)}</strong>
            </div>
          </div>

          <div class="climate-chart-wrap">
            ${renderClimateChartSvg(selectedZone)}
          </div>

          <dl class="accession-dl" style="margin-bottom: 1rem;">
            <div class="accession-row" style="padding: 0.5rem 0;">
              <dt>土壤基質</dt>
              <dd>${escapeHtml(selectedZone.soil)}</dd>
            </div>
            <div class="accession-row" style="padding: 0.5rem 0;">
              <dt>採收物候</dt>
              <dd>${escapeHtml(selectedZone.phenology)}</dd>
            </div>
          </dl>

          <div style="display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.75rem;">
            <div class="origin-herbs">
              ${zoneHerbs
                .map(
                  (h) => `
                <button type="button" class="herb-link-btn" data-open-plant="${escapeHtml(h.id)}">
                  ${escapeHtml(h.name)}（${escapeHtml(h.vietnameseName)}）
                </button>
              `
                )
                .join('')}
            </div>
            <button
              type="button"
              class="card-link"
              data-sync-origin-table="${escapeHtml(selectedZone.originFilterId)}"
            >
              於下方總表篩選此區 →
            </button>
          </div>
        </aside>
      </div>
    </section>

    <section class="origin-grid" aria-label="主要產區分布">
      ${ORIGINS.map((origin) => {
        const herbs = origin.herbIds.map(findPlant).filter(Boolean);
        return `
          <article class="origin-card">
            <div class="specimen-meta-line">
              <span>${escapeHtml(origin.climate)}</span>
            </div>
            <h3>${escapeHtml(origin.region)}</h3>
            <p class="card-latin" style="margin-bottom: 0.5rem;">${escapeHtml(origin.vietnameseLabel)}</p>
            <p>${escapeHtml(origin.description)}</p>
            <div class="origin-herbs">
              ${herbs
                .map(
                  (h) => `
                <button type="button" class="herb-link-btn" data-open-plant="${escapeHtml(h.id)}">
                  ${escapeHtml(h.name)} · ${escapeHtml(h.vietnameseName)}
                </button>
              `
                )
                .join('')}
            </div>
          </article>
        `;
      }).join('')}
    </section>

    <section aria-labelledby="matrix-heading">
      <div class="catalog-header" style="margin-bottom: 1rem;">
        <div>
          <h2 id="matrix-heading" class="section-title" style="font-size: 1.5rem;">本草性味與煎法對照矩陣</h2>
        </div>
        <div class="filter-group" role="group" aria-label="依產區篩選對照表">
          ${filterOptions
            .map(
              (opt) => `
            <button
              type="button"
              class="seg-btn ${state.originTableFilter === opt.id ? 'is-active' : ''}"
              data-origin-filter="${escapeHtml(opt.id)}"
            >
              ${escapeHtml(opt.label)}
            </button>
          `
            )
            .join('')}
        </div>
      </div>

      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>編號</th>
              <th>中文藥名 / 越南名</th>
              <th>拉丁學名</th>
              <th>性味</th>
              <th>入藥部位</th>
              <th>煎煮方式</th>
              <th>主要產區</th>
            </tr>
          </thead>
          <tbody>
            ${tablePlants
              .map(
                (p) => `
              <tr>
                <td class="tabular-nums">${escapeHtml(p.accession)}</td>
                <td>
                  <button type="button" class="card-link" data-open-plant="${escapeHtml(p.id)}" style="padding: 0;">
                    ${escapeHtml(p.name)}（${escapeHtml(p.vietnameseName)}）
                  </button>
                </td>
                <td style="font-family: var(--font-serif-latin); font-style: italic;">${escapeHtml(p.latin)}</td>
                <td>${escapeHtml(p.nature)}</td>
                <td>${escapeHtml(p.part)}</td>
                <td>${escapeHtml(p.decoctionType)}</td>
                <td>${escapeHtml(p.originText)}</td>
              </tr>
            `
              )
              .join('')}
          </tbody>
        </table>
      </div>
    </section>
  `;

  bindSpecimenCardClicks(appView);
  appView.querySelectorAll('[data-origin-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.originTableFilter = btn.getAttribute('data-origin-filter') || 'all';
      renderOriginsView();
    });
  });

  appView.querySelectorAll('[data-select-zone]').forEach((el) => {
    const activateZone = () => {
      const zoneId = el.getAttribute('data-select-zone');
      if (zoneId) {
        state.selectedOriginZoneId = zoneId;
        renderOriginsView();
      }
    };
    el.addEventListener('click', activateZone);
    el.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        activateZone();
      }
    });
  });

  appView.querySelectorAll('[data-sync-origin-table]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const filterId = btn.getAttribute('data-sync-origin-table') || 'all';
      state.originTableFilter = filterId;
      renderOriginsView();
      const target = document.getElementById('matrix-heading');
      if (target) target.scrollIntoView({ behavior: 'smooth' });
    });
  });
}

/* ==========================================================================
   View 4: Classical Texts Archive (Search + Highlight + Passage Notes/Tags)
   ========================================================================== */

const ARCHIVE_PRESET_TAGS = ['考據存疑', '臨床常用', '南藥對照', '炮製關鍵', '配伍禁忌'];

function getPassageAnnotation(passageId) {
  const existing = state.archiveNotesMap[passageId];
  if (!existing || typeof existing !== 'object') {
    return { tags: [], note: '', updatedAt: '' };
  }
  return {
    tags: Array.isArray(existing.tags) ? existing.tags : [],
    note: typeof existing.note === 'string' ? existing.note : '',
    updatedAt: typeof existing.updatedAt === 'string' ? existing.updatedAt : ''
  };
}

function savePassageAnnotation(passageId, tags, note) {
  const cleanTags = Array.from(new Set(tags.map((t) => t.trim()).filter(Boolean)));
  const cleanNote = String(note || '');
  if (cleanTags.length === 0 && !cleanNote.trim()) {
    delete state.archiveNotesMap[passageId];
  } else {
    state.archiveNotesMap[passageId] = {
      tags: cleanTags,
      note: cleanNote,
      updatedAt: new Date().toISOString().slice(0, 10)
    };
  }
  persistArchiveNotesToStorage();
}

function collectAllArchiveTags() {
  const tagSet = new Set();
  CLASSICAL_PASSAGES.forEach((p) => {
    if (p.defaultTag) tagSet.add(p.defaultTag);
    const ann = getPassageAnnotation(p.id);
    ann.tags.forEach((t) => tagSet.add(t));
  });
  return Array.from(tagSet);
}

function getFilteredArchivePassages() {
  const terms = state.archiveSearchQuery
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  return CLASSICAL_PASSAGES.filter((passage) => {
    if (state.archiveBookFilter !== 'all' && passage.book !== state.archiveBookFilter) {
      return false;
    }

    const ann = getPassageAnnotation(passage.id);
    const allTags = [passage.defaultTag, ...ann.tags].filter(Boolean);

    if (state.archiveTagFilter === '__noted__') {
      if (!ann.note.trim() && ann.tags.length === 0) return false;
    } else if (state.archiveTagFilter !== 'all') {
      if (!allTags.includes(state.archiveTagFilter)) return false;
    }

    if (terms.length === 0) return true;

    const haystack = [
      passage.bookTitle,
      passage.chapter,
      passage.originalText,
      passage.vernacularNote,
      passage.defaultTag,
      ann.note,
      ...ann.tags
    ]
      .join(' ')
      .toLowerCase();

    return terms.every((term) => haystack.includes(term));
  });
}

function exportArchiveNotesMarkdown() {
  const annotatedPassages = CLASSICAL_PASSAGES.filter((p) => {
    const ann = getPassageAnnotation(p.id);
    return ann.note.trim() || ann.tags.length > 0;
  });

  if (annotatedPassages.length === 0) return;

  const lines = [
    '# 古籍典藏研讀筆記 · 《神農本草經》與《南藥神效》',
    `匯出日期：${new Date().toISOString().slice(0, 10)}`,
    ''
  ];

  annotatedPassages.forEach((p, idx) => {
    const ann = getPassageAnnotation(p.id);
    lines.push(`## ${idx + 1}. ${p.bookTitle}｜${p.chapter}`);
    lines.push(`- 標籤：${[p.defaultTag, ...ann.tags].filter(Boolean).join('、')}`);
    lines.push(`- 原文節錄：${p.originalText}`);
    lines.push(`- 個人段落筆記：${ann.note.trim() || '（未填寫文字筆記）'}`);
    lines.push('');
  });

  const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'classical-herbal-notes.md';
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function renderArchiveView() {
  const filteredPassages = getFilteredArchivePassages();
  const allTags = collectAllArchiveTags();
  const notedCount = CLASSICAL_PASSAGES.filter((p) => {
    const ann = getPassageAnnotation(p.id);
    return Boolean(ann.note.trim() || ann.tags.length > 0);
  }).length;

  const quickKeywords = ['補', '解毒', '溫', 'Rau má', '三品', '寒'];
  const bookFilters = [
    { id: 'all', label: '全部典籍' },
    { id: 'shennong', label: '《神農本草經》' },
    { id: 'namduoc', label: '越南《南藥神效》' }
  ];

  appView.innerHTML = `
    <header class="page-header">
      <p class="editorial-kicker">文獻源流與跨文化醫學史</p>
      <h1 class="section-title">古籍典藏：從神農本草到南藥神效</h1>
      <p class="section-subtitle">
        梳理東亞漢醫本草與越南「南藥」傳統千年對話的文獻脈絡，並提供原典條文全文檢索與段落筆記標註。
      </p>
    </header>

    <article class="prose-column" style="max-width: 72ch; margin-bottom: 2rem;">
      <p class="drop-cap" style="font-size: 1.05rem; line-height: 1.88; color: var(--text-secondary);">
        傳統藥用植物的知識並非靜止的標本陳列，而是在地方風土與臨床經驗中不斷校訂的活態文獻。在中華本草體系裡，《神農本草經》奠定了藥物分品與四氣五味的理論骨架；及至十四世紀，越南陳朝醫祖慧靜法師提出「南藥治南人」之宏旨，將積雪草、薑黃、艾葉與八角等熱帶植物整合為系統化的《南藥神效》，使北藥與南藥在東亞與中南半島交融出豐富而務實的草木療癒傳統。
      </p>
    </article>

    <blockquote class="pull-quote">
      「南藥治南人——草木隨水土而生，藥性因風土而備；識其形、辨其性、得其時，方能盡草木之靈。」
      <cite>—— 參酌十四世紀越南醫祖慧靜《南藥神效》本草精神彙編</cite>
    </blockquote>

    <section class="archive-search-section" aria-labelledby="archive-reader-heading">
      <div class="catalog-header">
        <div>
          <h2 id="archive-reader-heading" class="section-title" style="font-size: 1.6rem;">
            原典全文檢索與段落筆記工作臺
          </h2>
          <p class="section-subtitle">
            支援關鍵字高亮標記（多關鍵字以空白分隔），並可為各條文加上研究標籤與個人札記。
          </p>
        </div>
        <button
          type="button"
          class="btn-secondary"
          id="export-archive-notes-btn"
          ${notedCount === 0 ? 'disabled' : ''}
        >
          匯出研讀筆記 (${notedCount})
        </button>
      </div>

      <div class="archive-controls-panel">
        <div class="archive-search-row">
          <div class="search-box" style="max-width: 460px;">
            <input
              type="search"
              id="archive-search-input"
              class="search-input"
              value="${escapeHtml(state.archiveSearchQuery)}"
              placeholder="檢索原文、疏解、標籤或筆記（例：解毒 溫、Rau má）"
              aria-label="全文檢索神農本草經與南藥神效"
            />
            ${
              state.archiveSearchQuery
                ? '<button type="button" id="archive-clear-search-btn" class="search-clear" aria-label="清除檢索關鍵字">清除</button>'
                : ''
            }
          </div>

          <div class="filter-group" aria-label="常用檢索關鍵字">
            <span class="filter-label">試試檢索：</span>
            ${quickKeywords
              .map(
                (kw) => `
              <button
                type="button"
                class="seg-btn ${state.archiveSearchQuery.trim() === kw ? 'is-active' : ''}"
                data-archive-kw="${escapeHtml(kw)}"
              >
                ${escapeHtml(kw)}
              </button>
            `
              )
              .join('')}
          </div>
        </div>

        <div class="archive-filter-row">
          <div class="filter-group" role="group" aria-label="依典籍篩選">
            <span class="filter-label">典籍範圍</span>
            ${bookFilters
              .map(
                (bf) => `
              <button
                type="button"
                class="seg-btn ${state.archiveBookFilter === bf.id ? 'is-active' : ''}"
                data-archive-book="${escapeHtml(bf.id)}"
              >
                ${escapeHtml(bf.label)}
              </button>
            `
              )
              .join('')}
          </div>

          <div class="filter-group">
            <label for="archive-tag-select" class="filter-label">標籤與筆記篩選</label>
            <select id="archive-tag-select" class="select-control">
              <option value="all" ${state.archiveTagFilter === 'all' ? 'selected' : ''}>全部段落（${CLASSICAL_PASSAGES.length}）</option>
              <option value="__noted__" ${state.archiveTagFilter === '__noted__' ? 'selected' : ''}>僅顯示已記筆記或自訂標籤（${notedCount}）</option>
              ${allTags
                .map(
                  (t) => `
                <option value="${escapeHtml(t)}" ${state.archiveTagFilter === t ? 'selected' : ''}>
                  標籤：${escapeHtml(t)}
                </option>
              `
                )
                .join('')}
            </select>
          </div>
        </div>
      </div>

      <p class="catalog-status tabular-nums">
        符合條文共 ${filteredPassages.length} 則（總收錄 ${CLASSICAL_PASSAGES.length} 則 · 已標註筆記 ${notedCount} 則）
      </p>

      ${
        filteredPassages.length > 0
          ? `
        <div class="passage-list">
          ${filteredPassages
            .map((passage) => {
              const ann = getPassageAnnotation(passage.id);
              const isEditing = state.archiveEditingId === passage.id;
              const linkedPlant = passage.linkedPlantId ? findPlant(passage.linkedPlantId) : null;
              const hasUserAnnotation = Boolean(ann.note.trim() || ann.tags.length > 0);

              return `
                <article class="passage-card" data-passage-id="${escapeHtml(passage.id)}">
                  <div class="passage-head">
                    <div>
                      <div class="specimen-meta-line" style="margin-bottom: 0.25rem;">
                        <span>${escapeHtml(passage.bookTitle)}</span>
                        <span aria-hidden="true">·</span>
                        <span>預設分類：${escapeHtml(passage.defaultTag)}</span>
                        ${
                          ann.updatedAt
                            ? `<span aria-hidden="true">·</span><span class="tabular-nums">筆記更新 ${escapeHtml(ann.updatedAt)}</span>`
                            : ''
                        }
                      </div>
                      <h3 class="passage-title">${highlightText(passage.chapter, state.archiveSearchQuery)}</h3>
                    </div>
                    <div class="passage-head-actions">
                      ${
                        linkedPlant
                          ? `<button type="button" class="herb-link-btn" data-open-plant="${escapeHtml(linkedPlant.id)}">對照標本：${escapeHtml(linkedPlant.name)}</button>`
                          : ''
                      }
                      <button
                        type="button"
                        class="compare-toggle ${hasUserAnnotation || isEditing ? 'is-selected' : ''}"
                        data-toggle-note-editor="${escapeHtml(passage.id)}"
                      >
                        ${isEditing ? '收合筆記編輯' : hasUserAnnotation ? '已記筆記 · 編輯' : '新增段落筆記'}
                      </button>
                    </div>
                  </div>

                  <blockquote class="passage-original">
                    ${highlightText(passage.originalText, state.archiveSearchQuery)}
                  </blockquote>

                  <p class="passage-vernacular">
                    <strong>典籍疏解：</strong>${highlightText(passage.vernacularNote, state.archiveSearchQuery)}
                  </p>

                  ${
                    hasUserAnnotation && !isEditing
                      ? `
                    <div class="passage-saved-summary">
                      ${
                        ann.tags.length > 0
                          ? `
                        <div class="passage-tag-bar">
                          <span class="filter-label">研讀標籤：</span>
                          ${ann.tags
                            .map(
                              (tag) => `
                            <button
                              type="button"
                              class="tag-filter-btn"
                              data-filter-by-tag="${escapeHtml(tag)}"
                            >
                              ${highlightText(tag, state.archiveSearchQuery)}
                            </button>
                          `
                            )
                            .join('')}
                        </div>
                      `
                          : ''
                      }
                      ${
                        ann.note.trim()
                          ? `<p class="passage-note-preview"><strong>段落筆記：</strong>${highlightText(ann.note, state.archiveSearchQuery)}</p>`
                          : ''
                      }
                    </div>
                  `
                      : ''
                  }

                  ${
                    isEditing
                      ? `
                    <div class="passage-editor" data-editor-for="${escapeHtml(passage.id)}">
                      <div class="editor-tags-block">
                        <span class="filter-label" style="display: block; margin-bottom: 0.45rem;">快速套用或移除標籤</span>
                        <div class="editor-preset-tags">
                          ${ARCHIVE_PRESET_TAGS.map((pt) => {
                            const active = ann.tags.includes(pt);
                            return `
                              <button
                                type="button"
                                class="tag-toggle-btn ${active ? 'is-active' : ''}"
                                data-toggle-tag="${escapeHtml(pt)}"
                                data-target-passage="${escapeHtml(passage.id)}"
                              >
                                ${active ? '✓ ' : '+ '}${escapeHtml(pt)}
                              </button>
                            `;
                          }).join('')}
                        </div>

                        ${
                          ann.tags.filter((t) => !ARCHIVE_PRESET_TAGS.includes(t)).length > 0
                            ? `
                          <div class="editor-custom-tags">
                            <span class="filter-label">自訂標籤：</span>
                            ${ann.tags
                              .filter((t) => !ARCHIVE_PRESET_TAGS.includes(t))
                              .map(
                                (ct) => `
                              <button
                                type="button"
                                class="tag-toggle-btn is-active"
                                data-toggle-tag="${escapeHtml(ct)}"
                                data-target-passage="${escapeHtml(passage.id)}"
                                title="點擊移除此標籤"
                              >
                                ${escapeHtml(ct)} ×
                              </button>
                            `
                              )
                              .join('')}
                          </div>
                        `
                            : ''
                        }

                        <div class="custom-tag-form">
                          <input
                            type="text"
                            class="custom-tag-input"
                            data-custom-tag-input="${escapeHtml(passage.id)}"
                            placeholder="輸入自訂研究標籤（例：肺脾同治、越北產區）"
                            maxlength="24"
                          />
                          <button
                            type="button"
                            class="btn-secondary"
                            data-add-custom-tag="${escapeHtml(passage.id)}"
                          >
                            新增標籤
                          </button>
                        </div>
                      </div>

                      <div class="form-field" style="margin-bottom: 0.75rem;">
                        <label for="passage-note-${escapeHtml(passage.id)}">段落研讀筆記（自動儲存於瀏覽器）</label>
                        <textarea
                          id="passage-note-${escapeHtml(passage.id)}"
                          class="saved-note-input"
                          style="min-height: 92px; background: var(--bg-elevated);"
                          data-passage-note-input="${escapeHtml(passage.id)}"
                          placeholder="記錄考據心得、與現代藥理之異同，或臨床配伍觀察..."
                        >${escapeHtml(ann.note)}</textarea>
                      </div>

                      <div class="editor-footer">
                        <button
                          type="button"
                          class="btn-primary"
                          data-close-editor="${escapeHtml(passage.id)}"
                        >
                          完成並收合
                        </button>
                        ${
                          hasUserAnnotation
                            ? `
                          <button
                            type="button"
                            class="btn-text-danger"
                            data-clear-passage-note="${escapeHtml(passage.id)}"
                          >
                            清除本段筆記與標籤
                          </button>
                        `
                            : ''
                        }
                      </div>
                    </div>
                  `
                      : ''
                  }
                </article>
              `;
            })
            .join('')}
        </div>
      `
          : `
        <div class="empty-state">
          <h3>查無符合檢索條件的古籍段落</h3>
          <p>請嘗試更換關鍵字、切換典籍範圍或重設標籤篩選。</p>
          <button type="button" class="btn-secondary" id="archive-reset-btn">重設古籍檢索條件</button>
        </div>
      `
      }
    </section>

    <section aria-label="歷代經典本草時間軸" style="margin-top: 3.5rem;">
      <h2 class="section-title" style="font-size: 1.5rem; margin-bottom: 1.25rem;">歷代核心本草典籍年表</h2>
      <div class="timeline-list">
        ${CLASSICS.map(
          (item) => `
          <article class="timeline-item">
            <div class="timeline-era">${escapeHtml(item.era)}</div>
            <div>
              <h3>${escapeHtml(item.title)}</h3>
              <p class="specimen-meta-line" style="margin-bottom: 0.6rem;">${escapeHtml(item.subtitle)}</p>
              <p>${escapeHtml(item.description)}</p>
            </div>
          </article>
        `
        ).join('')}
      </div>
    </section>
  `;

  bindSpecimenCardClicks(appView);
  bindArchiveEvents();
}

function bindArchiveEvents() {
  const searchInput = document.getElementById('archive-search-input');
  if (searchInput) {
    searchInput.addEventListener('input', (event) => {
      state.archiveSearchQuery = event.target.value;
      const cursorPos = event.target.selectionStart;
      renderArchiveView();
      const refreshed = document.getElementById('archive-search-input');
      if (refreshed) {
        refreshed.focus();
        if (typeof cursorPos === 'number') {
          refreshed.setSelectionRange(cursorPos, cursorPos);
        }
      }
    });
  }

  const clearBtn = document.getElementById('archive-clear-search-btn');
  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      state.archiveSearchQuery = '';
      renderArchiveView();
    });
  }

  appView.querySelectorAll('[data-archive-kw]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const kw = btn.getAttribute('data-archive-kw') || '';
      state.archiveSearchQuery = state.archiveSearchQuery.trim() === kw ? '' : kw;
      renderArchiveView();
    });
  });

  appView.querySelectorAll('[data-archive-book]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.archiveBookFilter = btn.getAttribute('data-archive-book') || 'all';
      renderArchiveView();
    });
  });

  const tagSelect = document.getElementById('archive-tag-select');
  if (tagSelect) {
    tagSelect.addEventListener('change', (event) => {
      state.archiveTagFilter = event.target.value;
      renderArchiveView();
    });
  }

  appView.querySelectorAll('[data-filter-by-tag]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tag = btn.getAttribute('data-filter-by-tag') || 'all';
      state.archiveTagFilter = state.archiveTagFilter === tag ? 'all' : tag;
      renderArchiveView();
    });
  });

  const resetBtn = document.getElementById('archive-reset-btn');
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      state.archiveSearchQuery = '';
      state.archiveBookFilter = 'all';
      state.archiveTagFilter = 'all';
      renderArchiveView();
    });
  }

  const exportBtn = document.getElementById('export-archive-notes-btn');
  if (exportBtn) {
    exportBtn.addEventListener('click', exportArchiveNotesMarkdown);
  }

  appView.querySelectorAll('[data-toggle-note-editor]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-toggle-note-editor');
      state.archiveEditingId = state.archiveEditingId === id ? null : id;
      renderArchiveView();
    });
  });

  appView.querySelectorAll('[data-close-editor]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.archiveEditingId = null;
      renderArchiveView();
    });
  });

  appView.querySelectorAll('[data-toggle-tag]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tag = btn.getAttribute('data-toggle-tag');
      const passageId = btn.getAttribute('data-target-passage');
      if (!tag || !passageId) return;
      const ann = getPassageAnnotation(passageId);
      const nextTags = ann.tags.includes(tag)
        ? ann.tags.filter((t) => t !== tag)
        : [...ann.tags, tag];
      savePassageAnnotation(passageId, nextTags, ann.note);
      renderArchiveView();
    });
  });

  appView.querySelectorAll('[data-add-custom-tag]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const passageId = btn.getAttribute('data-add-custom-tag');
      if (!passageId) return;
      const input = appView.querySelector(`[data-custom-tag-input="${passageId}"]`);
      const newTag = input ? input.value.trim() : '';
      if (!newTag) return;
      const ann = getPassageAnnotation(passageId);
      savePassageAnnotation(passageId, [...ann.tags, newTag], ann.note);
      renderArchiveView();
    });
  });

  appView.querySelectorAll('[data-custom-tag-input]').forEach((input) => {
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        const passageId = input.getAttribute('data-custom-tag-input');
        const newTag = input.value.trim();
        if (!passageId || !newTag) return;
        const ann = getPassageAnnotation(passageId);
        savePassageAnnotation(passageId, [...ann.tags, newTag], ann.note);
        renderArchiveView();
      }
    });
  });

  appView.querySelectorAll('[data-passage-note-input]').forEach((textarea) => {
    textarea.addEventListener('input', (event) => {
      const passageId = textarea.getAttribute('data-passage-note-input');
      if (!passageId) return;
      const ann = getPassageAnnotation(passageId);
      savePassageAnnotation(passageId, ann.tags, event.target.value);
    });
  });

  appView.querySelectorAll('[data-clear-passage-note]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const passageId = btn.getAttribute('data-clear-passage-note');
      if (!passageId) return;
      delete state.archiveNotesMap[passageId];
      persistArchiveNotesToStorage();
      state.archiveEditingId = null;
      renderArchiveView();
    });
  });
}

/* ==========================================================================
   View 5: Decoction & Preparation Guide + Calculator
   ========================================================================== */

function renderGuideView() {
  const defaultPlant = PLANTS[0];

  appView.innerHTML = `
    <header class="page-header">
      <p class="editorial-kicker">採製工藝與煎煮實務</p>
      <h1 class="section-title">傳統煎煮法與單味藥材參考水量試算</h1>
      <p class="section-subtitle">
        「藥雖對證，煎不得法，猶如無藥。」以下列出四種古典煎煮原則與即時水量換算工具，供學術與居家養生研究參考。
      </p>
    </header>

    <section class="guide-grid">
      <div>
        <div class="method-cards">
          ${PREPARATION_METHODS.map(
            (m) => `
            <article class="method-card">
              <h3>${escapeHtml(m.name)}</h3>
              <p class="specimen-meta-line" style="margin-bottom: 0.5rem;">${escapeHtml(m.duration)}</p>
              <p style="margin-bottom: 0.65rem;"><strong>適用藥材：</strong>${escapeHtml(m.suitable)}</p>
              <p>${escapeHtml(m.note)}</p>
            </article>
          `
          ).join('')}
        </div>
      </div>

      <aside class="calculator-panel" aria-labelledby="calc-heading">
        <h3 id="calc-heading">煎煮用量與水量試算器</h3>
        <p style="margin: 0 0 1.25rem; font-size: 0.875rem; color: var(--text-secondary);">
          選擇典藏藥材與份數，自動換算乾品重量、浸泡水量與煎後得汁量。
        </p>

        <div class="form-field">
          <label for="calc-plant-select">選擇藥用植物</label>
          <select id="calc-plant-select">
            ${PLANTS.map(
              (p) => `
              <option value="${escapeHtml(p.id)}" ${p.id === defaultPlant.id ? 'selected' : ''}>
                ${escapeHtml(p.name)}（${escapeHtml(p.vietnameseName)}）— ${escapeHtml(p.decoctionType)}
              </option>
            `
            ).join('')}
          </select>
        </div>

        <div class="form-field">
          <label for="calc-servings-input">劑數 / 份數（1 至 6 份）</label>
          <input type="number" id="calc-servings-input" min="1" max="6" value="1" />
        </div>

        <div class="form-field">
          <label for="calc-mode-select">用途取向</label>
          <select id="calc-mode-select">
            <option value="standard">傳統煎湯（濃煎取汁）</option>
            <option value="tea">日常代茶飲（清泡微溫）</option>
          </select>
        </div>

        <div class="calc-result tabular-nums" id="calc-result-box"></div>
      </aside>
    </section>
  `;

  const plantSelect = document.getElementById('calc-plant-select');
  const servingsInput = document.getElementById('calc-servings-input');
  const modeSelect = document.getElementById('calc-mode-select');
  const resultBox = document.getElementById('calc-result-box');

  function updateCalculation() {
    const selectedPlant = findPlant(plantSelect.value) || PLANTS[0];
    let servings = parseInt(servingsInput.value, 10);
    if (Number.isNaN(servings) || servings < 1) servings = 1;
    if (servings > 6) servings = 6;

    const isTea = modeSelect.value === 'tea';
    const grams = Math.round(selectedPlant.baseDosageGrams * servings * (isTea ? 0.6 : 1));
    const waterMl = Math.round(selectedPlant.waterRatioMl * servings * (isTea ? 1.2 : 1));
    const yieldMl = Math.round(waterMl * (isTea ? 0.88 : 0.55));

    resultBox.innerHTML = `
      <div class="calc-row">
        <span>選定標本</span>
        <strong>${escapeHtml(selectedPlant.name)}（${escapeHtml(selectedPlant.decoctionType)}）</strong>
      </div>
      <div class="calc-row">
        <span>建議乾品參考量</span>
        <strong>${grams} 公克</strong>
      </div>
      <div class="calc-row">
        <span>建議注入清水</span>
        <strong>${waterMl} 毫升</strong>
      </div>
      <div class="calc-row">
        <span>預期成湯／茶湯量</span>
        <strong>約 ${yieldMl} 毫升</strong>
      </div>
      <div style="margin-top: 0.75rem; font-size: 0.8125rem; color: var(--text-muted); line-height: 1.6;">
        注意：${escapeHtml(selectedPlant.safety)}
      </div>
    `;
  }

  plantSelect.addEventListener('change', updateCalculation);
  servingsInput.addEventListener('input', updateCalculation);
  modeSelect.addEventListener('change', updateCalculation);
  updateCalculation();
}

/* ==========================================================================
   Apothecary Drawer (localStorage Personal Study Collection)
   ========================================================================== */

function openDrawer() {
  state.confirmClearDrawer = false;
  renderDrawerContent();
  drawerBackdropEl.hidden = false;
  drawerEl.hidden = false;
  closeApothecaryBtn.focus();
}

function closeDrawer() {
  drawerBackdropEl.hidden = true;
  drawerEl.hidden = true;
  state.confirmClearDrawer = false;
  openApothecaryBtn.focus();
}

function renderDrawerContent() {
  const ids = Object.keys(state.savedMap);
  if (ids.length === 0) {
    drawerBodyEl.innerHTML = `
      <div class="empty-state" style="padding: 2rem 1rem;">
        <h3>藥匣目前為空</h3>
        <p style="font-size: 0.875rem;">在植物圖譜或標本詳情頁點擊「收藏至藥匣」，即可儲存常查藥材並記錄研習筆記。</p>
      </div>
    `;
    clearApothecaryBtn.textContent = '清空藥匣';
    clearApothecaryBtn.disabled = true;
    exportNotesBtn.disabled = true;
    return;
  }

  clearApothecaryBtn.disabled = false;
  exportNotesBtn.disabled = false;
  clearApothecaryBtn.textContent = state.confirmClearDrawer ? '再次點擊確認清空' : '清空藥匣';

  drawerBodyEl.innerHTML = ids
    .map((id) => {
      const plant = findPlant(id);
      if (!plant) return '';
      const entry = state.savedMap[id];
      return `
        <article class="saved-item">
          <div class="saved-item-head">
            <div>
              <button type="button" class="card-link" data-drawer-open="${escapeHtml(plant.id)}" style="padding: 0; font-size: 1rem;">
                ${escapeHtml(plant.name)}（${escapeHtml(plant.vietnameseName)}）
              </button>
              <div class="specimen-meta-line" style="margin: 0.15rem 0 0;">
                <span>${escapeHtml(plant.nature)}</span>
                <span aria-hidden="true">·</span>
                <span>${escapeHtml(plant.decoctionType)}</span>
              </div>
            </div>
            <button type="button" class="btn-text-danger" data-drawer-remove="${escapeHtml(plant.id)}" style="min-height: 32px; padding: 0.2rem 0.5rem;">
              移除
            </button>
          </div>
          <label for="note-${escapeHtml(plant.id)}" style="display: block; font-size: 0.78rem; color: var(--text-muted); margin-bottom: 0.3rem;">
            研習札記（自動儲存於瀏覽器）
          </label>
          <textarea
            id="note-${escapeHtml(plant.id)}"
            class="saved-note-input"
            data-drawer-note="${escapeHtml(plant.id)}"
            placeholder="記錄辨識重點、產地心得或配伍筆記..."
          >${escapeHtml(entry.note || '')}</textarea>
        </article>
      `;
    })
    .join('');

  drawerBodyEl.querySelectorAll('[data-drawer-open]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-drawer-open');
      closeDrawer();
      if (id) navigateTo(`#/plant/${id}`);
    });
  });

  drawerBodyEl.querySelectorAll('[data-drawer-remove]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-drawer-remove');
      if (id) toggleSavePlant(id);
    });
  });

  drawerBodyEl.querySelectorAll('[data-drawer-note]').forEach((textarea) => {
    textarea.addEventListener('input', (event) => {
      const id = textarea.getAttribute('data-drawer-note');
      if (id && state.savedMap[id]) {
        state.savedMap[id].note = event.target.value;
        persistSavedToStorage();
      }
    });
  });
}

function exportStudyMarkdown() {
  const ids = Object.keys(state.savedMap);
  if (ids.length === 0) return;

  const lines = [
    '# 傳統藥用植物誌 · 個人藥匣研習清單',
    `匯出日期：${new Date().toISOString().slice(0, 10)}`,
    ''
  ];

  ids.forEach((id, index) => {
    const plant = findPlant(id);
    if (!plant) return;
    const note = state.savedMap[id].note ? state.savedMap[id].note.trim() : '（無札記）';
    lines.push(`## ${index + 1}. ${plant.name}（${plant.vietnameseName}）`);
    lines.push(`- 拉丁學名：*${plant.latin}*`);
    lines.push(`- 科屬與部位：${plant.family} ／ ${plant.partDetail}`);
    lines.push(`- 性味歸經：${plant.nature}（${plant.meridians}）`);
    lines.push(`- 建議煎法：${plant.decoctionType}`);
    lines.push(`- 個人札記：${note}`);
    lines.push('');
  });

  const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'medicinal-plants-notes.md';
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

/* ==========================================================================
   Lightbox & Mobile Menu
   ========================================================================== */

function openLightbox(src, caption) {
  lightboxImg.src = src;
  lightboxImg.alt = caption;
  lightboxCaption.textContent = caption;
  lightboxModal.hidden = false;
  closeLightboxBtn.focus();
}

function closeLightbox() {
  lightboxModal.hidden = true;
  lightboxImg.src = '';
}

function closeMobileMenu() {
  if (mobileNavPanel && mobileMenuBtn) {
    mobileNavPanel.hidden = true;
    mobileMenuBtn.setAttribute('aria-expanded', 'false');
  }
}

/* ==========================================================================
   Main Render & Boot
   ========================================================================== */

function renderCurrentView(scrollToTop = true) {
  updateActiveNavLinks();
  updateSavedCountBadge();

  if (state.route === 'detail') {
    renderDetailView(state.plantId);
  } else if (state.route === 'origins') {
    renderOriginsView();
  } else if (state.route === 'archive') {
    renderArchiveView();
  } else if (state.route === 'guide') {
    renderGuideView();
  } else {
    renderCatalogView();
  }

  if (scrollToTop) {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }
}

function initApp() {
  parseHashRoute();
  renderCurrentView(false);

  window.addEventListener('hashchange', () => {
    parseHashRoute();
    renderCurrentView(true);
  });

  openApothecaryBtn.addEventListener('click', openDrawer);
  closeApothecaryBtn.addEventListener('click', closeDrawer);
  drawerBackdropEl.addEventListener('click', closeDrawer);

  exportNotesBtn.addEventListener('click', exportStudyMarkdown);
  clearApothecaryBtn.addEventListener('click', () => {
    if (!state.confirmClearDrawer) {
      state.confirmClearDrawer = true;
      clearApothecaryBtn.textContent = '再次點擊確認清空';
      return;
    }
    state.savedMap = {};
    state.confirmClearDrawer = false;
    persistSavedToStorage();
    updateSavedCountBadge();
    renderDrawerContent();
    renderCurrentView(false);
  });

  mobileMenuBtn.addEventListener('click', () => {
    const isHidden = mobileNavPanel.hidden;
    mobileNavPanel.hidden = !isHidden;
    mobileMenuBtn.setAttribute('aria-expanded', String(isHidden));
  });

  document.querySelectorAll('.mobile-nav-link').forEach((link) => {
    link.addEventListener('click', closeMobileMenu);
  });

  closeLightboxBtn.addEventListener('click', closeLightbox);
  lightboxModal.querySelector('.lightbox-backdrop').addEventListener('click', closeLightbox);

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      if (!lightboxModal.hidden) closeLightbox();
      if (!drawerEl.hidden) closeDrawer();
      closeMobileMenu();
    }
  });
}

initApp();
