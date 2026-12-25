(() => {
  'use strict';

  const store = window.RAIL_GARAGE;
  const collection = window.RAIL_COLLECTION;
  const ATLAS = window.RAIL_FLEET_ATLAS;
  const get = id => document.getElementById(id);

  const trainDialog = get('train-dialog');
  const runDialog = get('run-dialog');
  const importDialog = get('import-dialog');
  const trainForm = get('train-form');
  const runForm = get('run-form');
  for (const model of ATLAS.MODEL_TEMPLATES) {
    get('model-template').add(new Option(model.shortName + ' · ' + model.sku, model.id));
  }
  const fileInput = get('garage-file');
  const search = get('train-search');
  const filterCompany = get('filter-company');
  const filterMaker = get('filter-maker');
  const filterCategory = get('filter-category');
  const sortTrains = get('sort-trains');
  const resetFiltersBtn = get('reset-filters');
  const list = get('train-list');
  const status = get('garage-status');

  const openHistory = new Set();
  const clock = new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  });

  let data = store.envelope([]);
  let linkedTrades = [];
  let readVersion = 0;
  let editing = null;
  let pendingImport = null;
  let importRequest = 0;
  let chartMetric = 'cars';

  function message(text, error = false) {
    status.textContent = text;
    status.toggleAttribute('data-error', error);
  }

  function node(tag, text = '', className = '') {
    const el = document.createElement(tag);
    el.textContent = text;
    if (className) el.className = className;
    return el;
  }

  function button(text, onClick, className = '') {
    const el = node('button', text, className);
    el.type = 'button';
    el.addEventListener('click', onClick);
    return el;
  }

  function newId() {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    return Array.from(bytes, part => part.toString(16).padStart(2, '0')).join('');
  }

  function lookup(current, id) {
    const train = current.trains.find(item => item.id === id);
    if (!train) throw new Error('这列车已从车库移除。');
    return train;
  }

  function takeSnapshot(snapshot) {
    data = snapshot.garage;
    linkedTrades = snapshot.trades;
  }

  async function write(change, success) {
    readVersion++;
    const saved = await collection.update(current => change(current.garage));
    readVersion++;
    takeSnapshot(saved);
    render();
    if (success) message(success);
  }

  async function changeOrReport(change, success) {
    try { await write(change, success); }
    catch (error) { message(explain(error), true); }
  }

  function explain(error) {
    if (['QuotaExceededError', 'SecurityError'].includes(error.name)) return '浏览器无法保存本次修改。请检查存储设置或空间。';
    return error.message || '保存失败，请重试。';
  }

  function showForm(dialog, form, values) {
    form.reset();
    form.querySelector('.form-status').textContent = '';
    for (const [key, value] of Object.entries(values)) {
      const field = form.elements.namedItem(key);
      if (field) field.value = value ?? '';
    }
    dialog.showModal();
  }

  function editTrain(train) {
    editing = train ? { trainId: train.id } : null;
    get('train-form-title').textContent = train ? '编辑购车与编组记录' : '添加列车';
    const ov = train?.formation;
    const model = ATLAS.modelById(train?.modelId);
    const values = train ? {
      name: train.name,
      sku: train.sku,
      modelId: model?.id || '',
      customCars: ov?.cars ?? '',
      purchaseDate: train.purchaseDate,
      currency: train.currency,
      price: train.price === null ? '' : (train.price / 100).toFixed(2),
      note: train.note
    } : { currency: 'JPY' };
    showForm(trainDialog, trainForm, values);
  }

  function editRun(train, run) {
    editing = { trainId: train.id, runId: run?.id };
    get('run-form-title').textContent = run ? '编辑跑车记录' : '记录跑车';
    get('run-train-name').textContent = train.name;
    showForm(runDialog, runForm, {
      startedAt: store.localInput(run?.startedAt ?? new Date()),
      minutes: run?.minutes,
      note: run?.note ?? ''
    });
  }

  function dateTime(value) {
    if (!value) return node('span', '暂无记录');
    const el = node('time', clock.format(new Date(value)));
    el.dateTime = value;
    return el;
  }

  function metric(label, value) {
    const group = node('div');
    const description = node('dd');
    description.append(value);
    group.append(node('dt', label), description);
    return group;
  }

  function enrichedFleet() {
    const overrides = ATLAS.readMetaOverrides();
    return data.trains.map(t => ATLAS.enrichTrain(t, overrides));
  }

  function populateFilterOptions(items) {
    const keepComp = filterCompany.value;
    const keepMaker = filterMaker.value;
    const keepCat = filterCategory.value;

    const comps = new Map();
    const makers = new Map();
    const cats = new Map();
    for (const item of items) {
      comps.set(item.company.id, item.company.name);
      makers.set(item.manufacturer, item.manufacturer);
      cats.set(item.category, item.categoryInfo.label);
    }

    const fill = (select, map, placeholder) => {
      select.textContent = '';
      const def = document.createElement('option');
      def.value = '';
      def.textContent = placeholder;
      select.append(def);
      for (const [val, label] of map.entries()) {
        const opt = document.createElement('option');
        opt.value = val;
        opt.textContent = label;
        select.append(opt);
      }
    };

    fill(filterCompany, comps, '全部公司');
    fill(filterMaker, makers, '全部厂商');
    fill(filterCategory, cats, '全部车种');

    if ([...comps.keys()].includes(keepComp)) filterCompany.value = keepComp;
    if ([...makers.keys()].includes(keepMaker)) filterMaker.value = keepMaker;
    if ([...cats.keys()].includes(keepCat)) filterCategory.value = keepCat;
  }

  function selectCompanyFilter(companyId, items) {
    filterCompany.value = filterCompany.value === companyId ? '' : companyId;
    renderInventory(items);
    get('train-list').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function renderAnalytics(items) {
    const totals = store.summarize(data);
    const totalBoxes = items.reduce((s, i) => s + (i.boxes || 1), 0);
    const totalCars = items.reduce((s, i) => s + i.cars, 0);
    const combinedCount = items.filter(i => i.combinedBasic).length;
    const totalMinutes = items.reduce((s, i) => s + i.runs.reduce((r, x) => r + (x.minutes || 0), 0), 0);
    const totalProtoM = items.reduce((s, i) => s + (i.protoLengthM || i.cars * 20), 0);
    const totalScaleM = totalProtoM / 150;

    // Group by company
    const byComp = new Map();
    for (const item of items) {
      const listArr = byComp.get(item.companyId) || [];
      listArr.push(item);
      byComp.set(item.companyId, listArr);
    }

    const jrItems = items.filter(i => i.company.group === 'jr');
    const privateItems = items.filter(i => i.company.group !== 'jr');
    const jrOwnedDivs = ATLAS.JR_DIVISIONS.filter(id => (byComp.get(id) || []).length > 0);
    const privateOwnedComps = [...byComp.keys()].filter(id => ATLAS.COMPANIES[id]?.group !== 'jr');

    // Canonical 8 Japanese Regions
    const coveredRegions = new Set();
    for (const item of items) {
      for (const r of (item.regions || [])) coveredRegions.add(r);
    }
    const routesSet = new Set();
    items.forEach(i => (i.routeIds || []).forEach(r => routesSet.add(r)));

    const carCounts = items.map(i => i.cars);
    const avgCars = items.length ? (totalCars / items.length) : 0;
    const maxCars = carCounts.length ? Math.max(...carCounts) : 0;
    const minCars = carCounts.length ? Math.min(...carCounts) : 0;

    const spendByCurrency = new Map();
    for (const i of items) {
      if (i.price !== null && i.price > 0) {
        spendByCurrency.set(i.currency, (spendByCurrency.get(i.currency) || 0) + i.price);
      }
    }
    const spendText = spendByCurrency.size
      ? '已记：' + [...spendByCurrency.entries()].map(([cur, cents]) =>
          new Intl.NumberFormat('zh-CN', { style: 'currency', currency: cur, currencyDisplay: 'code', maximumFractionDigits: 0 }).format(cents / 100)
        ).join(' + ')
      : `累计 ${totalMinutes} 分钟`;

    // Populate 8 Executive KPI Tiles
    get('train-count').textContent = `${totals.trains} 组`;
    get('box-count').textContent = `共 ${totalBoxes} 个书盒`;
    get('car-count').textContent = `${totalCars} 节`;
    get('car-sub').textContent = combinedCount ? `已含 ${combinedCount} 组基本合盒` : '按书盒标示节数计';
    get('jr-coverage').textContent = `${jrOwnedDivs.length} / 6 社`;
    get('jr-cars-sub').textContent = `JR 合计 ${jrItems.length} 组 · ${jrItems.reduce((s, i) => s + i.cars, 0)} 节`;
    get('private-coverage').textContent = `${privateOwnedComps.length} 社`;
    get('private-cars-sub').textContent = `私铁合计 ${privateItems.length} 组 · ${privateItems.reduce((s, i) => s + i.cars, 0)} 节`;
    get('region-coverage').textContent = `${coveredRegions.size} / 8 地域`;
    get('route-sub').innerHTML = `<a href="map.html">映射 ${routesSet.size} 条日本线路 →</a>`;
    get('scale-length').textContent = `${totalScaleM.toFixed(2)} m`;
    get('proto-length').textContent = `实车等效 ${(totalProtoM / 1000).toFixed(2)} km`;
    get('avg-cars').textContent = `${avgCars.toFixed(1)} 両`;
    get('minmax-cars').textContent = `最长 ${maxCars} 両 · 最短 ${minCars} 両`;
    get('run-count').textContent = `${totals.runs} 次`;
    get('spend-summary').textContent = spendText;

    const unit = chartMetric === 'cars' ? '节' : '组';
    const valOf = item => chartMetric === 'cars' ? item.cars : 1;
    const totalVal = Math.max(1, items.reduce((s, i) => s + valOf(i), 0));

    // ---- Module 1: JR 6 Divisions + Private Railways ----
    const jrVal = jrItems.reduce((s, i) => s + valOf(i), 0);
    const privVal = privateItems.reduce((s, i) => s + valOf(i), 0);
    const jrPct = Math.round(jrVal / totalVal * 100);
    const privPct = 100 - jrPct;
    get('jr-vs-private-badge').textContent = `JR ${jrPct}% · 私铁 ${privPct}%`;
    get('jr-private-ratio').innerHTML = `
      <div class="ratio-head">
        <span style="color:#8ee67c">JR 旅客集团：${jrItems.length} 组 / ${jrItems.reduce((s, i) => s + i.cars, 0)} 节 (${jrPct}%)</span>
        <span style="color:#f47280">大手私铁：${privateItems.length} 组 / ${privateItems.reduce((s, i) => s + i.cars, 0)} 节 (${privPct}%)</span>
      </div>
      <div class="ratio-track">
        <div class="ratio-seg" style="width:${jrPct}%;background:linear-gradient(90deg,#22c962,#0082d1)"></div>
        <div class="ratio-seg" style="width:${privPct}%;background:linear-gradient(90deg,#d92638,#1f78d1)"></div>
      </div>
    `;

    // All 6 JR Passenger Companies
    const jrSixEl = get('jr-six-grid');
    jrSixEl.textContent = '';
    for (const divId of ATLAS.JR_DIVISIONS) {
      const comp = ATLAS.COMPANIES[divId];
      const divItems = byComp.get(divId) || [];
      const divCars = divItems.reduce((s, i) => s + i.cars, 0);
      const divVal = divItems.reduce((s, i) => s + valOf(i), 0);
      const share = Math.round(divVal / totalVal * 100);
      const card = document.createElement('div');
      card.className = 'jr-div-card ' + (divItems.length ? 'owned' : 'empty-div');
      card.style.setProperty('--div-color', comp.color);
      card.innerHTML = `
        <div class="jr-div-top">
          <span class="jr-div-name">${comp.name}</span>
          <span class="jr-div-status ${divItems.length ? 'has' : 'none'}">${divItems.length ? share + '%' : '待收录'}</span>
        </div>
        <div class="jr-div-fullname">${comp.fullName}</div>
        <div class="jr-div-num">${divCars}<small>节 · ${divItems.length} 组</small></div>
        ${divItems.length
          ? `<div class="jr-div-chips">${divItems.map(t => `<span class="jr-mini-chip" title="${t.shortName}">${t.series || t.shortName}</span>`).join('')}</div>`
          : `<a class="jr-div-link" href="nscale-models.html?region=${comp.catalogRegion}">查 ${comp.short} 品号 ↗</a>`
        }
      `;
      if (divItems.length) {
        card.title = `点击筛选 ${comp.name}`;
        card.addEventListener('click', () => selectCompanyFilter(divId, items));
      }
      jrSixEl.append(card);
    }

    // Private Railways
    const privEl = get('private-rail-grid');
    privEl.textContent = '';
    const privateShowcase = [...new Set([...privateOwnedComps, 'hankyu', 'keihan', 'nankai', 'odakyu'])];
    for (const cid of privateShowcase) {
      const comp = ATLAS.COMPANIES[cid];
      if (!comp) continue;
      const pItems = byComp.get(cid) || [];
      const pCars = pItems.reduce((s, i) => s + i.cars, 0);
      const pVal = pItems.reduce((s, i) => s + valOf(i), 0);
      const share = Math.round(pVal / totalVal * 100);
      const card = document.createElement('div');
      card.className = 'jr-div-card ' + (pItems.length ? 'owned' : 'empty-div');
      card.style.setProperty('--div-color', comp.color);
      card.innerHTML = `
        <div class="jr-div-top">
          <span class="jr-div-name">${comp.name}</span>
          <span class="jr-div-status ${pItems.length ? 'has' : 'none'}">${pItems.length ? share + '%' : '待收录'}</span>
        </div>
        <div class="jr-div-fullname">${comp.region}</div>
        <div class="jr-div-num">${pCars}<small>节 · ${pItems.length} 组</small></div>
        ${pItems.length
          ? `<div class="jr-div-chips">${pItems.map(t => `<span class="jr-mini-chip">${t.series || t.shortName}</span>`).join('')}</div>`
          : `<a class="jr-div-link" href="nscale-models.html?q=${encodeURIComponent(comp.short)}">浏览 ${comp.short} 车型 ↗</a>`
        }
      `;
      if (pItems.length) {
        card.addEventListener('click', () => selectCompanyFilter(cid, items));
      }
      privEl.append(card);
    }

    // ---- Module 2: Japan 8 Geographical Regions ----
    const regionsEl = get('japan-regions-grid');
    regionsEl.textContent = '';
    const missingRegions = [];
    for (const reg of ATLAS.JAPAN_REGIONS) {
      const rItems = items.filter(i => (i.regions || []).includes(reg.id));
      const rCars = rItems.reduce((s, i) => s + i.cars, 0);
      if (!rItems.length) missingRegions.push(reg.label);
      const tile = document.createElement('a');
      tile.href = 'map.html';
      tile.className = 'region-tile ' + (rItems.length ? 'covered' : 'missing');
      tile.innerHTML = `
        <div class="region-tile-head">
          <span class="region-tile-name">${reg.label}</span>
          <span class="jr-div-status ${rItems.length ? 'has' : 'none'}">${rItems.length ? '已制霸' : '空缺'}</span>
        </div>
        <span class="region-tile-en">${reg.en}</span>
        <div class="region-tile-stat">${rItems.length} 组 · ${rCars} 节</div>
        <span class="region-tile-sub">${rItems.length ? rItems.slice(0, 2).map(x => x.series || x.shortName).join(' / ') : '尚未收录该区线路'}</span>
      `;
      regionsEl.append(tile);
    }
    get('regions-badge').textContent = missingRegions.length
      ? `已覆盖 ${coveredRegions.size}/8 地域（待解锁：${missingRegions.join('、')}）`
      : '日本 8 大地域全部制霸！';

    // ---- Module 3: Manufacturer Donut + Grade & Completeness ----
    const makerMap = new Map();
    for (const item of items) {
      const mk = item.manufacturer || '其他';
      const color = ATLAS.MAKERS[mk]?.color || '#8c9fb8';
      const prev = makerMap.get(mk) || { id: mk, name: mk, color, sets: 0, cars: 0 };
      prev.sets += 1;
      prev.cars += item.cars;
      makerMap.set(mk, prev);
    }
    const makerList = [...makerMap.values()].sort((a, b) => (chartMetric === 'cars' ? b.cars - a.cars : b.sets - a.sets));
    const r = 52, circ = 2 * Math.PI * r;
    let offset = 0;
    const arcs = makerList.map(m => {
      const v = chartMetric === 'cars' ? m.cars : m.sets;
      const seg = (v / totalVal) * circ;
      const arc = `<circle cx="71" cy="71" r="${r}" fill="none" stroke="${m.color}" stroke-width="17" stroke-dasharray="${seg.toFixed(2)} ${(circ - seg).toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}" transform="rotate(-90 71 71)"/>`;
      offset += seg;
      return arc;
    }).join('');

    get('maker-chart').innerHTML = `
      <svg class="donut-svg" viewBox="0 0 142 142" role="img" aria-label="模型厂商占比环形图">
        <circle cx="71" cy="71" r="${r}" fill="none" stroke="rgba(255,255,255,0.06)" stroke-width="17"/>
        ${arcs}
        <text x="71" y="67" text-anchor="middle" fill="#f6f9fd" font-size="22" font-weight="700" font-family="DIN Alternate, Bahnschrift, Arial, sans-serif">${chartMetric === 'cars' ? totalCars : items.length}</text>
        <text x="71" y="84" text-anchor="middle" fill="#8ea4bc" font-size="10.5">${chartMetric === 'cars' ? '总车厢节数' : '总模型编组'}</text>
      </svg>
      <div class="donut-legend" id="maker-legend-list"></div>
    `;
    const makerLegend = get('maker-legend-list');
    for (const m of makerList) {
      const v = chartMetric === 'cars' ? m.cars : m.sets;
      const pct = Math.round((v / totalVal) * 100);
      const itemEl = document.createElement('div');
      itemEl.className = 'donut-item';
      itemEl.innerHTML = `
        <span class="donut-item-left"><span class="bar-dot" style="background:${m.color}"></span>${m.name}</span>
        <span class="donut-item-right"><strong>${v}${unit} (${pct}%)</strong>${m.sets}组 · ${m.cars}节</span>
      `;
      itemEl.addEventListener('click', () => {
        filterMaker.value = filterMaker.value === m.id ? '' : m.id;
        renderInventory(items);
      });
      makerLegend.append(itemEl);
    }

    const specialSets = items.filter(i => i.grade === 'special');
    const fullSets = items.filter(i => i.completeness === 'full');
    const basicSets = items.filter(i => i.completeness === 'basic');
    const addonSets = items.filter(i => i.completeness === 'addon');
    get('grade-completeness').innerHTML = `
      <div class="mini-stat"><span>特別企画 / HG 高规格</span><strong>${specialSets.length} 组</strong><small>共 ${specialSets.reduce((s, i) => s + i.cars, 0)} 节旗舰</small></div>
      <div class="mini-stat"><span>完整独立编组</span><strong>${fullSets.length} 组</strong><small>开箱即整编</small></div>
      <div class="mini-stat"><span>基本 / 增结套装</span><strong>${basicSets.length} + ${addonSets.length} 组</strong><small>${basicSets.length} 基本 · ${addonSets.length} 增结</small></div>
    `;

    // ---- Module 4: Category & Formation Length Histogram ----
    const catMap = new Map();
    for (const item of items) {
      const prev = catMap.get(item.category) || { id: item.category, label: item.categoryInfo.label, color: item.categoryInfo.color, sets: 0, cars: 0 };
      prev.sets += 1;
      prev.cars += item.cars;
      catMap.set(item.category, prev);
    }
    const catList = [...catMap.values()].sort((a, b) => (chartMetric === 'cars' ? b.cars - a.cars : b.sets - a.sets));
    const catMax = Math.max(1, ...catList.map(c => chartMetric === 'cars' ? c.cars : c.sets));
    const catChart = get('category-chart');
    catChart.textContent = '';
    for (const c of catList) {
      const v = chartMetric === 'cars' ? c.cars : c.sets;
      const pct = Math.round(v / totalVal * 100);
      const row = document.createElement('div');
      row.className = 'bar-row';
      row.innerHTML = `
        <div class="bar-meta">
          <span class="bar-label"><span class="bar-dot" style="background:${c.color}"></span>${c.label}</span>
          <span class="bar-val">${c.cars} 节 · ${c.sets} 组 (${pct}%)</span>
        </div>
        <div class="bar-track"><div class="bar-fill" style="width:${(v / catMax * 100).toFixed(1)}%;background:${c.color}"></div></div>
      `;
      row.addEventListener('click', () => {
        filterCategory.value = filterCategory.value === c.id ? '' : c.id;
        renderInventory(items);
      });
      catChart.append(row);
    }

    const buckets = [
      { label: '3–4両 短编', test: n => n <= 4 },
      { label: '5–6両 中编', test: n => n >= 5 && n <= 6 },
      { label: '7–8両 长编', test: n => n >= 7 && n <= 8 },
      { label: '9–10+両 旗舰', test: n => n >= 9 }
    ];
    get('length-histogram').innerHTML = buckets.map(b => {
      const matched = items.filter(i => b.test(i.cars));
      return `<div class="hist-col"><strong>${matched.length} 组</strong><span>${b.label}</span><small>${matched.reduce((s, i) => s + i.cars, 0)} 节</small></div>`;
    }).join('');

    // ---- Module 5: Propulsion × Gauge × Prototype Service Status ----
    const renderSegBlock = (title, groups) => {
      const sum = Math.max(1, groups.reduce((s, g) => s + g.val, 0));
      return `
        <div>
          <div class="tech-block-title"><span>${title}</span><span>${chartMetric === 'cars' ? totalCars + ' 节' : items.length + ' 组'}</span></div>
          <div class="tech-seg-bar">
            ${groups.filter(g => g.val > 0).map(g => `<div class="ratio-seg" style="width:${(g.val / sum * 100).toFixed(1)}%;background:${g.color}" title="${g.label}: ${g.val}${unit}"></div>`).join('')}
          </div>
          <div class="tech-legend">
            ${groups.map(g => `<span class="tech-legend-item"><span class="bar-dot" style="background:${g.color}"></span>${g.label} <strong>${g.sets}组/${g.cars}节</strong></span>`).join('')}
          </div>
        </div>
      `;
    };

    const propGroups = Object.values(ATLAS.PROPULSIONS).map(p => {
      const listP = items.filter(i => (i.propulsion || 'dc') === p.id);
      return { label: p.short, color: p.color, sets: listP.length, cars: listP.reduce((s, i) => s + i.cars, 0), val: listP.reduce((s, i) => s + valOf(i), 0) };
    });
    const gaugeGroups = Object.values(ATLAS.GAUGES).map(g => {
      const listG = items.filter(i => (i.gauge || '1067') === g.id);
      return { label: g.short, color: g.color, sets: listG.length, cars: listG.reduce((s, i) => s + i.cars, 0), val: listG.reduce((s, i) => s + valOf(i), 0) };
    });
    const activeList = items.filter(i => i.serviceStatus !== 'retired');
    const retiredList = items.filter(i => i.serviceStatus === 'retired');
    const statusGroups = [
      { label: '现役主力', color: '#58c964', sets: activeList.length, cars: activeList.reduce((s, i) => s + i.cars, 0), val: activeList.reduce((s, i) => s + valOf(i), 0) },
      { label: '已退役经典名车', color: '#b48bf2', sets: retiredList.length, cars: retiredList.reduce((s, i) => s + i.cars, 0), val: retiredList.reduce((s, i) => s + valOf(i), 0) }
    ];
    get('tech-specs-stats').innerHTML =
      renderSegBlock('牵引与电气制式', propGroups) +
      renderSegBlock('实车轨距体系', gaugeGroups) +
      renderSegBlock('实车服役状态（789 / 381×2 / 251 已退役）', statusGroups);

    // ---- Module 6: Amenities & Theme Collection Trackers ----
    const amenityDefs = [
      { id: 'panorama', label: '展望 / パノラマ' },
      { id: 'green', label: '绿色车厢' },
      { id: 'premium', label: 'Premium 旗舰' },
      { id: 'dining', label: '餐车 / 咖啡酒廊' },
      { id: 'doubledeck', label: '双层车厢' },
      { id: 'tilting', label: '自然摆式机构' },
      { id: 'lc-seat', label: 'L/C 可变座椅' },
      { id: 'sleeper', label: '豪华寝台周游' }
    ];
    get('amenities-grid').innerHTML = amenityDefs.map(a => {
      const cnt = items.filter(i => (i.amenities || []).includes(a.id)).length;
      return `<div class="amenity-chip"><strong>${cnt} 组</strong><span>${a.label}</span></div>`;
    }).join('');

    const hasSkuOrSeries = re => items.some(i => re.test([i.sku, i.series, i.name].join(' ')));
    const odorikoSlots = [
      { label: '251系 超级景观踊り子', ok: hasSkuOrSeries(/98688|251系/) },
      { label: 'E261系 蓝宝石踊り子', ok: hasSkuOrSeries(/10-1644|E261/) },
      { label: '185系 踊り子 (98566)', ok: hasSkuOrSeries(/98566|185系/) },
      { label: 'E257系 踊り子', ok: hasSkuOrSeries(/E257/) }
    ];
    const kintetsuSlots = [
      { label: '80000系 ひのとり', ok: hasSkuOrSeries(/98695|80000/) },
      { label: '50000系 しまかぜ', ok: hasSkuOrSeries(/98462|98461|50000/) },
      { label: '8A系 京都・奈良', ok: hasSkuOrSeries(/6110|8A系/) },
      { label: '1A系 大阪线', ok: hasSkuOrSeries(/6132|1A系/) }
    ];
    const renderTracker = (title, slots) => {
      const done = slots.filter(s => s.ok).length;
      return `
        <div class="tracker-card">
          <div class="tracker-head"><span>${title}</span><span>${done} / ${slots.length}</span></div>
          <div class="tracker-items">
            ${slots.map(s => `<span class="tracker-pill ${s.ok ? 'done' : ''}">${s.ok ? '✔ ' : '○ '}${s.label}</span>`).join('')}
          </div>
        </div>
      `;
    };
    get('collection-trackers').innerHTML =
      renderTracker('伊豆「踊り子」四代专题收藏', odorikoSlots) +
      renderTracker('近铁旗舰特急 & 新世代通勤矩阵', kintetsuSlots);

    // ---- Module 7: Desktop R315 / R282 Compatibility + Addon Basic Box Toggles ----
    const okList = items.filter(i => i.curveRating === 'r282-ok');
    const cautionList = items.filter(i => i.curveRating === 'r282-caution');
    const outerList = items.filter(i => i.curveRating === 'r315-recommended');
    get('layout-compat').innerHTML = `
      <div class="compat-tile ok"><strong>${okList.length} 组</strong><span>R315 外圈 &amp; R282 内圈双圈畅行</span></div>
      <div class="compat-tile caution"><strong>${cautionList.length} 组</strong><span>R282 内圈请留意先头防坠幌 / 重联</span></div>
      <div class="compat-tile outer"><strong>${outerList.length} 组</strong><span>推荐跑外圈 R315（500系 / SPACIA X）</span></div>
    `;

    const addonItems = items.filter(i => i.combinedAddonOption);
    const addonBox = get('addon-toggles');
    addonBox.textContent = '';
    if (addonItems.length) {
      addonBox.append(node('div', '增结书盒「是否已合盒基本组」快捷核对（勾选即时联动全部统计）：', 'addon-box-title'));
      const wrap = node('div', '', 'addon-list');
      for (const item of addonItems) {
        const opt = item.combinedAddonOption;
        const lbl = document.createElement('label');
        lbl.className = 'addon-toggle';
        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.checked = item.combinedBasic;
        cb.addEventListener('change', async () => {
          const combinedBasic = cb.checked;
          cb.disabled = true;
          try {
            await write(current => {
              lookup(current, item.id).formation = { combinedBasic, cars: null };
            }, combinedBasic
              ? `已标记 ${item.sku} 含基本组 ${opt.basicSku}，编组更新为 ${opt.totalCars} 节。`
              : `已还原 ${item.sku} 为盒面标示 ${item.baseCars} 节。`);
          } catch (error) {
            cb.checked = !combinedBasic;
            message(explain(error), true);
          } finally { cb.disabled = false; }
        });
        const text = node('span', `${item.shortName}（${opt.label}）`);
        const code = node('code', item.combinedBasic ? `${opt.totalCars}両` : `${item.baseCars}両`);
        lbl.append(cb, text, code);
        wrap.append(lbl);
      }
      addonBox.append(wrap);
    }

    // ---- Module 8: Full Operator Summary Table (all JR 6 + owned private) ----
    const tableOrder = [...ATLAS.JR_DIVISIONS, ...privateOwnedComps];
    const tbody = get('company-table-body');
    tbody.textContent = '';
    for (const cid of tableOrder) {
      const comp = ATLAS.COMPANIES[cid];
      if (!comp) continue;
      const cItems = byComp.get(cid) || [];
      const cBoxes = cItems.reduce((s, i) => s + (i.boxes || 1), 0);
      const cCars = cItems.reduce((s, i) => s + i.cars, 0);
      const cScale = cItems.reduce((s, i) => s + (i.scaleLengthM || 0), 0);
      const share = totalCars ? Math.round(cCars / totalCars * 100) : 0;
      const tr = document.createElement('tr');
      if (!cItems.length) tr.className = 'zero-row';
      tr.innerHTML = `
        <td><span class="bar-dot" style="display:inline-block;margin-right:6px;background:${comp.color}"></span>${comp.name}</td>
        <td>${comp.group === 'jr' ? 'JR分社' : '大手私铁'}</td>
        <td class="num">${cItems.length}</td>
        <td class="num">${cBoxes}</td>
        <td class="num">${cCars}</td>
        <td class="num">${share}%</td>
        <td class="num">${cScale.toFixed(2)} m</td>
      `;
      tbody.append(tr);
    }
    const totalTr = document.createElement('tr');
    totalTr.className = 'total-row';
    totalTr.innerHTML = `
      <td>全部合计</td><td>${jrOwnedDivs.length}JR + ${privateOwnedComps.length}私铁</td>
      <td class="num">${items.length}</td>
      <td class="num">${totalBoxes}</td>
      <td class="num">${totalCars}</td>
      <td class="num">100%</td>
      <td class="num">${totalScaleM.toFixed(2)} m</td>
    `;
    tbody.append(totalTr);

    // ---- Module 9: Formation Livery Wall ----
    const wall = get('formation-wall');
    wall.textContent = '';
    const byName = [...items].sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'));
    for (const item of byName) {
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'wall-row';
      row.style.setProperty('--comp-color', item.company.color);
      const head = node('div', '', 'wall-row-head');
      head.append(node('span', item.shortName, 'wall-name'),
        node('span', `${item.company.short} · ${item.sku || item.manufacturer} · ${item.cars}両`, 'wall-meta'));
      row.append(head);
      row.insertAdjacentHTML('beforeend', ATLAS.formationSvg(item, { height: 24 }));
      row.addEventListener('click', () => {
        const card = get('train-' + item.id);
        if (card) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
      wall.append(row);
    }
  }

  function historyRow(train, run) {
    const row = node('li', '', 'run-row');
    const detail = node('div');
    detail.append(dateTime(run.startedAt));
    if (run.minutes !== null) detail.append(document.createTextNode(' · ' + run.minutes + ' 分钟'));
    if (run.note) detail.append(node('p', run.note, 'run-note'));
    const actions = node('div', '', 'actions');
    actions.append(
      button('编辑', () => editRun(train, run)),
      button('删除', () => {
        if (!confirm('删除这次跑车记录？')) return;
        changeOrReport(current => {
          const target = lookup(current, train.id);
          target.runs = target.runs.filter(item => item.id !== run.id);
        }, '已删除跑车记录。');
      }, 'danger')
    );
    row.append(detail, actions);
    return row;
  }

  function trainCard(item) {
    const train = item.train;
    const card = node('article', '', 'train-card');
    card.id = 'train-' + train.id;
    card.style.setProperty('--comp-color', item.company.color);

    const badges = node('div', '', 'card-badges');
    badges.append(node('span', item.company.name, 'badge badge-company'));
    badges.append(node('span', `${item.manufacturer}${train.sku ? ' ' + train.sku : ''}`, 'badge badge-sku'));
    badges.append(node('span', `${item.cars} 両`, 'badge badge-cars'));
    badges.append(node('span', item.gauge === '1435' ? '1435mm 标准轨' : '1067mm 窄轨', 'badge badge-shelf'));
    const curveBadge = node('span', item.curveRating === 'r315-recommended' ? '推荐 R315 外圈' : item.curveRating === 'r282-caution' ? 'R282 留意幌/钩' : 'R315 / R282 畅行',
      'badge badge-curve' + (item.curveRating === 'r315-recommended' ? ' r315' : ''));
    badges.append(curveBadge);
    const trade = linkedTrades.find(x => x.garageId === train.id);
    if (trade) badges.append(node('span', collection.statuses[trade.status], 'badge badge-sku'));

    const head = node('div', '', 'train-head');
    const titleBox = node('div');
    titleBox.append(node('h2', train.name));
    titleBox.append(node('div', `${item.categoryInfo.label} · ${item.regionLabel} · ${item.realFormation}`, 'train-subline'));
    head.append(titleBox);

    const formation = node('div', '', 'card-formation');
    formation.innerHTML = ATLAS.formationSvg(item, { height: 26 });

    const routeText = item.routes.length
      ? item.routes.map(r => `${r.name}（${r.corridor}）`).join('；')
      : '日本铁道模型在库车辆';
    const routeStrip = node('div', routeText, 'card-route-strip');

    const metadata = node('dl', '', 'train-meta');
    const price = train.price === null ? '未填写' :
      new Intl.NumberFormat('zh-CN', { style: 'currency', currency: train.currency, currencyDisplay: 'code', minimumFractionDigits: 2 }).format(train.price / 100);
    metadata.append(
      metric('购买日期', train.purchaseDate || '未填写'),
      metric('购买价格', price),
      metric('最近跑车', dateTime(store.latest(train.runs))),
      metric('累计跑车', train.runs.length + ' 次')
    );

    const actions = node('div', '', 'actions');
    actions.append(button('记录跑车', () => editRun(train), 'primary'));
    const dispatchLink = node('a', '派上 1 站台', 'action-link dispatch');
    dispatchLink.href = ATLAS.dispatchUrl(item, 1);
    const mapLink = node('a', '地图定位', 'action-link');
    mapLink.href = 'map.html#train=' + encodeURIComponent(train.id);
    const ledgerLink = node('a', '买卖记录', 'action-link');
    ledgerLink.href = 'trades.html?train=' + encodeURIComponent(train.id);
    if (item.boardPresetId) actions.append(dispatchLink);
    if (item.routes.length) actions.append(mapLink);
    else routeStrip.textContent = '尚未关联线路，可在「编辑」中选择派车原型。';
    actions.append(button('编辑', () => editTrain(train)), ledgerLink);

    card.append(badges, head, formation, routeStrip, metadata);
    if (train.note) card.append(node('p', train.note, 'train-note'));
    card.append(actions);

    const history = node('details', '', 'history');
    history.open = openHistory.has(train.id);
    history.addEventListener('toggle', () => {
      if (history.open) openHistory.add(train.id);
      else openHistory.delete(train.id);
    });
    history.append(node('summary', `跑车历史 · ${train.runs.length} 条 ｜ 沙盘建议：${item.layoutNote}`));
    if (train.runs.length) {
      const entries = node('ol');
      const sorted = [...train.runs].sort((a, b) => b.startedAt.localeCompare(a.startedAt));
      entries.append(...sorted.map(run => historyRow(train, run)));
      history.append(entries);
    } else {
      history.append(node('p', '还没有跑车记录，点击「记录跑车」开始累计。', 'train-note'));
    }
    history.append(button('从车库移除', () => {
      if (!confirm('从车库移除「' + train.name + '」及其全部跑车记录？')) return;
      changeOrReport(current => {
        current.trains = current.trains.filter(x => x.id !== train.id);
      }, '已移除列车。');
    }, 'danger'));
    card.append(history);

    return card;
  }

  function renderInventory(items) {
    get('search-field').hidden = !items.length;
    if (!items.length) search.value = '';

    const matchText = value => value.trim().normalize('NFKC').toLowerCase();
    const query = matchText(search.value);
    const compVal = filterCompany.value;
    const makerVal = filterMaker.value;
    const catVal = filterCategory.value;

    const hasFilters = Boolean(query || compVal || makerVal || catVal);
    resetFiltersBtn.hidden = !hasFilters;

    let matches = items.filter(item => {
      if (compVal && item.companyId !== compVal) return false;
      if (makerVal && item.manufacturer !== makerVal) return false;
      if (catVal && item.category !== catVal) return false;
      if (query) {
        const hay = matchText([
          item.name, item.sku, item.note, item.company.name,
          item.manufacturer, item.regionLabel,
          ...item.routes.map(r => r.name + ' ' + r.corridor)
        ].join(' '));
        if (!hay.includes(query)) return false;
      }
      return true;
    });

    const sortBy = sortTrains.value;
    matches = [...matches].sort((a, b) => {
      if (sortBy === 'cars-desc') return (b.cars - a.cars) || a.name.localeCompare(b.name, 'zh-CN');
      if (sortBy === 'company') return (a.company.jrOrder - b.company.jrOrder) || (b.cars - a.cars);
      if (sortBy === 'runs-desc') return (b.runs.length - a.runs.length) || a.name.localeCompare(b.name, 'zh-CN');
      if (sortBy === 'date-desc') return (b.purchaseDate || '').localeCompare(a.purchaseDate || '') || a.name.localeCompare(b.name, 'zh-CN');
      return a.name.localeCompare(b.name, 'zh-CN');
    });

    const matchedCars = matches.reduce((s, i) => s + i.cars, 0);
    get('inventory-count').textContent = hasFilters
      ? `筛选命中 ${matches.length} / ${items.length} 组 · 共 ${matchedCars} 节`
      : `全部在库 ${items.length} 组 · 共 ${matchedCars} 节`;

    if (matches.length) list.replaceChildren(...matches.map(trainCard));
    else list.replaceChildren(node('p', items.length ? '没有符合筛选条件的列车。' : '车库还是空的，点击右上角「添加列车」。', 'empty'));
  }

  function render() {
    const items = enrichedFleet();
    populateFilterOptions(items);
    renderAnalytics(items);
    renderInventory(items);
  }

  function submit(form, dialog, action) {
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const btn = form.querySelector('[type=submit]');
      if (btn.disabled) return;
      btn.disabled = true;
      try {
        await action(new FormData(form));
        dialog.close();
      } catch (error) {
        form.querySelector('.form-status').textContent = explain(error);
      } finally { btn.disabled = false; }
    });
  }

  submit(trainForm, trainDialog, fields => {
    const name = fields.get('name').trim();
    if (!name) throw new Error('请输入车名。');
    const price = fields.get('price');
    const customCarsRaw = String(fields.get('customCars') || '').trim();
    const values = {
      name,
      sku: fields.get('sku').trim(),
      modelId: fields.get('modelId'),
      purchaseDate: fields.get('purchaseDate'),
      price: price === '' ? null : Math.round(Number(price) * 100),
      currency: fields.get('currency'),
      note: fields.get('note').trim()
    };
    const trainId = editing?.trainId;
    const id = trainId || newId();
    const cars = customCarsRaw === '' ? null : Number(customCarsRaw);
    return write(current => {
      const train = trainId ? lookup(current, id) : { id, runs: [] };
      Object.assign(train, values);
      train.formation = { cars, combinedBasic: Boolean(train.formation?.combinedBasic) };
      if (!trainId) current.trains.unshift(train);
    }, '已保存购车与编组记录。');
  });

  submit(runForm, runDialog, fields => {
    const { trainId, runId } = editing;
    const minutes = fields.get('minutes');
    const values = {
      startedAt: store.parseRunTime(fields.get('startedAt')),
      minutes: minutes === '' ? null : Number(minutes),
      note: fields.get('note').trim()
    };
    openHistory.add(trainId);
    return write(current => {
      const train = lookup(current, trainId);
      if (!runId) train.runs.push({ id: newId(), ...values });
      else {
        const run = train.runs.find(item => item.id === runId);
        if (!run) throw new Error('这条跑车记录已被删除。');
        Object.assign(run, values);
      }
    }, '已保存跑车记录。');
  });

  document.querySelectorAll('.metric-toggle button').forEach(btn => {
    btn.addEventListener('click', () => {
      chartMetric = btn.dataset.metric === 'sets' ? 'sets' : 'cars';
      document.querySelectorAll('.metric-toggle button').forEach(b => b.classList.toggle('active', b === btn));
      renderAnalytics(enrichedFleet());
    });
  });

  get('export-garage').addEventListener('click', async () => {
    try {
      const saved = (await collection.load()).data.garage;
      collection.download(saved, 'model-station-garage');
      message('车库备份已生成。');
    } catch (error) { message(explain(error), true); }
  });

  get('import-garage').addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files[0];
    fileInput.value = '';
    if (!file) return;
    const request = ++importRequest;
    try {
      if (file.size > store.maxBytes) throw new Error('请选择 4 MB 以内的车库备份。');
      const incoming = store.parse(await file.text());
      if (request !== importRequest) return;
      pendingImport = incoming;
      const totals = store.summarize(incoming);
      get('import-summary').textContent = '备份包含 ' + totals.trains + ' 列车和 ' + totals.runs + ' 条跑车记录。';
      importDialog.querySelector('.form-status').textContent = '';
      importDialog.showModal();
    } catch (error) {
      if (request === importRequest) message(explain(error), true);
    }
  });

  submit(get('import-form'), importDialog, () => {
    const incoming = pendingImport;
    return write(current => store.merge(current, incoming), '车库备份已合并。');
  });

  importDialog.addEventListener('close', () => { pendingImport = null; });
  document.querySelectorAll('[data-cancel]').forEach(el => el.addEventListener('click', () => el.closest('dialog').close()));
  get('add-train').addEventListener('click', () => editTrain());
  search.addEventListener('input', () => renderInventory(enrichedFleet()));
  filterCompany.addEventListener('change', () => renderInventory(enrichedFleet()));
  filterMaker.addEventListener('change', () => renderInventory(enrichedFleet()));
  filterCategory.addEventListener('change', () => renderInventory(enrichedFleet()));
  sortTrains.addEventListener('change', () => renderInventory(enrichedFleet()));
  resetFiltersBtn.addEventListener('click', () => {
    search.value = '';
    filterCompany.value = '';
    filterMaker.value = '';
    filterCategory.value = '';
    renderInventory(enrichedFleet());
  });

  get('garage-storage').textContent = collection.local
    ? '车库已连接本机 SQLite 数据库（http://127.0.0.1:8790）。支持 JSON 备份导出。'
    : '车库保存在当前浏览器本地存储。切换到本机版时，请先导出备份再导入。';

  async function refresh() {
    const ticket = ++readVersion;
    try {
      const loaded = await collection.load();
      const saved = loaded.data;
      if (ticket !== readVersion) return;
      takeSnapshot(saved);
      render();
      const id = location.hash.slice(1);
      if (id) get(id)?.scrollIntoView({ block: 'center' });
    } catch (error) {
      if (ticket === readVersion) message('暂时无法读取车库。' + explain(error), true);
    }
  }

  window.addEventListener('storage', event => {
    if (event.key === store.key || event.key === collection.key || event.key === ATLAS.META_KEY || event.key === null) refresh();
  });
  window.addEventListener('focus', refresh);
  window.addEventListener('pageshow', event => { if (event.persisted) refresh(); });
  refresh();
})();
