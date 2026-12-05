# 變形記｜書籍模擬網站

13 × 19 cm、右翻（直排）的翻書模擬。翻頁是紙張摺頁效果（抓頁角拖曳），不需要任何外部套件、離線也能看。
目前只有內頁 64 頁，封面／書殼之後再接。

## 怎麼看

- 直接雙擊 `index.html` 用瀏覽器開就可以
- 或在 VS Code 裝 **Live Server**（開資料夾時會提示），右下角按 **Go Live**

## 操作

| 動作 | 右翻書 |
| --- | --- |
| 拖曳翻頁 | 抓左右頁的頁角拖過書背（滑鼠靠近頁角會先掀起） |
| 下一頁 | 點左頁、← 鍵、左邊按鈕 |
| 上一頁 | 點右頁、→ 鍵、右邊按鈕 |
| 跳頁 | 拖下方拉桿；Home / End 到頭尾 |
| 指定頁 | 網址加 `#p=24` |

## 資料夾

```
index.html        頁面
css/style.css     外觀（紙張、陰影、書口厚度、控制列）
js/config.js      ★ 書的設定：尺寸、翻向、頁數、封面
js/book.js        翻頁核心
pages/            內頁圖 p001.webp ～ p064.webp
cover/            之後放封面、書殼圖
tools/split_pdf.py  把 InDesign 跨頁 PDF 切成單頁圖
```

## 內頁更新了怎麼辦

```bash
brew install poppler
pip3 install pillow
python3 tools/split_pdf.py 你的內頁.pdf
```

跨頁會自動切成「右半＝小頁碼、左半＝大頁碼」。頁數若變了，改 `js/config.js` 的 `pageCount`。

## 挖空（刀模）

在 `js/config.js` 的 `dieCuts` 寫該頁的挖空位置（公釐，從該頁左上角量）。
只要寫一面，同一張紙的背面會自動鏡射挖空，透出底下那頁。目前設定：第 27 頁（版面頁碼 25）窗戶 4 格。

## 描圖紙插頁

`js/config.js` 的 `inserts`。描圖紙圖檔放在 `pages/tracing/`，白色紙底已轉成透明，網頁上會疊一層霧面，並隱約透出背面的油墨。
換新的描圖紙圖：`python3 tools/tracing_alpha.py 正面.jpg 背面.jpg pages/tracing`

## 之後加封面

把圖放進 `cover/`，在 `js/config.js` 填 `cover: { front, insideFront, insideBack, back, spine, hard }`。
目前 `book.js` 已會把封面／封底各當成一張紙加在最前、最後；書殼的厚度、比內頁大一圈、書背等效果等拿到檔案再做。
