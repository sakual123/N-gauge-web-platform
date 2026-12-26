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
  // Keep the expanded geography local to the atlas, separate from timetable stops.
  const rail = window.RAIL_GEOMETRY;
  const junctions = new Map();
  const regions = Object.values(ATLAS.ROUTES).map(route => {
    const { paths, stations, segments } = rail.routes[route.id];
    const original = new Map(route.stations.map(st => [st.name, st]));
    const detailed = { ...route, points: paths[0], branches: paths.slice(1), segments };
    detailed.stations = Object.entries(stations).map(([name, [lon, lat]]) => {
      if (!junctions.has(name)) junctions.set(name, []);
      junctions.get(name).push(detailed);
      const st = original.get(name);
      return { name, lon, lat, en: st?.en || rail.readings[name], major: st?.major || false, primary: !!st };
    });
    return detailed;
  });
  const routeById = new Map(regions.map(r => [r.id, r]));
  const shortLine = r => r.shortName.replace(/[（(].*/, '').trim();
  const project = (lon, lat) => {
    const { ox, oy, xMin, yMax, scale } = GEO.META;
    const x = ox + (lon * Math.PI / 180 - xMin) * scale;
    const y = oy + (yMax - Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360))) * scale;
    return [Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000];
  };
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
  let bands = [];
  const localities = [];
  let lastUnit = 0;

  // Spread only the shared corridors. Offsets are in screen pixels so the
  // coloured tracks stay distinct without drifting apart as the map zooms.
  const lanes = {
    'keihin-tohoku': [[0,'東京','横浜',4.3,1.4,'tokaido-izu']],
    'tokaido-izu': [[0,'東京','品川',-4.3,-1.4,'yokosuka-sobu'],
                    [0,'横浜','大船',2.1,1.6,'yokosuka-sobu']],
    'yokosuka-sobu': [[0,'大船','横浜',-2.1,-1.6,'tokaido-izu']],
    'kintetsu-iseshima': [[0,'大阪難波','伊勢中川',0,4.4,'kintetsu-meihan'],
                          [1,'京都','大和八木',4.2,0,'kintetsu-kyoto-kashihara'],
                          [2,'近鉄名古屋','伊勢中川',3,2.3,'kintetsu-meihan']],
    'kintetsu-osaka': [[0,'大阪上本町','伊勢中川',0,-4.4,'kintetsu-meihan']],
    'mizukaze-loop': [[0,'米子','出雲市',0,-4,'hakubi-yakumo']]
  };
  function planBand(route, index, pts, drawn) {
    const offsets = new Map();
    const projected = pts.map(pt => project(...pt));
    for (const [branch,start,end,x,y,other] of lanes[route.id] || []) {
      if (branch !== index || !drawn.has(other)) continue;
      const at = name => pts.findIndex(pt =>
        pt[0] === rail.routes[route.id].stations[name][0] && pt[1] === rail.routes[route.id].stations[name][1]);
      const a = at(start), b = at(end);
      if (a < 0 || b <= a) continue;
      for (let i = a; i <= b; i++) offsets.set(i,[x,y]);
    }
    if (!offsets.size) return null;
    const shift = new Map();
    for (const [i,delta] of offsets) shift.set(pts[i].join(','),delta);
    return { projected, offsets, shift, paths:[] };
  }
  const laneScale = unit => unit * Math.max(0, Math.min(1,(.85-unit)*2));
  function updateBands(unit) {
    if (unit === lastUnit) return;
    lastUnit = unit;
    const factor = laneScale(unit);
    for (const band of bands) {
      const d = band.projected.map(([x,y],i) => {
        const delta = band.offsets.get(i);
        if (delta) { x += delta[0]*factor; y += delta[1]*factor; }
        return (i ? 'L' : 'M') + x.toFixed(3) + ',' + y.toFixed(3);
      }).join('');
      for (const path of band.paths) path.setAttribute('d',d);
    }
  }
  let loadError = '';

  function svgEl(tag, attrs = {}) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
    return el;
  }

  function fitView(routes) {
    const width = Math.max(1, svg.clientWidth), height = Math.max(1, svg.clientHeight);
    const points = routes.flatMap(r => [r.points, ...(r.branches || [])].flat())
      .map(([lon, lat]) => project(lon, lat));
    if (!points.length) points.push([38, 40], [970, 1048]);
    const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
    const w = Math.max(...xs) - Math.min(...xs);
    const h = Math.max(...ys) - Math.min(...ys);
    const pad = routes.length ? 64 : 18;
    const scale = Math.max(w / Math.max(1, width - 2 * pad), h / Math.max(1, height - pad - 75), 18 / Math.max(1, width));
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
    const distance = [500,200,100,50,20,10,5,2,1,.5,.2,.1].find(k => k / kmPerPixel <= 105) || 1;
    scaleValue.textContent = distance + ' km';
    scaleValue.parentElement.style.width = distance / kmPerPixel + 'px';
    svg.querySelector('.layer-grid').style.visibility = unit < 1 ? 'hidden' : '';
    svg.querySelectorAll('.sea-label').forEach(label => label.style.fontSize = (unit * 12) + 'px');
    svg.querySelector('.locality').style.fontSize = unit * 14 + 'px';
    svg.classList.toggle('regional', unit < .85);
    svg.classList.toggle('close', unit < .21);
    updateBands(unit);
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
    for (const el of [lineIndex, ...document.querySelectorAll('.inset')]) {
      if (el.offsetWidth) occupied.push([el.offsetLeft-5,el.offsetTop-5,
        el.offsetLeft+el.offsetWidth+5,el.offsetTop+el.offsetHeight+5]);
    }
    const marks = [];
    const overview = activeRegion === 'all' && unit > 1;
    const factor = laneScale(unit);
    const minGap = unit > 1 ? 15 : unit > .25 ? 11 : 8;
    for (const node of nodes) {
      const px = node.x + (node.shift?.[0] || 0)*factor, py = node.y + (node.shift?.[1] || 0)*factor;
      const x = (px - view.x) / unit, y = (py - view.y) / unit;
      node.group.setAttribute('transform', 'translate(' + px + ' ' + py + ') scale(' + unit + ')');
      node.label.style.display = node.reading.style.display = 'none';
      node.group.style.display = 'none';
      if (x < -5 || y < -5 || x > width + 5 || y > height + 5) continue;
      if (overview && !node.active && node.priority < 25) continue;
      if (!node.primary && !node.hub && unit > .52 && !node.chosen) continue;
      if (marks.some(m => Math.hypot(m.x - x, m.y - y) < minGap)) continue;
      node.group.style.display = '';
      marks.push({ x, y, node });
      occupied.push([x-5,y-5,x+5,y+5]);
    }
    for (const { x, y, node } of marks) {
      if (node.dim || (!node.major && !node.hub && !node.active && unit > .72)) continue;
      const bilingual = unit < .45 && (node.major || node.hub || node.chosen);
      const w = bilingual ? Math.max(node.width, node.enWidth) : node.width;
      const h = node.size + (bilingual ? 17 : 5);
      node.reading.style.display = 'none';
      const offset = h/2+8;
      const options = [[11,0],[-11-w,0],[-w/2,-offset],[-w/2,offset],[8,-offset],[-8-w,offset],[8,offset],[-8-w,-offset]];
      for (const [dx,dy] of options) {
        const l = x+dx-2, t = y+dy-h/2, r = l+w+4, b = t+h;
        const overlapsControls = (r > width-65 && b > height-152) || (b > height-52 && (r > width-200 || l < 155));
        if (l < 4 || r > width-4 || t < 61 || b > height-8 || overlapsControls) continue;
        if (occupied.some(box => l < box[2] && r > box[0] && t < box[3] && b > box[1])) continue;
        occupied.push([l,t,r,b]);
        node.label.setAttribute('x', dx);
        node.label.setAttribute('y', dy - (bilingual ? 6 : 0));
        if (bilingual) {
          node.reading.setAttribute('x', dx);
          node.reading.setAttribute('y', dy+8);
          node.reading.style.display = '';
        }
        node.label.style.display = '';
        break;
      }
    }
    if (unit < .85) for (const {name,x,y} of localities) {
      const cx = (x-view.x)/unit, cy = (y-view.y)/unit;
      const valid = (!name.classList.contains('bay-label') || unit < .22) && cx > 40 && cy > 84 && cx < width-40 && cy < height-55 &&
        !occupied.some(([l,t,r,b]) => l < cx+40 && r > cx-40 && t < cy+12 && b > cy-18);
      name.style.display = valid ? '' : 'none';
      if (valid) occupied.push([cx-40,cy-18,cx+40,cy+12]);
    }
  }

  function normalize(text) {
    const forms = {宫:'宮',滨:'浜',广:'広',岛:'島',鸟:'鳥',户:'戸',马:'馬',叶:'葉',桥:'橋',
      仓:'倉',关:'関',泽:'沢',难:'難',东:'東',车:'車',线:'線',铁:'鉄',长:'長',见:'見',冈:'岡',乐:'楽',汤:'湯'};
    return text.normalize('NFKC').toLowerCase().replace(/[-·・\s]/g,'').replace(/[宫滨广岛鸟户马叶桥仓关泽难东车线铁长见冈乐汤]/g,c=>forms[c]);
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
      const [x1, y1] = project(lon, 24);
      const [x2, y2] = project(lon, 54);
      gridGroup.append(svgEl('line', { x1, y1, x2, y2, class: 'graticule' }));
    }
    for (let lat = 24; lat <= 54; lat += 2) {
      const [x1, y1] = project(110, lat);
      const [x2, y2] = project(166, lat);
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
    // A quiet reference layer under the coloured services.
    const network = svgEl('path', { class:'rail-network', d: rail.network.map(pointsToPath).join('') });
    svg.append(network);
    const locality = svgEl('g', { class: 'locality' });
    for (const pref of GEO.PREFECTURES) {
      const bounds = landGroup.querySelector('[data-pref="' + pref.name + '"]').getBBox();
      const name = svgEl('text', {x:bounds.x+bounds.width/2,y:bounds.y+bounds.height/2});
      name.textContent = pref.name;
      locality.append(name);
      if (pref.name === '東京都') {
        const [x,y] = project(139.31,35.74);
        name.setAttribute('x',x);
        name.setAttribute('y',y);
        localities.push({name,x,y});
      } else localities.push({ name, x:bounds.x+bounds.width/2, y:bounds.y+bounds.height/2 });
    }
    for (const [lon,lat,text] of [
      [140.69,41.4,'津軽海峡'],[139.85,35.45,'東京湾'],[139.4,35.02,'相模湾'],
      [136.74,34.74,'伊勢湾'],[135.1,34.46,'大阪湾'],[133.36,34.14,'瀬戸内海']
    ]) {
      const [x,y] = project(lon,lat);
      const name = svgEl('text',{x,y,class:'bay-label'});
      name.textContent = text;
      locality.append(name);
      localities.push({name,x,y});
    }
    svg.append(locality);

    // 3. Dynamic route & station containers
    svg.append(svgEl('g', { id: 'layer-routes' }));
    svg.append(svgEl('g', { id: 'layer-stations' }));
  }

  function pointsToPath(pts) {
    return pts.map((pt, i) => {
      const [x, y] = project(pt[0], pt[1]);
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
    const drawn = focusRoutes ? new Set([...visibleRoutes].filter(r => focusRoutes.has(r))) : visibleRoutes;
    bands = [];
    lastUnit = 0;
    const underlay = svgEl('g',{class:'route-underlay'});
    routeLayer.append(underlay);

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
      const positions = new Map();
      for (const [index,pts] of paths.entries()) {
        const d = pointsToPath(pts);
        const halo = svgEl('path', { d, class:'route-halo' });
        const line = svgEl('path', { d, class:'route-line',stroke:route.color });
        const hit = svgEl('path', { d, class:'route-hit' });
        if (isFocused) underlay.append(halo);
        g.append(line, hit);
        const band = isFocused && planBand(route,index,pts,drawn);
        if (band) {
          band.paths.push(halo, line, hit);
          bands.push(band);
          for (const [k,v] of band.shift) positions.set(k,v);
        }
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
          station = { ...st, trains: new Set(), lines: [], active: false, focused: false };
          drawnStations.set(st.name, station);
        }
        station.active ||= isExactActive;
        station.focused ||= isFocused;
        station.major ||= st.major;
        station.primary ||= st.primary;
        station.lines.push(route);
        station.shift ||= positions.get([st.lon,st.lat].join(','));
        routeTrains.forEach(t => station.trains.add(t));
      }
    }

    nodes = [];
    const hubs = ['東京','新大阪','京都','函館','青森','岡山','博多','広島','出雲市','近鉄名古屋','東武日光','伊豆急下田','賢島','下関','米子','横浜','成田空港'];
    for (const st of drawnStations.values()) {
      const [x,y] = project(st.lon, st.lat);
      const chosen = st.name === selectedStation;
      const group = svgEl('g', {
        class: 'station-node' + (chosen ? ' chosen' : '') + (!st.focused ? ' dimmed' : ''),
        'data-station': st.name
      });
      const hub = st.lines.length > 1;
      const size = st.major || hub ? 13 : 12;
      const reading = svgEl('text', {class:'station-label reading','font-size':10,'dominant-baseline':'central','stroke-width':3});
      reading.textContent = st.en;
      const label = svgEl('text', {
        class: 'station-label ' + (st.major ? 'major' : 'minor'),
        'dominant-baseline': 'central', 'font-size': size, 'stroke-width': 3.5
      });
      label.textContent = st.name;
      group.append(svgEl('circle', {r: 10, fill: 'transparent'}));
      if (chosen) group.append(svgEl('circle',{r:11,fill:'#ffc737',opacity:.45}));
      const dot = svgEl('circle', {r: chosen ? 6 : hub ? 5.6 : st.major ? 4.4 : st.primary ? 3.3 : 2.5,
        class: 'station-dot', 'stroke-width': hub ? 1.9 : 1.5 });
      if (!hub && !chosen) dot.style.stroke = st.lines[0].color;
      group.append(dot);
      if (hub) group.append(svgEl('circle',{r:2.4,fill:'#173748'}));
      group.append(label, reading);
      stationLayer.append(group);
      const rank = hubs.indexOf(st.name);
      const priority = (chosen ? 500 : 0) + (st.active ? 100 : 0) + (rank >= 0 ? 50-rank : 0) + (st.major ? 10 : 0) + (hub ? 10 : 0) + (st.primary ? 4 : 0);
      nodes.push({ group, shift: hub ? null : st.shift, label, reading, chosen, hub, primary:st.primary, enWidth: Math.ceil(reading.getComputedTextLength()), x, y, size, priority, width: Math.ceil(label.getComputedTextLength()),
        major: st.major, dim: !st.focused, active: st.active });
      group.addEventListener('pointermove', evt => {
        if (evt.pointerType === 'touch' || evt.buttons) return;
        showTooltip(evt, st.name + '  ' + st.en, [...st.trains].map(t => t.shortName).join(' / '));
      });
      group.addEventListener('pointerleave', hideTooltip);
      group.addEventListener('click', () => selectStation(st.name));
    }
    nodes.sort((a, b) => b.priority - a.priority);
    applyViewBox();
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

  // Compact overview insets: schematic corridors, not geographic projections.
  const insets = [
    ['kansai','近畿','KINKI', [
      ['kintetsu-iseshima','M16 69H132Q138 69 145 76L180 111V125 M86 19V69 M184 19V28L143 69'],
      ['kintetsu-meihan','M16 63H135L178 20'],
      ['kintetsu-osaka','M42 75H132'],
      ['kintetsu-kyoto-kashihara','M80 19V123 M80 41H106L115 50']
    ], [[16,66,'大阪難波',-5,-12],[83,19,'京都',9,4],[115,50,'天理',6,-3],[83,69,'大和八木',-55,22],[181,19,'名古屋',-43,-2],[135,69,'伊勢中川',-30,30],[180,125,'賢島',-34,5],[80,123,'橿原神宮前',-68,5]]],
    ['kanto','関東','KANTO', [
      ['tobu-nikko','M106 39V25L87 9 M106 25L125 9'],
      ['keihin-tohoku','M21 13L57 49V72L31 98H22'],
      ['yokosuka-sobu','M85 126L63 104V51H151L181 21'],
      ['tokaido-izu','M69 51V78L23 124']
    ], [[21,13,'大宮',-10,18],[87,9,'日光',-31,4],[125,9,'鬼怒川',7,4],[106,39,'浅草',9,3],[63,51,'東京',-35,6],[151,51,'千葉',-11,18],[181,21,'成田空港',-24,48],[63,77,'横浜',10,6],[22,98,'大船',-12,-10],[85,126,'久里浜',9,4],[23,124,'伊豆',9,6]]]
  ];
  function drawInsets(visible) {
    const layer = document.getElementById('insets');
    layer.replaceChildren();
    for (const [area,name,en,lines,stations] of insets) {
      if (!lines.every(([id]) => visible.has(id))) continue;
      const btn = document.createElement('button');
      btn.className = 'inset ' + area;
      btn.innerHTML = '<strong>' + name + '<small>' + en + '</small><span>放大 ↗</span></strong>';
      btn.onclick = () => document.querySelector('button[data-region="' + area + '"]').click();
      const drawing = svgEl('svg',{viewBox:'0 0 210 140','aria-hidden':true});
      for (const [id,d] of lines) drawing.append(svgEl('path',{d,stroke:routeById.get(id).color}));
      for (const [cx,cy,label,dx,dy] of stations) {
        drawing.append(svgEl('circle',{cx,cy,r:4}));
        const t = svgEl('text',{x:cx+dx,y:cy+dy});
        t.textContent = label;
        drawing.append(t);
      }
      btn.append(drawing);
      layer.append(btn);
    }
  }

  function routeDiagram(route) {
    const diagram = document.createElement('div');
    diagram.className = 'route-diagram';
    diagram.style.setProperty('--line-color', route.color);
    const segments = route.segments;
    for (const names of segments) {
      const stops = document.createElement('div');
      stops.className = 'stop-list';
      stops.setAttribute('aria-label', '沿线代表站');
      if (names !== segments[0]) {
        const junction = names.find(n => segments[0].includes(n));
        const label = document.createElement('div');
        label.className = 'branch-note';
        label.textContent = '分支 · ' + junction + ' 接续';
        diagram.append(label);
      }
      for (const name of names) {
        const st = route.stations.find(s => s.name === name);
        const button = document.createElement('button');
        const jp = document.createElement('b');
        jp.textContent = name;
        const reading = document.createElement('span');
        reading.textContent = st.en;
        const others = junctions.get(name).filter(r => r !== route);
        const transfer = document.createElement('i');
        for (const other of others) {
          const dot = document.createElement('em');
          dot.style.background = other.color;
          transfer.append(dot);
        }
        button.classList.toggle('hub',!!others.length);
        button.classList.toggle('main-stop',st.major);
        button.append(jp, reading, transfer);
        button.classList.toggle('active', name === selectedStation);
        button.title = st.en + (others.length ? ' · ' + others.map(shortLine).join(' / ') : '');
        button.setAttribute('aria-label', name + ' ' + button.title);
        button.onclick = () => selectStation(name);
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
    const header = document.createElement('header');
    header.innerHTML = '<strong>线路示意图</strong><p>沿线代表站 · 彩色短线表示交会线路，点击站名查看地图</p>';
    diagramPanel.append(header);
    const focus = focusedRouteIds();
    const sorted = [...regions].sort((a,b) => Number(!!focus?.has(b.id))-Number(!!focus?.has(a.id)));
    for (const route of sorted) {
      if (!visible.has(route.id)) continue;
      const section = document.createElement('section');
      const link = document.createElement('button');
      link.className = 'diagram-heading';
      section.style.setProperty('--line-color', route.color);
      link.textContent = route.shortName;
      link.title = '在地图上定位';
      link.onclick = () => selectRoute(route);
      const operator = document.createElement('small');
      operator.textContent = ATLAS.COMPANIES[route.companyId].name + ' · ' + route.stations.length + ' 站';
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
      const links = junctions.get(selectedStation);
      title.textContent = selectedStation + '駅';
      const reading = document.createElement('p');
      reading.className = 'dossier-sub';
      reading.textContent = rail.readings[selectedStation] + ' · ' + links.length + ' 条收录线路';
      dossierEl.append(title,reading);
      const visible = visibleRouteIds(filteredItems());
      for (const route of links) {
        const row = document.createElement('div');
        row.className = 'station-links';
        row.style.setProperty('--line-color',route.color);
        const head = document.createElement('button');
        head.textContent = shortLine(route) + (visible.has(route.id) ? '' : ' · 当前未显示');
        head.disabled = !visible.has(route.id);
        head.onclick = () => selectRoute(route);
        row.append(head);
        const nearby = new Set();
        for (const names of route.segments) names.forEach((name,i) => {
          if (name !== selectedStation) return;
          if (i) nearby.add(names[i-1]);
          if (names[i+1]) nearby.add(names[i+1]);
        });
        for (const name of nearby) {
          const other = document.createElement('button');
          other.textContent = name + ' ↗';
          other.disabled = head.disabled;
          other.onclick = () => selectStation(name);
          row.append(other);
        }
        dossierEl.append(row);
      }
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
      const caption = card.querySelector('.roster-route');
      for (const route of item.routes) {
        const tag = document.createElement('span');
        tag.style.setProperty('--route',route.color);
        tag.textContent = shortLine(route);
        caption.append(tag);
      }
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
    setDiagram(false);
    selectedStation = name;
    selectedTrainId = null;
    showSelection();
    centerStation(name);
  }

  function centerStation(name) {
    const st = junctions.get(name)[0].stations.find(s => s.name === name);
    const [x, y] = project(st.lon, st.lat);
    const w = Math.min(view.w, 27), h = w * svg.clientHeight / svg.clientWidth;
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
    lineIndex.dataset.focus = key;
    lineIndex.hidden = !key || key === 'all';
    document.getElementById('insets').hidden = key !== 'all';
    for (const link of lineIndex.children) link.hidden = link.dataset.area !== key;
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
    const routes = limited ? [...visibleRouteIds(filteredItems())].map(id => routeById.get(id)) : [];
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
      const w = Math.max(8, Math.min(max, view.w * factor));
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
      link.dataset.area = route.region;
      link.textContent = route.shortName.replace(/[（(].*/, '').replace('近鉄 ', '近鉄・');
      link.title = route.corridor;
      link.onclick = () => selectRoute(route);
      lineIndex.append(link);
    }
    drawInsets(visibleRouteIds(items));
    markRegion(activeRegion);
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
        item.routes = item.routes.map(r => routeById.get(r.id));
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
    if (selectedStation && !junctions.get(selectedStation).some(r => visibleRouteIds(filteredItems()).has(r.id))) selectedStation = '';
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
    function searchAtlas() {
      const term = normalize(search.value);
      const station = term && filteredItems().flatMap(item => item.routes)
        .flatMap(route => route.stations).find(st => normalize(st.name) === term || normalize(st.en) === term);
      if (!station) return resetSelection();
      selectedStation = station.name;
      selectedTrainId = null;
      hideTooltip();
      renderAll();
      centerStation(station.name);
    }
    search.addEventListener('input', e => { if (!e.isComposing) searchAtlas(); });
    search.addEventListener('compositionend', searchAtlas);
    search.addEventListener('keydown', e => {
      if (e.key === 'Enter' && !e.isComposing && selectedStation) {
        search.blur();
        selectStation(selectedStation);
      }
    });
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
