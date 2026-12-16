/* Root-image aware deck PNG exporter. Existing battle/deck functions are untouched. */
(() => {
'use strict';
const API='https://api.github.com/repos/Tom0-5/hololivecard-ver1/contents?ref=main';
let rootPromise;
const db=()=>window.HOLO_CARD_LIBRARY||{};
const norm=s=>String(s||'').normalize('NFKC').toLowerCase().replace(/\.(png|jpe?g|webp)$/i,'').replace(/[\s_\-（）()・]/g,'');
function rootFiles(){
 if(!rootPromise) rootPromise=fetch(API,{headers:{Accept:'application/vnd.github+json'}})
  .then(r=>{if(!r.ok)throw Error('GitHub API '+r.status);return r.json()})
  .then(a=>a.filter(x=>x.type==='file'&&/\.(png|jpe?g|webp)$/i.test(x.name)))
  .catch(e=>{console.warn('[image-export] root listing failed',e);return []});
 return rootPromise;
}
function load(src){return new Promise(resolve=>{
 if(!src||typeof src!=='string')return resolve(null);
 const im=new Image(); im.onload=()=>resolve(im); im.onerror=()=>resolve(null);
 try{const u=/^(data:|blob:|https?:)/i.test(src)?src:new URL(src.replace(/^\.?\//,''),document.baseURI).href;
 if(/^https?:/i.test(u)&&new URL(u).origin!==location.origin)im.crossOrigin='anonymous';
 im.src=u;}catch{resolve(null);}
});}
async function findImage(c,files){
 const map=window.HOLO_CARD_IMAGES||{}, raw=String(c.image||''), file=raw.split(/[?#]/)[0].split('/').pop(), id=String(c.id||''), no=String(c.cardNumber||'');
 const sources=[map[file],map[file?.toLowerCase()],map[id],map[id+'.png'],map[id+'.webp'],map[no],raw].filter(x=>typeof x==='string'&&x);
 for(const s of [...new Set(sources)]){const im=await load(s);if(im)return im;}
 if(no){
  const m=files.filter(f=>norm(f.name).includes(norm(no)));
  for(const f of m){const im=await load('./'+encodeURIComponent(f.name));if(im)return im;}
 }
 const names=[c.name,c.baseName,c.art?.name].filter(x=>typeof x==='string'&&x.length>=3).map(norm);
 for(const n of names){
  const m=files.filter(f=>{const fn=norm(f.name);return fn===n||fn.includes(n)||n.includes(fn);});
  if(m.length===1){const im=await load('./'+encodeURIComponent(m[0].name));if(im)return im;}
 }
 return null;
}
const pairs=v=>Array.isArray(v)?v:(v&&typeof v==='object'?Object.entries(v):[]);
function builderDeck(){
 const root=document.querySelector('#builder-summary');if(!root)return null;
 const main={},cheers={};
 root.querySelectorAll('.summary-zones > div').forEach((z,i)=>z.querySelectorAll('button[data-id]').forEach(b=>{
  const m=b.closest('p')?.textContent.match(/×\s*(\d+)/);if(m)(i===0?main:cheers)[b.dataset.id]=+m[1];
 }));
 return {name:root.querySelector('#draft-name')?.value||'マイデッキ',oshiId:root.querySelector('#draft-oshi')?.value||'',main,cheers};
}
function savedDeck(article){
 const name=article.querySelector('h3')?.textContent.trim();
 try{const a=JSON.parse(localStorage.getItem('holoca_user_decks_v1')||'[]');const d=Array.isArray(a)&&a.find(x=>x.name===name);if(d)return d;}catch{}
 return Object.values(window.HOLO_DECKS||{}).find(x=>x.name===name)||null;
}
function fallback(ctx,c,x,y,w,h){
 ctx.fillStyle='#eef2f7';ctx.fillRect(x,y,w,h);ctx.fillStyle='#172033';ctx.font='bold 14px sans-serif';
 ctx.fillText(String(c.name||'画像未登録').slice(0,14),x+7,y+30);ctx.font='11px sans-serif';ctx.fillText(c.cardNumber||'',x+7,y+h-8);
}
async function exportDeck(deck,b){
 if(!deck){alert('デッキ情報を取得できませんでした。');return;}
 const cards=db(),oshi=cards[deck.oshiId]||null;
 const main=pairs(deck.main).flatMap(([id,n])=>Array.from({length:Math.max(0,+n||0)},()=>cards[id]).filter(Boolean));
 const cheers=pairs(deck.cheers).flatMap(([id,n])=>Array.from({length:Math.max(0,+n||0)},()=>cards[id]).filter(Boolean));
 if(!oshi&&!main.length&&!cheers.length){alert('出力するカードがありません。');return;}
 const old=b.textContent;b.disabled=true;b.textContent='画像を検索中…';
 try{
  const files=await rootFiles(),unique=[...new Map([oshi,...main,...cheers].filter(Boolean).map(c=>[c.id,c])).values()];
  const map=new Map(await Promise.all(unique.map(async c=>[c.id,await findImage(c,files)])));
  const missing=unique.filter(c=>!map.get(c.id));
  const margin=34,w=112,h=157,g=10,cols=10,row=h+27, mr=Math.ceil(main.length/cols),cr=Math.ceil(cheers.length/cols);
  const my=margin+(oshi?215:0)+48,cy=my+32+mr*row+40,canvas=document.createElement('canvas');
  canvas.width=margin*2+cols*w+(cols-1)*g;canvas.height=cy+28+cr*row+margin;
  const ctx=canvas.getContext('2d');ctx.fillStyle='#101827';ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.fillStyle='white';ctx.font='bold 27px sans-serif';ctx.fillText(deck.name||'マイデッキ',margin,margin+27);
  ctx.fillStyle='#c4cfdd';ctx.font='14px sans-serif';ctx.fillText(`推し ${oshi?1:0}枚 / メイン ${main.length}枚 / エール ${cheers.length}枚`,margin,margin+52);
  const heading=(s,n,y)=>{ctx.fillStyle='white';ctx.font='bold 21px sans-serif';ctx.fillText(`${s} ${n}枚`,margin,y);};
  const draw=(c,x,y,i)=>{const im=map.get(c.id);if(im){ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();const z=Math.max(w/im.width,h/im.height),dw=im.width*z,dh=im.height*z;ctx.drawImage(im,x+(w-dw)/2,y+(h-dh)/2,dw,dh);ctx.restore();}else fallback(ctx,c,x,y,w,h);ctx.fillStyle='#f5c451';ctx.fillRect(x+w-22,y+3,19,17);ctx.fillStyle='#172033';ctx.font='bold 11px sans-serif';ctx.textAlign='center';ctx.fillText(String(i),x+w-12,y+15);ctx.textAlign='left';};
  if(oshi){heading('推しホロメン',1,margin+88);draw(oshi,margin,margin+100,1);}
  heading('メインデッキ',main.length,my);main.forEach((c,i)=>draw(c,margin+(i%cols)*(w+g),my+10+Math.floor(i/cols)*row,i+1));
  heading('エールデッキ',cheers.length,cy);cheers.forEach((c,i)=>draw(c,margin+(i%cols)*(w+g),cy+10+Math.floor(i/cols)*row,i+1));
  const blob=await new Promise(r=>canvas.toBlob(r,'image/png'));if(!blob)throw Error('PNGを作成できませんでした。');
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=(deck.name||'デッキ')+'_デッキ.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
  if(missing.length)alert('画像が見つからなかったカード：'+missing.length+'種類\n'+missing.map(c=>`${c.name||c.id} (${c.cardNumber||'番号なし'})`).join('\n'));
  else alert('すべてのカード画像を取得できました。');
 }catch(e){console.error(e);alert('画像出力に失敗しました：'+(e.message||e));}
 finally{b.disabled=false;b.textContent=old;}
}
document.addEventListener('click',e=>{
 const b=e.target.closest('#deck-image-export-builder,.deck-image-export-saved');if(!b)return;
 e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
 exportDeck(b.closest('article.saved-deck')?savedDeck(b.closest('article.saved-deck')):builderDeck(),b);
},true);
})();
