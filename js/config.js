/*
 * 書籍設定 —— 之後換檔、加封面都從這裡改
 */
window.BOOK_CONFIG = {
  title: "變形記",

  // 成品尺寸（公釐）
  widthMM: 130,
  heightMM: 190,

  // "rtl" = 右翻書（直排中文）；左翻書改成 "ltr"
  direction: "rtl",

  // 內頁
  pageCount: 64,
  pagePath: (n) => `pages/p${String(n).padStart(3, "0")}.webp`,

  /*
   * 刀模／挖空（單位：公釐，從「該頁」左上角量）
   * 只要寫正面那一頁，同一張紙的背面會自動左右鏡射挖空。
   * 可用 rect（矩形）或 path（SVG path，座標也是公釐）。
   *
   * 第 27 頁 = 版面頁碼 25（窗戶）
   */
  dieCuts: {
    27: [
      { x: 33.31, y: 45.2, w: 28.57, h: 15.41 },
      { x: 68.11, y: 45.2, w: 28.57, h: 15.41 },
      { x: 33.31, y: 66.79, w: 28.57, h: 46.3 },
      { x: 68.11, y: 66.79, w: 28.57, h: 46.3 },
    ],
    // 例：自由形狀
    // 40: [{ path: "M20 20 L60 20 L40 60 Z" }],
  },

  /*
   * 插頁（描圖紙等）
   * afterPage：插在哪一頁之後（網站頁碼＝落版頁碼）
   *   第一張：p.2（前言，頁碼印「1」的空白跨頁）與 p.3 之間
   *   第二張：p.14（經理先生）與 p.15（聽懂嗎）之間
   * front：翻之前看到的那一面（右翻＝在左邊）
   * back ：翻過去之後看到的那一面（右翻＝在右邊）
   *
   * 描圖紙是一張對摺的紙：
   *   正面跨頁 左半 → 第一張插頁的 front（出現在前言旁邊）
   *   正面跨頁 右半 → 第二張插頁的 back（翻過去後蓋在 p.14 上）
   *   背面跨頁 右半 → 第一張插頁的 back
   *   背面跨頁 左半 → 第二張插頁的 front
   */
  inserts: [
    {
      afterPage: 2,
      type: "tracing",
      name: "描圖紙",
      front: "pages/tracing/front-left.webp",
      back: "pages/tracing/back-right.webp",
    },
    {
      afterPage: 14,
      type: "tracing",
      name: "描圖紙",
      front: "pages/tracing/back-left.webp",
      back: "pages/tracing/front-right.webp",
    },
  ],

  /*
   * 透明片（摩爾紋用的條紋片）：夾在某一頁上，可以用滑鼠左右拖動
   * 單位公釐；xMM / yMM 是一開始放的位置（從該頁左上角量）
   * pitchMM：條紋間距，barMM：每條色條寬（縫寬 = pitch − bar）
   */
  films: [
    {
      page: 43,
      widthMM: 61.878,
      heightMM: 180.509,
      xMM: 34.06,
      yMM: 4.75,
      pitchMM: 6.39,
      barMM: 4.37,
      color: "#1d2088",
    },
  ],

  // 封面 / 書殼：之後拿到檔案再填
  // cover: {
  //   front: "cover/front.webp",
  //   insideFront: "cover/inside-front.webp",
  //   insideBack: "cover/inside-back.webp",
  //   back: "cover/back.webp",
  //   spine: "cover/spine.webp",
  //   hard: true,
  // },
  cover: null,

  // 點擊翻頁的動畫時間（毫秒）
  flipDuration: 800,
};
