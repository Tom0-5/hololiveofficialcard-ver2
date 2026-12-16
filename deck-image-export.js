/* Hololive OCG deck PNG exporter.
 * Image paths are mapped to the actual filenames found in the supplied repository ZIP.
 * Battle engine, deck import, deck save and card registry are not modified.
 */
(() => {
'use strict';
const DB = () => window.HOLO_CARD_LIBRARY || {};
const STORE = 'holoca_user_decks_v1';
const REPO = 'Tom0-5/hololivecard-ver1';
const TREE_API = `https://api.github.com/repos/${REPO}/git/trees/main?recursive=1`;
let treePromise = null;

const FILE_BY_ID = {
  'hBP05-074_C': 'フレンドリーパソコン.png',
  'hBP05-074_P_04': 'サマーフレンドリーパソコン.png'
};
const FILE_BY_CARD = {
  'hBP01-088': 'ムーナエクストラデビュー.png',
  'hBP01-090': 'ムーナエール加速デビュー.png',
  'hBP06-049': 'ムーナコラボエール加速.png',
  'hBP06-053': 'ムーナコラボ2nd.png',
  'hBP08-054': 'ムーナ2ndブルエフェ.png',
  'hBP09-059': 'ムーナギフトデビュー.png',
  'hBP09-060': 'ムーナブルエフェ1st.png',
  'hBP09-061': 'ムーナコラボ1st.png',
  'hBP09-062': 'ムーナギフト2nd.png',
  'hBP06-006': 'ムーナ推し.png',
  'hBP05-080': 'サマーSorAZセレブレーション.png',
  'hBP06-090': 'ブルームステージ.png',
  'hBP06-095': 'AREA15.png',
  'hSD14-010': 'holoANさやかさん.png',
  'hBP05-074': 'サマーフレンドリーパソコン.png'
};
const normalize = s => String(s || '').normalize('NFKC').toLowerCase()
  .replace(/\.(png|jpe?g|webp)$/i, '').replace(/[\s_\-（）()・]/g, '');
const basename = s => String(s || '').split(/[?#]/)[0].replace(/\\/g, '/').split('/').pop();
const encodePath = p => p.split('/').map(encodeURIComponent).join('/');
const localRepoUrl = p => `https://${location.host}${location.pathname.replace(/[^/]*$/, '')}${encodePath(p)}`;
const rawRepoUrl = p => `https://raw.githubusercontent.com/${REPO}/main/${encodePath(p)}`;

function getTree() {
  if (!treePromise) {
    treePromise = fetch(TREE_API, {headers:{Accept:'application/vnd.github+json'}})
      .then(r => { if (!r.ok) throw new Error(`GitHub API ${r.status}`); return r.json(); })
      .then(data => {
        if (data.truncated) console.warn('[deck-image-export] Git tree response was truncated.');
        return (data.tree || []).filter(x => x.type === 'blob' && /\.(png|jpe?g|webp)$/i.test(x.path));
      })
      .catch(err => { console.warn('[deck-image-export] GitHub image index unavailable:', err); return []; });
  }
  return treePromise;
}
function loadImage(src) {
  return new Promise(resolve => {
    if (!src || typeof src !== 'string') return resolve(null);
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    try {
      const url = /^(data:|blob:|https?:)/i.test(src)
        ? src : new URL(src.replace(/^\.?\//, ''), document.baseURI).href;
      if (/^https?:/i.test(url) && new URL(url).origin !== location.origin) img.crossOrigin = 'anonymous';
      img.src = url;
    } catch { resolve(null); }
  });
}
function getRegisteredSources(card) {
  const map = window.HOLO_CARD_IMAGES || {};
  const raw = card.image || '';
  const file = basename(raw);
  const id = String(card.id || '');
  const number = String(card.cardNumber || '');
  return [...new Set([
    map[file], map[file.toLowerCase()], map[id], map[`${id}.png`], map[`${id}.webp`],
    map[number], map[`${number}.png`], raw
  ].filter(v => typeof v === 'string' && v.trim()))];
}
async function findImage(card, files) {
  // 1. Exact registered URL/data URI.
  for (const src of getRegisteredSources(card)) {
    const img = await loadImage(src);
    if (img) return img;
  }
  // 2. Exact filenames known from the actual uploaded ZIP.
  const exact = FILE_BY_ID[String(card.id || '')] || FILE_BY_CARD[String(card.cardNumber || '').toLowerCase()];
  if (exact) {
    const img = await loadImage(localRepoUrl(exact));
    if (img) return img;
    const raw = await loadImage(rawRepoUrl(exact));
    if (raw) return raw;
  }
  // 3. Exact card number in any folder/filename, including rarity suffixes.
  const number = normalize(card.cardNumber);
  if (number) {
    const matches = files.filter(f => normalize(basename(f.path)).includes(number));
    for (const f of matches) {
      const img = await loadImage(localRepoUrl(f.path)) || await loadImage(rawRepoUrl(f.path));
      if (img) return img;
    }
  }
  // 4. Filename/card-name matching. Do not choose ambiguous matches.
  const names = [card.name, card.baseName].filter(v => typeof v === 'string' && v.trim().length >= 4).map(normalize);
  for (const name of names) {
    const matches = files.filter(f => {
      const fn = normalize(basename(f.path));
      return fn === name || fn.includes(name) || name.includes(fn);
    });
    if (matches.length === 1) {
      const img = await loadImage(localRepoUrl(matches[0].path)) || await loadImage(rawRepoUrl(matches[0].path));
      if (img) return img;
    }
  }
  // 5. Blue cheer fallback. hY04-001_C is the actual card ID in cheer-cards.js.
  if (card.kind === 'cheer' && normalize(card.cardNumber) === 'hy04001') {
    const candidates = [
      'https://hololive-official-cardgame.com/wp-content/images/cardlist/COMMON/hY04-001_C.png',
      'https://hololive-official-cardgame.com/wp-content/images/cardlist/hY04/hY04-001_C.png'
    ];
    for (const src of candidates) {
      const img = await loadImage(src);
      if (img) return img;
    }
  }
  return null;
}
const entries = v => Array.isArray(v) ? v : (v && typeof v === 'object' ? Object.entries(v) : []);
function canonicalCheerId(id) { return id === 'blue-cheer' ? 'hY04-001_C' : id; }
function normalizeDeck(d) {
  if (!d) return null;
  return {
    name: d.name || 'マイデッキ',
    oshiId: d.oshiId || '',
    main: entries(d.main).map(([id,n]) => [id, Math.max(0, Math.floor(Number(n)||0))]).filter(x=>x[1]),
    cheers: entries(d.cheers).map(([id,n]) => [canonicalCheerId(id), Math.max(0, Math.floor(Number(n)||0))]).filter(x=>x[1])
  };
}
function readBuilderDeck() {
  const root = document.querySelector('#builder-summary');
  if (!root) return null;
  const main = {}, cheers = {};
  root.querySelectorAll('.summary-zones > div').forEach((zone, index) => {
    zone.querySelectorAll('button[data-id]').forEach(button => {
      const match = button.closest('p')?.textContent.match(/×\s*(\d+)/);
      if (match) (index === 0 ? main : cheers)[button.dataset.id] = Number(match[1]);
    });
  });
  return normalizeDeck({
    name: root.querySelector('#draft-name')?.value || 'マイデッキ',
    oshiId: root.querySelector('#draft-oshi')?.value || '',
    main, cheers
  });
}
function readSavedDeck(article) {
  const name = article.querySelector('h3')?.textContent.trim();
  try {
    const list = JSON.parse(localStorage.getItem(STORE) || '[]');
    const deck = Array.isArray(list) && list.find(x => x.name === name);
    if (deck) return normalizeDeck(deck);
  } catch {}
  return Object.values(window.HOLO_DECKS || {}).map(normalizeDeck).find(d => d && d.name === name) || null;
}
function rounded(ctx,x,y,w,h,r=7) {
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x,y,w,h,r); else ctx.rect(x,y,w,h);
}
function drawFallback(ctx, card, x, y, w, h) {
  ctx.fillStyle = '#eef2f7'; rounded(ctx,x,y,w,h); ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.rect(x+8,y+12,w-16,h-24); ctx.clip();
  ctx.fillStyle = '#1d2939'; ctx.font = 'bold 15px sans-serif';
  const text = String(card.name || '画像未登録'), max = w-20;
  let line = '', lines = [];
  for (const ch of text) {
    if (ctx.measureText(line+ch).width > max && line) { lines.push(line); line = ch; }
    else line += ch;
  }
  if (line) lines.push(line);
  lines.slice(0,5).forEach((v,i)=>ctx.fillText(v,x+10,y+38+i*21));
  ctx.font = '11px sans-serif'; ctx.fillText(card.cardNumber || '',x+10,y+h-12);
  ctx.restore();
}
async function exportDeck(input, button) {
  const deck = normalizeDeck(input);
  if (!deck) { alert('デッキ情報を取得できませんでした。'); return; }
  const db = DB();
  const oshi = db[deck.oshiId] || null;
  const main = deck.main.flatMap(([id,n]) => Array.from({length:n},()=>db[id]).filter(Boolean));
  const cheers = deck.cheers.flatMap(([id,n]) => Array.from({length:n},()=>db[id]).filter(Boolean));
  if (!oshi && !main.length && !cheers.length) { alert('出力するカードがありません。'); return; }
  const oldText = button?.textContent;
  if (button) { button.disabled = true; button.textContent = '画像を検索中…'; }
  try {
    const files = await getTree();
    const unique = [...new Map([oshi,...main,...cheers].filter(Boolean).map(c=>[c.id,c])).values()];
    const pairs = await Promise.all(unique.map(async c=>[c.id,await findImage(c,files)]));
    const imageMap = new Map(pairs);
    const missing = unique.filter(c=>!imageMap.get(c.id));
    const margin=34,cw=140,ch=196,gap=10,cols=8,rowH=ch+27;
    const mainRows=Math.ceil(main.length/cols),cheerRows=Math.ceil(cheers.length/cols);
    const titleY=margin+54,oshiHeadingY=titleY+42,oshiY=oshiHeadingY+18;
    const mainHeadingY=oshi?oshiY+ch+38:titleY+48;
    const mainY=mainHeadingY+18,cheerHeadingY=mainY+mainRows*rowH+35,cheerY=cheerHeadingY+18;
    const canvas=document.createElement('canvas');
    canvas.width=margin*2+cols*cw+(cols-1)*gap;
    canvas.height=cheerY+cheerRows*rowH+margin;
    const ctx=canvas.getContext('2d');
    if(!ctx) throw new Error('Canvasを利用できません。');
    ctx.fillStyle='#101827';ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.fillStyle='#fff';ctx.font='bold 27px sans-serif';ctx.fillText(deck.name,margin,margin+27);
    ctx.fillStyle='#c4cfdd';ctx.font='14px sans-serif';
    ctx.fillText(`推し ${oshi?1:0}枚 / メイン ${main.length}枚 / エール ${cheers.length}枚`,margin,titleY);
    const heading=(label,count,y)=>{ctx.fillStyle='#fff';ctx.font='bold 21px sans-serif';ctx.fillText(`${label} ${count}枚`,margin,y);};
    function draw(card,x,y,index) {
      const img=imageMap.get(card.id);
      if(img) {
        ctx.save();rounded(ctx,x,y,cw,ch,6);ctx.clip();
        const scale=Math.max(cw/img.width,ch/img.height),w=img.width*scale,h=img.height*scale;
        ctx.drawImage(img,x+(cw-w)/2,y+(ch-h)/2,w,h);ctx.restore();
      } else drawFallback(ctx,card,x,y,cw,ch);
      ctx.fillStyle='#f5c451';rounded(ctx,x+cw-23,y+3,20,18,4);ctx.fill();
      ctx.fillStyle='#172033';ctx.font='bold 11px sans-serif';ctx.textAlign='center';
      ctx.fillText(String(index),x+cw-13,y+16);ctx.textAlign='left';
    }
    if(oshi){heading('推しホロメン',1,oshiHeadingY);draw(oshi,margin,oshiY,1);}
    heading('メインデッキ',main.length,mainHeadingY);
    main.forEach((c,i)=>draw(c,margin+(i%cols)*(cw+gap),mainY+Math.floor(i/cols)*rowH,i+1));
    heading('エールデッキ',cheers.length,cheerHeadingY);
    cheers.forEach((c,i)=>draw(c,margin+(i%cols)*(cw+gap),cheerY+Math.floor(i/cols)*rowH,i+1));
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
    if(!blob) throw new Error('PNGの生成に失敗しました。');
    const url=URL.createObjectURL(blob),a=document.createElement('a');
    a.href=url;a.download=`${deck.name.replace(/[\\/:*?"<>|]/g,'_')}_デッキ.png`;
    document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
    if(missing.length) {
      missing.forEach(c=>console.error('[deck-image-export] 画像を読み込めませんでした', {
        id:c.id, cardNumber:c.cardNumber, imagePath:c.image||'(未設定)'
      }));
      alert(`画像が見つからなかったカード：${missing.length}種類\n`+
        missing.map(c=>`${c.name||c.id}（${c.cardNumber||'番号なし'}）\n画像パス: ${c.image||'(未設定)'}`).join('\n'));
    }
    else alert('すべてのカード画像を取得できました。');
  } catch(err) {
    console.error('[deck-image-export]',err);
    alert(`画像出力に失敗しました。\n${err.message||err}`);
  } finally {
    if(button){button.disabled=false;button.textContent=oldText||'デッキ画像を出力（PNG）';}
  }
}
function addExportButtons() {
  const summary=document.querySelector('#builder-summary');
  if(summary&&!summary.querySelector('#deck-image-export-builder')) {
    const b=document.createElement('button');b.id='deck-image-export-builder';b.className='primary';
    b.type='button';b.textContent='デッキ画像を出力（PNG）';
    b.addEventListener('click',()=>exportDeck(readBuilderDeck(),b));
    const save=summary.querySelector('#save-draft');if(save)save.after(b);else summary.append(b);
  }
  document.querySelectorAll('#decks-list article.saved-deck').forEach(article=>{
    if(article.querySelector('.deck-image-export-saved'))return;
    const b=document.createElement('button');b.className='deck-image-export-saved';
    b.type='button';b.textContent='デッキ画像を出力（PNG）';
    b.addEventListener('click',()=>exportDeck(readSavedDeck(article),b));article.append(b);
  });
}
function init() {
  const summary=document.querySelector('#builder-summary'),list=document.querySelector('#decks-list');
  if(summary)new MutationObserver(addExportButtons).observe(summary,{childList:true,subtree:true});
  if(list)new MutationObserver(addExportButtons).observe(list,{childList:true,subtree:true});
  addExportButtons();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});
else init();
})();
