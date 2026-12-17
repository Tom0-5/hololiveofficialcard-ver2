/* エールカード追加データ
 * index.htmlでmoona-cards.jsの直後、card-registry.jsより前に読み込んでください。
 * DECKLOGのhY04-001（青エール）を正式なカードデータとして登録します。
 */
(() => {
  const db = window.HOLO_CARD_LIBRARY;
  if (!db) {
    console.error('[cheer-cards] HOLO_CARD_LIBRARYがありません。cards.jsより後に読み込んでください。');
    return;
  }

  // 公式カードリストで確認したhY04-001のカード画像
  const blueCheerImage =
    window.HOLO_CARD_IMAGES?.['hY04-001_C.png'] ||
    window.HOLO_CARD_IMAGES?.['hY04-001_C'] ||
    window.HOLO_CARD_IMAGES?.['blue-cheer'] ||
    'https://hololive-official-cardgame.com/wp-content/images/cardlist/COMMON/hY04-001_C.png';

  db['hY04-001_C'] = {
    id: 'hY04-001_C',
    cardNumber: 'hY04-001',
    name: '青エール',
    kind: 'cheer',
    color: 'blue',
    image: blueCheerImage
  };
})();
