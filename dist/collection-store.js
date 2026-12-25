(() => {
  'use strict';

  const garage = window.RAIL_GARAGE;
  const key = 'model-station-collection-v1';
  const limit = 8 * 1024 * 1024;
  const api = '/api/collection';
  const local = ['localhost', '127.0.0.1'].includes(location.hostname) && location.port === '8790';
  const statuses = {
    reserved: '已预订', paid: '已付全款 · 待取',
    owned: '已到手', planned: '准备挂闲鱼', listed: '闲鱼出售中', sold: '已卖出'
  };
  const currencies = ['CNY', 'JPY', 'HKD', 'USD', 'TWD', 'EUR'];
  const textFields = { name: 100, sku: 60, location: 120, channel: 120, note: 500 };
  const dateFields = ['orderedOn', 'receivedOn', 'listedOn', 'soldOn'];
  const moneyFields = ['buyPrice', 'paidAmount', 'askPrice', 'salePrice'];
  const invalid = () => new Error('备份格式不正确，或记录中包含无效字段。');
  const idPattern = /^[A-Za-z0-9_-]{1,80}$/;

  function cleanTrade(item) {
    if (!item || !idPattern.test(item.id || '') || typeof item.id !== 'string' ||
        !Object.hasOwn(statuses, item.status) ||
        !currencies.includes(item.buyCurrency) || !currencies.includes(item.saleCurrency) ||
        !(item.garageId === '' || (typeof item.garageId === 'string' && idPattern.test(item.garageId)))) throw invalid();
    const cleaned = {};
    for (const [field, size] of Object.entries(textFields)) {
      if (typeof item[field] !== 'string' || item[field].length > size) throw invalid();
      cleaned[field] = item[field].trim();
    }
    if (!cleaned.name) throw invalid();
    for (const field of dateFields) {
      const value = item[field];
      if (value !== '' && (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
          !Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0, 10) !== value)) throw invalid();
      cleaned[field] = value;
    }
    for (const field of moneyFields) {
      const value = item[field];
      if (value !== null && (!Number.isSafeInteger(value) || value < 0 || value > 99999999999)) throw invalid();
      cleaned[field] = value;
    }
    return { ...cleaned, id: item.id, status: item.status, buyCurrency: item.buyCurrency, saleCurrency: item.saleCurrency, garageId: item.garageId };
  }

  function snapshot(currentGarage = garage.envelope([]), trades = []) {
    return { format: 'model-station-collection', version: 1, garage: currentGarage, trades };
  }

  function parse(raw) {
    if (typeof raw !== 'string' || new TextEncoder().encode(raw).length > limit) throw invalid();
    let value;
    try { value = JSON.parse(raw.replace(/^\uFEFF/, '')); } catch { throw invalid(); }
    if (value?.format === 'n-gauge-garage') return snapshot(garage.parse(raw));
    if (value?.format !== 'model-station-collection' || value.version !== 1 || !Array.isArray(value.trades)) throw invalid();
    const trades = value.trades.map(cleanTrade);
    if (new Set(trades.map(item => item.id)).size !== trades.length) throw invalid();
    return snapshot(garage.parse(JSON.stringify(value.garage)), trades);
  }

  async function request(options) {
    try { return await fetch(api, { cache: 'no-store', ...options }); }
    catch { throw new Error('连不上本机数据库服务。请先启动「启动模型车库.cmd」。'); }
  }

  // Older fleet editors kept formation adjustments in a separate browser key.
  function withFormations(data) {
    let legacy;
    try { legacy = JSON.parse(localStorage.getItem('n-gauge-fleet-meta-v1')); }
    catch { return data; }
    if (!legacy) return data;
    for (const train of data.garage.trains) {
      const old = legacy[train.id];
      if (!old || train.formation) continue;
      const validCars = Number.isInteger(old.cars) && old.cars >= 1 && old.cars <= 30;
      if (validCars || typeof old.combinedBasic === 'boolean') {
        train.formation = { cars: validCars ? old.cars : null, combinedBasic: old.combinedBasic === true };
      }
    }
    return data;
  }

  function loadBrowser() {
    const saved = localStorage.getItem(key);
    return withFormations(saved ? parse(saved) : snapshot(garage.read(localStorage)));
  }

  async function load() {
    if (!local) return { revision: null, data: loadBrowser() };
    const response = await request();
    if (!response.ok) throw new Error('本机数据库暂时无法读取。');
    const { revision, data } = await response.json();
    return { revision, data: withFormations(parse(JSON.stringify(data))) };
  }

  async function update(change) {
    if (!local) {
      const save = () => {
        const current = loadBrowser();
        change(current);
        const data = parse(JSON.stringify(current));
        localStorage.setItem(key, JSON.stringify(data));
        return data;
      };
      const locks = window.navigator?.locks;
      return locks ? locks.request(key, save) : save();
    }
    for (let attempt = 0; attempt < 3; attempt++) {
      const current = await load();
      change(current.data);
      const data = parse(JSON.stringify(current.data));
      const response = await request({
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ revision: current.revision, data })
      });
      if (response.ok) return data;
      if (response.status !== 409) throw new Error('本机数据库未保存。请确认服务正在运行且有足够磁盘空间。');
    }
    throw new Error('另一页面正在修改记录，请重试。');
  }

  // Merging an old backup keeps newer edits and preserves distinct physical copies.
  function merge(current, incoming) {
    garage.merge(current.garage, incoming.garage);
    const ids = new Set(current.trades.map(item => item.id));
    current.trades.push(...incoming.trades.filter(item => !ids.has(item.id)));
  }

  function download(data, prefix = 'model-station-collection') {
    const url = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = prefix + '-' + garage.localInput().slice(0, 10) + '.json';
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  function newId() {
    return Array.from(crypto.getRandomValues(new Uint8Array(16)), value => value.toString(16).padStart(2, '0')).join('');
  }

  function addToGarage(data, tradeId) {
    const item = data.trades.find(trade => trade.id === tradeId);
    if (!item || !['owned', 'planned', 'listed'].includes(item.status)) throw new Error('到手后才能加入车库。');
    if (data.garage.trains.some(train => train.id === item.garageId)) return;
    const id = 'trade-' + newId();
    data.garage.trains.unshift({
      id, name: item.name, sku: item.sku, purchaseDate: item.orderedOn,
      price: item.buyPrice, currency: item.buyCurrency, note: item.note, runs: []
    });
    item.garageId = id;
  }

  window.RAIL_COLLECTION = {
    key, local, limit, statuses, currencies, textFields, dateFields, moneyFields,
    parse, snapshot, load, update, merge, download, newId, addToGarage
  };
})();
