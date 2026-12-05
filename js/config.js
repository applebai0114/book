/*
 * 書籍設定 —— 之後換檔、加封面都從這裡改
 */
// 蝴蝶頁、書殼內側的藍（C100 M100 Y0 K0）與書殼的黑布
const BLUE = "#1d2088";
const CLOTH = "#121212";

window.BOOK_CONFIG = {
  title: "變形記",

  // 成品尺寸（公釐）
  widthMM: 130,
  heightMM: 190,

  // "rtl" = 右翻書（直排中文）；左翻書改成 "ltr"
  direction: "rtl",

  // 內頁圖檔：pages/p001.webp …（由 tools/split_pdf.py 從 PDF 切出）
  pagePath: (n) => `pages/p${String(n).padStart(3, "0")}.webp`,

  /*
   * 網站上的頁序
   *   數字    ＝ 用 pages/ 裡第幾號圖檔
   *   "black" ＝ 全黑頁（PDF 裡沒有的頁）
   * 目前：照 PDF 原本的順序，只有第 3 頁（原本白色）改成全黑——
   *       翻過描圖紙就是全黑，接著第 4 頁一日清晨
   */
  pageOrder: [1, 2, "black", ...Array.from({ length: 61 }, (_, i) => i + 4)],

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

  /*
   * 折頁（拉頁）：一張比書寬的紙，用風琴摺收在書裡
   * afterPage：夾在哪一頁之後（6 ＝ 全黑頁，摺起來時蓋在第 7 頁上）
   * panels：整張分成幾條（每條同寬），visibleEvery：每幾條有一條露在正面
   *   這張是 16 條 × 21.67mm，第 1、4、7、10、13、16 條摺起來時露在正面（拼成橢圓）
   * 點一下：展開正面 → 再點：整張翻到右邊看背面 → 再點：摺起來
   */
  foldouts: [
    {
      afterPage: 6,
      name: "折頁",
      widthMM: 346.67,
      panels: 16,
      visibleEvery: 3,
      front: "pages/foldout/front.webp",
      back: "pages/foldout/back.webp",
      foldedFront: "pages/foldout/folded-front.webp",
      foldedBack: "pages/foldout/folded-back.webp",
    },
  ],

  /*
   * 書殼、封面、蝴蝶頁
   * front：從最外面往內；back：從內往最外面
   * 每一項是一張紙：front ＝ 翻之前看到的那面，back ＝ 翻過去後看到的那面
   *   src：圖檔，color：純色，cuts：挖空（公釐，從該面左上角量；另一面自動鏡射）
   *   rigid：硬殼（整片翻、不會彎），cloth：布紋
   */
  covers: {
    front: [
      {
        rigid: true,
        cloth: true,
        front: { src: "cover/shell-front.webp", name: "書殼", cuts: [{ x: 95.53, y: 65.53, w: 34.47, h: 58.94 }] },
        back: { color: BLUE, name: "書殼內", cloth: false },
      },
      { front: { src: "cover/cover-front.webp", name: "封面" }, back: { color: BLUE, name: "蝴蝶頁" } },
      { front: { color: BLUE, name: "蝴蝶頁" }, back: { color: BLUE, name: "蝴蝶頁" } },
    ],
    back: [
      { front: { color: BLUE, name: "蝴蝶頁" }, back: { color: BLUE, name: "蝴蝶頁" } },
      { front: { color: BLUE, name: "蝴蝶頁" }, back: { src: "cover/cover-back.webp", name: "封底" } },
      {
        rigid: true,
        cloth: true,
        front: { color: BLUE, name: "書殼內", cloth: false },
        back: { src: "cover/shell-back.webp", name: "書殼", cuts: [{ x: 0, y: 65.53, w: 34.47, h: 58.94 }] },
      },
    ],
  },

  // 點擊翻頁的動畫時間（毫秒）
  flipDuration: 800,
};
