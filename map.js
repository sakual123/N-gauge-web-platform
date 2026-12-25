(() => {
  'use strict';

  const GEO = window.JAPAN_GEO;
  const ATLAS = window.RAIL_FLEET_ATLAS;
  const COLLECTION = window.RAIL_COLLECTION;
  const SVG_NS = 'http://www.w3.org/2000/svg';

  const svg = document.getElementById('japan-map');
  const viewport = document.getElementById('map-viewport');
  const tooltip = document.getElementById('map-tooltip');
  const companyFiltersEl = document.getElementById('company-filters');
  const categoryFiltersEl = document.getElementById('category-filters');
  const summaryEl = document.getElementById('sidebar-summary');
  const dossierEl = document.getElementById('dossier-panel');
  const rosterEl = document.getElementById('roster-list');
  const rosterCountEl = document.getElementById('roster-count');

  const search = document.getElementById('route-search');
  const examples = document.getElementById('show-examples');
  let scopeChosen = false;
  const sidebar = document.querySelector('.atlas-sidebar');
  const scaleValue = document.getElementById('scale-value');
  const regions = Object.values(ATLAS.ROUTES);
  const lineIndex = document.getElementById('line-index');
  let allItems = [];
  let activeCompany = 'all';
  let activeCategory = 'all';
  let selectedTrainId = null;
  let selectedStation = '';
  let activeRegion = 'all';
  let view = { x: 0, y: 0, w: 1000, h: 1100 };
  let animFrame = 0;
  let nodes = [];
  let loadError = '';

  function svgEl(tag, attrs = {}) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
    return el;
  }

  function fitView(routes) {
    const width = Math.max(1, svg.clientWidth), height = Math.max(1, svg.clientHeight);
    const points = routes.flatMap(r => [r.points, ...(r.branches || [])].flat())
      .map(([lon, lat]) => GEO.project(lon, lat));
    if (!points.length) points.push([38, 40], [970, 1048]);
    const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
    const w = Math.max(...xs) - Math.min(...xs);
    const h = Math.max(...ys) - Math.min(...ys);
    const pad = routes.length ? 64 : 18;
    const scale = Math.max(w / Math.max(1, width - 2 * pad), h / Math.max(1, height - pad - 75), 45 / Math.max(1, width));
    return {
      x: (Math.min(...xs) + Math.max(...xs) - width * scale) / 2,
      y: (Math.min(...ys) + Math.max(...ys) - (height + 75 - pad) * scale) / 2,
      w: width * scale, h: height * scale
    };
  }

  function applyViewBox() {
    svg.setAttribute('viewBox', [view.x, view.y, view.w, view.h].join(' '));
    const unit = view.w / svg.clientWidth;
    // Local Mercator scale at the current centre latitude.
    const latitude = Math.atan(Math.sinh(GEO.META.yMax - (view.y + view.h/2 - GEO.META.oy) / GEO.META.scale));
    const kmPerPixel = unit * 6371 * Math.cos(latitude) / GEO.META.scale;
    const distance = [500,200,100,50,20,10,5,2,1].find(k => k / kmPerPixel <= 105) || 1;
    scaleValue.textContent = distance + ' km';
    scaleValue.parentElement.style.width = distance / kmPerPixel + 'px';
    svg.querySelector('.layer-grid').style.visibility = unit < 1 ? 'hidden' : '';
    svg.querySelectorAll('.sea-label').forEach(label => label.style.fontSize = (unit * 12) + 'px');
    layoutLabels(unit);
  }

  function stopAnimation() {
    cancelAnimationFrame(animFrame);
    animFrame = 0;
  }

  function animateViewTo(target) {
    stopAnimation();
    const start = { ...view };
    const t0 = performance.now();
    const instant = matchMedia('(prefers-reduced-motion: reduce)').matches;
    function step(now) {
      const p = instant ? 1 : Math.min(1, (now - t0) / 320);
      const ease = 1 - (1 - p) ** 3;
      for (const key of ['x','y','w','h']) view[key] = start[key] + (target[key] - start[key]) * ease;
      applyViewBox();
      if (p < 1) animFrame = requestAnimationFrame(step);
    }
    animFrame = requestAnimationFrame(step);
  }

  // Lay out in screen pixels so a station name stays legible at any zoom.
  function layoutLabels(unit) {
    const width = Math.max(1, svg.clientWidth), height = Math.max(1, svg.clientHeight);
    const occupied = [];
    const marks = [];
    for (const node of nodes) {
      const x = (node.x - view.x) / unit, y = (node.y - view.y) / unit;
      node.group.setAttribute('transform', 'translate(' + node.x + ' ' + node.y + ') scale(' + unit + ')');
      node.label.style.display = 'none';
      node.group.style.display = 'none';
      if (x < -5 || y < -5 || x > width + 5 || y > height + 5) continue;
      if (unit > 1 && !node.active && node.priority < 25 && activeRegion === 'all') continue;
      if (marks.some(m => Math.hypot(m.x - x, m.y - y) < (unit > 1 ? 14 : 8))) continue;
      node.group.style.display = '';
      marks.push({ x, y, node });
      occupied.push([x-5,y-5,x+5,y+5]);
    }
    for (const { x, y, node } of marks) {
      if (node.dim || (!node.major && !node.active && unit > .72)) continue;
      const w = node.width, h = node.size + 4;
      const options = [[9,0],[-9-w,0],[-w/2,-15],[-w/2,15],[8,-15],[-8-w,15],[8,15],[-8-w,-15]];
      for (const [dx,dy] of options) {
        const l = x+dx-2, t = y+dy-h/2, r = l+w+4, b = t+h;
        const overlapsControls = (r > width-65 && b > height-152) || (b > height-52 && (r > width-200 || l < 155));
        if (l < 4 || r > width-4 || t < 61 || b > height-8 || overlapsControls) continue;
        if (occupied.some(box => l < box[2] && r > box[0] && t < box[3] && b > box[1])) continue;
        occupied.push([l,t,r,b]);
        node.label.setAttribute('x', dx);
        node.label.setAttribute('y', dy);
        node.label.style.display = '';
        break;
      }
    }
  }

  function normalize(text) {
    return text.normalize('NFKC').toLowerCase().replace(/\s/g, '').replaceAll('东','東').replaceAll('车','車').replaceAll('线','線').replaceAll('铁','鉄');
  }

  function filteredItems() {
    const term = normalize(search.value);
    return allItems.filter(item => {
      if (activeCompany !== 'all' && item.companyId !== activeCompany) return false;
      if (activeCategory !== 'all' && item.categoryInfo.id !== activeCategory) return false;
      return !term || item.keywords.includes(term);
    });
  }

  function visibleRouteIds(items) {
    return new Set(items.flatMap(item => item.routeIds));
  }

  function focusedRouteIds() {
    if (selectedStation) return new Set(regions.filter(r => r.stations.some(s => s.name === selectedStation)).map(r => r.id));
    const selected = allItems.find(item => item.id === selectedTrainId);
    return selected ? new Set(selected.routeIds) : null;
  }

  function buildStaticMapLayers() {
    svg.textContent = '';

    // 1. Graticule & Ocean Labels
    const gridGroup = svgEl('g', { class: 'layer-grid' });
    for (let lon = 110; lon <= 166; lon += 2) {
      const [x1, y1] = GEO.project(lon, 24);
      const [x2, y2] = GEO.project(lon, 54);
      gridGroup.append(svgEl('line', { x1, y1, x2, y2, class: 'graticule' }));
    }
    for (let lat = 24; lat <= 54; lat += 2) {
      const [x1, y1] = GEO.project(110, lat);
      const [x2, y2] = GEO.project(166, lat);
      gridGroup.append(svgEl('line', { x1, y1, x2, y2, class: 'graticule' }));
    }
    const sea1 = svgEl('text', { x: 385, y: 490, class: 'sea-label' });
    sea1.textContent = 'SEA OF JAPAN · 日本海';
    const sea2 = svgEl('text', { x: 795, y: 925, class: 'sea-label' });
    sea2.textContent = 'PACIFIC OCEAN · 太平洋';
    gridGroup.append(sea1, sea2);
    svg.append(gridGroup);

    // 2. Japan 46 Prefectures Vector Layer
    const landGroup = svgEl('g', { class: 'layer-land' });
    for (const pref of GEO.PREFECTURES) {
      const path = svgEl('path', {
        d: pref.d,
        class: 'pref-path',
        'data-pref': pref.name,
        'data-region': pref.region
      });
      const title = svgEl('title');
      title.textContent = `${pref.name} (${pref.en})`;
      path.append(title);
      landGroup.append(path);
    }
    svg.append(landGroup);

    // 3. Dynamic route & station containers
    svg.append(svgEl('g', { id: 'layer-routes' }));
    svg.append(svgEl('g', { id: 'layer-stations' }));
  }

  function pointsToPath(pts) {
    return pts.map((pt, i) => {
      const [x, y] = GEO.project(pt[0], pt[1]);
      return (i === 0 ? 'M' : 'L') + x + ',' + y;
    }).join('');
  }

  function renderMapRoutes() {
    const items = filteredItems();
    const visibleRoutes = visibleRouteIds(items);
    const focusRoutes = focusedRouteIds();
    const routeLayer = svg.getElementById('layer-routes');
    const stationLayer = svg.getElementById('layer-stations');
    routeLayer.textContent = '';
    stationLayer.textContent = '';

    const drawnStations = new Map();

    // Sort routes so focused routes paint on top
    const routeEntries = regions.filter(r => visibleRoutes.has(r.id));
    routeEntries.sort((a, b) => {
      const af = focusRoutes?.has(a.id) ? 1 : 0;
      const bf = focusRoutes?.has(b.id) ? 1 : 0;
      return af - bf;
    });

    for (const route of routeEntries) {
      const isFocused = !focusRoutes || focusRoutes.has(route.id);
      const isExactActive = Boolean(focusRoutes && focusRoutes.has(route.id));
      const routeTrains = items.filter(t => (t.routeIds || []).includes(route.id));

      const g = svgEl('g', {
        class: 'route-group' + (isExactActive ? ' active' : '') + (!isFocused ? ' dimmed' : ''),
        'data-route-id': route.id
      });

      const paths = [route.points, ...(route.branches || [])];
      for (const pts of paths) {
        const d = pointsToPath(pts);
        g.append(svgEl('path', {
          d,
          class: 'route-halo',
          stroke: route.color,
          'stroke-width': isExactActive ? 11 : 7
        }));
        g.append(svgEl('path', {
          d,
          class: 'route-line',
          stroke: route.color,
          'stroke-width': isExactActive ? 4.2 : 2.8
        }));
        g.append(svgEl('path', { d, class: 'route-hit' }));
      }

      g.addEventListener('mouseenter', evt => {
        showTooltip(evt, route.shortName, `${ATLAS.COMPANIES[route.companyId]?.name || ''} · ${routeTrains.length} 组列车`);
      });
      g.addEventListener('mousemove', moveTooltip);
      g.addEventListener('mouseleave', hideTooltip);
      g.addEventListener('click', evt => {
        evt.stopPropagation();
        selectRoute(route);
      });

      routeLayer.append(g);

      for (const st of route.stations) {
        let station = drawnStations.get(st.name);
        if (!station) {
          station = { ...st, trains: new Set(), active: false, focused: false };
          drawnStations.set(st.name, station);
        }
        station.active ||= isExactActive;
        station.focused ||= isFocused;
        station.major ||= st.major;
        routeTrains.forEach(t => station.trains.add(t));
      }
    }

    nodes = [];
    const hubs = ['東京','新大阪','京都','函館','青森','岡山','博多','広島','出雲市','近鉄名古屋','東武日光','伊豆急下田','賢島','下関','米子','横浜','成田空港'];
    for (const st of drawnStations.values()) {
      const [x,y] = GEO.project(st.lon, st.lat);
      const chosen = st.name === selectedStation;
      const group = svgEl('g', {
        class: 'station-node' + (chosen ? ' chosen' : '') + (!st.focused ? ' dimmed' : ''),
        'data-station': st.name
      });
      const size = st.major ? 13 : 12;
      const label = svgEl('text', {
        class: 'station-label ' + (st.major ? 'major' : 'minor'),
        'dominant-baseline': 'central', 'font-size': size, 'stroke-width': 3.5
      });
      label.textContent = st.name;
      group.append(svgEl('circle', {r: 9, fill: 'transparent'}), svgEl('circle', {
        r: chosen ? 6 : st.major ? 4.4 : 2.9,
        class: 'station-dot', 'stroke-width': st.major ? 1.8 : 1.3
      }), label);
      stationLayer.append(group);
      const rank = hubs.indexOf(st.name);
      const priority = (chosen ? 500 : 0) + (st.active ? 100 : 0) + (rank >= 0 ? 50-rank : 0) + (st.major ? 10 : 0);
      nodes.push({ group, label, x, y, size, priority, width: Math.ceil(label.getComputedTextLength()),
        major: st.major, dim: !st.focused, active: st.active });
      group.addEventListener('pointermove', evt => {
        if (evt.pointerType === 'touch' || evt.buttons) return;
        showTooltip(evt, st.name + '  ' + st.en, [...st.trains].map(t => t.shortName).join(' / '));
      });
      group.addEventListener('pointerleave', hideTooltip);
      group.addEventListener('click', () => selectStation(st.name));
    }
    nodes.sort((a, b) => b.priority - a.priority);
    layoutLabels(view.w / svg.clientWidth);
  }

  function showTooltip(evt, title, sub) {
    tooltip.innerHTML = '';
    const strong = document.createElement('strong');
    strong.textContent = title;
    const span = document.createElement('span');
    span.textContent = sub;
    tooltip.append(strong, span);
    tooltip.hidden = false;
    moveTooltip(evt);
  }

  function moveTooltip(evt) {
    if (tooltip.hidden) return;
    const rect = viewport.getBoundingClientRect();
    let left = evt.clientX - rect.left + 14;
    let top = evt.clientY - rect.top - 12;
    if (left + 250 > rect.width) left = Math.max(10, evt.clientX - rect.left - 255);
    if (top + 64 > rect.height) top = rect.height - 72;
    tooltip.style.left = left + 'px';
    tooltip.style.top = Math.max(8, top) + 'px';
  }

  function hideTooltip() { tooltip.hidden = true; }

  function renderFilters() {
    const companyCounts = new Map();
    const catCounts = new Map();
    for (const item of allItems) {
      companyCounts.set(item.companyId, (companyCounts.get(item.companyId) || 0) + 1);
      catCounts.set(item.categoryInfo.id, (catCounts.get(item.categoryInfo.id) || 0) + 1);
    }

    companyFiltersEl.textContent = '';
    const addCompChip = (id, label, color, count) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'filter-chip' + (activeCompany === id ? ' active' : '');
      btn.setAttribute('aria-pressed', String(btn.classList.contains('active')));
      btn.style.setProperty('--chip-color', color);
      btn.innerHTML = `<span class="chip-dot"></span><span>${label}</span><span class="chip-count">${count}</span>`;
      btn.addEventListener('click', () => {
        activeCompany = id;
        resetSelection();
      });
      companyFiltersEl.append(btn);
    };
    addCompChip('all', '全部公司', '#6cb8ff', allItems.length);
    for (const [cid, count] of companyCounts.entries()) {
      const c = ATLAS.COMPANIES[cid];
      if (c) addCompChip(cid, c.name, c.color, count);
    }

    categoryFiltersEl.textContent = '';
    const addCatChip = (id, label, color, count) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'filter-chip' + (activeCategory === id ? ' active' : '');
      btn.setAttribute('aria-pressed', String(btn.classList.contains('active')));
      btn.style.setProperty('--chip-color', color);
      btn.innerHTML = `<span>${label}</span><span class="chip-count">${count}</span>`;
      btn.addEventListener('click', () => {
        activeCategory = id;
        resetSelection();
      });
      categoryFiltersEl.append(btn);
    };
    addCatChip('all', '全部车种', '#8ba8c8', allItems.length);
    for (const cat of Object.values(ATLAS.CATEGORIES)) {
      const cnt = catCounts.get(cat.id) || 0;
      if (cnt > 0) addCatChip(cat.id, cat.label, cat.color, cnt);
    }

  }

  function renderSummary(items) {
    const cars = items.reduce((sum, i) => sum + i.cars, 0);
    const companies = new Set(items.map(i => i.companyId)).size;
    const routes = visibleRouteIds(items).size;
    summaryEl.innerHTML = `
      <div class="summary-kpi"><strong>${items.length}</strong><span>编组</span></div>
      <div class="summary-kpi"><strong>${cars}</strong><span>车厢</span></div>
      <div class="summary-kpi"><strong>${companies}</strong><span>运营商</span></div>
      <div class="summary-kpi"><strong>${routes}</strong><span>线路</span></div>
    `;
  }

  // Separate branches at their junctions instead of connecting different termini.
  const branches = {
    'tobu-nikko': [['浅草','春日部','栃木','下今市','東武日光'], ['下今市','鬼怒川温泉']],
    'kintetsu-iseshima': [['大阪難波','大和八木','伊勢中川','伊勢市','鳥羽','賢島'], ['京都','大和八木'], ['近鉄名古屋','伊勢中川']],
    'kintetsu-kyoto-kashihara': [['京都','大和西大寺','平端','橿原神宮前'],['平端','天理']]
  };

  function routeDiagram(route) {
    const diagram = document.createElement('div');
    diagram.className = 'route-diagram';
    diagram.style.setProperty('--line-color', route.color);
    const segments = branches[route.id] || [route.stations.map(st => st.name)];
    for (const names of segments) {
      const stops = document.createElement('div');
      stops.className = 'stop-list';
      stops.setAttribute('aria-label', '沿线代表站');
      for (const name of names) {
        const st = route.stations.find(s => s.name === name);
        const button = document.createElement('button');
        button.textContent = name;
        button.classList.toggle('active', name === selectedStation);
        button.title = st.en;
        button.onclick = () => {
          setDiagram(false);
          selectStation(name);
        };
        stops.append(button);
      }
      diagram.append(stops);
    }
    return diagram;
  }

  const diagramPanel = document.getElementById('diagram-panel');
  const diagramSwitch = document.getElementById('diagram-switch');
  function setDiagram(open) {
    diagramPanel.hidden = !open;
    diagramSwitch.setAttribute('aria-pressed', String(open));
    diagramSwitch.textContent = open ? '返回地图' : '线路示意图';
    viewport.classList.toggle('diagram-open', open);
    if (open) {
      hideTooltip();
      renderDiagrams(filteredItems());
      diagramPanel.scrollTop = 0;
    }
  }

  function selectRoute(route) {
    setDiagram(false);
    const matches = filteredItems().filter(item => item.routeIds.includes(route.id));
    if (matches.length === 1) {
      selectTrain(matches[0].id);
    } else {
      search.value = route.shortName;
      resetSelection();
      sidebar.scrollTop = 0;
    }
  }

  function renderDiagrams(items) {
    diagramPanel.replaceChildren();
    const visible = visibleRouteIds(items);
    if (!visible.size) {
      diagramPanel.textContent = loadError || '当前筛选下没有可显示的线路。';
      return;
    }
    for (const route of regions) {
      if (!visible.has(route.id)) continue;
      const section = document.createElement('section');
      const link = document.createElement('button');
      link.className = 'diagram-heading';
      link.textContent = route.shortName;
      link.title = '在地图上定位';
      link.onclick = () => selectRoute(route);
      const operator = document.createElement('small');
      operator.textContent = ATLAS.COMPANIES[route.companyId].name;
      const caption = document.createElement('div');
      caption.append(link, operator);
      section.append(caption, routeDiagram(route));
      diagramPanel.append(section);
    }
  }

  function renderDossier() {
    dossierEl.replaceChildren();
    if (!selectedTrainId && !selectedStation) return;
    const clear = document.createElement('button');
    clear.className = 'clear-selection';
    clear.textContent = '← 返回列车列表';
    clear.onclick = () => resetSelection();
    dossierEl.append(clear);
    const item = allItems.find(t => t.id === selectedTrainId);
    const title = document.createElement('h3');
    title.className = 'dossier-title';
    if (!item) {
      title.textContent = selectedStation + '站';
      dossierEl.append(title);
      const lines = document.createElement('p');
      lines.className = 'dossier-sub';
      const visible = visibleRouteIds(filteredItems());
      lines.textContent = regions.filter(r => visible.has(r.id) && r.stations.some(s => s.name === selectedStation))
        .map(r => r.shortName).join(' / ');
      dossierEl.append(lines);
      return;
    }

    const meta = document.createElement('div');
    meta.className = 'dossier-top';
    meta.textContent = [item.company.name, item.categoryInfo.label, item.manufacturer, item.sku].filter(Boolean).join(' · ');
    title.textContent = item.shortName;
    dossierEl.append(meta, title);
    const drawing = document.createElement('div');
    drawing.className = 'dossier-formation';
    drawing.innerHTML = ATLAS.formationSvg(item, {height:28});
    dossierEl.append(drawing);
    for (const route of item.routes) {
      const section = document.createElement('div');
      section.className = 'route-section';
      section.style.setProperty('--line-color', route.color);
      const name = document.createElement('strong');
      name.textContent = route.shortName;
      const corridor = document.createElement('p');
      corridor.className = 'dossier-sub';
      corridor.textContent = route.corridor;
      section.append(name, corridor, routeDiagram(route));
      dossierEl.append(section);
    }
    const specs = document.createElement('div');
    specs.className = 'dossier-grid';
    for (const [key, value] of [
      ['模型编组', item.cars + ' 両 · ' + item.setKind], ['所属区域', item.regionLabel],
      ['最小通过半径', item.minRadius], ['桌面沙盘', item.curveRating === 'r315-recommended' ? '推荐外圈 R315' :
        item.curveRating === 'r282-caution' ? 'R282 留意车钩和风挡' : 'R315 / R282']
    ]) {
      const row = document.createElement('div');
      row.className = 'dossier-kv';
      const label = document.createElement('span');
      label.textContent = key;
      row.append(label, value);
      specs.append(row);
    }
    const links = document.createElement('div');
    links.className = 'dossier-actions';
    for (const platform of item.boardPresetId ? [1,2,0] : [0]) {
      const link = document.createElement('a');
      link.className = 'btn-dispatch' + (platform ? '' : ' secondary');
      link.textContent = [examples.checked ? '我的车库' : '车库详情','派至 1 站台','派至 2 站台'][platform];
      link.href = platform ? ATLAS.dispatchUrl(item, platform) : 'garage.html' + (examples.checked ? '' : '#train-' + encodeURIComponent(item.id));
      links.append(link);
    }
    dossierEl.append(specs, links);
  }

  function renderRoster(items) {
    const shown = selectedStation ? items.filter(t => t.routes.some(r => r.stations.some(st => st.name === selectedStation))) : items;
    rosterCountEl.textContent = shown.length + ' / ' + allItems.length + ' 组';
    rosterEl.replaceChildren();
    if (!shown.length) {
      const empty = document.createElement('p');
      empty.className = 'empty';
      empty.textContent = loadError || (allItems.length ? '没有匹配的列车，请调整筛选或搜索词。' : '车库为空，请先在我的车库中添加列车。');
      rosterEl.append(empty);
    }
    for (const item of shown) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'roster-card' + (item.id === selectedTrainId ? ' active' : '');
      card.style.setProperty('--comp-color', item.company.color);
      card.innerHTML = '<div class="roster-card-top"><span><span class="roster-comp"></span> <span class="roster-sku"></span></span><span class="roster-cars"></span></div><div class="roster-name"></div><div class="roster-route"></div>';
      card.querySelector('.roster-comp').textContent = item.company.name;
      card.querySelector('.roster-sku').textContent = item.manufacturer + ' ' + item.sku;
      card.querySelector('.roster-cars').textContent = item.cars + '両';
      card.querySelector('.roster-name').textContent = item.shortName;
      card.querySelector('.roster-route').textContent = item.routes.map(r => r.shortName).join(' / ');
      card.addEventListener('pointerenter', e => {
        if (e.pointerType === 'touch' || selectedTrainId) return;
        svg.querySelectorAll('.route-group').forEach(g => g.classList.toggle('preview', item.routeIds.includes(g.dataset.routeId)));
      });
      card.addEventListener('pointerleave', () => svg.querySelectorAll('.preview').forEach(g => g.classList.remove('preview')));
      card.addEventListener('click', () => selectTrain(item.id));
      rosterEl.append(card);
    }
  }

  function showSelection() {
    hideTooltip();
    renderDossier();
    renderRoster(filteredItems());
    renderMapRoutes();
    sidebar.scrollTop = 0;
    if (matchMedia('(max-width:860px)').matches) {
      // Keep both map and selected station within reach on a phone.
      const top = dossierEl.getBoundingClientRect().top;
      window.scrollBy(0, top - innerHeight * .5);
    }
  }

  function selectStation(name) {
    selectedStation = name;
    selectedTrainId = null;
    showSelection();
    const st = regions.flatMap(r => r.stations).find(s => s.name === name);
    const [x, y] = GEO.project(st.lon, st.lat);
    const w = Math.min(view.w, 125), h = w * svg.clientHeight / svg.clientWidth;
    markRegion('');
    animateViewTo({x:x-w/2,y:y-h/2,w,h});
  }

  function selectTrain(id) {
    setDiagram(false);
    const item = allItems.find(t => t.id === id);
    if (!item) return;
    selectedTrainId = id;
    selectedStation = '';
    showSelection();
    markRegion('');
    animateViewTo(fitView(item.routes));
  }

  function markRegion(key) {
    activeRegion = key;
    lineIndex.hidden = key !== 'all';
    document.querySelectorAll('[data-region]:is(button)').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.region === key);
      btn.setAttribute('aria-pressed', String(btn.dataset.region === key));
    });
  }

  function jumpToRegion(key) {
    markRegion(key);
    animateViewTo(fitView(regions.filter(r => r.region === key)));
  }

  function resetSelection() {
    selectedTrainId = null;
    selectedStation = '';
    hideTooltip();
    renderAll();
    const limited = activeCompany !== 'all' || activeCategory !== 'all' || search.value.trim();
    const routes = limited ? [...visibleRouteIds(filteredItems())].map(id => ATLAS.ROUTES[id]) : [];
    markRegion(routes.length ? '' : 'all');
    animateViewTo(fitView(routes));
  }

  function bindPanZoom() {
    document.querySelectorAll('.region-presets button').forEach(btn => {
      btn.onclick = () => {
        selectedTrainId = null;
        selectedStation = '';
        renderAll();
        jumpToRegion(btn.dataset.region);
      };
    });
    document.getElementById('zoom-reset').onclick = () => {
      activeCompany = activeCategory = 'all';
      search.value = '';
      resetSelection();
    };
    const points = new Map();
    let gesture, moved = false;
    function setView(factor, anchor, next) {
      stopAnimation();
      hideTooltip();
      markRegion('');
      const rect = svg.getBoundingClientRect();
      const max = fitView([]).w * 1.15;
      const w = Math.max(24, Math.min(max, view.w * factor));
      const unit = view.w / rect.width;
      const h = w * rect.height / rect.width;
      const x = view.x + (anchor.x-rect.left)*unit - (next.x-rect.left)*w/rect.width;
      const y = view.y + (anchor.y-rect.top)*unit - (next.y-rect.top)*w/rect.width;
      view = {x: Math.max(-w*.8,Math.min(1000-w*.2,x)), y: Math.max(-h*.8,Math.min(1060-h*.2,y)), w,h};
      applyViewBox();
    }
    function zoom(factor) {
      const rect = svg.getBoundingClientRect();
      const center = {x:rect.left+rect.width/2,y:rect.top+rect.height/2};
      setView(factor, center, center);
    }
    document.getElementById('zoom-in').onclick = () => zoom(.72);
    document.getElementById('zoom-out').onclick = () => zoom(1/.72);
    svg.addEventListener('wheel', evt => {
      evt.preventDefault();
      const pointer = { x:evt.clientX,y:evt.clientY };
      setView(evt.deltaY > 0 ? 1.15 : .87, pointer, pointer);
    }, {passive:false});
    function measure() {
      const [a,b] = points.values();
      if (!b) return a;
      return {x:(a.x+b.x)/2, y:(a.y+b.y)/2, distance:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))};
    }
    svg.addEventListener('pointerdown', evt => {
      if (evt.button !== 0) return;
      stopAnimation();
      if (!points.size) moved = false;
      points.set(evt.pointerId, {x:evt.clientX, y:evt.clientY});
      gesture = measure();
      if (points.size > 1) moved = true;
    });
    svg.addEventListener('pointermove', evt => {
      if (!points.has(evt.pointerId)) return;
      points.set(evt.pointerId, {x:evt.clientX, y:evt.clientY});
      const next = measure();
      if (!moved && Math.hypot(next.x-gesture.x,next.y-gesture.y) < 5) return;
      moved = true;
      svg.setPointerCapture(evt.pointerId);
      svg.classList.add('dragging');
      setView(gesture.distance && next.distance ? gesture.distance / next.distance : 1, gesture, next);
      gesture = next;
    });
    function finish(evt) {
      points.delete(evt.pointerId);
      gesture = measure();
      if (!points.size) svg.classList.remove('dragging');
    }
    window.addEventListener('pointerup', finish);
    window.addEventListener('pointercancel', finish);
    svg.addEventListener('click', evt => {
      if (moved) evt.stopPropagation();
    }, true);
    new ResizeObserver(() => {
      stopAnimation();
      if (selectedTrainId) view = fitView(allItems.find(item => item.id === selectedTrainId).routes);
      else if (activeRegion) view = fitView(regions.filter(r => r.region === activeRegion));
      else {
        const h = view.w * svg.clientHeight / svg.clientWidth;
        view.y += (view.h - h) / 2;
        view.h = h;
      }
      applyViewBox();
    }).observe(svg);
  }

  function renderAll() {
    const items = filteredItems();
    lineIndex.replaceChildren();
    for (const route of regions) {
      if (!items.some(item => item.routeIds.includes(route.id))) continue;
      const link = document.createElement('button');
      link.style.setProperty('--route', route.color);
      link.textContent = route.shortName.replace(/[（(].*/, '').replace('近鉄 ', '近鉄・');
      link.title = route.corridor;
      link.onclick = () => selectRoute(route);
      lineIndex.append(link);
    }
    if (!diagramPanel.hidden) renderDiagrams(items);
    renderFilters();
    renderSummary(items);
    renderDossier();
    renderRoster(items);
    renderMapRoutes();
  }

  async function refresh() {
    try {
      const saved = await COLLECTION.load();
      const raw = saved.data.garage.trains;
      if (!scopeChosen) examples.checked = !raw.length;
      const fleet = examples.checked ? ATLAS.exampleTrains() : raw;
      document.getElementById('roster-title').textContent = examples.checked ? '示例列车' : '车库列车';
      const overrides = ATLAS.readMetaOverrides();
      allItems = fleet.map(t => {
        const item = ATLAS.enrichTrain(t, overrides);
        const terms = [item.shortName, item.name, item.jpName, item.sku, item.manufacturer, item.company.name];
        for (const route of item.routes) {
          terms.push(route.name, route.shortName, route.corridor, route.en);
          route.stations.forEach(st => terms.push(st.name,st.en));
        }
        item.keywords = normalize(terms.join(' '));
        return item;
      }).sort((a,b) => a.name.localeCompare(b.name, 'zh-CN'));
      loadError = '';
    } catch (error) {
      loadError = '车库读取失败，请检查本机服务或浏览器存储。';
      allItems = [];
    }
    if (!allItems.some(t => t.id === selectedTrainId)) selectedTrainId = null;
    renderAll();
  }

  async function init() {
    buildStaticMapLayers();
    view = fitView([]);
    applyViewBox();
    bindPanZoom();
    diagramSwitch.onclick = () => setDiagram(diagramPanel.hidden);
    examples.addEventListener('change', async () => {
      scopeChosen = true;
      activeCompany = activeCategory = 'all';
      search.value = '';
      selectedTrainId = null;
      selectedStation = '';
      await refresh();
      jumpToRegion('all');
    });
    search.addEventListener('input', resetSelection);
    await refresh();
    const hash = location.hash.match(/^#train=([\w-]+)$/);
    if (hash) selectTrain(hash[1]);
    window.addEventListener('pageshow', evt => { if (evt.persisted) refresh(); });
    window.addEventListener('storage', evt => {
      if ([COLLECTION.key, ATLAS.META_KEY, null].includes(evt.key)) refresh();
    });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && COLLECTION.local) refresh();
    });
  }
  init();
})();
