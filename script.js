/* GitHub Pages edition. Pure browser JavaScript: no Python/server required. */
const $ = (s) => document.querySelector(s);
const CARD_LIBRARY = window.HOLO_CARD_LIBRARY||{};
const DECK_LIBRARY = window.HOLO_DECKS||{};
let activeDeckId='kronii', cpuDeckId='kronii';
let uid=0;
function makeCard(def){
  const instanceId=++uid;
  const runtimeKind=def.kind==='holomem'?'holomen':def.kind==='support'?(def.limited?'limited':def.subtype==='item'?'item':'support'):def.kind;
  return {...structuredClone(def),uid:instanceId,lineageId:instanceId,id:def.id,name:def.name,kind:runtimeKind,level:def.level||0,hp:def.hp||0,maxHp:def.hp||0,power:def.art?.power||0,artsCost:Object.values(def.art?.cost||{}).reduce((a,b)=>a+b,0),effect:def.effect||'',cheers:[],stack:[],resting:false,buff:0,base:def.baseName||null,tags:[...(def.tags||[])]};
}
function shuffle(cards){for(let i=cards.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[cards[i],cards[j]]=[cards[j],cards[i]];}return cards;}
function cloneDeck(deckId){const recipe=DECK_LIBRARY[deckId];if(!recipe)throw new Error(`デッキID「${deckId}」が見つかりません。`);return shuffle(recipe.main.flatMap(([cardId,count])=>Array.from({length:count},()=>{const def=CARD_LIBRARY[cardId];if(!def)throw new Error(`カードID「${cardId}」がカードデータにありません。`);return makeCard(def);})));}
function player(name,bot=false,deckId=activeDeckId){const recipe=DECK_LIBRARY[deckId];return {name,bot,deckId,deck:cloneDeck(deckId),hand:[],life:[],cheerDeck:shuffle(recipe.cheers.flatMap(([cardId,count])=>Array.from({length:count},()=>makeCard(CARD_LIBRARY[cardId])))),center:null,collab:null,back:[],archive:[],holo:[],oshi:makeCard(CARD_LIBRARY[recipe.oshiId]),turnCount:0,limited:false,idArea15Active:false,collabUsed:false,oshiUsed:false,spOshiUsed:false,firstPlayer:false,extraTurnPending:false,placedThisTurn:new Set(),bloomedThisTurn:new Set()};}
let G=null, selected=null, selectedStage=null, pending=null;
function log(msg,t=''){const el=document.createElement('div');el.className='log-line '+t;el.textContent=`[${new Date().toLocaleTimeString('ja-JP',{hour:'2-digit',minute:'2-digit'})}] ${msg}`;$('#log').prepend(el);}
function shuffleDraw(p,n){const out=[];while(n--&&p.deck.length){const c=p.deck.pop();p.hand.push(c);out.push(c);}return out;}
function redrawSeven(p){
  p.deck.push(...p.hand);
  p.hand=[];
  shuffle(p.deck);
  shuffleDraw(p,7);
}
function finalizeOpeningHand(p,debut,additionalRedraws=0){
  if(!debut)return false;
  const bottom=[];
  for(let i=0;i<additionalRedraws;i++){
    if(p.hand.length){
      const [card]=p.hand.splice(Math.floor(Math.random()*p.hand.length),1);
      bottom.push(card);
    }
  }
  if(bottom.length)p.deck.unshift(...bottom);
  p.center=debut;
  p.hand=p.hand.filter(c=>c!==debut);
  sortHand(p);
  return true;
}
function dealBotOpeningHand(p){
  shuffleDraw(p,7);
  let debut=p.hand.find(c=>c.kind==='holomen'&&c.level===1);
  if(!debut){
    redrawSeven(p);
    debut=p.hand.find(c=>c.kind==='holomen'&&c.level===1);
    let additionalRedraws=0;
    while(!debut&&additionalRedraws<6){
      additionalRedraws++;
      redrawSeven(p);
      debut=p.hand.find(c=>c.kind==='holomen'&&c.level===1);
    }
    if(!debut)return false;
    return finalizeOpeningHand(p,debut,additionalRedraws);
  }
  return finalizeOpeningHand(p,debut,0);
}
function showHumanMulliganDialog(p,onComplete){
  const dlg=$('#mulligan-dialog');
  const desc=$('#mulligan-description');
  const list=$('#mulligan-hand');
  const keepBtn=$('#mulligan-keep-btn');
  const redrawBtn=$('#mulligan-redraw-btn');
  let optionalUsed=false;
  let additionalRedraws=0;

  const renderMulliganView=()=>{
    sortHand(p);
    const debuts=p.hand.filter(c=>c.kind==='holomen'&&c.level===1);
    const hasDebut=debuts.length>0;
    list.innerHTML='';
    p.hand.forEach(c=>{
      const wrap=document.createElement('div');
      wrap.className='mulligan-card-wrap';
      const cardEl=renderCard(c);
      cardEl.type='button';
      cardEl.addEventListener('click',()=>openCard(c));
      wrap.append(cardEl);
      if(c===debuts[0]){
        const badge=document.createElement('span');
        badge.className='mulligan-card-badge';
        badge.textContent='センター配置候補';
        wrap.append(badge);
      }
      list.append(wrap);
    });

    if(hasDebut){
      keepBtn.disabled=false;
      keepBtn.textContent='この手札で開始';
      if(!optionalUsed){
        redrawBtn.disabled=false;
        redrawBtn.textContent='引き直す（1回まで）';
        desc.textContent='初期手札7枚を確認してください。Debutホロメンがあるためこのまま開始できます（1回だけ引き直しも可能です）。';
      }else{
        redrawBtn.disabled=true;
        redrawBtn.textContent='引き直し済み';
        desc.textContent='引き直し後の手札7枚です。「この手札で開始」を押して対戦を始めてください。';
      }
    }else{
      keepBtn.disabled=true;
      keepBtn.textContent='Debutなし（開始不可）';
      if(!optionalUsed){
        redrawBtn.disabled=false;
        redrawBtn.textContent='引き直す（Debutなし・ペナルティなし）';
        desc.textContent='手札にDebutホロメンがありません。手札をすべてデッキに戻して7枚引き直してください。';
      }else if(additionalRedraws<6){
        redrawBtn.disabled=false;
        redrawBtn.textContent=`再引き直し（残り${6-additionalRedraws}回）`;
        desc.textContent=`手札にDebutホロメンがありません。再引き直しを行います（引き直し回数：${additionalRedraws}回 / 開始時に同数デッキ下へ戻します）。`;
      }else{
        redrawBtn.disabled=true;
        redrawBtn.textContent='引き直し上限到達';
        desc.textContent='6回引き直してもDebutホロメンが見つかりませんでした。';
        setTimeout(()=>{if(dlg.open)dlg.close();onComplete(false);},600);
      }
    }
  };

  keepBtn.onclick=()=>{
    const debut=p.hand.find(c=>c.kind==='holomen'&&c.level===1);
    if(!debut)return;
    if(dlg.open)dlg.close();
    onComplete(finalizeOpeningHand(p,debut,additionalRedraws));
  };

  redrawBtn.onclick=()=>{
    const hasDebut=p.hand.some(c=>c.kind==='holomen'&&c.level===1);
    if(hasDebut){
      if(optionalUsed)return;
      optionalUsed=true;
      redrawSeven(p);
      log('初期手札を1回引き直しました。');
    }else if(!optionalUsed){
      optionalUsed=true;
      redrawSeven(p);
      log('Debutホロメンがなかったため初期手札を引き直しました。');
    }else if(additionalRedraws<6){
      additionalRedraws++;
      redrawSeven(p);
      log(`Debutホロメンがないため再引き直しを行いました（${additionalRedraws}回目）。`);
    }
    renderMulliganView();
  };

  dlg.oncancel=(e)=>e.preventDefault();
  renderMulliganView();
  if(!dlg.open)dlg.showModal();
}
function allStage(p){return [['センター',p.center],['コラボ',p.collab],...p.back.map((c,i)=>[`バック${i+1}`,c])].filter(x=>x[1]);}
function stageCount(p){return allStage(p).length;}
function hasSpace(p){return stageCount(p)<6&&p.back.length<5;}
function canUseArts(card){if(card.cheers.length<card.artsCost)return false;for(const [color,count] of Object.entries(card.art?.cost||{})){if(color==='colorless')continue;if(card.cheers.filter(ch=>ch.color===color).length<count)return false;}return true;}
function sortHand(p){const rank=c=>c.kind==='holomen'?c.level:c.kind==='item'?4:c.kind==='cheer'?5:6;p.hand.sort((a,b)=>rank(a)-rank(b)||a.name.localeCompare(b.name,'ja'));}
function inspectDeck(deckId){
  const errors=[],warnings=[],recipe=DECK_LIBRARY[deckId];let mainCount=0,holomenCount=0,supportCount=0,cheerCount=0;
  if(!recipe)return {ok:false,errors:[`デッキID「${deckId||'未選択'}」がデッキデータにありません。`],recipe:null,mainCount,holomenCount,supportCount,cheerCount};
  const tally=(entries,zone)=>{
    if(!Array.isArray(entries)){errors.push(`${zone}のリストがありません。`);return;}
    for(const entry of entries){
      if(!Array.isArray(entry)||entry.length!==2){errors.push(`${zone}に不正なカード指定があります。`);continue;}
      const [id,count]=entry,card=CARD_LIBRARY[id];
      if(!Number.isInteger(count)||count<1){errors.push(`${id}の枚数が不正です。`);continue;}
      if(zone==='メインデッキ')mainCount+=count;else cheerCount+=count;
      if(!card){errors.push(`カードID「${id}」がカードデータにありません。`);continue;}
      if(zone==='メインデッキ'){
        if(card.kind==='holomem')holomenCount+=count;
        else if(card.kind==='support'){supportCount+=count;if(!isSupportEffectImplemented(card))warnings.push(`${card.name}（${card.cardNumber||card.id}）`);}
        else errors.push(`${card.name}はメインデッキに使用できない種類です。`);
      }else if(card.kind!=='cheer')errors.push(`${card.name}はエールデッキに使用できない種類です。`);
    }
  };
  tally(recipe.main,'メインデッキ');tally(recipe.cheers,'エールデッキ');
  if(mainCount!==50)errors.push(`メインデッキは50枚必要です（現在${mainCount}枚）。`);
  if(cheerCount!==20)errors.push(`エールデッキは20枚必要です（現在${cheerCount}枚）。`);
  if(CARD_LIBRARY[recipe.oshiId]?.kind!=='oshi')errors.push(`推しカードID「${recipe.oshiId||'未設定'}」が見つかりません。`);
  return {ok:errors.length===0,errors,warnings:[...new Set(warnings)],recipe,mainCount,holomenCount,supportCount,cheerCount};
}
function renderDeckSummary(){
  const root=$('#deck-summary');if(!root)return;root.innerHTML='';
  for(const [owner,selectId,fallbackId] of [['あなた','human-deck-select',activeDeckId],['CPU','cpu-deck-select',cpuDeckId]]){
    const id=$(`#${selectId}`)?.value||fallbackId,audit=inspectDeck(id),box=document.createElement('div');box.className=`deck-summary-item ${audit.ok?'valid':'invalid'}`;
    const title=document.createElement('strong');title.textContent=`${owner}：${audit.recipe?.name||id||'デッキ未選択'}`;
    const oshiCount=CARD_LIBRARY[audit.recipe?.oshiId]?.kind==='oshi'?1:0;
    const counts=document.createElement('span');counts.textContent=`推し ${oshiCount}枚 ／ メイン ${audit.mainCount}枚（ホロメン ${audit.holomenCount}・サポート ${audit.supportCount}）／ エール ${audit.cheerCount}枚`;
    box.append(title,counts);
    if(audit.recipe){const details=document.createElement('details'),summary=document.createElement('summary');summary.textContent='カード名と枚数';details.append(summary);const list=document.createElement('ul');
      for(const [zone,entries] of [['メイン',audit.recipe.main],['エール',audit.recipe.cheers]])for(const [cardId,count] of Array.isArray(entries)?entries:[]){const item=document.createElement('li');item.textContent=`${CARD_LIBRARY[cardId]?.name||cardId} ×${count}（${zone}）`;list.append(item);}details.append(list);box.append(details);}
    if(audit.errors.length){const error=document.createElement('span');error.className='deck-summary-error';error.textContent=audit.errors.join(' ');box.append(error);}
    if(audit.warnings?.length){const warning=document.createElement('span');warning.className='deck-summary-warning';warning.textContent=`対戦効果未実装（使用不可）：${audit.warnings.join('、')}`;box.append(warning);}
    root.append(box);
  }
}
function showDeckStartError(message){
  G=null;$('#turn-label').textContent='対戦開始できません';$('#phase-label').textContent='デッキデータエラー';$('#message').textContent=message;
  $('#human-status').textContent='対戦未開始';$('#bot-status').textContent='対戦未開始';for(const id of ['human-deck','bot-deck','human-cheer-deck','bot-cheer-deck'])$('#'+id).textContent='未読込';$('#human-stage').innerHTML='';$('#bot-stage').innerHTML='';$('#human-oshi').innerHTML='';$('#bot-oshi').innerHTML='';$('#hand').innerHTML='';
  for(const id of ['oshi-btn','sp-oshi-btn','collab-btn','attach-btn','attack-btn','end-btn'])$('#'+id).disabled=true;
  log(message,'bad');
}
function populateDeckSelectors(){
  for(const id of ['human-deck-select','cpu-deck-select']){const select=$(`#${id}`);if(!select)continue;const prior=select.value;select.innerHTML='';for(const [deckId,deck] of Object.entries(DECK_LIBRARY)){const option=document.createElement('option');option.value=deckId;option.textContent=deck.name;select.append(option);}if(DECK_LIBRARY[prior])select.value=prior;}
  if($('#human-deck-select')&&DECK_LIBRARY[activeDeckId])$('#human-deck-select').value=activeDeckId;
  if($('#cpu-deck-select')&&DECK_LIBRARY[cpuDeckId])$('#cpu-deck-select').value=cpuDeckId;
  renderDeckSummary();
}
function exportDeck(){
  const id=$('#human-deck-select')?.value||activeDeckId,recipe=DECK_LIBRARY[id];if(!recipe)return;
  const payload={schemaVersion:1,id:recipe.id,name:recipe.name,oshiId:recipe.oshiId,main:recipe.main,cheers:recipe.cheers};
  const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download=`${recipe.name.replace(/[\\/:*?"<>|]/g,'-')}.json`;a.click();URL.revokeObjectURL(url);
}
async function importDeckFile(file){
  if(!file)return;
  try{
    const raw=JSON.parse(await file.text()),main=raw.main,cheers=raw.cheers,oshi=CARD_LIBRARY[raw.oshiId];
    if(!Array.isArray(main)||!Array.isArray(cheers)||oshi?.kind!=='oshi')throw new Error('デッキ形式、または推しカードIDが正しくありません。');
    const validate=(list,expected,kinds,label)=>{
      let total=0;const byNumber=new Map();
      for(const entry of list){
        if(!Array.isArray(entry)||entry.length!==2)throw new Error(`${label}のカード指定が不正です。`);
        const [id,count]=entry,card=CARD_LIBRARY[id];
        if(!card||!kinds.includes(card.kind)||!Number.isInteger(count)||count<1)throw new Error(`${id} は${label}に使えないか、枚数が不正です。`);
        total+=count;if(card.kind!=='cheer'&&card.extra!=='unlimited_deck')byNumber.set(card.cardNumber,(byNumber.get(card.cardNumber)||0)+count);
      }
      if(total!==expected)throw new Error(`${label}は${expected}枚にしてください（現在${total}枚）。`);
      for(const [number,count] of byNumber)if(count>4)throw new Error(`${number} は同じカード番号で最大4枚です。`);
    };
    validate(main,50,['holomem','support'],'メインデッキ');validate(cheers,20,['cheer'],'エールデッキ');
    if(!main.some(([id])=>CARD_LIBRARY[id]?.kind==='holomem'&&CARD_LIBRARY[id].level===1))throw new Error('メインデッキにDebutホロメンが必要です。');
    const base=(String(raw.name||'カスタムデッキ').toLowerCase().replace(/[^a-z0-9-]+/g,'-').replace(/^-|-$/g,'')||'custom');let id=base,n=2;while(DECK_LIBRARY[id])id=`${base}-${n++}`;
    DECK_LIBRARY[id]={id,name:String(raw.name||'カスタムデッキ'),oshiId:raw.oshiId,main,cheers};activeDeckId=id;
    populateDeckSelectors();$('#human-deck-select').value=id;setup();log(`${DECK_LIBRARY[id].name}を読み込みました。`,'good');
  }catch(error){alert(`デッキを読み込めませんでした。${error.message}`);}
}
function setup(){
  const humanChoice=$('#human-deck-select')?.value;
  const cpuChoice=$('#cpu-deck-select')?.value;
  if(humanChoice&&DECK_LIBRARY[humanChoice])activeDeckId=humanChoice;
  if(cpuChoice&&DECK_LIBRARY[cpuChoice])cpuDeckId=cpuChoice;
  const humanAudit=inspectDeck(activeDeckId),cpuAudit=inspectDeck(cpuDeckId);renderDeckSummary();
  if(!humanAudit.ok||!cpuAudit.ok){showDeckStartError(`デッキを読み込めません。${[...humanAudit.errors.map(x=>`あなた: ${x}`),...cpuAudit.errors.map(x=>`CPU: ${x}`)].join(' ')}`);return false;}
  uid=0;
  try{G={human:player('あなた',false,activeDeckId),bot:player('CPU',true,cpuDeckId),turn:1,current:null,gameOver:false,winner:null,phase:'準備'};}
  catch(error){showDeckStartError(`カードの生成に失敗しました。${error.message}`);return false;}
  if(G.human.deck.length!==50||G.bot.deck.length!==50||G.human.cheerDeck.length!==20||G.bot.cheerDeck.length!==20){showDeckStartError(`生成枚数が不正です（あなた: メイン${G.human.deck.length}/50・エール${G.human.cheerDeck.length}/20、CPU: メイン${G.bot.deck.length}/50・エール${G.bot.cheerDeck.length}/20）。`);return false;}
  for(const p of [G.human,G.bot]){
    for(let i=0;i<5;i++)p.life.push(p.cheerDeck.pop());
  }
  dealBotOpeningHand(G.bot);
  if(!G.bot.center){
    finish(G.human,'CPUの初期手札にDebutホロメンが6回見つかりませんでした');
    return;
  }
  shuffleDraw(G.human,7);
  G.phase='初期手札確認';
  render();
  showHumanMulliganDialog(G.human,(ok)=>{
    if(!ok||!G.human.center){
      finish(G.bot,'初期手札のDebut確認を6回繰り返しても見つかりませんでした');
      return;
    }
    G.current=Math.random()<.5?G.human:G.bot;
    G.human.firstPlayer=G.current===G.human;
    G.bot.firstPlayer=G.current===G.bot;
    log(`先攻は${G.current.name}です。あなたは${G.human===G.current?'先攻':'後攻'}。`,'good');
    log('読み込み確認：各デッキの推し1枚、メイン50枚、エール20枚。','good');
    log('初期配置が完了しました。カードをタップして操作してください。');
    beginTurn();
  });
}
function beginTurn(){
  if(G.gameOver)return;
  const p=G.current,opp=other(p);if(!p.life.length){finish(opp);return;}
  p.turnCount++;
  if(p.turnCount>1){
    G.phase='リセットステップ';
    for(const [,card] of allStage(p)){card.resting=false;card.buff=0;}
    if(p.collab){
      const collab=p.collab;p.collab=null;
      if(p.back.length<5){p.back.push(collab);collab.resting=true;log(`${p.name}のコラボホロメンをバックへ戻し、お休みにしました。`);}
      else{p.collab=collab;log('バックが5枚のため、コラボホロメンを戻せませんでした。','warn');}
    }
    if(!p.center&&p.back.length){let index=p.back.findIndex(card=>!card.resting);if(index<0)index=0;p.center=p.back.splice(index,1)[0];log(`${p.name}のセンターに${p.center.name}を移動しました。`);}
  }
  p.limited=false;p.collabUsed=false;p.oshiUsed=false;p.performanceStarted=false;p.placedThisTurn.clear();p.bloomedThisTurn.clear();
  G.phase='手札ステップ';const drawn=shuffleDraw(p,1);
  if(!drawn.length){finish(opp,'デッキ切れ');return;}
  G.phase='エールステップ';
  log(`${p.name}のエールステップを開始します。`);
  const cheerTargets=allStage(p);
  if(p.cheerDeck.length>0&&cheerTargets.length>0){
    if(p.bot){
      const target=p.center||cheerTargets[0][1];
      const cheer=p.cheerDeck.pop();
      target.cheers.push(cheer);
      log(`CPUのエールステップ：${cheer.name}を${target.name}に付与しました。`,'good');
      continueTurn(p);
    }else{
      render();
      showChoices('エールステップ','エールデッキの一番上を確認し、付けるホロメンを選んでください。',cheerTargets.map(([label,card])=>({label,card})),it=>{
        const cheer=p.cheerDeck.pop();
        if(!cheer){log('エールデッキにカードがありません。','warn');continueTurn(p);return;}
        it.card.cheers.push(cheer);
        log(`${cheer.name}を${it.card.name}に付与しました。`,'good');
        continueTurn(p);
      });
    }
  }else{
    if(!p.cheerDeck.length)log(`${p.name}のエールデッキが0枚のため、エールを付与せず次のステップへ進みます。`,'warn');
    else log(`${p.name}のステージにホロメンがいないため、エールを付与できません。`,'warn');
    continueTurn(p);
  }
}
function continueTurn(p){G.phase='メインフェイズ';log(`${p.name}のターン開始。リセット、ドロー、エールを処理しました。`);if(p.bot){render();setTimeout(botTurn,650);}else render();}
function other(p){return p===G.human?G.bot:G.human;}
function isFirstPlayerOpeningTurn(p){return p.firstPlayer&&p.turnCount===1;}
function finish(winner,reason='ライフが0になりました'){G.gameOver=true;G.winner=winner;G.phase='ゲーム終了';log(`${winner?winner.name+'の勝利':'引き分け'}！ (${reason})`,'good');render();}
function renderCard(c,compact=false){
  const holo=c.kind==='holomen';
  const el=document.createElement('button');el.className=`card ${c.kind==='limited'?'limited':c.kind==='item'||c.kind==='support'?'support':c.kind==='cheer'?'cheer':''} ${c.resting?'resting':''}`;el.setAttribute('aria-label',c.name);
  el.innerHTML=`<img class="card-image" alt=""><span class="card-type">${holo?['','DEBUT','1st','2nd'][c.level]:c.kind==='limited'?'LIMITED':c.kind==='item'?'ITEM':c.kind==='support'?'SUPPORT':c.kind==='oshi'?'推し':'CHEER'}</span><span class="card-name"></span><span class="card-stats"></span><span class="card-footer"><span>${holo?`HP ${c.hp}/${c.maxHp}`:c.kind==='cheer'?'エール':c.kind==='oshi'?'LIFE 5':'サポート'}</span><span>${holo?`ATK ${c.power+c.buff}`:''}</span></span><span class="cheers">${holo?`エール ${c.artsCost}/${c.cheers.length}（必要/所持）`:''}</span>`;
  const img=el.querySelector('.card-image');if(c.image){img.src=c.image;img.alt=c.name;img.onerror=()=>{console.error('[battle-card-image] カード画像を読み込めません',{cardId:c.id,cardNumber:c.cardNumber,cardName:c.name,imagePath:c.image,resolvedUrl:img.currentSrc||img.src});img.remove();el.classList.add('image-missing');};}else{console.error('[battle-card-image] カード画像パスが設定されていません',{cardId:c.id,cardNumber:c.cardNumber,cardName:c.name});img.remove();el.classList.add('image-missing');}
  el.querySelector('.card-name').textContent=c.name;
  el.querySelector('.card-stats').textContent=holo?`アーツ ${c.power+c.buff} / 必要 ${c.artsCost}枚`:c.kind==='limited'?'LIMITED サポート':c.kind==='item'?'アイテムサポート':c.kind==='oshi'?'推しホロメン':'サポート';
  return el;
}
function renderStage(p,root){root.innerHTML='';const slots=[['センター',p.center,'center'],['コラボ',p.collab,'collab'],...Array.from({length:5},(_,i)=>[`バック${i+1}`,p.back[i]||null,`back:${i}`])];for(const [label,c,key] of slots){const slot=document.createElement('div');slot.className='stage-slot'+(c?' filled':'')+(selectedStage?.p===p&&selectedStage?.key===key?' selected':'');slot.innerHTML=`<span class="slot-name">${label}</span>`;if(c){const card=renderCard(c);card.addEventListener('click',()=>openCard(c,{p,key,label}));slot.append(card);}else slot.insertAdjacentHTML('beforeend','<span class="empty">空き</span>');if(p===G.human)slot.addEventListener('click',e=>{if(e.target===slot){selectedStage={p,key,label};render();}});root.append(slot);}}
function renderOshi(p,root){root.innerHTML='';const card=renderCard(p.oshi);card.classList.add('oshi-card');card.addEventListener('click',()=>openCard(p.oshi));root.append(card);}
function render(){
  if(!G)return;
  $('#turn-label').textContent=G.current?`${G.current.name}（${G.current.firstPlayer?'先攻':'後攻'}・${G.current.turnCount}ターン目） · 全体 ${G.turn}`:'対戦終了';
  $('#phase-label').textContent=G.phase;
  $('#message').textContent=G.gameOver?`${G.winner?.name||'引き分け'}：対戦終了`:G.current===G.human?'あなたの操作を選択してください':'CPUが考えています';
  $('#human-status').textContent=`ライフ ${G.human.life.length} / デッキ ${G.human.deck.length}`;
  $('#bot-status').textContent=`ライフ ${G.bot.life.length} / デッキ ${G.bot.deck.length}`;
  $('#human-deck').textContent=G.human.deck.length;$('#bot-deck').textContent=G.bot.deck.length;
  $('#human-cheer-deck').textContent=G.human.cheerDeck.length;$('#bot-cheer-deck').textContent=G.bot.cheerDeck.length;
  $('#human-power').textContent=`ホロパワー ${G.human.holo.length}`;$('#bot-power').textContent=`ホロパワー ${G.bot.holo.length}`;
  $('#hand-count').textContent=`${G.human.hand.length}枚`;
  renderStage(G.bot,$('#bot-stage'));renderStage(G.human,$('#human-stage'));
  renderOshi(G.bot,$('#bot-oshi'));renderOshi(G.human,$('#human-oshi'));
  const hand=$('#hand');hand.innerHTML='';sortHand(G.human);
  G.human.hand.forEach(c=>{const el=renderCard(c);if(selected===c)el.classList.add('selected');el.addEventListener('click',()=>openCard(c));hand.append(el);});
  const active=G.current===G.human&&!G.gameOver;
  for(const id of ['collab-btn','attach-btn','attack-btn','end-btn','oshi-btn','sp-oshi-btn'])$('#'+id).disabled=!active;
  $('#collab-btn').disabled=!active||G.human.performanceStarted||!!G.human.collab||G.human.collabUsed;
  $('#oshi-btn').disabled=!active||G.human.performanceStarted||G.human.oshiUsed||G.human.holo.length<(G.human.oshi.skill?.cost||Infinity);
  const sp=G.human.oshi.spSkill,condition=sp?.condition;
  $('#sp-oshi-btn').disabled=!active||G.human.performanceStarted||G.human.spOshiUsed||G.human.holo.length<(sp?.cost||Infinity)||G.human.center?.level!==condition?.level||G.human.center?.base!==condition?.baseName;
  const canAttack=!isFirstPlayerOpeningTurn(G.human)&&[G.human.center,G.human.collab].some(card=>card&&!card.resting&&canUseArts(card)&&G.bot.center);$('#attack-btn').disabled=!active||!canAttack;$('#new-game').disabled=false;$('#export-deck').disabled=false;$('#import-deck').disabled=false;
}
function openCard(c,stage=null){
  selected=c;selectedStage=stage;const dlg=$('#card-dialog');$('#dialog-card').innerHTML='';
  const layout=document.createElement('div');layout.className='detail-layout';layout.append(renderCard(c));
  const details=document.createElement('div');details.className='detail-text';const h=document.createElement('h2');h.textContent=c.name;details.append(h);
  const p=document.createElement('p');
  if(c.kind==='holomen'){
    const cost=Object.entries(c.art?.cost||{}).map(([color,count])=>`${color}×${count}`).join('、')||'なし';
    p.textContent=`レベル：${['','Debut','1st','2nd'][c.level]}\nHP：${c.hp}/${c.maxHp}\nアーツ：${c.art?.name||''} ${c.power+c.buff}\n必要エール：${cost}（合計${c.artsCost}）\n所持エール：${c.cheers.map(ch=>ch.name).join('、')||'なし'}\nタグ：${c.tags.join(' ')}\n状態：${c.resting?'お休み':'活動可能'}\n効果：${effectText(c.art?.effect||c.bloomEffect||c.collabEffect||c.gift||c.effect)}`;
  }else if(c.kind==='oshi')p.textContent=`推しスキル：${c.skill?.effect||'なし'}（ホロパワー ${c.skill?.cost||0}）\nSP推しスキル：${c.spSkill?.effect||'なし'}（ホロパワー ${c.spSkill?.cost||0}）`;
  else p.textContent=`種類：${c.kind==='limited'?'LIMITEDサポート':'サポート'}\n効果：${effectText(c.effect)}`;
  details.append(p);layout.append(details);$('#dialog-card').append(layout);
  const actions=$('#dialog-actions');actions.innerHTML='';
  const add=(label,fn,disabled=false)=>{const b=document.createElement('button');b.textContent=label;b.disabled=disabled;b.addEventListener('click',()=>{dlg.close();fn();});actions.append(b);};
  add('カード詳細',()=>showInfo(c));
  if(stage&&stage.p===G.human&&c.kind==='holomen'){
    if(stage.key==='center'||stage.key==='collab')add('アーツを使用',()=>useArts(c),G.current!==G.human||c.resting||!canUseArts(c)||isFirstPlayerOpeningTurn(G.human));
    if(stage.key.startsWith('back:'))add('コラボに移動',()=>collabCard(Number(stage.key.split(':')[1])),G.current!==G.human||G.human.performanceStarted||G.human.collab!==null||c.resting||G.human.collabUsed||!G.human.deck.length);
  }else if(!stage&&c.kind==='holomen'){
    if(c.level>1)add('Bloom',()=>chooseBloomTarget(c),G.current!==G.human||G.human.turnCount===1||G.human.performanceStarted||!allStage(G.human).some(([,target])=>!canBloom(target,c,G.human)));
    else add('場に出す',()=>playDebut(c),G.current!==G.human||G.human.performanceStarted||!hasSpace(G.human));
  }else if(!stage&&['limited','item','support'].includes(c.kind))add(isSupportEffectImplemented(c)?'効果を使用':'効果未実装',()=>useSupport(c),!isSupportEffectImplemented(c)||G.current!==G.human||G.human.performanceStarted||(c.limited&&(isFirstPlayerOpeningTurn(G.human)||G.human.limited)));
  add('閉じる',()=>{});dlg.showModal();render();
}
function showInfo(c){log(`${c.name}：${effectText(c.effect)}`);}
function effectText(e){return ({
  debut_cheer_move:'このホロメンのエールを他の#Promiseへ移動。',promise_cheer_move:'ステージのエールを他の#Promiseへ付け替え。',kronii_second_turn_bloom:'後攻最初のターンに手札の1stクロニーでセンターをBloom。',rewind_opponent_back:'相手のバックをDebutに戻し、ダメージをなくしてエールを残す。',
  promise_cheer_accel:'同色のエールをエールデッキから#Promiseへ送る。',promise_arts_plus_20:'Bloom時、選んだホロメンのアーツ+20。',promise_arts_plus_50:'Bloom時、選んだホロメンのアーツ+50。',center_bloom_under:'パフォーマンスステップ開始時、下のカードで別の同名ホロメンをBloom。',
  gift_arts:'エールを他の#Promiseへ付け替え、推し条件で追加ダメージ。',buzz_cheer:'エールデッキの一番上をPromise Buzzへ送る。',fast_forward_bloom:'アーツ後、このターンに出したDebutを手札の1stでBloom。',
  manager_draw:'手札をデッキに戻してシャッフルし、5枚引く。',switch_opponent_center:'相手センターとバックを入れ替える。',giri_waru:'条件に応じて手札を戻し、4枚引く。',promise_search:'Promiseホロメンを2枚まで探し、条件を満たすとアーツ+20。',normal_pc:'Debutをデッキからステージに出してシャッフル。',friendly_pc:'エクストラDebutを最大2枚出し、条件で手札をデッキ下へ。',sub_pc:'デッキ上5枚からLIMITEDサポートを手札へ。',soraz_celebration:'2枚引き、デッキ上5枚から1stホロメン1枚を手札に加える。',bloom_stage:'2枚引く。ライフ4以下なら、このターンDebutからBloomした1stをもう一度Bloomできる。',identify_area_15:'#ID1期生が2枚手札に加わる。エールデッキ0枚なら条件を満たすダウン時に相手ライフを追加で1枚減らす。',holoan:'3枚引く。',oshi_draw_bottom_two:'デッキの下から2枚引き、手札1枚をアーカイブ。',oshi_extra_turn:'センターが条件を満たす場合、追加ターン。'
})[e]||'カード画像と公式カード情報を確認してください。';}
const IMPLEMENTED_SUPPORT_EFFECTS=new Set(['manager_draw','switch_opponent_center','giri_waru','promise_search','normal_pc','friendly_pc','sub_pc','soraz_celebration','bloom_stage','identify_area_15','holoan']);
function isSupportEffectImplemented(card){return IMPLEMENTED_SUPPORT_EFFECTS.has(card.effect);}
function showChoices(title,desc,items,onPick){$('#choice-title').textContent=title;$('#choice-description').textContent=desc;const list=$('#choice-list');list.innerHTML='';items.forEach((item,i)=>{const b=document.createElement('button');b.className='choice-item';if(item.card){b.append(renderCard(item.card));const s=document.createElement('span');s.textContent=item.label||item.card.name;b.append(s);}else b.textContent=item.label; b.addEventListener('click',()=>{$('#choice-dialog').close();onPick(item,i);});list.append(b);});$('#choice-dialog').showModal();}
function cardChoiceItems(cards){
  const totals=new Map();for(const card of cards)totals.set(card.id,(totals.get(card.id)||0)+1);
  return cards.map(card=>({card,label:`${card.name}（残り${totals.get(card.id)}枚）`}));
}function playDebut(c,p=G.human){
  if(G.current!==p||p.performanceStarted)return log('メインステップ中にのみDebutを出せます。','warn');
  if(c.level!==1||!p.hand.includes(c))return log('手札のDebutホロメンを選択してください。','warn');
  if(!hasSpace(p))return log('盤面の上限（合計6枚・バック5枚）です。','warn');
  p.hand=p.hand.filter(x=>x!==c);p.back.push(c);p.placedThisTurn.add(c.lineageId||c.uid);
  log(`${p.name}が${c.name}をバックに出しました。`,'good');render();
}
function canBloom(target,next,p=G.human,options={}){
  if(typeof options==='boolean')options={allowFirst:options};
  if(p.performanceStarted&&!options.allowPerformanceBloom)return 'パフォーマンスステップ開始後はBloomできません。';
  if(p.turnCount===1&&!options.allowFirst)return '自分の最初のターンはBloomできません。';
  if(p.placedThisTurn.has(target.lineageId||target.uid)&&!options.allowPlaced)return 'このターンにステージへ出たホロメンはBloomできません。';
  if(p.bloomedThisTurn.has(target.lineageId||target.uid)&&!options.allowRepeat)return '同じホロメンへこのターン2回Bloomできません。';
  if(target.level===1&&next.level!==2)return 'Debutには1stを重ねてください。';
  if(target.level===2&&next.level<2)return '1stには1stまたは2ndを重ねてください。';
  if(target.level===3&&next.level!==3)return '2ndには2ndを重ねてください。';
  if(target.base!==next.base)return 'カード名が異なります。';
  if(next.maxHp<=target.maxHp-target.hp)return '受けているダメージ以下のHPのカードにはBloomできません。';
  return '';
}
function chooseBloomTarget(c){
  const targets=allStage(G.human).filter(([,t])=>!canBloom(t,c,G.human));
  if(!targets.length)return log('Bloomできる対象がありません。','warn');
  showChoices('Bloomする対象','重ねるホロメンを選択してください。',targets.map(([label,card])=>({label,card})),item=>doBloom(item.card,c));
}
function bloomCardOnStage(p,target,c,options={}){
  if(typeof options==='boolean')options={allowFirst:options};
  const err=canBloom(target,c,p,options);if(err){log(err,'warn');return null;}
  const pos=allStage(p).find(([,x])=>x===target)?.[0];if(!pos)return null;
  c.hp=c.maxHp-(target.maxHp-target.hp);c.cheers=target.cheers;c.stack=[...target.stack,target];
  c.lineageId=target.lineageId||target.uid;c.resting=target.resting;c.buff=target.buff;
  p.hand=p.hand.filter(x=>x!==c);
  if(pos==='センター')p.center=c;else if(pos==='コラボ')p.collab=c;else p.back[Number(pos.replace('バック',''))-1]=c;
  p.bloomedThisTurn.add(c.lineageId||c.uid);
  log(`${p.name}の${pos}で${target.name}から${c.name}へBloomしました。`,'good');
  if(!options.deferEffect)bloomEffect(c,p,options.onEffectDone||(()=>{}));else options.onEffectDone?.();
  render();return c;
}
function doBloom(target,c,options={}){return bloomCardOnStage(G.human,target,c,options);}
const BLOOM_EFFECTS={
  promise_arts_plus_20:(card,p,done)=>applyBloomBuff(p,20,done,card),
  promise_arts_plus_50:(card,p,done)=>applyBloomBuff(p,50,done,card),
  promise_cheer_accel:(card,p,done)=>{
    const sources=allStage(p).filter(([,x])=>x.tags.includes('Promise'));
    if(!sources.length||!p.cheerDeck.length){done();return;}
    const chooseSource=source=>{
      const matching=p.cheerDeck.filter(ch=>ch.color===source.card.color);
      if(!matching.length){log(`エールデッキに${source.card.color}エールがありません。`,'warn');done();return;}
      const chooseCheer=it=>{
        const targets=allStage(p).filter(([,x])=>x.tags.includes('Promise'));
        if(!targets.length){done();return;}
        const attach=target=>{const index=p.cheerDeck.lastIndexOf(it.card);if(index<0){done();return;}const [cheer]=p.cheerDeck.splice(index,1);target.card.cheers.push(cheer);log(`${source.card.name}と同色のエールを${target.card.name}に付けました。`,'good');shuffle(p.cheerDeck);render();done();};
        if(p.bot)attach({card:targets[0][1]});else showChoices('エール加速','エールを付ける#Promiseホロメンを選択してください。',targets.map(([label,card])=>({label,card})),attach);
      };
      if(p.bot)chooseCheer({card:matching[0]});else showChoices('エール加速',`${source.card.name}と同色のエールを選んでください（${matching.length}枚）。`,cardChoiceItems(matching),chooseCheer);
    };
    if(p.bot)chooseSource({card:sources[0][1]});else showChoices('エール加速','同色判定に使う#Promiseホロメンを選んでください。',sources.map(([label,card])=>({label,card})),chooseSource);
  }
};
const COLLAB_EFFECTS={
  kronii_second_turn_bloom:(card,p)=>{
    if(p.turnCount!==1||p.firstPlayer){log('後攻最初のターンではないため、コラボ効果は使えません。');return;}
    const targets=p.center&&p.center.base===card.base?[['センター',p.center]]:[];
    const choices=targets.flatMap(([label,target])=>p.hand.filter(next=>next.kind==='holomen'&&next.level===2&&canBloom(target,next,p,{allowFirst:true})==='').map(next=>({target,next,label:`${label}：${next.name}`})));
    if(!choices.length){log('手札にBloom可能な1stホロメンがありません。');return;}
    const pick=it=>bloomCardOnStage(p,it.target,it.next,{allowFirst:true});
    if(p.bot)pick(choices[0]);else showChoices('後攻1ターン目のコラボ','手札の1stを使ってオーロ・クロニーをBloomできます。',choices.map(x=>({card:x.next,label:x.label,_pick:x})),it=>it._pick&&pick(it._pick));
  },
  promise_cheer_move:(card,p)=>chooseCheerMove(card,p),
  rewind_opponent_back:(card,p)=>rewindOpponentBack(p)
};
const ART_EFFECTS={
  debut_cheer_move:(card,p,attack)=>moveCheerFromCard(card,p,attack,true),
  promise_cheer_top:(card,p,attack)=>{
    const targets=allStage(p).filter(([,x])=>x.tags.includes('Promise'));
    if(!targets.length||!p.cheerDeck.length){attack();return;}
    const choose=it=>{const cheer=p.cheerDeck.pop();it.card.cheers.push(cheer);log(`${cheer.name}を${it.card.name}に付けました。`,'good');attack();};
    if(p.bot)choose({card:targets[0][1]});else showChoices('エール加速','#Promiseホロメンを選択してください（エールデッキ上から1枚）。',targets.map(([label,card])=>({label,card})),choose);
  },
  gift_arts:(card,p,attack)=>moveCheerFromCard(card,p,attack,true),
  buzz_cheer:(card,p,attack)=>{
    const targets=allStage(p).filter(([,x])=>x.tags.includes('Promise')&&x.buzz);
    if(!targets.length||!p.cheerDeck.length){attack();return;}
    const choose=it=>{const cheer=p.cheerDeck.pop();it.card.cheers.push(cheer);log(`${cheer.name}をBuzzホロメン${it.card.name}に付けました。`,'good');attack();};
    if(p.bot)choose({card:targets[0][1]});else showChoices('Buzzエール','エールデッキの一番上を付けるBuzzを選択してください。',targets.map(([label,card])=>({label,card})),choose);
  },
  fast_forward_bloom:(card,p,attack)=>fastForwardBloom(p,attack)
};
function bloomEffect(c,p=G.human,done=()=>{}){const handler=BLOOM_EFFECTS[c.bloomEffect];if(handler)handler(c,p,done);else done();}
function collabCard(idx,p=G.human){
  if(G.current!==p||p.performanceStarted||p.collab||p.collabUsed)return;
  if(!p.deck.length)return log('デッキが0枚のためコラボできません。','warn');
  const c=p.back[idx];if(!c||c.resting)return;
  p.back.splice(idx,1);p.collab=c;p.collabUsed=true;p.holo.push(p.deck.pop());
  log(`${p.name}の${c.name}がコラボに移動。ホロパワー+1`,'good');
  const handler=COLLAB_EFFECTS[c.collabEffect];if(handler)handler(c,p);
  render();
}
function rewindOpponentBack(p=G.human){
  const opponent=other(p),targets=opponent.back.map((card,index)=>({card,label:`バック${index+1}`}));
  if(!targets.length){log('相手のバックホロメンがいません。');return;}
  const resolve=it=>{
    const index=opponent.back.indexOf(it.card),target=it.card;
    const debut=target.level===1?target:target.stack.find(x=>x.level===1);
    if(!debut){log('選んだホロメンの下にDebutがありません。','warn');return;}
    const returned=target===debut?[]:[...target.stack.filter(x=>x!==debut),target];
    debut.hp=debut.maxHp;debut.cheers=target.cheers;debut.resting=target.resting;debut.buff=target.buff;debut.stack=[];
    opponent.hand.push(...returned);opponent.back[index]=debut;
    log(`${target.name}をDebutに戻しました。ダメージをなくし、Debutと付いていたエールを残しました。`,'good');render();
  };
  if(p.bot)resolve(targets.find(x=>x.card.level>1)||targets[0]);
  else showChoices('巻き戻し','Debutに戻す相手のバックホロメンを選択してください。',targets,resolve);
}
function chooseCheerMove(source,p=G.human){
  const options=[];
  for(const [sl,sc] of allStage(p))if(sc.cheers.length)for(const [dl,dc] of allStage(p))if(dc!==source&&dc!==sc&&dc.tags.includes('Promise')){
    options.push({source:sc,dest:dc,cheer:sc.cheers[sc.cheers.length-1],label:`${sl} → ${dl} (${sc.name} → ${dc.name})`});
  }
  if(!options.length){log('移動元のエールまたは移動先の#Promiseホロメンがいません。');return;}
  const resolve=it=>{const at=it.source.cheers.lastIndexOf(it.cheer);if(at<0)return;const [cheer]=it.source.cheers.splice(at,1);it.dest.cheers.push(cheer);log(`${it.source.name}から${it.dest.name}へ${cheer.name||'エール'}を付け替えました。`,'good');render();};
  const items=options.map(x=>({label:x.label,card:x.dest,_move:x}));items.push({label:'付け替えない'});
  if(p.bot)resolve(options[0]);else showChoices('TAKE YOUR TIME','移動元と移動先を選択してください。',items,it=>it._move&&resolve(it._move));
}
function usePromiseSearch(p,done,remaining=2){
  const stage=allStage(p).map(([,c])=>c);
  if(stage.some(c=>!c.tags.includes('Promise'))){log('時の支配者は、ステージのホロメン全員が#Promiseの場合にだけ使用できます。','warn');done(false);return;}
  const candidates=p.deck.filter(c=>c.kind==='holomen'&&c.tags.includes('Promise'));
  if(remaining<=0||!candidates.length){finishSearch();return;}
  const choose=it=>{p.deck.splice(p.deck.indexOf(it.card),1);p.hand.push(it.card);usePromiseSearch(p,done,remaining-1);};
  if(p.bot)choose({card:cardChoiceItems(candidates)[0].card});
  else showChoices('時の支配者 -Promise-',`#Promiseホロメンを手札に加えてください（あと${Math.min(remaining,candidates.length)}枚）。`,cardChoiceItems(candidates),choose);
  function finishSearch(){shuffle(p.deck);if(p.life.length<other(p).life.length){const hosts=allStage(p).map(([label,card])=>({label,card}));if(hosts.length){const apply=it=>{it.card.buff+=20;done(true);};if(p.bot)apply({card:hosts[0].card});else showChoices('時の支配者','このターンのアーツ+20を与えるホロメンを選んでください。',hosts,apply);}else done(true);}else done(true);}
}function finishSupport(p,c){p.archive.push(c);sortHand(p);render();}
function putFoundOnStage(p,card){if(!hasSpace(p)){p.hand.push(card);log('ステージが満員のため、対象カードを手札に加えました。','warn');return;}p.back.push(card);p.placedThisTurn.add(card.lineageId||card.uid);log(`${card.name}をバックに出しました。`,'good');}
function useSupport(c,p=G.human){
  if(G.current!==p||p.performanceStarted)return;
  if(!p.hand.includes(c)||!['item','limited','support'].includes(c.kind))return log('手札のサポートを選んでください。','warn');
  if(!isSupportEffectImplemented(c))return log(`${c.name}（${c.cardNumber||c.id}）の効果は未実装のため使用できません。カードは手札に残ります。`,'warn');
  if(c.limited&&(isFirstPlayerOpeningTurn(p)||p.limited))return log('このタイミングではLIMITEDを使えません。','warn');
  if(c.effect==='manager_draw'&&p.hand.length<2)return log('マネちゃん以外の手札が1枚以上必要です。','warn');
  if(c.effect==='promise_search'&&allStage(p).some(([,x])=>!x.tags.includes('Promise')))return log('ステージのホロメン全員が#Promiseの場合にだけ使用できます。','warn');
  if(c.effect==='identify_area_15'&&allStage(p).some(([,x])=>!x.tags.includes('#ID1期生')&&!x.tags.includes('ID1期生')))return log('ステージのホロメン全員が#ID1期生の場合にだけ使用できます。','warn');
  if(c.effect==='normal_pc'&&!hasSpace(p))return log('ステージが満員のため、ふつうのパソコンを使えません。','warn');
  if(c.limited)p.limited=true;
  p.hand=p.hand.filter(x=>x!==c);log(`${c.name}を使用しました。`,'good');
  const finish=()=>finishSupport(p,c);
  if(c.effect==='manager_draw'){
    p.deck.push(...p.hand);p.hand=[];shuffle(p.deck);for(let n=0;n<5&&p.deck.length;n++)p.hand.push(p.deck.pop());finish();return;
  }
  if(c.effect==='holoan'){
    for(let n=0;n<3&&p.deck.length;n++)p.hand.push(p.deck.pop());
    finish();return;
  }
  if(c.effect==='giri_waru'){
    const owners=p.life.length<=3?[p,other(p)]:[p];
    for(const owner of owners){owner.deck.push(...owner.hand);owner.hand=[];shuffle(owner.deck);for(let n=0;n<4&&owner.deck.length;n++)owner.hand.push(owner.deck.pop());}
    log(p.life.length<=3?'お互いに手札を戻して4枚引きました。':'手札を戻して4枚引きました。');finish();return;
  }
  if(c.effect==='normal_pc'){
    const choices=p.deck.filter(x=>x.kind==='holomen'&&x.level===1);
    if(!choices.length){shuffle(p.deck);finish();log('デッキにDebutホロメンがいません。','warn');return;}
    const choose=it=>{p.deck.splice(p.deck.indexOf(it.card),1);p.back.push(it.card);p.placedThisTurn.add(it.card.lineageId||it.card.uid);log(`${it.card.name}をステージに出しました。`,'good');shuffle(p.deck);finish();};
    if(p.bot)choose({card:choices[0]});else showChoices('ふつうのパソコン','ステージに出すDebutを選択してください。',cardChoiceItems(choices),choose);return;
  }
  if(c.effect==='friendly_pc'){friendlyPc(p,finish);return;}
  if(c.effect==='sub_pc'){
    const top=p.deck.splice(Math.max(0,p.deck.length-5),5),limited=top.filter(x=>x.limited);
    if(!limited.length){p.deck.unshift(...top);finish();log('公開した5枚にLIMITEDサポートがありませんでした。');return;}
    const choose=it=>{p.hand.push(it.card);p.deck.unshift(...top.filter(x=>x!==it.card));finish();};
    if(p.bot)choose({card:limited[0]});else showChoices('サブパソコン','手札に加えるLIMITEDを選び、残りをデッキの下へ戻します。',cardChoiceItems(limited),choose);return;
  }
  if(c.effect==='soraz_celebration'){
    for(let n=0;n<2&&p.deck.length;n++)p.hand.push(p.deck.pop());
    const top=p.deck.splice(Math.max(0,p.deck.length-5),5);
    const candidates=top.filter(x=>x.kind==='holomen'&&x.level===2);
    if(!candidates.length){p.deck.unshift(...top);finish();log('公開した5枚に1stホロメンがありませんでした。','warn');return;}
    const choose=it=>{p.hand.push(it.card);p.deck.unshift(...top.filter(x=>x!==it.card));log(`${it.card.name}を手札に加え、残りをデッキの下に戻しました。`,'good');finish();};
    if(p.bot)choose({card:candidates[0]});else showChoices('SorAZセレブレーション','デッキ上5枚から1stホロメンを1枚選び、手札に加えてください。',cardChoiceItems(candidates),choose);
    return;
  }
  if(c.effect==='bloom_stage'){
    for(let n=0;n<2&&p.deck.length;n++)p.hand.push(p.deck.pop());
    if(p.life.length>4){finish();return;}
    const choices=allStage(p).filter(([,target])=>target.level===2&&target.stack?.at(-1)?.level===1&&p.bloomedThisTurn.has(target.lineageId||target.uid)).flatMap(([label,target])=>p.hand.filter(next=>next!==c&&next.kind==='holomen'&&canBloom(target,next,p,{allowRepeat:true})==='').map(next=>({target,next,label:`${label}：${target.name} → ${next.name}`})));
    if(!choices.length){log('ライフが4以下で、このターンにDebutからBloomした1stホロメンがいないか、重ねられる手札がありません。');finish();return;}
    const choose=it=>bloomCardOnStage(p,it.target,it.next,{allowRepeat:true,onEffectDone:finish});
    if(p.bot)choose(choices[0]);else showChoices('ブルームステージ','このターンにDebutからBloomした1stを選び、手札のホロメンでもう一度Bloomしてください。',choices.map(x=>({card:x.next,label:x.label,_choice:x})),it=>it._choice&&choose(it._choice));
    return;
  }
  if(c.effect==='identify_area_15'){
    const candidates=p.deck.filter(x=>x.kind==='holomen'&&x.tags.includes('#ID1期生'));
    const found=candidates.slice(0,2);for(const card of found){p.deck.splice(p.deck.indexOf(card),1);p.hand.push(card);}shuffle(p.deck);
    if(found.length)log(`#ID1期生ホロメン${found.length}枚を手札に加え、デッキをシャッフルしました。`,'good');
    if(p.cheerDeck.length===0){p.idArea15Active=true;log('エールデッキが0枚のため、このターンの#ID1期生のセンターダウン時に相手のライフを追加で1枚減らします。','good');}
    finish();return;
  }
  if(c.effect==='promise_search'){usePromiseSearch(p,finish);return;}
  if(c.effect==='switch_opponent_center'){
    const opponent=other(p),choices=opponent.back.map((card,index)=>({card,label:`バック${index+1}`}));
    if(!opponent.center||!choices.length){finish();log('相手のセンターとバックを入れ替えられません。');return;}
    const choose=it=>{const idx=opponent.back.indexOf(it.card);opponent.back[idx]=opponent.center;opponent.center=it.card;finish();};
    if(p.bot)choose(choices[0]);else showChoices('じゃあ敵だね','相手センターと入れ替えるバックホロメンを選択してください。',choices,choose);return;
  }
  finish();
}
function friendlyPc(p,done,count=0){
  const candidates=p.deck.filter(x=>x.kind==='holomen'&&x.level===1&&x.extra==='unlimited_deck');
  const canMore=count<2&&candidates.length&&hasSpace(p);
  if(!canMore){
    shuffle(p.deck);
    if(count===2&&p.hand.length){
      const finishWithBottom=it=>{p.hand=p.hand.filter(x=>x!==it.card);p.deck.unshift(it.card);done();};
      if(p.bot)finishWithBottom({card:p.hand[0]});else showChoices('フレンドリーパソコン','手札から1枚をデッキの下に戻してください。',p.hand.map(card=>({card})),finishWithBottom);
    }else done();return;
  }
  const items=cardChoiceItems(candidates);if(count>0)items.push({label:'ここで終了'});
  const choose=it=>{if(!it.card){shuffle(p.deck);done();return;}p.deck.splice(p.deck.indexOf(it.card),1);p.back.push(it.card);p.placedThisTurn.add(it.card.lineageId||it.card.uid);log(`${it.card.name}を追加でステージに出しました。`,'good');friendlyPc(p,done,count+1);};
  if(p.bot)choose({card:candidates[0]});else showChoices('フレンドリーパソコン','エクストラDebutを最大2枚ステージへ出します。',items,choose);
}
function moveCheerFromCard(source,p,done,optional=false){
  const choices=[];
  for(const cheer of source.cheers)for(const [label,dest] of allStage(p))if(dest!==source&&dest.tags.includes('Promise'))choices.push({source,dest,cheer,label:`${cheer.name||'エール'}：${label} ${dest.name}`});
  if(!choices.length){done();return;}
  const move=it=>{const at=it.source.cheers.lastIndexOf(it.cheer);if(at<0){done();return;}const [cheer]=it.source.cheers.splice(at,1);it.dest.cheers.push(cheer);log(`${it.source.name}から${it.dest.name}へ${cheer.name||'エール'}を付け替えました。`,'good');render();done();};
  const items=choices.map(x=>({label:x.label,card:x.dest,_move:x}));if(optional)items.push({label:'付け替えない'});
  if(p.bot)move(choices[0]);else showChoices('エール付け替え','移動するエールと移動先を選んでください。',items,it=>it._move?move(it._move):done());
}
function applyBloomBuff(p,amount,done,source){
  const requiredTags=source?.bloomTargetTags||[],targets=allStage(p).filter(([,card])=>requiredTags.every(tag=>card.tags.includes(tag))).map(([label,card])=>({label,card}));
  if(!targets.length){done();return;}
  const apply=it=>{it.card.buff+=amount;log(`${it.card.name}のアーツをこのターン+${amount}しました。`,'good');render();done();};
  if(p.bot)apply(targets[0]);else showChoices('ブルームエフェクト',`アーツを+${amount}するホロメンを選択してください。`,targets,apply);
}
function useArts(c,p=G.human,done=()=>{}){
  if(G.current!==p){done(false);return;}
  if(isFirstPlayerOpeningTurn(p)){log('先攻プレイヤーの最初のターンはアーツを使用できません。','warn');done(false);return;}
  if(![p.center,p.collab].includes(c)||c.resting||!canUseArts(c)){log('お休み中、対象外のポジション、または必要な色/枚数のエールが不足しています。','warn');done(false);return;}
  if(!other(p).center){log('相手センターがいないため、アーツを使用できません。','warn');done(false);return;}
  if(!p.performanceStarted){p.performanceStarted=true;G.phase='パフォーマンスステップ';resolveCenterGift(p,()=>useArts(c,p,done));return;}
  let bonus=c.buff;if(c.art?.bonus&&c.cheers.some(ch=>ch.color===c.art.bonus.color))bonus+=c.art.bonus.power;
  const condition=c.art?.bonusCondition,oshiBonus=!!(condition?.oshiSupports&&p.oshi?.supportsHolomem===condition.oshiSupports);
  if(oshiBonus)bonus+=condition.power||0;
  const attack=(after=done)=>{if(oshiBonus)log(`推しホロメンが${condition.oshiSupports}のため、アーツ+${condition.power}。`,'good');performAttack(c,bonus,after,p);};
  const handler=ART_EFFECTS[c.art?.effect];if(handler)handler(c,p,attack);else attack();
}
function fastForwardBloom(p,attack){
  const debuts=p.back.filter(x=>x.level===1&&p.placedThisTurn.has(x.lineageId||x.uid));
  const optionsFor=target=>p.hand.filter(x=>x.kind==='holomen'&&canBloom(target,x,p,{allowPlaced:true,allowPerformanceBloom:true})==='');
  const eligible=debuts.flatMap(target=>optionsFor(target).map(card=>({target,card,label:`バック${p.back.indexOf(target)+1}：${card.name}`})));
  if(!eligible.length){attack();return;}
  const choose=it=>{const result=bloomCardOnStage(p,it.target,it.card,{allowPlaced:true,allowPerformanceBloom:true,deferEffect:true});if(result)attack(()=>bloomEffect(result,p));else attack();};
  const choices=eligible.map(x=>({card:x.card,label:x.label,_pick:x}));
  if(!p.bot)choices.push({label:'Bloomしない'});
  if(p.bot)choose(eligible[0]);else showChoices('早送り','このターンに出したDebutを、同名の手札の1stにBloomできます。',choices,it=>it._pick?choose(it._pick):attack());
}
function resolveDown(p,card,done=()=>{},extraLifeLoss=0){
  p.archive.push(...(card.stack||[]),...(card.cheers||[]),card);
  const lifeLoss=(card.downEffect==='buzz_life_two'?2:1)+extraLifeLoss;
  let lost=0;
  const loseNext=()=>{
    if(lost>=lifeLoss||!p.life.length){
      if(!p.life.length){finish(!other(p).life.length?null:other(p),!other(p).life.length?'お互いのライフが0になりました':'ライフが0になりました');done(false);return;}
      if(!stageCount(p)){finish(other(p),`${p.name}のステージにホロメンがいません`);done(false);return;}
      done(true);return;
    }
    const life=p.life.pop(),targets=allStage(p);lost++;
    if(!targets.length){p.archive.push(life);loseNext();return;}
    const attach=it=>{it.card.cheers.push(life);log(`${p.name}はライフを1枚減らし、${it.card.name}にエールを付けました。`,'good');loseNext();};
    if(p.bot)attach({card:targets[0][1]});else showChoices('ダウン処理','ライフから公開したエールを付けるホロメンを選択してください。',targets.map(([label,card])=>({label,card})),attach);
  };
  loseNext();
}
function endStep(p){
  p.idArea15Active=false;
  if(p.center||!p.back.length)return;
  let i=p.back.findIndex(c=>!c.resting);if(i<0)i=0;
  p.center=p.back.splice(i,1)[0];log(`${p.name}のエンドステップ：${p.center.name}をセンターへ移動しました。`);
}
function performAttack(c,bonus=0,after=()=>{},attacker=G.human){
  const defender=other(attacker),target=defender.center;if(!target){after(false);return;}
  c.resting=true;const damage=c.power+bonus;target.hp=Math.max(0,target.hp-damage);
  log(`${attacker.name}の${c.name}のアーツ！ ${defender.name}センターに${damage}ダメージ。残HP ${target.hp}`,'good');
  if(target.hp===0){defender.center=null;const extraLifeLoss=attacker.idArea15Active&&c.tags.includes('ID1期生')?1:0;resolveDown(defender,target,ok=>{render();after(ok);},extraLifeLoss);return;}
  render();after(true);
}
function attachCheer(){
  const rows=allStage(G.human).map(([label,card])=>({label,card,labelText:`${label}：${card.cheers.map(x=>x.name).join('、')||'エールなし'}`}));
  showChoices('エール確認','通常のエール付与はエールステップで行います。カード効果による付け替えは、そのカードから選べます。',rows.map(x=>({label:x.labelText,card:x.card})),it=>log(`${it.card.name}：${it.card.cheers.map(x=>x.name).join('、')||'エールなし'}`));
}
function endTurn(){
  if(G.current!==G.human||G.gameOver)return;
  const finishTurn=()=>{
    endStep(G.human);
    if(G.human.extraTurnPending){G.human.extraTurnPending=false;log('SP推しスキルにより、追加ターンを開始します。','good');G.turn++;G.current=G.human;beginTurn();return;}
    log('あなたのターンを終了します。');runBotTurn();
  };
  if(!G.human.performanceStarted){G.human.performanceStarted=true;G.phase='パフォーマンスステップ';resolveCenterGift(G.human,finishTurn);}else finishTurn();
}
function useOshiSkill(p=G.human){
  const skill=p.oshi?.skill,cost=skill?.cost||0;
  if(G.current!==p||p.performanceStarted||p.oshiUsed||skill?.effect!=='oshi_draw_bottom_two'||p.holo.length<cost||(!p.hand.length&&!p.deck.length))return log('推しスキルを使用できません。','warn');
  p.archive.push(...p.holo.splice(-cost));p.oshiUsed=true;
  for(let n=0;n<2&&p.deck.length;n++)p.hand.push(p.deck.shift());
  if(!p.hand.length){render();return;}
  const choose=it=>{p.hand=p.hand.filter(x=>x!==it.card);p.archive.push(it.card);log(`${p.oshi.name}の推しスキル：デッキ下から2枚引き、手札1枚をアーカイブしました。`,'good');render();};
  if(p.bot)choose({card:p.hand[0]});else showChoices('忘却の輪の上で','手札から1枚をアーカイブしてください。',p.hand.map(card=>({card})),choose);
}
function useSPOshiSkill(p=G.human){
  const skill=p.oshi?.spSkill,condition=skill?.condition;
  const meets=(!condition?.baseName||p.center?.base===condition.baseName)&&(!condition?.level||p.center?.level===condition.level)&&(!condition?.tag||p.center?.tags.includes(condition.tag));
  if(G.current!==p||p.performanceStarted||p.spOshiUsed||skill?.effect!=='oshi_extra_turn'||p.holo.length<(skill?.cost||Infinity)||!meets)return log('SP推しスキルの条件を満たしていません。','warn');
  p.archive.push(...p.holo.splice(-(skill.cost||0)));p.spOshiUsed=true;p.extraTurnPending=true;
  log(`SP推しスキル「${skill.effect}」を使用。ターン終了後に追加ターンを得ます。`,'good');render();
}
function resolveCenterGift(p,done){
  const source=p.center;
  if(!source||source.gift!=='center_bloom_under'||!source.stack.length){done();return;}
  const bloomCard=source.stack[source.stack.length-1];
  const options=allStage(p).filter(([,target])=>target!==source&&target.base===source.base&&!canBloom(target,bloomCard,p,{allowPerformanceBloom:true}));
  if(!options.length){log('ギフト効果でBloomできる別の同名ホロメンがいません。');done();return;}
  const apply=([,target])=>{source.stack.pop();bloomCardOnStage(p,target,bloomCard,{allowPerformanceBloom:true,onEffectDone:done});};
  if(p.bot)apply(options[0]);else showChoices('ギフト：時界を統べし者','このセンターの下のカードを使い、別のオーロ・クロニーをBloomしてください。',options.map(([label,card])=>({label,card})),it=>apply(options.find(x=>x[1]===it.card)));
}
function runBotTurn(){G.current=G.bot;G.turn++;beginTurn();}
function botTurn(){
  if(G.gameOver||G.current!==G.bot)return;
  const p=G.bot;
  while(hasSpace(p)){
    const debut=p.hand.find(c=>c.kind==='holomen'&&c.level===1);if(!debut)break;
    playDebut(debut,p);
  }
  if(!isFirstPlayerOpeningTurn(p)){
    let changed=true;
    while(changed){changed=false;
      const candidates=p.hand.filter(c=>c.kind==='holomen'&&c.level>1).sort((a,b)=>b.level-a.level);
      for(const next of candidates){const target=allStage(p).find(([,current])=>canBloom(current,next,p)==='');if(target){bloomCardOnStage(p,target[1],next);changed=true;break;}}
    }
  }
  if(p.holo.length>=(p.oshi.skill?.cost||Infinity)&&p.hand.length+p.deck.length>0)useOshiSkill(p);
  let supportAttempts=0;
  while(supportAttempts++<20&&!G.gameOver){
    const support=p.hand.find(c=>['item','limited','support'].includes(c.kind)&&isSupportEffectImplemented(c)&&(!c.limited||(!isFirstPlayerOpeningTurn(p)&&!p.limited))&&(c.effect!=='manager_draw'||p.hand.length>1)&&(c.effect!=='promise_search'||allStage(p).every(([,x])=>x.tags.includes('Promise')))&&(c.effect!=='normal_pc'||hasSpace(p)));
    if(!support)break;const before=p.hand.length;useSupport(support,p);if(p.hand.includes(support)||p.hand.length===before&&supportAttempts>1)break;
  }
  if(!p.collab&&!p.collabUsed&&p.deck.length){const idx=p.back.findIndex(c=>!c.resting);if(idx>=0)collabCard(idx,p);}
  if(p.center?.gift==='center_bloom_under'&&!p.performanceStarted){p.performanceStarted=true;G.phase='パフォーマンスステップ';resolveCenterGift(p,continueArts);}else continueArts();
  function continueArts(){
    if(G.gameOver)return;
    p.performanceStarted=true;G.phase='パフォーマンスステップ';
    const hitters=[p.center,p.collab];let index=0;
    const next=()=>{
      if(G.gameOver)return;
      while(index<hitters.length){const card=hitters[index++];if(card&&!isFirstPlayerOpeningTurn(p)&&!card.resting&&canUseArts(card)&&other(p).center){useArts(card,p,()=>setTimeout(next,250));return;}}
      finishBotTurn();
    };
    next();
  }
  function finishBotTurn(){
    if(G.gameOver)return;endStep(p);log('CPUのターンが終了しました。');
    if(p.extraTurnPending){p.extraTurnPending=false;log('CPUのSP推しスキルで追加ターン。','good');G.turn++;G.current=p;beginTurn();return;}
    G.current=G.human;G.turn++;beginTurn();
  }
}
$('#export-deck').addEventListener('click',exportDeck);
$('#import-deck').addEventListener('click',()=>$('#deck-file').click());
$('#deck-file').addEventListener('change',event=>{const file=event.target.files?.[0];importDeckFile(file);event.target.value='';});
$('#human-deck-select').addEventListener('change',renderDeckSummary);
$('#cpu-deck-select').addEventListener('change',renderDeckSummary);
$('#start-battle').addEventListener('click',()=>{ $('#log').innerHTML=''; setup(); });
$('#new-game').addEventListener('click',()=>{if(confirm('新しい対戦を始めますか？現在の対戦は終了します。')){$('#log').innerHTML='';setup();}});
$('#close-dialog').addEventListener('click',()=>$('#card-dialog').close());
$('#close-choice').addEventListener('click',()=>$('#choice-dialog').close());
$('#oshi-btn').addEventListener('click',()=>useOshiSkill());
$('#sp-oshi-btn').addEventListener('click',()=>useSPOshiSkill());
$('#collab-btn').addEventListener('click',()=>{
  const p=G.human;if(G.current!==p||p.performanceStarted||p.collab||p.collabUsed)return log('このターンはコラボできません。','warn');
  if(!p.deck.length)return log('デッキが0枚のためコラボできません。','warn');
  const ready=p.back.map((card,index)=>({card,index})).filter(x=>!x.card.resting);
  if(!ready.length)return log('コラボできるバックホロメンがいません。','warn');
  showChoices('コラボするホロメン','バックから1人選択してください。',ready.map(x=>({card:x.card,label:`バック${x.index+1}`})),it=>collabCard(p.back.indexOf(it.card)));
});
$('#attach-btn').addEventListener('click',attachCheer);
$('#attack-btn').addEventListener('click',()=>{
  const candidates=[G.human.center,G.human.collab].filter(card=>card&&!card.resting&&canUseArts(card)&&G.bot.center&&!isFirstPlayerOpeningTurn(G.human));
  if(!candidates.length)return log('アーツを使えるホロメンがいません。');
  showChoices('アーツを使用','攻撃するホロメンを選択してください。',candidates.map(card=>({card})),it=>useArts(it.card));
});
$('#end-btn').addEventListener('click',endTurn);
$('#clear-log').addEventListener('click',()=>$('#log').innerHTML='');
populateDeckSelectors();
// ページ読み込み時には対戦を開始しない。ユーザーが「対戦開始」を押したときだけsetup()を実行する。
for(const id of ['oshi-btn','sp-oshi-btn','collab-btn','attach-btn','attack-btn','end-btn']) $('#'+id).disabled=true;
