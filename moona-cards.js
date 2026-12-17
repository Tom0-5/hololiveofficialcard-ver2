/* ムーナ・ホシノヴァ デッキ用カード追加データ
 * index.htmlで cards.js の直後、card-registry.js の前に読み込んでください。
 * 既存のカードデータは上書きせず、不足分だけ追加します。
 */
(() => {
  // ZIP内で確認した実ファイル名を使用。画像名をカード番号に変更する必要はありません。
  const image = (file) => {
    const rootFiles = {
      'hBP01-088_02_C.png': 'ムーナエクストラデビュー.png',
      'hBP01-090_U_02.png': 'ムーナエール加速デビュー.png',
      'hBP06-049_U.png': 'ムーナコラボエール加速.png',
      'hBP06-053_RR.png': 'ムーナコラボ2nd.png',
      'hBP08-054_R.png': 'ムーナ2ndブルエフェ.png',
      'hBP09-059_C.png': 'ムーナギフトデビュー.png',
      'hBP09-060_U.png': 'ムーナブルエフェ1st.png',
      'hBP09-061_R.png': 'ムーナコラボ1st.png',
      'hBP09-062_RR.png': 'ムーナギフト2nd.png',
      'hBP06-006_OSR.png': 'ムーナ推し.png',
      'hBP05-080_U_t02.png': 'サマーSorAZセレブレーション.png',
      'hBP06-090_U.png': 'ブルームステージ.png',
      'hBP06-095_U.png': 'AREA15.png',
      'hSD14-010_C_02.png': 'holoANさやかさん.png',
      'hBP05-074_P_04.png': 'サマーフレンドリーパソコン.png'
    };
    // 既存の埋め込み画像登録があれば優先し、なければZIPで確認したルート画像を読む。
    const registered = window.HOLO_CARD_IMAGES?.[file];
    if (registered) return registered;
    const actual = rootFiles[file] || file;
    return `./${encodeURIComponent(actual)}`;
  };

  Object.assign(window.HOLO_CARD_LIBRARY, {
    'hBP01-088_02_C': {
      id:'hBP01-088_02_C', cardNumber:'hBP01-088', name:'ムーナ・ホシノヴァ', kind:'holomem',
      level:1, hp:90, color:'blue', tags:['#ID','#ID1期生','#歌'],
      extra:'unlimited_deck', baseName:'ムーナ・ホシノヴァ',
      art:{name:'ムーン ムーン ムーナだよ！',power:10,cost:{blue:1},effect:'moona_debut_dice'},
      effects:['moona_debut_dice'], image:image('hBP01-088_02_C.png')
    },
    'hBP01-090_U_02': {
      id:'hBP01-090_U_02', cardNumber:'hBP01-090', name:'ムーナ・ホシノヴァ', kind:'holomem',
      level:2, hp:110, color:'blue', tags:['#ID','#ID1期生','#歌'], baseName:'ムーナ・ホシノヴァ',
      bloomEffect:'moona_lapis_lazuli',
      art:{name:'楽しみにしてて！！',power:20,cost:{colorless:1}},
      effects:['moona_lapis_lazuli'], image:image('hBP01-090_U_02.png')
    },
    'hBP06-049_U': {
      id:'hBP06-049_U', cardNumber:'hBP06-049', name:'ムーナ・ホシノヴァ', kind:'holomem',
      level:1, hp:110, color:'blue', tags:['#ID','#ID1期生','#歌'], baseName:'ムーナ・ホシノヴァ',
      collabEffect:'moona_blue_amber',
      art:{name:'星々の踊り',power:20,cost:{colorless:1}},
      effects:['moona_blue_amber'], image:image('hBP06-049_U.png')
    },
    'hBP06-053_RR': {
      id:'hBP06-053_RR', cardNumber:'hBP06-053', name:'ムーナ・ホシノヴァ', kind:'holomem',
      level:3, hp:200, color:'blue', tags:['#ID','#ID1期生','#歌'], baseName:'ムーナ・ホシノヴァ',
      collabEffect:'moona_starry_fate',
      art:{name:'Tidal Eclipse',power:90,cost:{blue:1,colorless:1},effect:'moona_four_cheer_special_damage'},
      effects:['moona_starry_fate'], image:image('hBP06-053_RR.png')
    },
    'hBP08-054_R': {
      id:'hBP08-054_R', cardNumber:'hBP08-054', name:'ムーナ・ホシノヴァ', kind:'holomem',
      level:3, hp:200, color:'blue', tags:['#ID','#ID1期生','#歌'], baseName:'ムーナ・ホシノヴァ',
      bloomEffect:'moona_bond',
      art:{name:'ひとりじゃない、今は共に',power:130,cost:{blue:2,colorless:2},effect:'moona_archive_cheers_draw'},
      effects:['moona_bond','moona_archive_cheers_draw'], image:image('hBP08-054_R.png')
    },
    'hBP09-059_C': {
      id:'hBP09-059_C', cardNumber:'hBP09-059', name:'ムーナ・ホシノヴァ', kind:'holomem',
      level:1, hp:130, color:'blue', tags:['#ID','#ID1期生','#歌'], baseName:'ムーナ・ホシノヴァ',
      gift:'moona_moon_singer',
      art:{name:'魂揺らすシャウト',power:30,cost:{blue:1}},
      effects:['moona_moon_singer'], image:image('hBP09-059_C.png')
    },
    'hBP09-060_U': {
      id:'hBP09-060_U', cardNumber:'hBP09-060', name:'ムーナ・ホシノヴァ', kind:'holomem',
      level:2, hp:140, color:'blue', tags:['#ID','#ID1期生','#歌'], baseName:'ムーナ・ホシノヴァ',
      bloomEffect:'moona_mature_student',
      art:{name:'今日はお姉さんモード',power:50,cost:{blue:1,colorless:1},effect:'moona_center_collab_damage'},
      effects:['moona_mature_student','moona_center_collab_damage'], image:image('hBP09-060_U.png')
    },
    'hBP09-061_R': {
      id:'hBP09-061_R', cardNumber:'hBP09-061', name:'ムーナ・ホシノヴァ', kind:'holomem',
      level:2, hp:180, color:'blue', tags:['#ID','#ID1期生','#歌'], baseName:'ムーナ・ホシノヴァ',
      collabEffect:'moona_moon_goddess',
      art:{name:'月影照らす道標',power:80,cost:{blue:3},effect:'moona_move_two_cheers'},
      effects:['moona_moon_goddess','moona_move_two_cheers'], image:image('hBP09-061_R.png')
    },
    'hBP09-062_RR': {
      id:'hBP09-062_RR', cardNumber:'hBP09-062', name:'ムーナ・ホシノヴァ', kind:'holomem',
      level:3, hp:200, color:'blue', tags:['#ID','#ID1期生','#歌'], baseName:'ムーナ・ホシノヴァ',
      gift:'moona_night_light',
      art:{name:'魅惑の佇まい',power:120,cost:{blue:5},bonus:{color:'red',power:50},effect:'moona_archive_five_cheers'},
      effects:['moona_night_light','moona_archive_five_cheers'], image:image('hBP09-062_RR.png')
    },

    'hBP05-080_U_t02': {
      id:'hBP05-080_U_t02', cardNumber:'hBP05-080', name:'SorAZセレブレーション',
      kind:'support', subtype:'limited', limited:true,
      effect:'soraz_celebration', image:image('hBP05-080_U_t02.png')
    },
    'hBP06-090_U': {
      id:'hBP06-090_U', cardNumber:'hBP06-090', name:'ブルームステージ',
      kind:'support', subtype:'limited', limited:true,
      effect:'bloom_stage', image:image('hBP06-090_U.png')
    },
    'hBP06-095_U': {
      id:'hBP06-095_U', cardNumber:'hBP06-095', name:'IDENTIFY -AREA 15-',
      kind:'support', subtype:'limited', limited:true,
      effect:'identify_area_15', requiresTags:['#ID1期生'],
      image:image('hBP06-095_U.png')
    },
    'hSD14-010_C_02': {
      id:'hSD14-010_C_02', cardNumber:'hSD14-010', name:'holoAN',
      kind:'support', subtype:'limited', limited:true,
      effect:'holoan', image:image('hSD14-010_C_02.png')
    },
    'hBP05-074_P_04': {
      id:'hBP05-074_P_04', cardNumber:'hBP05-074', name:'フレンドリーパソコン',
      kind:'support', subtype:'item', effect:'friendly_pc',
      image:image('hBP05-074_P_04.png')
    },
    'hBP06-006_OSR': {
      id:'hBP06-006_OSR', cardNumber:'hBP06-006', name:'ムーナ・ホシノヴァ（推し）',
      kind:'oshi', color:'blue', supportsHolomem:'ムーナ・ホシノヴァ',
      image:image('hBP06-006_OSR.png'),
      skill:{cost:1,effect:'moona_full_moon',once:'turn'},
      spSkill:{cost:2,effect:'moona_duet_of_two_moons',once:'game'}
    }
  });
})();
