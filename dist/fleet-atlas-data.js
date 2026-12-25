/* Route and rolling stock templates for the model railway atlas. */
(() => {
  'use strict';

  const JR_DIVISIONS = ['jrhokkaido', 'jreast', 'jrtokai', 'jrwest', 'jrshikoku', 'jrkyushu'];

  const JAPAN_REGIONS = [
    { id: '北海道', label: '北海道', en: 'Hokkaido', mapRegion: 'hokkaido' },
    { id: '東北', label: '東北', en: 'Tohoku', mapRegion: 'hokkaido' },
    { id: '関東', label: '関東', en: 'Kanto', mapRegion: 'kanto' },
    { id: '中部', label: '中部', en: 'Chubu / Tokai', mapRegion: 'kanto' },
    { id: '近畿', label: '近畿', en: 'Kansai / Kinki', mapRegion: 'kansai' },
    { id: '中国', label: '中国', en: 'Chugoku', mapRegion: 'chugoku' },
    { id: '四国', label: '四国', en: 'Shikoku', mapRegion: 'all' },
    { id: '九州', label: '九州', en: 'Kyushu', mapRegion: 'chugoku' }
  ];

  const COMPANIES = {
    jrhokkaido: {
      id: 'jrhokkaido', group: 'jr', jrOrder: 1,
      name: 'JR北海道', fullName: '北海道旅客鉄道', en: 'JR Hokkaido', short: 'JR北',
      color: '#03c13d', soft: '#0f3320', region: '北海道・青函', theme: 'jrhokkaido',
      catalogRegion: 'hokkaido'
    },
    jreast: {
      id: 'jreast', group: 'jr', jrOrder: 2,
      name: 'JR東日本', fullName: '東日本旅客鉄道', en: 'JR East', short: 'JR東',
      color: '#52b748', soft: '#16301b', region: '関東・東北・伊豆', theme: 'jreast',
      catalogRegion: 'east'
    },
    jrtokai: {
      id: 'jrtokai', group: 'jr', jrOrder: 3,
      name: 'JR東海', fullName: '東海旅客鉄道', en: 'JR Central', short: 'JR海',
      color: '#f58429', soft: '#382210', region: '東海・東海道新幹線', theme: 'jrtokai',
      catalogRegion: 'tokai'
    },
    jrwest: {
      id: 'jrwest', group: 'jr', jrOrder: 4,
      name: 'JR西日本', fullName: '西日本旅客鉄道', en: 'JR West', short: 'JR西',
      color: '#0082d1', soft: '#0e283d', region: '近畿・中国・北陸', theme: 'jrwest',
      catalogRegion: 'west'
    },
    jrshikoku: {
      id: 'jrshikoku', group: 'jr', jrOrder: 5,
      name: 'JR四国', fullName: '四国旅客鉄道', en: 'JR Shikoku', short: 'JR四',
      color: '#2bb7b3', soft: '#113031', region: '四国', theme: 'jrshikoku',
      catalogRegion: 'shikoku'
    },
    jrkyushu: {
      id: 'jrkyushu', group: 'jr', jrOrder: 6,
      name: 'JR九州', fullName: '九州旅客鉄道', en: 'JR Kyushu', short: 'JR九',
      color: '#d72636', soft: '#381318', region: '九州', theme: 'jrkyushu',
      catalogRegion: 'kyushu'
    },
    kintetsu: {
      id: 'kintetsu', group: 'private', jrOrder: 10,
      name: '近畿日本鉄道', fullName: '近畿日本鉄道（近鉄）', en: 'Kintetsu Railway', short: '近鉄',
      color: '#d92638', soft: '#3a141c', region: '近畿・東海（名阪・伊勢志摩）', theme: 'kintetsu',
      catalogRegion: 'west'
    },
    tobu: {
      id: 'tobu', group: 'private', jrOrder: 11,
      name: '東武鉄道', fullName: '東武鉄道', en: 'Tobu Railway', short: '東武',
      color: '#1f78d1', soft: '#122640', region: '関東（東京・日光・鬼怒川）', theme: 'jreast',
      catalogRegion: 'east'
    },
    hankyu: {
      id: 'hankyu', group: 'private', jrOrder: 12,
      name: '阪急電鉄', fullName: '阪急電鉄', en: 'Hankyu Railway', short: '阪急',
      color: '#7d233b', soft: '#2b1018', region: '近畿', theme: 'hankyu',
      catalogRegion: 'west'
    },
    keihan: {
      id: 'keihan', group: 'private', jrOrder: 13,
      name: '京阪電気鉄道', fullName: '京阪電気鉄道', en: 'Keihan Electric Railway', short: '京阪',
      color: '#1a7756', soft: '#0f2c22', region: '近畿', theme: 'keihan',
      catalogRegion: 'west'
    },
    nankai: {
      id: 'nankai', group: 'private', jrOrder: 14,
      name: '南海電気鉄道', fullName: '南海電気鉄道', en: 'Nankai Electric Railway', short: '南海',
      color: '#2d5ca8', soft: '#12213b', region: '近畿', theme: 'nankai',
      catalogRegion: 'west'
    },
    odakyu: {
      id: 'odakyu', group: 'private', jrOrder: 15,
      name: '小田急電鉄', fullName: '小田急電鉄', en: 'Odakyu Electric Railway', short: '小田急',
      color: '#1e88e5', soft: '#102840', region: '関東', theme: 'jreast',
      catalogRegion: 'east'
    }
  };

  const CATEGORIES = {
    shinkansen: { id: 'shinkansen', label: '新幹線', en: 'Shinkansen', color: '#f2789f' },
    cruise: { id: 'cruise', label: '豪華周遊・寝台', en: 'Cruise Train', color: '#2ea574' },
    'limited-express': { id: 'limited-express', label: '特急・観光特急', en: 'Limited Express', color: '#e8a848' },
    commuter: { id: 'commuter', label: '通勤・近郊電車', en: 'Commuter / Suburban', color: '#38a7e0' }
  };

  const MAKERS = {
    TOMIX: { id: 'TOMIX', name: 'TOMIX', color: '#3b82f6' },
    KATO: { id: 'KATO', name: 'KATO', color: '#22a668' },
    'ポポンデッタ': { id: 'ポポンデッタ', name: 'ポポンデッタ', color: '#e04856' }
  };

  const PROPULSIONS = {
    dc: { id: 'dc', label: '直流電車 (DC 1500V)', short: '直流 DC', color: '#38a7e0' },
    ac: { id: 'ac', label: '交流電車 (AC 20kV / 25kV)', short: '交流 AC', color: '#f2789f' },
    hybrid: { id: 'hybrid', label: '混合動力気動車 (Hybrid)', short: '混動気動車', color: '#2ea574' }
  };

  const GAUGES = {
    '1067': { id: '1067', label: '1067mm 窄軌 (在来線・東武)', short: '1067mm 窄軌', color: '#68cc58' },
    '1435': { id: '1435', label: '1435mm 標準軌 (新幹線・近鉄)', short: '1435mm 標準軌', color: '#f0ab42' }
  };

  const ROUTES = {
    'seikan-hakucho': {
      id: 'seikan-hakucho',
      name: '海峡線・津軽海峡線・函館本線',
      shortName: '津軽海峡線（青函トンネル）',
      en: 'Kaikyo / Tsugaru-Kaikyo Line',
      companyId: 'jrhokkaido',
      region: 'hokkaido',
      color: '#00875f',
      corridor: '新青森・青森 ⇄ 青函トンネル ⇄ 函館',
      points: [
        [140.6934, 40.8275], [140.7347, 40.8292], [140.6650, 40.9600],
        [140.5300, 41.1500], [140.3500, 41.2500], [140.3800, 41.4800],
        [140.4337, 41.6779], [140.6200, 41.7600], [140.7264, 41.7737]
      ],
      stations: [
        { name: '函館', en: 'Hakodate', lon: 140.7264, lat: 41.7737, major: true },
        { name: '木古内', en: 'Kikonai', lon: 140.4337, lat: 41.6779, major: false },
        { name: '青森', en: 'Aomori', lon: 140.7347, lat: 40.8292, major: true },
        { name: '新青森', en: 'Shin-Aomori', lon: 140.6934, lat: 40.8275, major: true }
      ]
    },
    'tobu-nikko': {
      id: 'tobu-nikko',
      name: '東武スカイツリーライン・日光線・鬼怒川線',
      shortName: '東武日光・鬼怒川線',
      en: 'Tobu Skytree / Nikko / Kinugawa Line',
      companyId: 'tobu',
      region: 'kanto',
      color: '#754cb9',
      corridor: '浅草 ⇄ 北千住 ⇄ 栃木 ⇄ 下今市 ⇄ 東武日光 / 鬼怒川温泉',
      points: [
        [139.7985, 35.7120], [139.8049, 35.7495], [139.7900, 35.8600],
        [139.7525, 35.9798], [139.7100, 36.1400], [139.7310, 36.3716],
        [139.7400, 36.5600], [139.6924, 36.7186], [139.6223, 36.7475]
      ],
      branches: [[[139.6924, 36.7186], [139.7142, 36.8240]]],
      stations: [
        { name: '浅草', en: 'Asakusa', lon: 139.7985, lat: 35.7120, major: false },
        { name: '春日部', en: 'Kasukabe', lon: 139.7525, lat: 35.9798, major: false },
        { name: '栃木', en: 'Tochigi', lon: 139.7310, lat: 36.3716, major: false },
        { name: '下今市', en: 'Shimo-Imaichi', lon: 139.6924, lat: 36.7186, major: false },
        { name: '東武日光', en: 'Tobu-Nikko', lon: 139.6223, lat: 36.7475, major: true },
        { name: '鬼怒川温泉', en: 'Kinugawa-Onsen', lon: 139.7142, lat: 36.8240, major: false }
      ]
    },
    'keihin-tohoku': {
      id: 'keihin-tohoku',
      name: '京浜東北線・根岸線',
      shortName: '京浜東北・根岸線 (JK)',
      en: 'Keihin-Tohoku & Negishi Line',
      companyId: 'jreast',
      region: 'kanto',
      color: '#00b2e5',
      corridor: '大宮 ⇄ 上野 ⇄ 東京 ⇄ 品川 ⇄ 横浜 ⇄ 大船',
      points: [
        [139.6240, 35.9063], [139.6570, 35.8590], [139.7210, 35.7780],
        [139.7774, 35.7141], [139.7671, 35.6812], [139.7387, 35.6284],
        [139.6970, 35.5310], [139.6223, 35.4658], [139.6350, 35.4300],
        [139.6150, 35.3820], [139.5314, 35.3541]
      ],
      stations: [
        { name: '大宮', en: 'Omiya', lon: 139.6240, lat: 35.9063, major: true },
        { name: '上野', en: 'Ueno', lon: 139.7774, lat: 35.7141, major: false },
        { name: '東京', en: 'Tokyo', lon: 139.7671, lat: 35.6812, major: true },
        { name: '品川', en: 'Shinagawa', lon: 139.7387, lat: 35.6284, major: false },
        { name: '横浜', en: 'Yokohama', lon: 139.6223, lat: 35.4658, major: true },
        { name: '大船', en: 'Ofuna', lon: 139.5314, lat: 35.3541, major: false }
      ]
    },
    'yokosuka-sobu': {
      id: 'yokosuka-sobu',
      name: '横須賀線・総武快速線',
      shortName: '横須賀・総武快速線 (JO)',
      en: 'Yokosuka & Sobu Rapid Line',
      companyId: 'jreast',
      region: 'kanto',
      color: '#1a68c7',
      corridor: '久里浜 ⇄ 鎌倉 ⇄ 横浜 ⇄ 東京 ⇄ 千葉 ⇄ 成田空港',
      points: [
        [139.7010, 35.2330], [139.6552, 35.2842], [139.5504, 35.3190],
        [139.5314, 35.3541], [139.6223, 35.4658], [139.7387, 35.6284],
        [139.7671, 35.6812], [139.8550, 35.7020], [139.9852, 35.7016],
        [140.1134, 35.6131], [140.2300, 35.7200], [140.3863, 35.7653]
      ],
      stations: [
        { name: '久里浜', en: 'Kurihama', lon: 139.7010, lat: 35.2330, major: true },
        { name: '鎌倉', en: 'Kamakura', lon: 139.5504, lat: 35.3190, major: false },
        { name: '大船', en: 'Ofuna', lon: 139.5314, lat: 35.3541, major: false },
        { name: '横浜', en: 'Yokohama', lon: 139.6223, lat: 35.4658, major: true },
        { name: '品川', en: 'Shinagawa', lon: 139.7387, lat: 35.6284, major: false },
        { name: '東京', en: 'Tokyo', lon: 139.7671, lat: 35.6812, major: true },
        { name: '千葉', en: 'Chiba', lon: 140.1134, lat: 35.6131, major: true },
        { name: '成田空港', en: 'Narita Airport', lon: 140.3863, lat: 35.7653, major: true }
      ]
    },
    'tokaido-izu': {
      id: 'tokaido-izu',
      name: '東海道本線・伊東線・伊豆急行線',
      shortName: '東海道・伊豆急行線（踊り子ルート）',
      en: 'Tokaido / Ito / Izukyu Line',
      companyId: 'jreast',
      region: 'kanto',
      color: '#d27807',
      corridor: '東京・新宿 ⇄ 横浜 ⇄ 小田原 ⇄ 熱海 ⇄ 伊東 ⇄ 伊豆急下田',
      points: [
        [139.7671, 35.6812], [139.7387, 35.6284], [139.6223, 35.4658],
        [139.5314, 35.3541], [139.3500, 35.3270], [139.1558, 35.2562],
        [139.0777, 35.1037], [139.0921, 34.9746], [139.1088, 34.8772],
        [139.0300, 34.7700], [138.9447, 34.6793]
      ],
      stations: [
        { name: '東京', en: 'Tokyo', lon: 139.7671, lat: 35.6812, major: true },
        { name: '品川', en: 'Shinagawa', lon: 139.7387, lat: 35.6284, major: false },
        { name: '横浜', en: 'Yokohama', lon: 139.6223, lat: 35.4658, major: true },
        { name: '小田原', en: 'Odawara', lon: 139.1558, lat: 35.2562, major: false },
        { name: '熱海', en: 'Atami', lon: 139.0777, lat: 35.1037, major: true },
        { name: '伊東', en: 'Ito', lon: 139.0921, lat: 34.9746, major: false },
        { name: '伊豆急下田', en: 'Izukyu-Shimoda', lon: 138.9447, lat: 34.6793, major: true }
      ]
    },
    'kintetsu-meihan': {
      id: 'kintetsu-meihan',
      name: '近鉄名阪特急（難波線・大阪線・名古屋線）',
      shortName: '近鉄 名阪特急（ひのとり）',
      en: 'Kintetsu Meihan Line (Osaka-Namba — Nagoya)',
      companyId: 'kintetsu',
      region: 'kansai',
      color: '#d91c34',
      corridor: '大阪難波 ⇄ 鶴橋 ⇄ 大和八木 ⇄ 津 ⇄ 近鉄名古屋',
      points: [
        [135.4998, 34.6669], [135.5300, 34.6653], [135.7913, 34.5131],
        [136.0937, 34.6213], [136.4777, 34.6352], [136.5105, 34.7341],
        [136.6184, 34.9673], [136.6837, 35.0672], [136.8834, 35.1695]
      ],
      stations: [
        { name: '大阪難波', en: 'Osaka-Namba', lon: 135.4998, lat: 34.6669, major: true },
        { name: '鶴橋', en: 'Tsuruhashi', lon: 135.53, lat: 34.6653, major: false },
        { name: '大和八木', en: 'Yamato-Yagi', lon: 135.7913, lat: 34.5131, major: false },
        { name: '津', en: 'Tsu', lon: 136.5105, lat: 34.7341, major: true },
        { name: '近鉄名古屋', en: 'Kintetsu-Nagoya', lon: 136.8834, lat: 35.1695, major: true }
      ]
    },
    'kintetsu-iseshima': {
      id: 'kintetsu-iseshima',
      name: '近鉄伊勢志摩特急（大阪・京都・名古屋〜賢島）',
      shortName: '近鉄 伊勢志摩（しまかぜ）',
      en: 'Kintetsu Ise-Shima Line (Kashikojima)',
      companyId: 'kintetsu',
      region: 'kansai',
      color: '#2cb9e8',
      corridor: '大阪難波 / 京都 / 近鉄名古屋 ⇄ 伊勢市 ⇄ 鳥羽 ⇄ 賢島',
      points: [
        [135.4998, 34.6669], [135.7913, 34.5131], [136.4777, 34.6352],
        [136.7096, 34.4914], [136.8430, 34.4865], [136.8185, 34.3095]
      ],
      branches: [
        [[135.7588, 34.9858], [135.7833, 34.6936], [135.7913, 34.5131]],
        [[136.8834, 35.1695], [136.5105, 34.7341], [136.4777, 34.6352]]
      ],
      stations: [
        { name: '大阪難波', en: 'Osaka-Namba', lon: 135.4998, lat: 34.6669, major: true },
        { name: '大和八木', en: 'Yamato-Yagi', lon: 135.7913, lat: 34.5131, major: false },
        { name: '伊勢中川', en: 'Ise-Nakagawa', lon: 136.4777, lat: 34.6352, major: false },
        { name: '伊勢市', en: 'Iseshi', lon: 136.7096, lat: 34.4914, major: false },
        { name: '鳥羽', en: 'Toba', lon: 136.8430, lat: 34.4865, major: false },
        { name: '京都', en: 'Kyoto', lon: 135.7588, lat: 34.9858, major: false },
        { name: '近鉄名古屋', en: 'Kintetsu-Nagoya', lon: 136.8834, lat: 35.1695, major: false },
        { name: '賢島', en: 'Kashikojima', lon: 136.8185, lat: 34.3095, major: true }
      ]
    },
    'kintetsu-kyoto-kashihara': {
      id: 'kintetsu-kyoto-kashihara',
      name: '近鉄京都線・橿原線・天理線',
      shortName: '近鉄 京都・橿原・天理線 (B/H)',
      en: 'Kintetsu Kyoto / Kashihara / Tenri Line',
      companyId: 'kintetsu',
      region: 'kansai',
      color: '#eb5a46',
      corridor: '京都 ⇄ 大和西大寺 ⇄ 平端 ⇄ 橿原神宮前 / 天理',
      points: [
        [135.7588, 34.9858], [135.7680, 34.8600], [135.7833, 34.6936],
        [135.7834, 34.6020], [135.7913, 34.5131], [135.7937, 34.4836]
      ],
      branches: [[[135.7834, 34.6020], [135.8299, 34.6012]]],
      stations: [
        { name: '京都', en: 'Kyoto', lon: 135.7588, lat: 34.9858, major: true },
        { name: '大和西大寺', en: 'Yamato-Saidaiji', lon: 135.7833, lat: 34.6936, major: false },
        { name: '平端', en: 'Hirahata', lon: 135.7834, lat: 34.602, major: false },
        { name: '天理', en: 'Tenri', lon: 135.8299, lat: 34.6012, major: false },
        { name: '橿原神宮前', en: 'Kashiharajingu-mae', lon: 135.7937, lat: 34.4836, major: true }
      ]
    },
    'kintetsu-osaka': {
      id: 'kintetsu-osaka',
      name: '近鉄大阪線',
      shortName: '近鉄 大阪線 (D)',
      en: 'Kintetsu Osaka Line',
      companyId: 'kintetsu',
      region: 'kansai',
      color: '#2570d8',
      corridor: '大阪上本町 ⇄ 鶴橋 ⇄ 大和八木 ⇄ 名張 ⇄ 伊勢中川',
      points: [
        [135.5194, 34.6656], [135.5300, 34.6653], [135.6400, 34.6200],
        [135.7913, 34.5131], [135.9300, 34.5300], [136.0937, 34.6213],
        [136.2900, 34.6600], [136.4777, 34.6352]
      ],
      stations: [
        { name: '大阪上本町', en: 'Osaka-Uehommachi', lon: 135.5194, lat: 34.6656, major: false },
        { name: '大和八木', en: 'Yamato-Yagi', lon: 135.7913, lat: 34.5131, major: false },
        { name: '名張', en: 'Nabari', lon: 136.0937, lat: 34.6213, major: false },
        { name: '伊勢中川', en: 'Ise-Nakagawa', lon: 136.4777, lat: 34.6352, major: false }
      ]
    },
    'sanyo-shinkansen': {
      id: 'sanyo-shinkansen',
      name: '山陽新幹線',
      shortName: '山陽新幹線（ハローキティ新幹線）',
      en: 'Sanyo Shinkansen',
      companyId: 'jrwest',
      region: 'chugoku',
      color: '#f472b6',
      corridor: '新大阪 ⇄ 新神戸 ⇄ 姫路 ⇄ 岡山 ⇄ 広島 ⇄ 小倉 ⇄ 博多',
      points: [
        [135.5003, 34.7335], [135.1955, 34.7065], [134.6908, 34.8273],
        [133.9180, 34.6665], [133.3620, 34.4890], [132.4754, 34.3977],
        [131.8050, 34.0510], [131.3970, 34.0933], [130.8825, 33.8867],
        [130.4207, 33.5897]
      ],
      stations: [
        { name: '新大阪', en: 'Shin-Osaka', lon: 135.5003, lat: 34.7335, major: true },
        { name: '新神戸', en: 'Shin-Kobe', lon: 135.1955, lat: 34.7065, major: false },
        { name: '姫路', en: 'Himeji', lon: 134.6908, lat: 34.8273, major: false },
        { name: '岡山', en: 'Okayama', lon: 133.9180, lat: 34.6665, major: true },
        { name: '広島', en: 'Hiroshima', lon: 132.4754, lat: 34.3977, major: true },
        { name: '小倉', en: 'Kokura', lon: 130.8825, lat: 33.8867, major: false },
        { name: '博多', en: 'Hakata', lon: 130.4207, lat: 33.5897, major: true }
      ]
    },
    'hakubi-yakumo': {
      id: 'hakubi-yakumo',
      name: '伯備線・山陽本線・山陰本線（やくも）',
      shortName: '伯備線・山陰本線（スーパーやくも）',
      en: 'Hakubi & San-in Line (Super Yakumo)',
      companyId: 'jrwest',
      region: 'chugoku',
      color: '#a78bfa',
      corridor: '岡山 ⇄ 倉敷 ⇄ 新見 ⇄ 米子 ⇄ 松江 ⇄ 出雲市',
      points: [
        [133.9180, 34.6665], [133.7654, 34.6019], [133.6200, 34.7900],
        [133.4570, 34.9875], [133.4100, 35.2200], [133.3372, 35.4234],
        [133.0638, 35.4641], [132.7568, 35.3609]
      ],
      stations: [
        { name: '岡山', en: 'Okayama', lon: 133.9180, lat: 34.6665, major: true },
        { name: '倉敷', en: 'Kurashiki', lon: 133.7654, lat: 34.6019, major: false },
        { name: '新見', en: 'Niimi', lon: 133.4570, lat: 34.9875, major: false },
        { name: '米子', en: 'Yonago', lon: 133.3372, lat: 35.4234, major: true },
        { name: '松江', en: 'Matsue', lon: 133.0638, lat: 35.4641, major: false },
        { name: '出雲市', en: 'Izumoshi', lon: 132.7568, lat: 35.3609, major: true }
      ]
    },
    'mizukaze-loop': {
      id: 'mizukaze-loop',
      name: '山陽・山陰周遊ルート（TWILIGHT EXPRESS 瑞風）',
      shortName: '山陰・山陽本線周遊（瑞風）',
      en: 'San-in & Sanyo Cruise Route (Mizukaze)',
      companyId: 'jrwest',
      region: 'chugoku',
      color: '#22a875',
      corridor: '京都・大阪 ⇄ 城崎温泉・鳥取・出雲・東萩 ⇄ 下関 ⇄ 宮島口・倉敷 ⇄ 大阪',
      points: [
        [135.7588, 34.9858], [135.4959, 34.7025], [135.1500, 35.1200],
        [134.8136, 35.6243], [134.2259, 35.4937], [133.3372, 35.4234],
        [132.7568, 35.3609], [132.0700, 34.9000], [131.4090, 34.4106],
        [130.9220, 33.9504], [131.3970, 34.0933], [132.3027, 34.3121],
        [132.4754, 34.3977], [133.7654, 34.6019], [133.9180, 34.6665],
        [134.6908, 34.8273], [135.1955, 34.7065], [135.4959, 34.7025]
      ],
      stations: [
        { name: '京都', en: 'Kyoto', lon: 135.7588, lat: 34.9858, major: true },
        { name: '大阪', en: 'Osaka', lon: 135.4959, lat: 34.7025, major: true },
        { name: '城崎温泉', en: 'Kinosaki-Onsen', lon: 134.8136, lat: 35.6243, major: false },
        { name: '鳥取', en: 'Tottori', lon: 134.2259, lat: 35.4937, major: false },
        { name: '出雲市', en: 'Izumoshi', lon: 132.7568, lat: 35.3609, major: true },
        { name: '東萩', en: 'Higashi-Hagi', lon: 131.4090, lat: 34.4106, major: false },
        { name: '下関', en: 'Shimonoseki', lon: 130.9220, lat: 33.9504, major: true },
        { name: '宮島口', en: 'Miyajimaguchi', lon: 132.3027, lat: 34.3121, major: false }
      ]
    }
  };

  const MODEL_TEMPLATES = [
    {
      id: 'model-kato-10-1570', boxes: 2,
      manufacturer: 'KATO', sku: '10-1570',
      name: 'KATO 87系「TWILIGHT EXPRESS 瑞風」10両セット (A+B)',
      shortName: '87系 TWILIGHT EXPRESS 瑞風', jpName: '87系「TWILIGHT EXPRESS 瑞風」10両セット【特別企画品】',
      series: '87系寝台気動車', companyId: 'jrwest',
      regionId: 'chugoku', regionLabel: '近畿・中国（山陰山陽周遊）', regions: ['近畿', '中国'],
      category: 'cruise', routeIds: ['mizukaze-loop'],
      cars: 10, carLengthM: 21.0, propulsion: 'hybrid', gauge: '1067',
      serviceStatus: 'active', grade: 'special', completeness: 'full',
      amenities: ['sleeper', 'panorama', 'dining', 'premium'],
      realFormation: '完整 10両編成（A+B 双书盒特别企划品）', setKind: '10両フルセット（A+B两册）',
      curveRating: 'r282-ok', minRadius: 'R249',
      layoutNote: '官方标定最小半径 R249，R282 / R315 皆顺滑通过；10 両编成较长推荐外圈 R315 展示',
      boardPresetId: 'cl24-twilight',
      boardOverride: { name: 'TWILIGHT EXPRESS 瑞風', en: 'TWILIGHT EXPRESS MIZUKAZE', series: '87系寝台気動車', type: '寝台特急' },
      livery: { body: '#113a2a', accent: '#c9a857', accent2: '#092218', roof: '#1d2b24', window: '#101c17', nose: 'observation' }
    },
    {
      id: 'model-kato-10-1644', boxes: 1,
      manufacturer: 'KATO', sku: '10-1644',
      name: 'KATO E261系「サフィール踊り子」8両セット【特別企画品】',
      shortName: 'E261系 サフィール踊り子', jpName: 'E261系「サフィール踊り子」8両セット【特別企画品】',
      series: 'E261系', companyId: 'jreast',
      regionId: 'kanto', regionLabel: '関東・中部（伊豆）', regions: ['関東', '中部'],
      category: 'limited-express', routeIds: ['tokaido-izu'],
      cars: 8, carLengthM: 20.5, propulsion: 'dc', gauge: '1067',
      serviceStatus: 'active', grade: 'special', completeness: 'full',
      amenities: ['green', 'panorama', 'dining', 'premium'],
      realFormation: '完整 8両編成（全车绿车・含 Premium Green 与 4号车餐车）', setKind: '8両フルセット（特别企划品）',
      curveRating: 'r282-ok', minRadius: 'R249', layoutNote: 'KATO 官方顺滑过弯，R282 / R315 皆完美运行',
      boardPresetId: 'e261-saphir',
      livery: { body: '#123e78', accent: '#d8e0e8', accent2: '#6e7b8a', roof: '#7c8692', window: '#0a182e', nose: 'streamlined' }
    },
    {
      id: 'model-kato-10-1703', boxes: 1,
      manufacturer: 'KATO', sku: '10-1703',
      name: 'KATO E235系1000番台 横須賀・総武快速線 増結セットA(4両)',
      shortName: 'E235系1000 横須賀・総武快速線', jpName: 'E235系1000番台 横須賀・総武快速線 増結セットA(4両)',
      series: 'E235系1000番台', companyId: 'jreast',
      regionId: 'kanto', regionLabel: '関東（首都圏）', regions: ['関東'],
      category: 'commuter', routeIds: ['yokosuka-sobu'],
      cars: 4, carLengthM: 20.0, propulsion: 'dc', gauge: '1067',
      serviceStatus: 'active', grade: 'standard', completeness: 'addon',
      amenities: ['green', 'doubledeck'],
      combinedAddonOption: { basicSku: '10-1702', addCars: 4, totalCars: 8, label: '已将 10-1702 基本4両合入此8両书盒' },
      realFormation: '盒面标示 4両增结A含双层绿车（常合入 10-1702 基本4両成 8両；实车11+4両）', setKind: '増結セットA（8両书盒）',
      curveRating: 'r282-ok', minRadius: 'R249', layoutNote: '含双层绿色车厢，R282 / R315 均可正常通行',
      boardPresetId: 'e235-yokosuka',
      livery: { body: '#d6dde4', accent: '#005aaa', accent2: '#e8d258', roof: '#66707a', window: '#18212c', nose: 'boxy', doubleDeckCars: [1, 2] }
    },
    {
      id: 'model-kato-10-1827', boxes: 1,
      manufacturer: 'KATO', sku: '10-1827',
      name: 'KATO E233系1000番台 京浜東北線 増結セットA(3両)',
      shortName: 'E233系1000 京浜東北線', jpName: 'E233系1000番台 京浜東北線 増結セットA(3両)',
      series: 'E233系1000番台', companyId: 'jreast',
      regionId: 'kanto', regionLabel: '関東（首都圏）', regions: ['関東'],
      category: 'commuter', routeIds: ['keihin-tohoku'],
      cars: 3, carLengthM: 20.0, propulsion: 'dc', gauge: '1067',
      serviceStatus: 'active', grade: 'standard', completeness: 'addon',
      amenities: [],
      combinedAddonOption: { basicSku: '10-1826', addCars: 3, totalCars: 6, label: '已将 10-1826 基本3両合入此6両书盒' },
      realFormation: '盒面标示 3両增结A（常合入 10-1826 基本3両成 6両；实车10両）', setKind: '増結セットA（6両书盒）',
      curveRating: 'r282-ok', minRadius: 'R249', layoutNote: '标准 20m 通勤车，R282 内圈 / R315 外圈完美适配',
      boardPresetId: 'e233-keihin',
      livery: { body: '#d5dce2', accent: '#00b2e5', accent2: '#008ec2', roof: '#6c757d', window: '#1c242e', nose: 'boxy' }
    },
    {
      id: 'model-kato-10-1936', boxes: 1,
      manufacturer: 'KATO', sku: '10-1936',
      name: 'KATO 381系「スーパーやくも」(パノラマ編成) 6両セット',
      shortName: '381系 スーパーやくも 展望6両', jpName: '381系「スーパーやくも」(パノラマ編成) 6両セット',
      series: '381系', companyId: 'jrwest',
      regionId: 'chugoku', regionLabel: '中国（伯備・山陰）', regions: ['中国'],
      category: 'limited-express', routeIds: ['hakubi-yakumo'],
      cars: 6, carLengthM: 20.8, propulsion: 'dc', gauge: '1067',
      serviceStatus: 'retired', grade: 'standard', completeness: 'full',
      amenities: ['green', 'panorama', 'tilting'],
      realFormation: 'パノラマ展望绿车编组 6両（与 10-1937 共 10両）', setKind: '6両セット',
      curveRating: 'r282-ok', minRadius: 'R249', layoutNote: '带车体倾斜机构，R282 / R315 皆可流畅运行',
      boardPresetId: '273-yakumo',
      boardOverride: { name: 'スーパーやくも', en: 'SUPER YAKUMO', series: '381系パノラマ' },
      livery: { body: '#cfc4de', accent: '#7c5ca8', accent2: '#e26a9c', roof: '#5a5a64', window: '#1c232d', nose: 'panorama' }
    },
    {
      id: 'model-kato-10-1937', boxes: 1,
      manufacturer: 'KATO', sku: '10-1937',
      name: 'KATO 381系「スーパーやくも」4両セット',
      shortName: '381系 スーパーやくも (4両)', jpName: '381系「スーパーやくも」4両セット',
      series: '381系', companyId: 'jrwest',
      regionId: 'chugoku', regionLabel: '中国（伯備・山陰）', regions: ['中国'],
      category: 'limited-express', routeIds: ['hakubi-yakumo'],
      cars: 4, carLengthM: 20.8, propulsion: 'dc', gauge: '1067',
      serviceStatus: 'retired', grade: 'standard', completeness: 'full',
      amenities: ['tilting'],
      realFormation: '4両独立编组（可与 10-1936 混编）', setKind: '4両セット',
      curveRating: 'r282-ok', minRadius: 'R249', layoutNote: 'KATO 自然摆式过弯机构，R282 / R315 均极顺滑',
      boardPresetId: '273-yakumo',
      boardOverride: { name: 'スーパーやくも', en: 'SUPER YAKUMO', series: '381系' },
      livery: { body: '#cfc4de', accent: '#7c5ca8', accent2: '#e26a9c', roof: '#5a5a64', window: '#1c232d', nose: 'boxy' }
    },
    {
      id: 'model-popondetta-6110a', boxes: 1,
      manufacturer: 'ポポンデッタ', sku: '6110a',
      name: 'ポポンデッタ 近鉄8A系 京都・橿原・天理線(8A16編成) 4両セット',
      shortName: '近鉄8A系 (8A16編成)', jpName: '近鉄8A系京都・橿原・天理線（8A16編成）4両セット',
      series: '近鉄8A系', companyId: 'kintetsu',
      regionId: 'kansai', regionLabel: '近畿（京都・奈良）', regions: ['近畿'],
      category: 'commuter', routeIds: ['kintetsu-kyoto-kashihara'],
      cars: 4, carLengthM: 20.7, propulsion: 'dc', gauge: '1435',
      serviceStatus: 'active', grade: 'standard', completeness: 'full',
      amenities: ['lc-seat'],
      realFormation: '完整 4両編成（8A16 编成・2024新锐）', setKind: '4両フルセット',
      curveRating: 'r282-caution', minRadius: 'R282（留意先头防坠幌）',
      layoutNote: '4 両独立编成轻巧适合内圈 R282；若重联过 R282 请留意先头车防坠幌干涉',
      boardPresetId: 'kintetsu-8a',
      livery: { body: '#f0eeea', accent: '#c92136', accent2: '#2d3138', roof: '#656c75', window: '#1c2128', nose: 'octagonal' }
    },
    {
      id: 'model-popondetta-6132', boxes: 1,
      manufacturer: 'ポポンデッタ', sku: '6132',
      name: 'ポポンデッタ 近鉄1A系 大阪線(1A01+1A04編成) 8両セット',
      shortName: '近鉄1A系 大阪線 (8両)', jpName: '近鉄1A系大阪線（1A01+1A04編成）8両セット',
      series: '近鉄1A系', companyId: 'kintetsu',
      regionId: 'kansai', regionLabel: '近畿（大阪・奈良・三重）', regions: ['近畿'],
      category: 'commuter', routeIds: ['kintetsu-osaka'],
      cars: 8, carLengthM: 20.7, propulsion: 'dc', gauge: '1435',
      serviceStatus: 'active', grade: 'standard', completeness: 'full',
      amenities: ['lc-seat'],
      realFormation: '完整 8両重联編成（1A01 4両 + 1A04 4両）', setKind: '8両フルセット（重联）',
      curveRating: 'r282-caution', minRadius: 'R282（重联建议 R315）',
      layoutNote: '8 両重联编组（1A01+1A04），过 R282 需留意中间重联先头防坠幌间距，推荐跑外圈 R315',
      boardPresetId: 'kt5820-osaka',
      boardOverride: { name: '大阪線 急行', en: 'OSAKA LINE EXPRESS', series: '近鉄1A系' },
      livery: { body: '#eff3f7', accent: '#1d62b5', accent2: '#293240', roof: '#646e78', window: '#19222e', nose: 'octagonal' }
    },
    {
      id: 'model-tomix-98462', boxes: 1,
      manufacturer: 'TOMIX', sku: '98462',
      name: 'TOMIX 近鉄50000系 観光特急「しまかぜ」増結セット(3両)',
      shortName: '近鉄50000系 しまかぜ', jpName: '近畿日本鉄道 50000系（しまかぜ）増結セット',
      series: '近鉄50000系', companyId: 'kintetsu',
      regionId: 'kansai', regionLabel: '近畿・中部（伊勢志摩）', regions: ['近畿', '中部'],
      category: 'limited-express', routeIds: ['kintetsu-iseshima'],
      cars: 3, carLengthM: 21.0, propulsion: 'dc', gauge: '1435',
      serviceStatus: 'active', grade: 'standard', completeness: 'addon',
      amenities: ['panorama', 'doubledeck', 'dining', 'premium'],
      combinedAddonOption: { basicSku: '98461', addCars: 3, totalCars: 6, label: '已将 98461 基本3両合入此6両书盒' },
      realFormation: '盒面标示 3両增结（常合入 98461 基本3両成完整 6両）', setKind: '増結セット（6両书盒）',
      curveRating: 'r282-ok', minRadius: 'R280', layoutNote: 'R282 / R315 均可畅行',
      boardPresetId: 'kt50000-shimakaze',
      livery: { body: '#eef4f8', accent: '#1e9cd7', accent2: '#d9b452', roof: '#4e6375', window: '#152534', nose: 'streamlined', doubleDeckCars: [2] }
    },
    {
      id: 'model-tomix-98662', boxes: 1,
      manufacturer: 'TOMIX', sku: '98662',
      name: 'TOMIX JR 500-7000系 山陽新幹線「ハローキティ新幹線」8両セット',
      shortName: '500系 ハローキティ新幹線', jpName: 'JR 500-7000系山陽新幹線（ハローキティ新幹線）セット',
      series: '500系7000番台', companyId: 'jrwest',
      regionId: 'chugoku', regionLabel: '近畿・中国・九州（山陽）', regions: ['近畿', '中国', '九州'],
      category: 'shinkansen', routeIds: ['sanyo-shinkansen'],
      cars: 8, carLengthM: 25.0, propulsion: 'ac', gauge: '1435',
      serviceStatus: 'active', grade: 'special', completeness: 'full',
      amenities: ['special-livery'],
      realFormation: '完整 8両編成（V2 编成・25m 级新干线车体）', setKind: '8両フルセット',
      curveRating: 'r315-recommended', minRadius: 'R280（实测推荐 R315）',
      layoutNote: '25m 级超长新干线车体 + 尖锐流线鼻，强烈建议跑外圈 R315 并注意站台限界',
      boardPresetId: '500-kodama',
      boardOverride: { name: 'こだま（ハローキティ）', en: 'KODAMA HELLO KITTY', series: '500系7000番台' },
      livery: { body: '#f8f2f5', accent: '#e85b9b', accent2: '#f4a5c8', roof: '#d4cad2', window: '#251a24', nose: 'shinkansen500' }
    },
    {
      id: 'model-tomix-98688', boxes: 1,
      manufacturer: 'TOMIX', sku: '98688',
      name: 'TOMIX JR 251系「スーパービュー踊り子」(2次車・新塗装) 基本6両',
      shortName: '251系 スーパービュー踊り子', jpName: 'JR 251系特急電車（スーパービュー踊り子・2次車・新塗装）基本セット',
      series: '251系', companyId: 'jreast',
      regionId: 'kanto', regionLabel: '関東・中部（伊豆）', regions: ['関東', '中部'],
      category: 'limited-express', routeIds: ['tokaido-izu'],
      cars: 6, carLengthM: 20.5, propulsion: 'dc', gauge: '1067',
      serviceStatus: 'retired', grade: 'special', completeness: 'basic',
      amenities: ['green', 'panorama', 'doubledeck'],
      realFormation: '基本 6両（实车 10両，可另配 98689 增结 4両）', setKind: '基本セット (HG・带室内灯)',
      curveRating: 'r282-ok', minRadius: 'R280', layoutNote: '双层高展望车体，R282 / R315 均可运行（注意隧道/高架桥净高）',
      boardPresetId: 'e257-odoriko',
      boardOverride: { name: 'スーパービュー踊り子', en: 'SUPER VIEW ODORIKO', series: '251系' },
      livery: { body: '#dfe7ee', accent: '#2b86a8', accent2: '#2e9e6e', roof: '#4e5f6e', window: '#162736', nose: 'doubledeck', doubleDeckCars: [0, 1, 5] }
    },
    {
      id: 'model-tomix-98695', boxes: 1,
      manufacturer: 'TOMIX', sku: '98695',
      name: 'TOMIX 近鉄80000系 特急「ひのとり」6両編成セット',
      shortName: '近鉄80000系 ひのとり', jpName: '近畿日本鉄道 80000系（ひのとり・6両編成）セット',
      series: '近鉄80000系', companyId: 'kintetsu',
      regionId: 'kansai', regionLabel: '近畿・中部（名阪）', regions: ['近畿', '中部'],
      category: 'limited-express', routeIds: ['kintetsu-meihan'],
      cars: 6, carLengthM: 21.0, propulsion: 'dc', gauge: '1435',
      serviceStatus: 'active', grade: 'standard', completeness: 'full',
      amenities: ['panorama', 'premium'],
      realFormation: '完整 6両編成（全席指定・両端 Premium 车厢）', setKind: '6両フルセット',
      curveRating: 'r282-ok', minRadius: 'R280', layoutNote: 'R282 / R315 皆可流畅运转',
      boardPresetId: 'kintetsu-hinotori',
      livery: { body: '#9e0b1c', accent: '#d8b468', accent2: '#321015', roof: '#44161d', window: '#160d10', nose: 'streamlined' }
    },
    {
      id: 'model-tomix-98824', boxes: 1,
      manufacturer: 'TOMIX', sku: '98824',
      name: 'TOMIX 東武N100系 特急「スペーシア X」6両セット',
      shortName: '東武N100系 スペーシア X', jpName: '東武N100系スペーシア Xセット',
      series: '東武N100系', companyId: 'tobu',
      regionId: 'kanto', regionLabel: '関東（東京・日光）', regions: ['関東'],
      category: 'limited-express', routeIds: ['tobu-nikko'],
      cars: 6, carLengthM: 20.0, propulsion: 'dc', gauge: '1067',
      serviceStatus: 'active', grade: 'special', completeness: 'full',
      amenities: ['panorama', 'dining', 'premium'],
      realFormation: '完整 6両編成（HG 高规格・带灯饰细节）', setKind: '6両フルセット (HG)',
      curveRating: 'r315-recommended', minRadius: 'R280（TN 钩建议 R315）',
      layoutNote: 'HG 规格精密车端配管与 TN 密连钩，R282 夹角偏紧，推荐运行于外圈 R315',
      boardPresetId: 'tb-n100',
      livery: { body: '#f0efe9', accent: '#1e242c', accent2: '#b69c6d', roof: '#c4c2ba', window: '#1a212b', nose: 'streamlined' }
    },
    {
      id: 'model-tomix-98895', boxes: 1,
      manufacturer: 'TOMIX', sku: '98895',
      name: 'TOMIX 789系0番台 特急「スーパー白鳥」6両セット',
      shortName: '789系 スーパー白鳥', jpName: 'JR 789-0系特急電車（スーパー白鳥）セット',
      series: '789系0番台', companyId: 'jrhokkaido',
      regionId: 'hokkaido', regionLabel: '北海道・東北（青函）', regions: ['北海道', '東北'],
      category: 'limited-express', routeIds: ['seikan-hakucho'],
      cars: 6, carLengthM: 20.8, propulsion: 'ac', gauge: '1067',
      serviceStatus: 'retired', grade: 'standard', completeness: 'basic',
      amenities: ['green'],
      realFormation: '基本 6両（实车 6〜8両）', setKind: '基本セット',
      curveRating: 'r282-ok', minRadius: 'R280', layoutNote: '外圈 R315 / 内圈 R282 均可顺畅运行',
      boardPresetId: '789-hakucho',
      livery: { body: '#c9d2d8', accent: '#3cb371', accent2: '#f3d04f', roof: '#4e5861', window: '#1d2730', nose: 'streamlined' }
    }
  ];

  const META_KEY = 'n-gauge-fleet-meta-v1';

  function readMetaOverrides() {
    try {
      const raw = localStorage.getItem(META_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch { return {}; }
  }

  function norm(s) {
    return String(s || '').normalize('NFKC').toLowerCase().trim();
  }

  function findFleetTemplate(train) {
    const sku = norm(train.sku);
    const id = norm(train.id);
    const name = norm(train.name);
    for (const item of MODEL_TEMPLATES) {
      if (id && id === item.id) return item;
      if (sku && sku === norm(item.sku)) return item;
    }
    for (const item of MODEL_TEMPLATES) {
      if (sku && norm(item.sku) && sku.includes(norm(item.sku))) return item;
      if (name && (name.includes(norm(item.sku)) || name.includes(norm(item.shortName)))) return item;
    }
    return null;
  }

  function inferFallbackMeta(train) {
    const text = norm([train.name, train.sku, train.note].join(' '));
    let companyId = 'jreast', regionId = 'kanto', regionLabel = '関東', regions = ['関東'];
    let category = 'limited-express', manufacturer = 'KATO';
    let cars = 6, carLengthM = 20.0, propulsion = 'dc', gauge = '1067', serviceStatus = 'active';
    let livery = { body: '#cfd6dc', accent: '#5ca846', accent2: '#2d3748', roof: '#5a636d', window: '#1a222b', nose: 'streamlined' };

    if (/tomix|98\d{3}|92\d{3}|97\d{3}/.test(text)) manufacturer = 'TOMIX';
    else if (/ポポンデッタ|popondetta|61\d{2}/.test(text)) manufacturer = 'ポポンデッタ';
    else if (/micro\s*ace|a\d{4}/.test(text)) manufacturer = 'MICROACE';
    else if (/greenmax|グリーンマックス/.test(text)) manufacturer = 'GREENMAX';

    if (/近鉄|近畿|ひのとり|しまかぜ|8a|1a|80000|50000/.test(text)) {
      companyId = 'kintetsu'; regionId = 'kansai'; regionLabel = '近畿'; regions = ['近畿']; gauge = '1435';
      livery = { body: '#f0ece8', accent: '#c92136', accent2: '#333', roof: '#606870', window: '#1a2028', nose: 'streamlined' };
    } else if (/東武|スペーシア|spacia|n100/.test(text)) {
      companyId = 'tobu'; regionId = 'kanto'; regionLabel = '関東'; regions = ['関東'];
      livery = { body: '#f0efe9', accent: '#1f78d1', accent2: '#b69c6d', roof: '#c4c2ba', window: '#1a212b', nose: 'streamlined' };
    } else if (/789|白鳥|北海道|北斗|カムイ|ライラック/.test(text)) {
      companyId = 'jrhokkaido'; regionId = 'hokkaido'; regionLabel = '北海道'; regions = ['北海道']; propulsion = 'ac';
      livery = { body: '#c9d2d8', accent: '#03c13d', accent2: '#f3d04f', roof: '#4e5861', window: '#1d2730', nose: 'streamlined' };
    } else if (/東海|n700s|n700a|313系|315系|383系|hc85/.test(text)) {
      companyId = 'jrtokai'; regionId = 'kanto'; regionLabel = '中部'; regions = ['中部'];
    } else if (/四国|8000系|8600系|2700系|2000系|マリンライナー/.test(text)) {
      companyId = 'jrshikoku'; regionId = 'chugoku'; regionLabel = '四国'; regions = ['四国'];
    } else if (/九州|883系|885系|787系|ななつ星|ゆふいん/.test(text)) {
      companyId = 'jrkyushu'; regionId = 'chugoku'; regionLabel = '九州'; regions = ['九州']; propulsion = 'ac';
    } else if (/瑞風|500系|381系|やくも|287|683|225|223|323|西日本|山陽/.test(text)) {
      companyId = 'jrwest'; regionId = 'chugoku'; regionLabel = '中国'; regions = ['近畿', '中国'];
      livery = { body: '#d8dfe6', accent: '#0082d1', accent2: '#f0c450', roof: '#5a636d', window: '#1a222b', nose: 'streamlined' };
    } else if (/185系|98566|踊り子|e257|e261|251/.test(text)) {
      companyId = 'jreast'; regionId = 'kanto'; regionLabel = '関東・中部（伊豆）'; regions = ['関東', '中部'];
      if (/185系|98566/.test(text)) serviceStatus = 'retired';
      livery = { body: '#eef2eb', accent: '#2e8b57', accent2: '#2e8b57', roof: '#687075', window: '#1b242a', nose: 'boxy' };
    }

    if (/新幹線|500系|e5|e6|e7|n700/.test(text)) { category = 'shinkansen'; carLengthM = 25.0; propulsion = 'ac'; gauge = '1435'; }
    else if (/瑞風|四季島|ななつ星|寝台|トワイライト|北斗星/.test(text)) category = 'cruise';
    else if (/e233|e235|e231|8a|1a|通勤|京浜|山手|横須賀|大阪線/.test(text)) category = 'commuter';

    const m = (train.name + ' ' + train.note).match(/(\d{1,2})\s*(?:両|节|辆)/);
    if (m) cars = Math.max(1, Math.min(20, Number(m[1])));

    return {
      boxes: 1, manufacturer,
      shortName: train.name, jpName: train.name, series: '',
      companyId, regionId, regionLabel, regions,
      category, routeIds: [], cars, carLengthM, propulsion, gauge,
      serviceStatus, grade: 'standard', completeness: 'full', amenities: [],
      realFormation: cars + '両', setKind: '模型套装',
      curveRating: 'r282-ok', minRadius: 'R282+',
      layoutNote: '请按实际车型最小通过半径确认 R282 / R315 适配',
      boardPresetId: null, livery,
      highlights: train.note || '已收录至模型駅个人车库'
    };
  }

  function modelById(id) {
    if (typeof id !== 'string' || !id) return null;
    // Earlier backups used a different prefix for the same manufacturer and SKU.
    return MODEL_TEMPLATES.find(model => model.id === id || id.endsWith(model.id.slice(5))) || null;
  }

  function enrichTrain(train, overridesMap = readMetaOverrides()) {
    const linked = modelById(train.modelId);
    const tpl = linked || findFleetTemplate(train) || inferFallbackMeta(train);
    const ov = { ...overridesMap[train.id], ...train.formation };
    const combinedBasic = Boolean(ov.combinedBasic && tpl.combinedAddonOption);
    const effectiveCars = Number.isInteger(ov.cars) && ov.cars >= 1
      ? ov.cars
      : (combinedBasic ? tpl.combinedAddonOption.totalCars : tpl.cars);
    const company = COMPANIES[ov.companyId || tpl.companyId] || COMPANIES.jreast;
    const categoryInfo = CATEGORIES[ov.category || tpl.category] || CATEGORIES['limited-express'];
    const routes = (tpl.routeIds || []).map(id => ROUTES[id]).filter(Boolean);
    const protoLengthM = effectiveCars * (tpl.carLengthM || 20.0);
    const scaleLengthM = protoLengthM / 150;
    return {
      ...tpl,
      shortName: linked && linked.id !== train.id ? train.name : tpl.shortName,
      train,
      id: train.id,
      name: train.name,
      sku: train.sku,
      purchaseDate: train.purchaseDate,
      price: train.price,
      currency: train.currency,
      note: train.note,
      runs: train.runs || [],
      company,
      companyId: company.id,
      categoryInfo,
      category: categoryInfo.id,
      routes,
      baseCars: tpl.cars,
      cars: effectiveCars,
      protoLengthM,
      scaleLengthM,
      combinedBasic,
      isTemplate: Boolean(linked || findFleetTemplate(train))
    };
  }

  // Display a representative train for each route without creating garage records.
  function exampleTrains() {
    return Object.keys(ROUTES).map(routeId => {
      const model = MODEL_TEMPLATES.find(item => item.routeIds.includes(routeId));
      return { id: model.id, modelId: model.id, name: model.shortName, sku: model.sku, runs: [] };
    });
  }

  function formationSvg(item, options = {}) {
    const cars = Math.max(1, Math.min(30, item.cars || 4));
    const liv = item.livery || {};
    const body = liv.body || '#d0d7de';
    const accent = liv.accent || '#5ca846';
    const accent2 = liv.accent2 || accent;
    const roof = liv.roof || '#56606b';
    const win = liv.window || '#151d26';
    const nose = liv.nose || 'streamlined';
    const ddSet = new Set(liv.doubleDeckCars || []);

    const carW = options.carWidth || (cars >= 10 ? 34 : cars >= 8 ? 38 : 44);
    const gap = 3;
    const h = options.height || 26;
    const totalW = cars * carW + (cars - 1) * gap + 8;
    const parts = [];

    for (let i = 0; i < cars; i++) {
      const x = 4 + i * (carW + gap);
      const isLeft = i === 0;
      const isRight = i === cars - 1;
      const isDD = ddSet.has(i);
      const yTop = 5;
      const bodyH = h - 9;

      if (i > 0) parts.push(`<rect x="${x - gap}" y="${h - 8}" width="${gap}" height="2.4" fill="#6b7685"/>`);

      let d;
      if (isLeft && nose === 'shinkansen500') {
        d = `M${x + carW},${yTop} L${x + 16},${yTop} Q${x + 5},${yTop + 2} ${x},${yTop + bodyH - 2} L${x},${yTop + bodyH} L${x + carW},${yTop + bodyH} Z`;
      } else if (isRight && nose === 'shinkansen500') {
        d = `M${x},${yTop} L${x + carW - 16},${yTop} Q${x + carW - 5},${yTop + 2} ${x + carW},${yTop + bodyH - 2} L${x + carW},${yTop + bodyH} L${x},${yTop + bodyH} Z`;
      } else if (isLeft && (nose === 'streamlined' || nose === 'panorama')) {
        d = `M${x + carW},${yTop} L${x + 9},${yTop} Q${x + 1.5},${yTop + 1} ${x},${yTop + 7} L${x},${yTop + bodyH} L${x + carW},${yTop + bodyH} Z`;
      } else if (isRight && (nose === 'streamlined' || nose === 'panorama')) {
        d = `M${x},${yTop} L${x + carW - 9},${yTop} Q${x + carW - 1.5},${yTop + 1} ${x + carW},${yTop + 7} L${x + carW},${yTop + bodyH} L${x},${yTop + bodyH} Z`;
      } else if (isLeft && nose === 'observation') {
        d = `M${x + carW},${yTop} L${x + 6},${yTop} L${x + 6},${yTop + 6} L${x},${yTop + 8} L${x},${yTop + bodyH} L${x + carW},${yTop + bodyH} Z`;
      } else if (isRight && nose === 'observation') {
        d = `M${x},${yTop} L${x + carW - 6},${yTop} L${x + carW - 6},${yTop + 6} L${x + carW},${yTop + 8} L${x + carW},${yTop + bodyH} L${x},${yTop + bodyH} Z`;
      } else {
        const rL = isLeft ? 3 : 1;
        const rR = isRight ? 3 : 1;
        d = `M${x + rL},${yTop} L${x + carW - rR},${yTop} Q${x + carW},${yTop} ${x + carW},${yTop + rR} L${x + carW},${yTop + bodyH} L${x},${yTop + bodyH} L${x},${yTop + rL} Q${x},${yTop} ${x + rL},${yTop} Z`;
      }

      parts.push(`<path d="${d}" fill="${body}" stroke="rgba(255,255,255,0.12)" stroke-width="0.6"/>`);
      const rx1 = isLeft ? x + (nose === 'shinkansen500' ? 14 : 6) : x + 1;
      const rx2 = isRight ? x + carW - (nose === 'shinkansen500' ? 14 : 6) : x + carW - 1;
      if (rx2 > rx1) parts.push(`<rect x="${rx1}" y="${yTop - 1.4}" width="${rx2 - rx1}" height="2.2" rx="1" fill="${roof}"/>`);

      const sx1 = isLeft && nose === 'shinkansen500' ? x + 5 : x + 1;
      const sx2 = isRight && nose === 'shinkansen500' ? x + carW - 5 : x + carW - 1;
      parts.push(`<rect x="${sx1}" y="${yTop + bodyH - 5.2}" width="${Math.max(4, sx2 - sx1)}" height="2.6" fill="${accent}"/>`);
      if (accent2 && accent2 !== accent) parts.push(`<rect x="${sx1}" y="${yTop + bodyH - 2.6}" width="${Math.max(4, sx2 - sx1)}" height="1.5" fill="${accent2}"/>`);

      const wx1 = isLeft ? x + (nose === 'shinkansen500' ? 13 : 6) : x + 3;
      const wx2 = isRight ? x + carW - (nose === 'shinkansen500' ? 13 : 6) : x + carW - 3;
      const ww = Math.max(4, wx2 - wx1);
      if (isDD) {
        parts.push(`<rect x="${wx1}" y="${yTop + 2.4}" width="${ww}" height="3.6" rx="0.8" fill="${win}"/>`);
        parts.push(`<rect x="${wx1}" y="${yTop + 7.4}" width="${ww}" height="3.6" rx="0.8" fill="${win}"/>`);
      } else {
        parts.push(`<rect x="${wx1}" y="${yTop + 3.4}" width="${ww}" height="5.2" rx="1" fill="${win}"/>`);
      }

      if (isLeft) parts.push(`<circle cx="${x + 2.6}" cy="${yTop + bodyH - 3.2}" r="1.15" fill="#fff7d1"/>`);
      if (isRight) parts.push(`<circle cx="${x + carW - 2.6}" cy="${yTop + bodyH - 3.2}" r="1.15" fill="#ff5a6b"/>`);
      parts.push(`<rect x="${x + 4}" y="${yTop + bodyH}" width="7" height="2.4" rx="1" fill="#3a434e"/>`);
      parts.push(`<rect x="${x + carW - 11}" y="${yTop + bodyH}" width="7" height="2.4" rx="1" fill="#3a434e"/>`);
    }

    parts.push(`<line x1="2" y1="${h - 1.2}" x2="${totalW - 2}" y2="${h - 1.2}" stroke="rgba(160,180,200,0.32)" stroke-width="1.1"/>`);
    return `<svg class="formation-svg" viewBox="0 0 ${totalW} ${h}" width="${totalW}" height="${h}" role="img" aria-label="${cars}両编组示意">${parts.join('')}</svg>`;
  }

  function dispatchUrl(item, platform = 1) {
    const params = new URLSearchParams();
    params.set('dispatch', item.boardPresetId);
    params.set('platform', String(platform === 2 ? 2 : 1));
    params.set('cars', String(item.cars || 6));
    if (item.boardOverride?.name) params.set('name', item.boardOverride.name);
    if (item.boardOverride?.en) params.set('en', item.boardOverride.en);
    if (item.boardOverride?.series) params.set('series', item.boardOverride.series);
    if (item.boardOverride?.type) params.set('type', item.boardOverride.type);
    if (item.company?.theme) params.set('theme', item.company.theme);
    return 'index.html?' + params.toString();
  }

  window.RAIL_FLEET_ATLAS = {
    JR_DIVISIONS,
    JAPAN_REGIONS,
    COMPANIES,
    CATEGORIES,
    MAKERS,
    PROPULSIONS,
    GAUGES,
    ROUTES,
    MODEL_TEMPLATES,
    META_KEY,
    readMetaOverrides,
    findFleetTemplate,
    modelById,
    enrichTrain,
    exampleTrains,
    formationSvg,
    dispatchUrl
  };
})();
