/*
 * Connect the one-card-per-JPEG catalog to the simulator's card library.
 * This must run after cards.js and the card expansion files, and before
 * card-registry.js, decks.js, script.js, and site.js.
 */
(() => {
  'use strict';

<<<<<<< Updated upstream
  const manifestUrl = new URL('./cards-jpg-manifest.json?v=normal-pc-base-20261217-1', document.baseURI).href;
=======
  const manifestUrl = new URL('./cards-jpg-manifest.json', document.baseURI).href;
>>>>>>> Stashed changes
  const colors = {'白':'white','緑':'green','赤':'red','青':'blue','紫':'purple','黄':'yellow','◇':'colorless'};
  const levels = {'Debut':1,'1st':2,'2nd':3};
  const kinds = new Set(['oshi','holomem','support','cheer']);

  function kindFor(type) {
    if (type === '推しホロメン') return 'oshi';
    if (type === 'エール') return 'cheer';
    if (type === 'ホロメン' || type === 'Buzzホロメン') return 'holomem';
    if (String(type || '').startsWith('サポート')) return 'support';
    return null;
  }

  function subtypeFor(type) {
    const value = String(type || '');
    if (value.includes('LIMITED')) return 'limited';
    if (value.includes('アイテム')) return 'item';
    if (value.includes('ツール')) return 'tool';
    if (value.includes('マスコット')) return 'mascot';
    if (value.includes('ファン')) return 'fan';
    if (value.includes('スタッフ')) return 'staff';
    return 'event';
  }

  function colorFor(label) {
    const value = String(label || '').trim();
    if (colors[value]) return colors[value];
    // Multi-color holomem are still catalogued with their first color; keep
    // the full official label separately for display and card details.
    const first = value.match(/[白緑赤青紫黄◇]/)?.[0];
    return colors[first] || '';
  }

  function loadManifest() {
    try {
      const request = new XMLHttpRequest();
      request.open('GET', manifestUrl, false);
      request.send(null);
      if (request.status < 200 || request.status >= 300) throw new Error(`HTTP ${request.status}`);
      return JSON.parse(request.responseText);
    } catch (error) {
      console.error('[cards-jpg-loader] カード対応表を読み込めません', {path:manifestUrl,error:String(error)});
      return null;
    }
  }

  const manifest = loadManifest();
  const db = window.HOLO_CARD_LIBRARY || (window.HOLO_CARD_LIBRARY = {});
  const imageMap = window.HOLO_CARD_IMAGES || (window.HOLO_CARD_IMAGES = {});
  if (!manifest || !Array.isArray(manifest.cards)) {
    console.error('[cards-jpg-loader] cards-jpg-manifest.json に cards 配列がありません', {path:manifestUrl});
    return;
  }

  let added = 0, updated = 0, invalid = 0;
  const missingFields = [];
  for (const row of manifest.cards) {
    if (!row?.number || !row?.imageFile || !row?.type) { invalid++; continue; }
    const kind = kindFor(row.type);
    if (!kind || !kinds.has(kind)) {
      missingFields.push({number:row.number,type:row.type});
      continue;
    }
    const image = `./${String(row.imageFile).replace(/^\.\//,'')}`;
    const number = String(row.number).trim();
    const existing = Object.values(db).filter(card => String(card.cardNumber || '').toUpperCase() === number.toUpperCase());

    if (existing.length) {
      // Preserve engine stats/effects for cards already implemented.
      for (const card of existing) {
        card.image = image;
        card.catalogInfo = row;
        imageMap[`${card.id}.png`] = image;
        imageMap[`${card.id}.webp`] = image;
      }
      imageMap[`${number}.png`] = image;
      imageMap[`${number}.jpg`] = image;
      updated++;
      continue;
    }

    const colorLabel = String(row.color || '').trim();
    const tags = Array.isArray(row.tags) ? row.tags.map(tag => String(tag).replace(/^#/,'').trim()).filter(Boolean) : [];
    const card = {
      id:`catalog-${number}`,
      cardNumber:number,
      name:String(row.name || number),
      kind,
      image,
      color:colorFor(colorLabel),
      colorLabel,
      tags,
      generation:tags.find(tag => /期生$/.test(tag)) || '',
      baseName:String(row.name || number),
      product:row.product || '',
      rarity:row.rarity || '',
      officialText:[row.keywordText,row.artsText,row.extraText].filter(Boolean).join('\n'),
      officialUrl:`https://hololive-official-cardgame.com/cardlist/cardsearch/?keyword=${encodeURIComponent(number)}`,
      imageSourceUrl:row.sourceUrl || '',
      catalogOnly:true,
      incomplete:true
    };
    if (kind === 'holomem') {
      card.level = levels[row.bloomLevel] || 0;
      card.hp = Number(row.hp) || 0;
      card.art = {name:'公式カード情報',power:0,cost:{}};
      card.buzz = row.type === 'Buzzホロメン';
      card.extra = String(row.extraText || '').includes('何枚でも') ? 'unlimited_deck' : undefined;
    } else if (kind === 'oshi') {
      card.life = 5;
    } else if (kind === 'support') {
      card.subtype = subtypeFor(row.type);
      card.limited = String(row.type).includes('LIMITED');
    }

    db[card.id] = card;
    imageMap[`${number}.png`] = image;
    imageMap[`${number}.jpg`] = image;
    added++;
  }

  window.HOLO_CARD_CATALOG_COUNTS = {manifest:manifest.cards.length,added,updated,invalid,unmappedTypes:missingFields.length};
  if (missingFields.length) console.error('[cards-jpg-loader] 未対応のカード分類', missingFields);
  console.info('[cards-jpg-loader] カード画像とカード情報を登録しました', window.HOLO_CARD_CATALOG_COUNTS);
})();
