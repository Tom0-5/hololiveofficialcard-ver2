/* Connects the one-image-per-card JPEG folder to the existing simulator library.
 * Loaded after the base card scripts and before the engine/UI scripts.
 */
(() => {
  'use strict';
  const MANIFEST_URL = new URL('./cards-jpg-manifest.json', document.baseURI).href;
  const COLOR = {'白':'white','緑':'green','赤':'red','青':'blue','紫':'purple','黄':'yellow','無':'colorless'};
  const LEVEL = {'Debut':1,'1st':2,'2nd':3};
  const TYPE_KIND = type => {
    if (type === '推しホロメン') return 'oshi';
    if (type === 'エール') return 'cheer';
    if (type === 'ホロメン' || type === 'Buzzホロメン') return 'holomem';
    if (String(type || '').startsWith('サポート')) return 'support';
    return 'support';
  };
  const supportSubtype = type => {
    for (const key of ['アイテム','イベント','ツール','マスコット','ファン','スタッフ']) {
      if (String(type || '').includes(key)) return key === 'アイテム' ? 'item' : key === 'イベント' ? 'event' : key;
    }
    return 'event';
  };
  const fetchManifest = () => {
    try {
      const request = new XMLHttpRequest();
      request.open('GET', MANIFEST_URL, false);
      request.send(null);
      if (request.status < 200 || request.status >= 300) throw new Error(`HTTP ${request.status}`);
      return JSON.parse(request.responseText);
    } catch (error) {
      console.error('[cards-jpg-loader] カード対応表を読み込めません', {path:MANIFEST_URL,error:String(error)});
      return null;
    }
  };
  const manifest = fetchManifest();
  const db = window.HOLO_CARD_LIBRARY || (window.HOLO_CARD_LIBRARY = {});
  const imageMap = window.HOLO_CARD_IMAGES || (window.HOLO_CARD_IMAGES = {});
  if (!manifest || !Array.isArray(manifest.cards)) {
    console.error('[cards-jpg-loader] cards-jpg-manifest.json の形式が正しくありません', {path:MANIFEST_URL});
    return;
  }
  let added = 0, updated = 0;
  for (const row of manifest.cards) {
    if (!row?.number || !row.imageFile) continue;
    const image = `./${row.imageFile.replace(/^\.\//,'')}`;
    const existing = Object.values(db).find(card => String(card.cardNumber || '').toUpperCase() === String(row.number).toUpperCase());
    if (existing) {
      existing.image = image;
      existing.catalogInfo = row;
      imageMap[`${existing.id}.png`] = image;
      imageMap[`${existing.id}.webp`] = image;
      imageMap[`${row.number}.png`] = image;
      imageMap[`${row.number}.jpg`] = image;
      updated++;
      continue;
    }
    const kind = TYPE_KIND(row.type);
    const colorLabel = String(row.color || '').trim();
    const color = COLOR[colorLabel] || (colorLabel ? colorLabel.toLowerCase() : '');
    const officialText = [row.keywordText,row.artsText,row.extraText].filter(Boolean).join('\n');
    const subtype = kind === 'support' ? supportSubtype(row.type) : undefined;
    const card = {
      id: `catalog-${row.number}`,
      cardNumber: row.number,
      name: row.name || row.number,
      kind,
      level: kind === 'holomem' ? (LEVEL[row.bloomLevel] || 0) : undefined,
      hp: kind === 'holomem' ? (Number(row.hp) || 0) : undefined,
      life: kind === 'oshi' ? 5 : undefined,
      color,
      colorLabel,
      tags: Array.isArray(row.tags) ? row.tags : [],
      baseName: row.name || row.number,
      subtype,
      limited: String(row.type || '').includes('LIMITED'),
      art: kind === 'holomem' ? {name:'公式カード情報',power:0,cost:{}} : undefined,
      effect: '',
      officialText,
      officialUrl: row.officialRecordId ? `https://hololive-official-cardgame.com/cardlist/?id=${encodeURIComponent(row.officialRecordId)}&view=text` : `https://hololive-official-cardgame.com/cardlist/cardsearch/?keyword=${encodeURIComponent(row.number)}`,
      catalogOnly: true,
      incomplete: true,
      product: row.product || '',
      rarity: row.rarity || '',
      image
    };
    db[card.id] = card;
    imageMap[`${row.number}.png`] = image;
    imageMap[`${row.number}.jpg`] = image;
    added++;
  }
  window.HOLO_CARD_CATALOG_COUNTS = {manifest:manifest.cards.length,added,updated};
  console.info('[cards-jpg-loader] カード画像とカード番号を登録しました', window.HOLO_CARD_CATALOG_COUNTS);
})();
