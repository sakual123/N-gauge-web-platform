(() => {
  'use strict';

  const store = window.RAIL_COLLECTION;
  const byId = id => document.getElementById(id);
  const dialog = byId('trade-dialog');
  const form = byId('trade-form');
  const importDialog = byId('collection-import');
  const list = byId('trade-list');
  const filter = byId('trade-filter');
  const search = byId('trade-search');
  const message = byId('trade-message');
  let data = store.snapshot();
  let editingId = null;
  let pendingImport;
  let refreshVersion = 0;

  function element(tag, text = '', className = '') {
    const node = document.createElement(tag);
    node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function notice(text, error = false) {
    message.textContent = text;
    message.toggleAttribute('data-error', error);
  }

  function requireRecord(current, id) {
    const record = current.trades.find(item => item.id === id);
    if (!record) throw new Error('这条记录已移除。');
    return record;
  }

  async function save(change, success) {
    refreshVersion++;
    data = await store.update(change);
    refreshVersion++;
    render();
    notice(success);
  }

  function action(label, handler, className) {
    const button = element('button', label, className);
    button.type = 'button';
    button.addEventListener('click', async () => {
      button.disabled = true;
      try { await handler(); }
      catch (error) { notice(error.message, true); }
      finally { button.disabled = false; }
    });
    return button;
  }

  function metric(label, value) {
    const row = element('div');
    row.append(element('dt', label), element('dd', value || '未填写'));
    return row;
  }

  function money(value, currency) {
    return value === null ? '' : currency + ' ' + (value / 100).toLocaleString('zh-CN', {
      maximumFractionDigits: 2
    });
  }

  function renderTrade(item) {
    const article = element('article', '', 'train-card');
    const headline = element('div', '', 'trade-headline');
    const status = element('span', store.statuses[item.status], 'trade-status');
    status.dataset.status = item.status;
    headline.append(element('h2', item.name), status);
    const title = element('div');
    title.append(headline);
    if (item.sku) title.append(element('p', '品号 ' + item.sku, 'sku'));
    const buttons = element('div', '', 'actions');
    buttons.append(action('编辑记录', () => openRecord(item)));
    const inGarage = data.garage.trains.some(train => train.id === item.garageId);
    if (inGarage) {
      const link = element('a', '查看车库记录');
      link.href = 'garage.html#train-' + encodeURIComponent(item.garageId);
      buttons.append(link);
    } else if (['owned', 'planned', 'listed'].includes(item.status)) {
      buttons.append(action('加入车库', () => save(current => store.addToGarage(current, item.id), '已加入车库，可以记录跑车。')));
    }
    const header = element('div', '', 'train-head');
    header.append(title, buttons);
    const meta = element('dl', '', 'train-meta trade-meta');
    meta.append(metric('当前位置', item.location), metric('买入总价', money(item.buyPrice, item.buyCurrency)),
      metric('已付金额', money(item.paidAmount, item.buyCurrency)));
    if (item.askPrice !== null || ['planned', 'listed'].includes(item.status)) {
      meta.append(metric('挂单价', money(item.askPrice, item.saleCurrency)));
    }
    if (item.salePrice !== null || item.status === 'sold') meta.append(metric('实际卖出价', money(item.salePrice, item.saleCurrency)));
    const details = element('details', '', 'history');
    const detailBody = element('div', '', 'trade-detail-body');
    const more = element('dl', '', 'train-meta trade-meta');
    more.append(metric('下单或购买日', item.orderedOn), metric('取车或收货日', item.receivedOn),
      metric('渠道或订单', item.channel), metric('挂单日', item.listedOn), metric('卖出日', item.soldOn));
    if (item.salePrice !== null && item.buyPrice !== null && item.buyCurrency === item.saleCurrency) {
      more.append(metric('买卖价差', money(item.salePrice - item.buyPrice, item.buyCurrency)));
    }
    detailBody.append(more);
    if (item.note) detailBody.append(element('p', item.note, 'train-note'));
    details.append(element('summary', '交易详情'), detailBody, action('删除交易记录', async () => {
      if (!confirm('删除「' + item.name + '」的交易记录？车库和跑车历史会保留。')) return;
      await save(current => {
        current.trades = current.trades.filter(record => record.id !== item.id);
      }, '交易记录已删除。');
    }, 'danger'));
    article.append(header, meta, details);
    return article;
  }

  function render() {
    const counts = new Map();
    for (const item of data.trades) counts.set(item.status, (counts.get(item.status) || 0) + 1);
    for (const option of filter.options) {
      option.textContent = option.value ? store.statuses[option.value] + '（' + (counts.get(option.value) || 0) + '）' : '全部状态';
    }
    const normalize = value => value.normalize('NFKC').toLowerCase().trim();
    const query = normalize(search.value);
    const matches = data.trades.filter(item => (!filter.value || item.status === filter.value) &&
      normalize([item.name, item.sku, item.location, item.channel, item.note].join(' ')).includes(query));
    byId('trade-count').textContent = matches.length + ' 条记录';
    list.replaceChildren(...(matches.length ? matches.map(renderTrade) : [
      element('p', data.trades.length ? '没有符合条件的记录。' : '还没有买卖记录。可以从已到手的车或一笔预订单开始。', 'empty')
    ]));
  }

  function openRecord(item, draft) {
    editingId = item?.id ?? null;
    form.reset();
    byId('trade-title').textContent = item ? '编辑交易记录' : '添加记录';
    form.querySelector('.form-status').textContent = '';
    const linked = form.elements.namedItem('garageId');
    linked.replaceChildren(new Option('暂不关联', ''));
    for (const train of data.garage.trains) {
      linked.add(new Option(train.name + (train.sku ? ' · ' + train.sku : ''), train.id));
    }
    if (item || draft) {
      for (const [field, value] of Object.entries(item || draft)) {
        const input = form.elements.namedItem(field);
        if (input) input.value = store.moneyFields.includes(field) && value !== null ? (value / 100).toFixed(2) : value ?? '';
      }
    }
    if (linked.selectedIndex === -1) linked.value = '';
    dialog.showModal();
  }

  function bindForm(formNode, panel, commit) {
    formNode.addEventListener('submit', async event => {
      event.preventDefault();
      const submit = formNode.querySelector('[type="submit"]');
      if (submit.disabled) return;
      submit.disabled = true;
      try {
        await commit(new FormData(formNode));
        panel.close();
      } catch (error) {
        formNode.querySelector('.form-status').textContent = error.message;
      } finally { submit.disabled = false; }
    });
  }

  for (const [value, label] of Object.entries(store.statuses)) {
    filter.add(new Option(label, value));
    byId('trade-status').add(new Option(label, value, value === 'owned'));
  }
  for (const name of ['buyCurrency', 'saleCurrency']) {
    for (const currency of store.currencies) form.elements.namedItem(name).add(new Option(currency, currency));
  }

  bindForm(form, dialog, async fields => {
    const id = editingId || store.newId();
    const item = Object.fromEntries(fields.entries());
    item.id = id;
    if (!item.name.trim()) throw new Error('请输入车名。');
    for (const field of store.moneyFields) item[field] = item[field] === '' ? null : Math.round(Number(item[field]) * 100);
    if (item.status === 'paid' && item.paidAmount === null) item.paidAmount = item.buyPrice;
    const existing = Boolean(editingId);
    await save(current => {
      if (existing) Object.assign(requireRecord(current, id), item);
      else current.trades.unshift(item);
    }, '买卖记录已保存。');
  });

  async function refresh() {
    const ticket = ++refreshVersion;
    try {
      const loaded = await store.load();
      if (ticket !== refreshVersion) return;
      data = loaded.data;
      render();
    } catch (error) { if (ticket === refreshVersion) notice(error.message, true); }
  }

  byId('trade-storage').textContent = store.local ? '本机 SQLite 数据库' : '当前浏览器存储';
  byId('local-collection').hidden = store.local;
  byId('add-trade').addEventListener('click', () => openRecord());
  filter.addEventListener('change', render);
  search.addEventListener('input', render);
  document.querySelectorAll('[data-close]').forEach(button => button.addEventListener('click', () => button.closest('dialog').close()));
  byId('export-collection').addEventListener('click', async () => {
    try { store.download((await store.load()).data); notice('已生成全部数据备份。'); }
    catch (error) { notice(error.message, true); }
  });
  const file = byId('collection-file');
  byId('import-collection').addEventListener('click', () => file.click());
  file.addEventListener('change', async () => {
    const selected = file.files[0];
    file.value = '';
    if (!selected) return;
    try {
      if (selected.size > store.limit) throw new Error('请选择 8 MB 以内的备份。');
      pendingImport = store.parse(await selected.text());
      const runs = window.RAIL_GARAGE.summarize(pendingImport.garage).runs;
      byId('collection-import-summary').textContent = '买卖记录 ' + pendingImport.trades.length +
        ' 条、车库列车 ' + pendingImport.garage.trains.length + ' 列、跑车记录 ' + runs + ' 条。';
      importDialog.querySelector('.form-status').textContent = '';
      importDialog.showModal();
    } catch (error) { notice(error.message, true); }
  });
  bindForm(byId('collection-import-form'), importDialog, async () => {
    const incoming = pendingImport;
    await save(current => store.merge(current, incoming), '已合并备份。');
  });
  window.addEventListener('storage', event => {
    if (event.key === store.key || !event.key) refresh();
  });
  window.addEventListener('focus', refresh);
  refresh().then(() => {
    const id = new URLSearchParams(location.search).get('train');
    const train = id && data.garage.trains.find(item => item.id === id);
    if (!train || dialog.open) return;
    const existing = data.trades.find(item => item.garageId === id);
    openRecord(existing, {
      garageId: id, name: train.name, sku: train.sku, status: 'owned', orderedOn: train.purchaseDate,
      buyPrice: train.price, buyCurrency: train.currency, note: train.note
    });
    history.replaceState(null, '', location.pathname);
  });
})();
