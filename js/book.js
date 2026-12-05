/*
 * 書籍模擬 —— 紙張摺頁引擎（不依賴外部套件）
 *
 * 翻頁時不是整張轉 180°，而是像真的紙：抓住頁角往書背拉，
 * 紙張沿一條「摺線」反折，露出背面與下一頁，並有摺痕陰影。
 *
 * 座標：所有幾何都在「翻動那頁在右邊」的標準座標 F' 裡算，
 * 若實際翻的是左頁（右翻書往下翻就是左頁），再左右鏡射回來。
 *
 * current = 已翻過的紙張數（0 ～ N）
 *   forward 側（右翻＝左邊）顯示 sheets[current].front
 *   另一側顯示 sheets[current-1].back
 */
(() => {
  const cfg = window.BOOK_CONFIG;
  const RTL = cfg.direction !== "ltr";
  const FWD = RTL ? "left" : "right"; // 未翻的紙疊在哪一側
  const BWD = RTL ? "right" : "left";

  const $ = (id) => document.getElementById(id);
  const book = $("book");
  const slider = $("slider");
  const indicator = $("indicator");
  const btnLeft = $("btnLeft");
  const btnRight = $("btnRight");

  document.title = `${cfg.title}｜書籍模擬`;
  book.style.setProperty("--shift-start", FWD === "left" ? 0.5 : -0.5);
  book.style.setProperty("--shift-end", FWD === "left" ? -0.5 : 0.5);

  /* ═════════ 1. 頁面資料 ═════════ */
  const MM_W = cfg.widthMM, MM_H = cfg.heightMM;

  function maskFor(cuts, mirror) {
    if (!cuts || !cuts.length) return null;
    let rects = "", paths = "";
    for (const c of cuts) {
      if (c.path) paths += c.path + " ";
      else {
        const x = mirror ? MM_W - c.x - c.w : c.x;
        rects += `M${x} ${c.y}h${c.w}v${c.h}h${-c.w}Z `;
      }
    }
    const flip = mirror ? ` transform="translate(${MM_W} 0) scale(-1 1)"` : "";
    const svg =
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${MM_W} ${MM_H}" preserveAspectRatio="none">` +
      `<mask id="m"><rect width="${MM_W}" height="${MM_H}" fill="#fff"/>` +
      (rects ? `<path d="${rects}" fill="#000"/>` : "") +
      (paths ? `<path d="${paths}" fill="#000"${flip}/>` : "") +
      `</mask><rect width="${MM_W}" height="${MM_H}" fill="#000" mask="url(#m)"/></svg>`;
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  }

  const faces = [];
  const order = cfg.pageOrder || Array.from({ length: cfg.pageCount }, (_, i) => i + 1);
  const PAGE_COUNT = order.length;
  order.forEach((src, i) => {
    const label = i + 1;
    if (src === "black") faces.push({ color: "#000", label });
    else if (src === "white" || src === "blank") faces.push({ color: "#fff", label });
    else faces.push({ src: typeof src === "number" ? cfg.pagePath(src) : src, label });
  });
  if (faces.length % 2) faces.push(null);

  const sheets = [];
  for (let i = 0; i < faces.length; i += 2) sheets.push({ front: faces[i], back: faces[i + 1] });

  // 插頁（描圖紙）：插在指定頁的那張紙之後
  (cfg.inserts || []).forEach((ins, k) => {
    const at = sheets.findIndex((s) => s.back && s.back.label === ins.afterPage);
    if (at < 0) {
      console.warn("插頁位置找不到（afterPage 必須是偶數頁）：", ins);
      return;
    }
    const mk = (src, suffix) => ({ src, label: `t${k + 1}${suffix}`, name: ins.name || "插頁", type: ins.type });
    const s = { front: mk(ins.front, "a"), back: mk(ins.back, "b") };
    s.front.reverse = ins.back;
    s.back.reverse = ins.front;
    sheets.splice(at + 1, 0, s);
  });

  // 折頁
  (cfg.foldouts || []).forEach((fo, k) => {
    const at = sheets.findIndex((s) => s.back && s.back.label === fo.afterPage);
    if (at < 0) return console.warn("折頁位置找不到：", fo);
    sheets.splice(at + 1, 0, {
      front: { src: fo.foldedFront, label: `f${k + 1}a`, name: fo.name || "折頁" },
      back: { src: fo.foldedBack, label: `f${k + 1}b`, name: fo.name || "折頁" },
      foldout: fo,
    });
  });

  // 書殼／封面／蝴蝶頁
  const coverSheet = (c, tag) => {
    const mk = (f, suffix) =>
      f && { ...f, label: `${tag}${suffix}`, cloth: f.cloth ?? c.cloth, src: f.src, color: f.color };
    return { front: mk(c.front, "a"), back: mk(c.back, "b"), rigid: !!c.rigid };
  };
  if (cfg.covers) {
    const fr = (cfg.covers.front || []).map((c, i) => coverSheet(c, `c${i + 1}`));
    const bk = (cfg.covers.back || []).map((c, i) => coverSheet(c, `e${i + 1}`));
    sheets.unshift(...fr);
    sheets.push(...bk);
  }

  // 挖空：寫在其中一面，同一張紙另一面自動鏡射
  for (const s of sheets) {
    const cf = s.front && (s.front.cuts || cfg.dieCuts?.[s.front.label]);
    const cb = s.back && (s.back.cuts || cfg.dieCuts?.[s.back.label]);
    if (cf) {
      s.front.mask = maskFor(cf, false);
      if (s.back) s.back.mask = maskFor(cf, true);
    } else if (cb) {
      s.back.mask = maskFor(cb, false);
      if (s.front) s.front.mask = maskFor(cb, true);
    }
  }

  // 透明片：掛在指定頁上
  for (const f of cfg.films || []) {
    const face = faces.find((x) => x && x.label === f.page);
    if (face) face.film = { ...f, x: f.xMM };
  }

  const N = sheets.length;
  let current = 0;
  let W = 300, H = 438; // 單頁像素尺寸

  /* ═════════ 2. DOM ═════════ */
  function el(cls, parent) {
    const d = document.createElement("div");
    d.className = cls;
    if (parent) parent.appendChild(d);
    return d;
  }

  // 一面紙。side = 它顯示在書的哪一側（決定書背陰影的方向）
  function pageEl(face, side) {
    const d = el(`page side-${side}`);
    if (!face) {
      d.classList.add("empty");
      return d;
    }
    if (face.cloth) d.classList.add("cloth");
    if (face.color) {
      d.style.background = face.color;
      if (face.mask) {
        d.style.maskImage = d.style.webkitMaskImage = face.mask;
        d.classList.add("cut");
      }
      return d;
    }
    if (face.type === "tracing") {
      d.classList.add("tracing");
      // 描圖紙半透明：隱約透出背面的油墨（左右相反）
      if (face.reverse) {
        const r = document.createElement("img");
        r.src = face.reverse;
        r.className = "reverse";
        r.draggable = false;
        d.appendChild(r);
      }
    }
    const img = document.createElement("img");
    img.src = face.src;
    img.alt = face.name || `第 ${face.label} 頁`;
    img.draggable = false;
    d.appendChild(img);
    if (face.film) d.appendChild(filmEl(face));
    if (face.mask) {
      d.style.maskImage = d.style.webkitMaskImage = face.mask;
      d.classList.add("cut");
    }
    return d;
  }

  /* ── 透明片 ── */
  function stripesURL(f) {
    let r = "";
    for (let x = 0; x < f.widthMM - 0.01; x += f.pitchMM) {
      r += `<rect x="${x.toFixed(3)}" y="0" width="${Math.min(f.barMM, f.widthMM - x).toFixed(3)}" height="${f.heightMM}"/>`;
    }
    const svg =
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${f.widthMM} ${f.heightMM}" preserveAspectRatio="none">` +
      `<g fill="${f.color}">${r}</g></svg>`;
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  }

  function placeFilm(e, f) {
    e.style.left = `${(f.x / MM_W) * 100}%`;
  }

  function filmEl(face) {
    const f = face.film;
    const e = el("film");
    e.style.top = `${(f.yMM / MM_H) * 100}%`;
    e.style.width = `${(f.widthMM / MM_W) * 100}%`;
    e.style.height = `${(f.heightMM / MM_H) * 100}%`;
    e.style.backgroundImage = stripesURL(f);
    placeFilm(e, f);

    let drag = null;
    e.addEventListener("pointerdown", (ev) => {
      ev.stopPropagation();
      // 只有攤開靜止的頁面上可以拖（翻頁中的那份只是影像）
      if (!e.closest(".slot") || (mode !== "idle" && mode !== "peel")) return;
      e.setPointerCapture(ev.pointerId);
      e.classList.add("dragging");
      drag = { x0: ev.clientX, f0: f.x };
    });
    e.addEventListener("pointermove", (ev) => {
      if (!drag) return;
      ev.stopPropagation();
      const dxMM = ((ev.clientX - drag.x0) * MM_W) / W;
      f.x = Math.max(0, Math.min(MM_W - f.widthMM, drag.f0 + dxMM));
      placeFilm(e, f);
    });
    const end = (ev) => {
      if (!drag) return;
      ev.stopPropagation();
      drag = null;
      e.classList.remove("dragging");
    };
    e.addEventListener("pointerup", end);
    e.addEventListener("pointercancel", end);
    return e;
  }

  // 挖空處：紙的邊緣投在下一頁上的淡影
  function holeShadow(face) {
    const w = el("hole-shadow");
    const c = el("hole-shadow-inner", w);
    c.style.maskImage = c.style.webkitMaskImage = face.mask;
    return w;
  }

  const seeThrough = (f) => f && (f.mask || f.type === "tracing");

  // 一疊：最上面那頁，若它透光（挖空／描圖紙）就把底下的頁也一起畫出來
  function fillStack(container, list, side) {
    container.replaceChildren();
    const layers = [list[0]];
    while (seeThrough(layers[layers.length - 1]) && list[layers.length] && layers.length < 5) {
      layers.push(list[layers.length]);
    }
    for (let i = layers.length - 1; i >= 0; i--) {
      const f = layers[i];
      if (i < layers.length - 1 && f.mask) container.appendChild(holeShadow(f));
      container.appendChild(pageEl(f, side));
    }
  }

  const slot = { left: el("slot slot-left", book), right: el("slot slot-right", book) };
  const tUnder = el("turn turn-under", book);
  const tFront = el("turn turn-front", book);
  const tBackWrap = el("turn-back-wrap", book);
  const tBack = el("turn-back", tBackWrap);
  const shUnder = el("band band-under");
  const shFront = el("band band-front");
  const shBack = el("band band-back");

  // 某一側由上往下疊著的頁（折頁展開時，它不在原位，跳過）
  let foldSkip = -1;
  const sideFaces = (side, c = current) => {
    const out = [];
    if (side === FWD) {
      for (let i = c; out.length < 6 && i <= N; i++) if (i !== foldSkip) out.push(sheets[i]?.front);
    } else {
      for (let i = c - 1; out.length < 6 && i >= -1; i--) if (i !== foldSkip) out.push(sheets[i]?.back);
    }
    return out;
  };
  const faceOn = (side, c = current) => sideFaces(side, c)[0];
  const facesBelow = (side, c = current) => sideFaces(side, c).slice(1);

  let staticToken = 0;
  // 先在畫面外把新頁面排好、解碼完，再一次換上，換完才收掉翻頁圖層
  function renderStatic(done) {
    const token = ++staticToken;
    const next = {};
    for (const side of ["left", "right"]) {
      next[side] = el("tmp");
      fillStack(next[side], sideFaces(side), side);
    }
    preload();
    updateUI();
    ready(next.left, next.right).then(() => {
      if (token !== staticToken) return;
      requestAnimationFrame(() => {
        if (token !== staticToken) return;
        for (const side of ["left", "right"]) {
          slot[side].replaceChildren(...next[side].childNodes);
          if (!turn || turn.side !== side) slot[side].style.visibility = "";
        }
        // 若這期間已經開始下一次掀頁，就不要收掉它的圖層
        if (!turn) {
          [tUnder, tFront].forEach((e) => {
            e.style.display = "none";
            e.style.visibility = "";
          });
          // 落定的那張紙淡出到靜態頁面上，避免最後一格「跳」一下
          if (tBackWrap.style.display !== "none" && !book.classList.contains("no-anim")) {
            tBackWrap.classList.add("fading");
            setTimeout(() => {
              if (!turn) tBackWrap.style.display = "none";
              tBackWrap.classList.remove("fading");
              tBackWrap.style.visibility = "";
            }, 160);
          } else {
            tBackWrap.style.display = "none";
            tBackWrap.style.visibility = "";
          }
          done && done();
        }
      });
    });
  }

  // 預先解碼附近的頁面，並保留參照，避免換頁時圖片重新解碼而閃一下
  const decoded = new Map();
  function preload() {
    const keep = new Set();
    for (let i = current - 4; i <= current + 4; i++) {
      for (const f of [sheets[i]?.front, sheets[i]?.back]) {
        if (!f || !f.src) continue;
        keep.add(f.src);
        if (!decoded.has(f.src)) {
          const im = new Image();
          im.src = f.src;
          im.decode().catch(() => {});
          decoded.set(f.src, im);
        }
      }
    }
    for (const src of decoded.keys()) if (!keep.has(src)) decoded.delete(src);
  }

  // 等容器裡的圖片都解碼好（最多等 500ms）
  function ready(...containers) {
    const imgs = containers.flatMap((c) => [...c.querySelectorAll("img")]);
    const all = Promise.all(imgs.map((im) => im.decode().catch(() => {})));
    return Promise.race([all, new Promise((r) => setTimeout(r, 500))]);
  }

  /* ═════════ 3. 幾何 ═════════ */
  const dot = (a, b) => a.x * b.x + a.y * b.y;
  const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  // 多邊形被半平面 f(X) >= 0 裁切
  function clipPoly(poly, f) {
    const out = [];
    for (let i = 0; i < poly.length; i++) {
      const cur = poly[i], prev = poly[(i + poly.length - 1) % poly.length];
      const fc = f(cur), fp = f(prev);
      const cross = () => {
        const t = fp / (fp - fc);
        return { x: prev.x + (cur.x - prev.x) * t, y: prev.y + (cur.y - prev.y) * t };
      };
      if (fc >= 0) {
        if (fp < 0) out.push(cross());
        out.push(cur);
      } else if (fp >= 0) out.push(cross());
    }
    return out;
  }

  // 2×3 仿射矩陣 [a,b,c,d,e,f]：x' = a x + c y + e；y' = b x + d y + f
  const mul = (A, B) => [
    A[0] * B[0] + A[2] * B[1],
    A[1] * B[0] + A[3] * B[1],
    A[0] * B[2] + A[2] * B[3],
    A[1] * B[2] + A[3] * B[3],
    A[0] * B[4] + A[2] * B[5] + A[4],
    A[1] * B[4] + A[3] * B[5] + A[5],
  ];

  // 把 P（拖曳點）限制在紙張物理上可到達的範圍
  function clampP(P, cy) {
    const S1 = { x: W, y: cy };
    const S2 = { x: W, y: H - cy };
    const D2 = Math.hypot(W, H);
    for (let k = 0; k < 3; k++) {
      let d = dist(P, S1);
      if (d > W) P = { x: S1.x + ((P.x - S1.x) * W) / d, y: S1.y + ((P.y - S1.y) * W) / d };
      d = dist(P, S2);
      if (d > D2) P = { x: S2.x + ((P.x - S2.x) * D2) / d, y: S2.y + ((P.y - S2.y) * D2) / d };
    }
    return P;
  }

  const poly = (pts, ox = 0) => `polygon(${pts.map((p) => `${(p.x - ox).toFixed(2)}px ${p.y.toFixed(2)}px`).join(",")})`;

  // 在 el 上放一條沿著直線、往 normal 方向延伸的漸層帶
  function band(e, p, nrm, thick, len) {
    const ang = Math.atan2(nrm.y, nrm.x) - Math.PI / 2;
    e.style.width = `${len}px`;
    e.style.height = `${Math.max(1, thick)}px`;
    e.style.transform = `translate(${p.x}px,${p.y}px) rotate(${ang}rad) translate(${-len / 2}px,0)`;
  }

  /* ═════════ 4. 翻頁狀態 ═════════ */
  // turn = { side, forward, cy, P }
  let turn = null;
  let mode = "idle"; // idle | peel | drag | anim
  let pending = 0; // 動畫中又按了幾次
  let raf = 0;

  function beginTurn(side, cy) {
    const forward = side === FWD;
    const c = current;
    const sheet = forward ? sheets[c] : sheets[c - 1];
    if (!sheet) return false;
    const other = side === "left" ? "right" : "left";
    turn = {
      side,
      forward,
      cy,
      mir: side === "left",
      ox: side === "left" ? 0 : W,
      P: { x: 2 * W - 0.5, y: cy },
    };
    const front = forward ? sheet.front : sheet.back;
    const back = forward ? sheet.back : sheet.front;
    fillStack(tUnder, facesBelow(side), side);
    tUnder.appendChild(shUnder);

    const fp = pageEl(front, side);
    fp.appendChild(shFront);
    tFront.replaceChildren(...(front?.mask ? [holeShadow(front)] : []), fp);

    const bp = pageEl(back, other);
    bp.appendChild(shBack);
    tBack.replaceChildren(...(back?.mask ? [holeShadow(back)] : []), bp);

    for (const e of [tUnder, tFront]) {
      e.style.left = `${turn.ox}px`;
      e.style.display = "block";
    }
    tBackWrap.classList.remove("fading");
    tBackWrap.style.display = "block";
    // 圖解碼好之前先藏著，原本那頁還在下面撐著畫面
    const layers = [tUnder, tFront, tBackWrap];
    layers.forEach((e) => (e.style.visibility = "hidden"));
    const me = turn;
    ready(tUnder, tFront, tBack).then(() => {
      if (turn !== me) return;
      layers.forEach((e) => (e.style.visibility = ""));
      slot[side].style.visibility = "hidden";
    });
    renderTurn();
    return true;
  }

  function renderTurn() {
    const t = turn;
    const P = (t.P = clampP(t.P, t.cy));
    const C = { x: 2 * W, y: t.cy };
    const L = dist(C, P);
    if (L < 0.5) {
      tFront.style.clipPath = "none";
      tBack.style.clipPath = "polygon(0 0,0 0,0 0)";
      return;
    }
    const n = { x: (C.x - P.x) / L, y: (C.y - P.y) / L };
    const M = { x: (C.x + P.x) / 2, y: (C.y + P.y) / 2 };
    const side = (X) => dot(sub(X, M), n);
    const rect = [{ x: W, y: 0 }, { x: 2 * W, y: 0 }, { x: 2 * W, y: H }, { x: W, y: H }];
    const A = clipPoly(rect, (X) => -side(X)); // 留在原處的部分
    const B = clipPoly(rect, side); //            被摺起來的部分

    const real = (X) => (t.mir ? { x: 2 * W - X.x, y: X.y } : X);
    const realN = (v) => (t.mir ? { x: -v.x, y: v.y } : v);

    // 光影強度：剛掀起時從 0 漸強，快落定時漸弱回 0，
    // 這樣翻完換成靜態頁面時才不會有明顯的跳動
    const sm = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
    const kStart = sm(L / (W * 0.25));
    const kEnd = sm(dist(P, { x: 0, y: t.cy }) / (W * 0.45));
    const s = kStart * kEnd;
    const diag = Math.hypot(W, H) * 2.2;

    // 正面：只留 A
    tFront.style.clipPath = poly(A.map(real), t.ox);

    // 背面：先把背面座標鏡射到正面位置，再沿摺線反射
    const nm = dot(n, M);
    const R = [1 - 2 * n.x * n.x, -2 * n.x * n.y, -2 * n.x * n.y, 1 - 2 * n.y * n.y, 2 * nm * n.x, 2 * nm * n.y];
    const Fm = [-1, 0, 0, 1, 2 * W, 0];
    let T = mul(R, Fm);
    const toLocal = (X) => {
      const x = 2 * W - X.x; // f⁻¹
      return t.mir ? { x: W - x, y: X.y } : { x, y: X.y };
    };
    if (t.mir) T = mul(mul([-1, 0, 0, 1, 2 * W, 0], T), [-1, 0, 0, 1, W, 0]);
    // 幾乎貼平時把矩陣對齊成整數，避免落定那一刻字從糊變清楚
    T = T.map((v, i) => {
      if (i < 4) return Math.abs(v - Math.round(v)) < 2e-3 ? Math.round(v) : v;
      const snap = Math.round(v / W) * W;
      return Math.abs(v - snap) < 0.3 ? snap : v;
    });
    tBack.style.transform = `matrix(${T.map((v) => +v.toFixed(5)).join(",")})`;
    tBack.style.clipPath = poly(B.map(toLocal));

    // 摺痕光影
    const mReal = real(M);
    const nReal = realN(n);
    // 1) 下一頁被翻開處的陰影（落在 B 那一側）
    band(shUnder, { x: mReal.x - t.ox, y: mReal.y }, nReal, Math.min(W * 0.35, L * 0.45 + 10), diag);
    shUnder.style.opacity = 0.9 * s;
    // 2) 正面靠近摺線、被翻起的紙蓋住的陰影
    band(shFront, { x: mReal.x - t.ox, y: mReal.y }, { x: -nReal.x, y: -nReal.y }, Math.min(W * 0.12, L * 0.2 + 4), diag);
    shFront.style.opacity = 0.8 * s;
    // 3) 背面紙張的弧度明暗
    const mLocal = toLocal(M);
    const nLocal = t.mir ? { x: n.x, y: n.y } : { x: -n.x, y: n.y };
    band(shBack, mLocal, nLocal, Math.min(W * 0.9, L * 0.55 + 10), diag);
    shBack.style.opacity = s;
    // 4) 翻起的紙投在另一頁上的影子
    tBackWrap.style.filter = s > 0.002 ? `drop-shadow(0 0 ${(2 + 14 * s).toFixed(1)}px rgba(0,0,0,${(0.42 * s).toFixed(3)}))` : "none";
  }

  function endTurn(committed) {
    if (committed && turn) current += turn.forward ? 1 : -1;
    turn = null;
    mode = "settling";
    renderStatic(() => {
      mode = "idle";
      if (pending) {
        const dir = Math.sign(pending);
        pending -= dir;
        dir > 0 ? next(true) : prev(true);
      }
    });
  }

  // 起手稍快、落下時慢慢貼平
  const ease = (k) => 1 - Math.pow(1 - (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2), 1.6);
  const easeOut = (k) => 1 - Math.pow(1 - k, 3);

  // 從目前 P 動畫到目標；lift = 中途頁角抬起的高度
  function animateP(to, dur, lift, fn, done) {
    cancelAnimationFrame(raf);
    const from = { ...turn.P };
    const t0 = performance.now();
    const liftDir = turn.cy === 0 ? 1 : -1;
    const step = (now) => {
      if (!turn) return;
      const k = Math.min(1, (now - t0) / dur);
      const e = fn(k);
      turn.P = {
        x: from.x + (to.x - from.x) * e,
        y: from.y + (to.y - from.y) * e + liftDir * lift * Math.sin(Math.PI * e),
      };
      renderTurn();
      if (k < 1) raf = requestAnimationFrame(step);
      else done && done();
    };
    raf = requestAnimationFrame(step);
  }

  // 自動翻完一頁（點擊 / 鍵盤）
  function autoTurn(side, fast) {
    if (foldoutAction(side === FWD ? 1 : -1)) return;
    if (mode === "rigid") {
      pending += side === FWD ? 1 : -1;
      return;
    }
    if (topIsRigid(side) && (mode === "idle" || mode === "peel")) return rigidTurn(side);
    const canFwd = current < N, canBwd = current > 0;
    if (side === FWD ? !canFwd : !canBwd) return;
    if (mode === "anim" || mode === "drag" || mode === "settling" || mode === "fold") {
      pending += side === FWD ? 1 : -1;
      return;
    }
    if (mode === "peel" && turn && turn.side !== side) {
      cancelAnimationFrame(raf);
      endTurn(false);
    }
    if (!turn && !beginTurn(side, H)) return;
    mode = "anim";
    const dur = fast ? cfg.flipDuration * 0.55 : cfg.flipDuration;
    animateP({ x: 0, y: turn.cy }, dur, H * 0.12, ease, () => endTurn(true));
  }

  function next(fast) { autoTurn(FWD, fast); }
  function prev(fast) { autoTurn(BWD, fast); }

  function jump(to) {
    if (fold.active) foldoutReset();
    if (mode === "rigid") rigidReset();
    cancelAnimationFrame(raf);
    turn = null;
    mode = "idle";
    pending = 0;
    current = Math.max(0, Math.min(N, to));
    book.classList.add("no-anim");
    renderStatic(() => (mode = "idle"));
    void book.offsetWidth;
    requestAnimationFrame(() => book.classList.remove("no-anim"));
  }

  /* ═════════ 折頁（風琴摺拉頁） ═════════
   * 狀態 0：摺好、在左（未翻）     1：正面展開、在左
   *      2：背面展開、在右         3：摺好、在右（已翻）
   * 只支援右翻書（摺頁收在左邊、往右翻）
   */
  const foldIdx = sheets.findIndex((s) => s.foldout);
  const fold = { active: false, state: 0, t: 0, phi: 0, queue: 0, anim: false };
  const stage = document.getElementById("stage");
  const wrap = document.getElementById("bookWrap");
  let foEl = null, foRoot = null, foStrips = [];

  function topIsFoldout(side) {
    if (foldIdx < 0) return false;
    return side === FWD ? current === foldIdx : current === foldIdx + 1;
  }

  function buildFoldout() {
    const fo = sheets[foldIdx].foldout;
    foEl = el("foldout", book);
    foRoot = el("fo-root", foEl);
    foStrips = [];
    let parent = foRoot;
    // 從書背那一條（最右）往左串起來，每一條掛在前一條的左邊
    for (let k = fo.panels - 1; k >= 0; k--) {
      const st = el("fo-strip", parent);
      const f = el("fo-face fo-front", st);
      const b = el("fo-face fo-back", st);
      el("fo-shade", f);
      el("fo-shade", b);
      f.style.backgroundImage = `url("${fo.front}")`;
      b.style.backgroundImage = `url("${fo.back}")`;
      foStrips.push({ el: st, k, front: f, back: b });
      parent = st;
    }
    layoutFoldout();
  }

  function layoutFoldout() {
    if (!foEl) return;
    const fo = sheets[foldIdx].foldout;
    const n = fo.panels;
    const w = (W * (fo.widthMM / n)) / MM_W;
    foRoot.style.left = `${W}px`;
    foRoot.style.height = `${H}px`;
    for (const s of foStrips) {
      s.el.style.width = `${w + 1}px`;
      s.el.style.height = `${H}px`;
      s.el.style.left = `${-w}px`;
      for (const [face, idx] of [[s.front, s.k], [s.back, n - 1 - s.k]]) {
        face.style.backgroundSize = `${w * n}px ${H}px`;
        face.style.backgroundPosition = `${-idx * w}px 0`;
      }
    }
    fold.w = w;
    renderFoldout();
  }

  // 把 t（展開程度 0~1）、phi（整張翻的角度）畫出來
  function renderFoldout() {
    if (!foEl) return;
    const fo = sheets[foldIdx].foldout;
    const ev = fo.visibleEvery;
    // 每個褶子收成一片「鰭」：藏起來的兩條對摺夾在一起、垂直於紙面，
    // 所以正面、背面摺好時都只看得到露出的那幾條
    const f = 90 * (1 - fold.t);
    foRoot.style.transform = `rotateY(${fold.phi}deg)`;
    let psi = fold.phi;
    foStrips.forEach((s, i) => {
      // 這一條相對於前一條（右邊那條）的摺角
      let a = 0;
      if (i > 0) {
        const r = foStrips[i - 1].k % ev;
        if (r === 0) a = -f; //            露出的那條 → 往後摺 90°
        else if (r === ev - 1) a = 2 * f; // 藏起來的第一條 → 對摺 180°
        else if (r === 1) a = -f; //       藏起來的第二條 → 再轉 90° 接回下一條露出的
      }
      psi += a;
      s.el.style.transform = `rotateY(${a}deg)`;
      const c = Math.abs(Math.cos((psi * Math.PI) / 180));
      const shade = (1 - c) * 0.5;
      s.front.firstChild.style.opacity = shade;
      s.back.firstChild.style.opacity = shade;
      // 藏在摺裡的條：完全摺好時隱形，正反兩面都只看到露出的那幾條
      if (s.k % ev !== 0) {
        const vis = Math.min(1, fold.t / 0.06);
        const o = vis * vis * (3 - 2 * vis);
        s.front.style.opacity = o;
        s.back.style.opacity = o;
      }
    });

    // 展開後比書寬：整本書縮小並移到中間
    // 縮放只跟展開程度有關，翻面時不會忽大忽小
    const L = Math.max(W, W + (fold.w * fo.panels - W) * fold.t);
    const sc = Math.min(1, (window.innerWidth * 0.94) / (W + L));
    const shift = ((L - W) / 2) * sc * Math.cos((fold.phi * Math.PI) / 180);
    wrap.style.transform = `translateX(${shift}px) scale(${sc})`;
  }

  const STATES = [
    { t: 0, phi: 0 },
    { t: 1, phi: 0 },
    { t: 1, phi: 180 },
    { t: 0, phi: 180 },
  ];

  function foldoutAction(dir) {
    if (foldIdx < 0) return false;
    if (!fold.active) {
      if (mode !== "idle") return false;
      const side = dir > 0 ? FWD : BWD;
      if (!topIsFoldout(side)) return false;
      // 開始：疊上 3D 折頁，再把靜態的那頁拿掉
      if (!foEl) buildFoldout();
      fold.active = true;
      fold.state = dir > 0 ? 0 : 3;
      fold.dirHint = dir;
      Object.assign(fold, STATES[fold.state]);
      foEl.classList.remove("fading");
      foEl.style.display = "block";
      renderFoldout();
      foldSkip = foldIdx;
      mode = "fold";
      renderStatic();
    }
    if (fold.anim) {
      fold.queue += dir;
      return true;
    }
    stepFold(dir);
    return true;
  }

  function stepFold(dir) {
    const to = fold.state + dir;
    if (to < 0 || to > 3) return;
    const from = { t: fold.t, phi: fold.phi };
    const target = STATES[to];
    // 展開／收合 1.3 秒、整張翻面 1.6 秒，慢慢來
    const dur = from.phi !== target.phi ? 1600 : 1300;
    const t0 = performance.now();
    fold.anim = true;
    const step = (now) => {
      const k = Math.min(1, (now - t0) / dur);
      const e = (1 - Math.cos(Math.PI * k)) / 2; // 柔和的 ease-in-out
      fold.t = from.t + (target.t - from.t) * e;
      fold.phi = from.phi + (target.phi - from.phi) * e;
      renderFoldout();
      if (k < 1) return requestAnimationFrame(step);
      fold.anim = false;
      fold.state = to;
      if (to === 0 || to === 3) return finishFold(to === 3);
      if (fold.queue) {
        const d = Math.sign(fold.queue);
        fold.queue -= d;
        stepFold(d);
      }
    };
    requestAnimationFrame(step);
  }

  function finishFold(turned) {
    current = turned ? foldIdx + 1 : foldIdx;
    foldSkip = -1;
    fold.queue = 0;
    renderStatic(() => {
      // 摺好的立體折頁淡出到靜態頁面上，避免最後一格跳一下
      foEl.classList.add("fading");
      setTimeout(() => {
        foEl.style.display = "none";
        foEl.classList.remove("fading");
      }, 160);
      fold.active = false;
      wrap.style.transform = "";
      mode = "idle";
    });
  }

  function foldoutReset() {
    fold.active = false;
    fold.anim = false;
    fold.queue = 0;
    foldSkip = -1;
    if (foEl) foEl.style.display = "none";
    wrap.style.transform = "";
  }

  // 折頁展開時，點畫面任何地方都往下一步（展開的紙會超出書的範圍）
  // 依開始的方向前進：從左邊開始就一路往右，從右邊開始就一路往左
  stage.addEventListener("pointerdown", () => {
    if (fold.active) foldoutAction(fold.dirHint || 1);
  });

  /* ═════════ 硬殼：整片以書背為軸翻轉，不會彎 ═════════ */
  const rigidEl = el("rigid", book);
  let rigidRaf = 0;
  function topIsRigid(side) {
    const i = side === FWD ? current : current - 1;
    return !!sheets[i]?.rigid && !fold.active;
  }
  function rigidReset() {
    cancelAnimationFrame(rigidRaf);
    rigidEl.style.display = "none";
    foldSkip = -1;
    mode = "idle";
  }
  function rigidTurn(side) {
    const forward = side === FWD;
    const idx = forward ? current : current - 1;
    const sh = sheets[idx];
    const sign = FWD === "left" ? 1 : -1;
    const card = el("rigid-card");
    card.style.left = FWD === "left" ? "0px" : `${W}px`;
    card.style.transformOrigin = FWD === "left" ? "100% 50%" : "0 50%";
    const fFace = el("rigid-face", card);
    const bFace = el("rigid-face rigid-back", card);
    fFace.appendChild(pageEl(sh.front, FWD));
    bFace.appendChild(pageEl(sh.back, BWD));
    const fs = el("rigid-shade", fFace);
    const bs = el("rigid-shade", bFace);
    rigidEl.replaceChildren(card);
    rigidEl.classList.remove("fading");
    rigidEl.style.display = "block";

    const a0 = forward ? 0 : 180;
    const a1 = forward ? 180 : 0;
    const set = (a) => {
      card.style.transform = `rotateY(${sign * a}deg)`;
      const sh = Math.abs(Math.sin((a * Math.PI) / 180));
      fs.style.opacity = bs.style.opacity = 0.45 * sh;
    };
    set(a0);
    mode = "rigid";
    foldSkip = idx;
    renderStatic();
    const dur = 1200;
    const t0 = performance.now();
    const step = (now) => {
      const k = Math.min(1, (now - t0) / dur);
      const e = (1 - Math.cos(Math.PI * k)) / 2;
      set(a0 + (a1 - a0) * e);
      if (k < 1) {
        rigidRaf = requestAnimationFrame(step);
        return;
      }
      current += forward ? 1 : -1;
      foldSkip = -1;
      renderStatic(() => {
        rigidEl.classList.add("fading");
        setTimeout(() => {
          rigidEl.style.display = "none";
          rigidEl.classList.remove("fading");
        }, 160);
        mode = "idle";
        if (pending) {
          const d = Math.sign(pending);
          pending -= d;
          d > 0 ? next(true) : prev(true);
        }
      });
    };
    rigidRaf = requestAnimationFrame(step);
  }

  /* ═════════ 5. UI ═════════ */
  function updateUI() {
    book.classList.toggle("at-start", current === 0);
    book.classList.toggle("at-end", current === N);

    const maxEdge = W * 0.035;
    const unread = ((N - current) / N) * maxEdge;
    const read = (current / N) * maxEdge;
    $(FWD === "left" ? "edgeLeft" : "edgeRight").style.width = `${unread}px`;
    $(FWD === "left" ? "edgeRight" : "edgeLeft").style.width = `${read}px`;

    const shown = [faceOn("right"), faceOn("left")].filter(Boolean);
    if (!RTL) shown.reverse();
    const labels = shown.map((f) => f.label);
    indicator.textContent =
      (shown.length ? shown.map((f) => f.name || f.label).join(" – ") : "—") + `　/　${PAGE_COUNT}`;
    slider.value = current;

    btnLeft.disabled = FWD === "left" ? current >= N : current <= 0;
    btnRight.disabled = FWD === "right" ? current >= N : current <= 0;
    if (location.hash) history.replaceState(null, "", location.pathname + location.search);
  }

  function sheetForLabel(label) {
    for (let i = 0; i < N; i++) {
      if (String(sheets[i].front?.label) === String(label)) return i;
      if (String(sheets[i].back?.label) === String(label)) return i + 1;
    }
    return 0;
  }

  function resize() {
    const ratio = MM_H / MM_W;
    const availW = window.innerWidth * 0.9;
    const availH = (window.innerHeight - 76) * 0.88;
    // 用整數像素，避免頁面落在半個像素上而讓字變糊
    W = Math.floor(Math.min(availH / ratio, availW / 2));
    H = Math.round(W * ratio);
    const root = document.documentElement.style;
    root.setProperty("--pw", `${W}px`);
    root.setProperty("--ph", `${H}px`);
    if (turn) {
      cancelAnimationFrame(raf);
      endTurn(mode === "anim");
    } else updateUI();
    layoutFoldout();
  }

  /* ═════════ 6. 滑鼠／觸控 ═════════ */
  const goLeft = () => (FWD === "left" ? next() : prev());
  const goRight = () => (FWD === "right" ? next() : prev());
  btnLeft.addEventListener("click", () => goLeft());
  btnRight.addEventListener("click", () => goRight());

  slider.max = N;
  slider.dir = RTL ? "rtl" : "ltr";
  slider.addEventListener("input", () => jump(+slider.value));

  document.addEventListener("keydown", (e) => {
    if (e.target === slider) return;
    if (e.key === "ArrowLeft") goLeft();
    else if (e.key === "ArrowRight") goRight();
    else if (e.key === "Home") jump(0);
    else if (e.key === "End") jump(N);
  });

  // 螢幕座標 → 書的座標
  function local(e) {
    const r = book.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  // 書的座標 → 標準座標 F'（翻動頁在右）
  const toF = (p, side) => (side === "left" ? { x: 2 * W - p.x, y: p.y } : p);
  const canTurn = (side) => (side === FWD ? current < N : current > 0) && (side === FWD ? faceOn(FWD) : faceOn(BWD));

  let drag = null;
  const PEEL = 70; // 滑到頁角多近會掀起

  book.addEventListener("pointerdown", (e) => {
    if (fold.active) return; // 折頁展開中：交給 stage 的點擊處理
    const p = local(e);
    const side = p.x < W ? "left" : "right";
    if (mode === "rigid") {
      pending += side === FWD ? 1 : -1;
      return;
    }
    if (mode === "anim" || mode === "settling") return;
    if (topIsRigid(side) && canTurn(side)) {
      e.stopPropagation();
      if (mode === "peel" && turn) {
        cancelAnimationFrame(raf);
        turn = null;
        mode = "idle";
        renderStatic();
      }
      rigidTurn(side);
      return;
    }
    if (topIsFoldout(side)) {
      e.stopPropagation();
      foldoutAction(side === FWD ? 1 : -1);
      return;
    }
    if (!canTurn(side)) return;
    const cy = p.y < H / 2 ? 0 : H;
    if (mode === "peel" && turn && (turn.side !== side || turn.cy !== cy)) {
      cancelAnimationFrame(raf);
      endTurn(false);
    }
    if (!turn && !beginTurn(side, cy)) return;
    cancelAnimationFrame(raf);
    mode = "drag";
    book.setPointerCapture(e.pointerId);
    drag = { start: toF(p, side), P0: { ...turn.P }, moved: 0, t0: performance.now() };
  });

  book.addEventListener("pointermove", (e) => {
    const p = local(e);
    if (mode === "drag" && drag) {
      const f = toF(p, turn.side);
      drag.moved = Math.max(drag.moved, dist(f, drag.start));
      turn.P = { x: drag.P0.x + f.x - drag.start.x, y: drag.P0.y + f.y - drag.start.y };
      renderTurn();
      return;
    }
    if (e.pointerType !== "mouse" || mode === "anim" || mode === "settling") return;
    // 滑鼠靠近外側頁角 → 輕輕掀起
    const side = p.x < W ? "left" : "right";
    const f = toF(p, side);
    const cy = f.y < H / 2 ? 0 : H;
    const near =
      canTurn(side) && !topIsFoldout(side) && !topIsRigid(side) && !fold.active && dist(f, { x: 2 * W, y: cy }) < PEEL;
    if (near) {
      if (mode === "peel" && turn && (turn.side !== side || turn.cy !== cy)) {
        cancelAnimationFrame(raf);
        endTurn(false);
      }
      if (mode === "idle") {
        if (!beginTurn(side, cy)) return;
        mode = "peel";
      }
      const pull = Math.max(0, PEEL - dist(f, { x: 2 * W, y: cy }));
      const target = { x: 2 * W - 18 - pull * 0.6, y: cy + (cy === 0 ? 1 : -1) * (14 + pull * 0.45) };
      animateP(target, 160, 0, easeOut);
    } else if (mode === "peel") {
      mode = "anim";
      animateP({ x: 2 * W - 0.5, y: turn.cy }, 180, 0, easeOut, () => endTurn(false));
    }
  });

  function release() {
    if (mode !== "drag" || !drag) return;
    const dt = performance.now() - drag.t0;
    const flick = dt < 280 && turn.P.x < 2 * W - W * 0.25;
    const commit = drag.moved < 6 || turn.P.x < W || flick;
    drag = null;
    mode = "anim";
    if (commit) {
      const left = turn.P.x / (2 * W);
      animateP({ x: 0, y: turn.cy }, Math.max(250, cfg.flipDuration * left), H * 0.06 * left, easeOut, () => endTurn(true));
    } else {
      animateP({ x: 2 * W - 0.5, y: turn.cy }, 300, 0, easeOut, () => endTurn(false));
    }
  }
  book.addEventListener("pointerup", release);
  book.addEventListener("pointercancel", release);
  book.addEventListener("pointerleave", (e) => {
    if (mode === "peel" && e.pointerType === "mouse") {
      mode = "anim";
      animateP({ x: 2 * W - 0.5, y: turn.cy }, 180, 0, easeOut, () => endTurn(false));
    }
  });

  $("btnFull").addEventListener("click", () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.();
  });
  window.addEventListener("resize", resize);

  /* ═════════ 7. 開始 ═════════ */
  // 每次打開網址都從闔起來的書殼開始（網址後面的 #p= 不再沿用）
  const m = null;
  resize();
  jump(m ? sheetForLabel(decodeURIComponent(m[1])) : 0);

  // 給測試用
  window.__book = {
    next, prev, jump,
    get current() { return current; },
    // 測試用：直接把折頁擺成某個樣子
    _foldPose(t, phi) {
      if (!foEl) buildFoldout();
      foEl.style.display = "block";
      Object.assign(fold, { t, phi });
      renderFoldout();
    },
  };
})();
