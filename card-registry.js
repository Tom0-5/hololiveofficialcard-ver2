/* Dynamic card registry for DECKLOG imports.
 * Persists discovered card records and image URLs in localStorage.
 * Load after cards.js and before decks.js/script.js/site.js.
 */
(() => {
  'use strict';

  const CARD_KEY = 'holoca_external_cards_v1';
  const IMAGE_KEY = 'holoca_external_images_v1';
  const OFFICIAL_SEARCH = 'https://hololive-official-cardgame.com/cardlist/cardsearch/';
  const JINA_PREFIX = 'https://r.jina.ai/http://';

  const read = (key, fallback) => {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
    catch { return fallback; }
  };
  const write = (key, value) => localStorage.setItem(key, JSON.stringify(value));
  const normalize = value => String(value || '').toUpperCase()
    .replace(/[_ -](?:C|U|R|RR|SR|OSR|OUR|UR|SEC|PR|P)$/i, '')
    .replace(/[^A-Z0-9-]/g, '');
  const safeId = value => String(value || 'UNKNOWN').replace(/[^A-Za-z0-9_-]/g, '_');
  const escapeRegExp = value => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  function officialUrl(cardNumber) {
    return `${OFFICIAL_SEARCH}?keyword=${encodeURIComponent(cardNumber)}`;
  }

  function restore() {
    window.HOLO_CARD_LIBRARY = window.HOLO_CARD_LIBRARY || {};
    window.HOLO_CARD_IMAGES = window.HOLO_CARD_IMAGES || {};
    const cards = read(CARD_KEY, {});
    const images = read(IMAGE_KEY, {});
    Object.assign(window.HOLO_CARD_IMAGES, images);
    for (const [id, card] of Object.entries(cards)) {
      const image = images[id] || images[`${id}.png`] || images[`${id}.webp`] || card.image || null;
      window.HOLO_CARD_LIBRARY[id] = {...card, image};
    }
  }

  function findUrl(value, cardNumber = '') {
    let text = '';
    try { text = typeof value === 'string' ? value : JSON.stringify(value); } catch {}
    if (!text) return '';
    const urls = text.match(/https?:\\?\/\\?\/[^\s"'<>\\]+/gi) || [];
    const number = normalize(cardNumber).toLowerCase();
    const candidates = urls.map(x => x.replaceAll('\\/', '/').replace(/[),.;]+$/, ''))
      .filter(x => /\.(?:png|jpe?g|webp)(?:\?|$)/i.test(x));
    return candidates.find(x => !number || normalize(decodeURIComponent(x)).toLowerCase().includes(number)) || candidates[0] || '';
  }

  function inferKind(text) {
    const value = String(text || '');
    if (/推しホロメン|oshi/i.test(value)) return 'oshi';
    if (/エール(?:デッキ)?|cheer/i.test(value)) return 'cheer';
    if (/サポート|LIMITED|イベント|アイテム|スタッフ|support/i.test(value)) return 'support';
    return 'holomem';
  }

  function inferLevel(text) {
    const value = String(text || '');
    if (/\b2nd\b/i.test(value)) return 3;
    if (/\b1st\b/i.test(value)) return 2;
    if (/Debut/i.test(value)) return 1;
    return 0;
  }

  async function fetchOfficialText(cardNumber) {
    const target = officialUrl(cardNumber);
    const mirror = `${JINA_PREFIX}${target.replace(/^https?:\/\//, '')}`;
    const response = await fetch(mirror, {credentials: 'omit', cache: 'no-store'});
    if (!response.ok) throw new Error(`公式カード検索の取得に失敗しました (${response.status})`);
    return {text: await response.text(), target};
  }

  function parseOfficial(text, cardNumber) {
    const normalized = normalize(cardNumber);
    const aroundMatch = text.match(new RegExp(`.{0,700}${escapeRegExp(cardNumber)}.{0,1600}`, 'is'));
    const around = aroundMatch?.[0] || text;
    const image = findUrl(around, normalized) || findUrl(text, normalized);
    const lines = around.split(/\r?\n/).map(x => x.replace(/^#+\s*/, '').trim()).filter(Boolean);
    let name = lines.find(line => line !== cardNumber && line.length <= 80 && !/^https?:/i.test(line) && !/^Image\b/i.test(line));
    if (!name || /カードリスト|検索条件|keyword/i.test(name)) name = `未登録カード ${cardNumber}`;
    return {name, image, kind: inferKind(around), level: inferLevel(around), sourceText: around.slice(0, 4000)};
  }

  function store(card) {
    const cards = read(CARD_KEY, {});
    const images = read(IMAGE_KEY, {});
    cards[card.id] = {...card};
    if (card.image) {
      images[card.id] = card.image;
      images[`${card.id}.png`] = card.image;
      images[`${card.id}.webp`] = card.image;
      window.HOLO_CARD_IMAGES[card.id] = card.image;
      window.HOLO_CARD_IMAGES[`${card.id}.png`] = card.image;
      window.HOLO_CARD_IMAGES[`${card.id}.webp`] = card.image;
    }
    write(CARD_KEY, cards);
    write(IMAGE_KEY, images);
    window.HOLO_CARD_LIBRARY[card.id] = card;
    return card;
  }

  async function resolve(row) {
    const number = String(row?.number || row?.cardNumber || '').trim();
    if (!number) throw new Error('カード番号がありません。');
    const normalized = normalize(number);
    const existing = Object.values(window.HOLO_CARD_LIBRARY || {}).find(c => normalize(c.cardNumber) === normalized);
    if (existing) return existing;

    const rawImage = findUrl(row?.raw || row, normalized);
    let official = {name: row?.name || `未登録カード ${number}`, image: rawImage, kind: inferKind(JSON.stringify(row || {})), level: 0};
    try {
      const fetched = await fetchOfficialText(number);
      official = {...official, ...parseOfficial(fetched.text, number)};
      if (rawImage) official.image = rawImage;
    } catch (error) {
      official.lookupError = error.message;
    }

    let id = safeId(row?.id || `${number}_${official.kind === 'oshi' ? 'OSR' : 'AUTO'}`);
    if (window.HOLO_CARD_LIBRARY[id]) id = `${id}_${Date.now()}`;
    const kind = official.kind;
    const card = {
      id,
      cardNumber: number,
      name: row?.name || official.name || `未登録カード ${number}`,
      kind,
      level: kind === 'holomem' ? (official.level || 1) : undefined,
      hp: kind === 'holomem' ? 0 : undefined,
      color: '',
      tags: [],
      baseName: row?.name || official.name || number,
      subtype: kind === 'support' ? 'event' : undefined,
      art: kind === 'holomem' ? {name: '未登録', power: 0, cost: {}} : undefined,
      effect: '',
      image: official.image || null,
      officialUrl: officialUrl(number),
      external: true,
      incomplete: true,
      lookupError: official.lookupError || ''
    };
    return store(card);
  }

  function exportRegistry() {
    const payload = {
      generatedAt: new Date().toISOString(),
      cards: read(CARD_KEY, {}),
      images: read(IMAGE_KEY, {})
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'holoca-external-cards.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  function clearRegistry() {
    localStorage.removeItem(CARD_KEY);
    localStorage.removeItem(IMAGE_KEY);
  }

  restore();
  window.HOLO_CARD_REGISTRY = {resolve, store, restore, exportRegistry, clearRegistry, officialUrl, normalize};
})();
