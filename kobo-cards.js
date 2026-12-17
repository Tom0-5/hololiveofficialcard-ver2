/* こぼ・かなえるデッキ対応カード
 * cards.js / moona-cards.js の後、card-registry.js の前に読み込む。
 * 推しカードの能力情報は公式カードリストに基づく。
 */
(() => {
  const db = window.HOLO_CARD_LIBRARY;
  if (!db) {
    console.error('[kobo-cards] HOLO_CARD_LIBRARYがありません。cards.jsの後に読み込んでください。');
    return;
  }
  const images = window.HOLO_CARD_IMAGES || {};
  const image = (key, fallback) => images[key] || fallback;

  // hBP01-008 こぼ・かなえる（推しホロメン）
  db['hBP01-008_OSR'] = {
    id: 'hBP01-008_OSR',
    cardNumber: 'hBP01-008',
    name: 'こぼ・かなえる（推し）',
    kind: 'oshi',
    color: 'blue',
    life: 6,
    supportsHolomem: 'こぼ・かなえる',
    image: image('hBP01-008_OSR.png',
      'https://hololive-official-cardgame.com/wp-content/images/cardlist/hBP01/hBP01-008_OSR.png'),
    skill: {
      cost: 1,
      effect: 'kobo_rain_shamanism',
      once: 'turn',
      description: '自分の青ホロメンの能力でエールをアーカイブした時、相手のホロメン1人に特殊ダメージ20。'
    },
    spSkill: {
      cost: 3,
      effect: 'kobo_rain_call',
      once: 'game',
      description: '自分のアーカイブのエール1～5枚を、自分の#IDを持つホロメンに割り振って送る。'
    }
  };

  // hSD01-016 春先のどか（サポート・スタッフ・LIMITED）
  db['hSD01-016_C'] = {
    id: 'hSD01-016_C',
    cardNumber: 'hSD01-016',
    name: '春先のどか',
    kind: 'support',
    subtype: 'staff',
    limited: true,
    effect: 'draw_three',
    image: image('hSD01-016_C.png',
      'https://hololive-official-cardgame.com/wp-content/images/cardlist/hSD01/hSD01-016_C.png')
  };
})();
