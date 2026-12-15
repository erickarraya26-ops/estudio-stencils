"use strict";
var __defProp = Object.defineProperty;
var __defProps = Object.defineProperties;
var __getOwnPropDescs = Object.getOwnPropertyDescriptors;
var __getOwnPropSymbols = Object.getOwnPropertySymbols;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __propIsEnum = Object.prototype.propertyIsEnumerable;
var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
var __spreadValues = (a, b) => {
  for (var prop in b || (b = {}))
    if (__hasOwnProp.call(b, prop))
      __defNormalProp(a, prop, b[prop]);
  if (__getOwnPropSymbols)
    for (var prop of __getOwnPropSymbols(b)) {
      if (__propIsEnum.call(b, prop))
        __defNormalProp(a, prop, b[prop]);
    }
  return a;
};
var __spreadProps = (a, b) => __defProps(a, __getOwnPropDescs(b));
{
  let readBuf = function(blob) {
    return new Promise((ok, no) => {
      const r = new FileReader();
      r.onload = () => ok(r.result);
      r.onerror = () => no(r.error);
      r.readAsArrayBuffer(blob);
    });
  }, openM = function(el) {
    el.hidden = false;
    document.body.classList.add("mopen");
  }, closeM = function(el) {
    el.hidden = true;
    if (!$$(".modal").some((m) => !m.hidden)) document.body.classList.remove("mopen");
  }, seg = function(id, get, set) {
    const el = $(id);
    const upd = () => {
      for (const b of el.children) b.setAttribute("aria-pressed", String(b.dataset.v === String(get())));
    };
    el.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      set(b.dataset.v);
      upd();
    });
    upd();
    return upd;
  }, renderPresets = function() {
    const all = [...PRE.map((p) => [p[0], p[1], 0]), ...myPre.map((p) => [p[0], p[1], 1])];
    $("#presets").innerHTML = all.map((p, i) => `<button data-i="${i}">${esc(p[0])}</button>`).join("") + "<button data-add>+ Guardar mi estilo</button>";
    $("#presets").onclick = (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.hasAttribute("data-add")) {
        const n = "Mi estilo " + (myPre.length + 1);
        const o = {};
        for (const k of PKEYS) o[k] = S[k];
        myPre.push([n, o]);
        try {
          localStorage.setItem("st_pre", JSON.stringify(myPre));
        } catch (e2) {
        }
        renderPresets();
        toast("Estilo guardado como «" + n + "»");
        return;
      }
      Object.assign(S, all[+b.dataset.i][1]);
      syncUI();
      schedule();
      commit();
    };
  }, esc = function(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  }, syncUI = function() {
    for (const [k, , , , , , f] of SL) {
      const r = $("#r-" + k);
      r.value = S[k];
      $("#v-" + k).textContent = f(S[k]);
    }
    for (const u of segs) u();
    $("#cInv").checked = S.invert;
    $("#cGrid").checked = S.grid;
    $("#name").value = S.name;
    syncSize();
    $("#nStrokes").textContent = S.strokes.length;
  }, setTool = function(t) {
    tool = t;
    for (const b of $$("#tools button")) if (!["undo", "redo", "fit"].includes(b.dataset.k)) b.setAttribute("aria-pressed", String(b.dataset.k === t));
    segTool();
    if (t !== "recortar") {
      cropR = null;
      $("#cropbar").classList.remove("on");
    }
    if (t !== "medir") meas = null;
    drawOv();
  }, commit = function() {
    const s = JSON.stringify(S);
    if (s === last) return;
    H.push(last);
    if (H.length > 80) H.shift();
    R = [];
    last = s;
    $("#nStrokes").textContent = S.strokes.length;
    updUR();
    changed();
  }, restore = function(s) {
    const before = last;
    last = s;
    S = JSON.parse(s);
    syncUI();
    if (noStroke(before) !== noStroke(s)) schedule(true);
    else composite();
    changed();
  }, undo = function() {
    if (!H.length) return;
    R.push(last);
    restore(H.pop());
    updUR();
  }, redo = function() {
    if (!R.length) return;
    H.push(last);
    restore(R.pop());
    updUR();
  }, resetHist = function() {
    H = [];
    R = [];
    last = JSON.stringify(S);
    updUR();
  }, updUR = function() {
    $("[data-k=undo]").disabled = !H.length;
    $("[data-k=redo]").disabled = !R.length;
  }, bh = function(s, d, w, h, r) {
    if (r < 1) {
      d.set(s);
      return;
    }
    const ia = 1 / (r + r + 1);
    for (let y = 0; y < h; y++) {
      const o = y * w;
      let a = 0;
      for (let j = -r; j <= r; j++) a += s[o + clamp(j, 0, w - 1)];
      for (let x = 0; x < w; x++) {
        d[o + x] = a * ia;
        const ad = x + r + 1, sb = x - r;
        a += s[o + (ad < w ? ad : w - 1)] - s[o + (sb > 0 ? sb : 0)];
      }
    }
  }, bv = function(s, d, w, h, r) {
    if (r < 1) {
      d.set(s);
      return;
    }
    const ia = 1 / (r + r + 1);
    for (let x = 0; x < w; x++) {
      let a = 0;
      for (let j = -r; j <= r; j++) a += s[clamp(j, 0, h - 1) * w + x];
      for (let y = 0; y < h; y++) {
        d[y * w + x] = a * ia;
        const ad = y + r + 1, sb = y - r;
        a += s[(ad < h ? ad : h - 1) * w + x] - s[(sb > 0 ? sb : 0) * w + x];
      }
    }
  }, boxes = function(s) {
    const n = 3, wI = Math.floor(Math.sqrt(12 * s * s / n + 1));
    const wl = wI % 2 ? wI : wI - 1, wu = wl + 2;
    const m = Math.round((12 * s * s - n * wl * wl - 4 * n * wl - 3 * n) / (-4 * wl - 4));
    return [0, 1, 2].map((i) => Math.max(0, ((i < m ? wl : wu) - 1) / 2));
  }, blur = function(a, w, h, s) {
    const A = a.slice();
    if (s < 0.35) return A;
    const B = new Float32Array(a.length);
    for (const r of boxes(s)) {
      bh(A, B, w, h, r);
      bv(B, A, w, h, r);
    }
    return A;
  }, removeSmall = function(m, w, h, val, minA, keepBorder) {
    if (minA < 1) return;
    const n = w * h, seen = new Uint8Array(n), q = new Int32Array(n);
    for (let i = 0; i < n; i++) {
      if (seen[i] || m[i] !== val) continue;
      let c = 0, hd = 0, brd = false;
      q[c++] = i;
      seen[i] = 1;
      while (hd < c) {
        const p = q[hd++], x = p % w, y = (p - x) / w;
        if (x === 0 || y === 0 || x === w - 1 || y === h - 1) brd = true;
        if (x > 0 && !seen[p - 1] && m[p - 1] === val) {
          seen[p - 1] = 1;
          q[c++] = p - 1;
        }
        if (x < w - 1 && !seen[p + 1] && m[p + 1] === val) {
          seen[p + 1] = 1;
          q[c++] = p + 1;
        }
        if (y > 0 && !seen[p - w] && m[p - w] === val) {
          seen[p - w] = 1;
          q[c++] = p - w;
        }
        if (y < h - 1 && !seen[p + w] && m[p + w] === val) {
          seen[p + w] = 1;
          q[c++] = p + w;
        }
      }
      if (c < minA && !(keepBorder && brd)) for (let j = 0; j < c; j++) m[q[j]] = 1 - val;
    }
  }, geom = function() {
    const k = [S.rot90, S.rot, S.flip, JSON.stringify(S.crop), src && src.width].join("|");
    if (GC.k === k) return GC.c;
    const a = ((S.rot90 % 4 + 4) % 4 * 90 + S.rot) * Math.PI / 180, w = src.width, h = src.height;
    const co = Math.abs(Math.cos(a)), si = Math.abs(Math.sin(a));
    const W = Math.max(1, Math.round(w * co + h * si)), Hh = Math.max(1, Math.round(w * si + h * co));
    let c = mk(W, Hh), x = c.getContext("2d");
    x.fillStyle = "#fff";
    x.fillRect(0, 0, W, Hh);
    x.translate(W / 2, Hh / 2);
    x.rotate(a);
    if (S.flip) x.scale(-1, 1);
    x.imageSmoothingQuality = "high";
    x.drawImage(src, -w / 2, -h / 2);
    if (S.crop) {
      const r = S.crop, cw = Math.max(1, Math.round(r.w * W)), ch = Math.max(1, Math.round(r.h * Hh));
      const c2 = mk(cw, ch);
      const x2 = c2.getContext("2d");
      x2.fillStyle = "#fff";
      x2.fillRect(0, 0, cw, ch);
      x2.drawImage(c, -r.x * W, -r.y * Hh);
      c = c2;
    }
    GC = { k, c };
    return c;
  }, process = function(pxmm) {
    const g = geom(), wm = S.widthMm, hm = wm * g.height / g.width;
    const W = Math.max(8, Math.round(wm * pxmm)), Hh = Math.max(8, Math.round(hm * pxmm)), n = W * Hh;
    const c = mk(W, Hh), x = c.getContext("2d", { willReadFrequently: true });
    x.fillStyle = "#fff";
    x.fillRect(0, 0, W, Hh);
    x.imageSmoothingQuality = "high";
    x.drawImage(g, 0, 0, W, Hh);
    const d = x.getImageData(0, 0, W, Hh).data, gr = new Float32Array(n);
    const b = S.bright / 100, k = S.contrast >= 0 ? 1 + S.contrast / 40 : 1 + S.contrast / 100;
    for (let i = 0, j = 0; i < n; i++, j += 4) gr[i] = ((0.299 * d[j] + 0.587 * d[j + 1] + 0.114 * d[j + 2]) / 255 - 0.5) * k + 0.5 + b;
    const m = new Uint8Array(n), s = Math.max(0.6, S.detail * pxmm), sv = S.sens / 100;
    if (S.mode === "stencil") {
      const dt = clamp(S.det, 0, 100) / 100, g0 = blur(gr, W, Hh, 0.05 * pxmm), loc = blur(g0, W, Hh, Math.max(1.5, 0.4 * pxmm));
      const t = 0.34 - dt * 0.28, a = 0.015 + (1 - dt) * 0.05;
      for (let i = 0; i < n; i++) {
        const v = g0[i], l = loc[i];
        if (l - v > a && v < l * (1 - t) || v < 0.07) m[i] = 1;
      }
    } else if (S.mode === "lineas") {
      const g1 = blur(gr, W, Hh, s), g2 = blur(gr, W, Hh, s * 1.6), t = 3e-3 + (1 - sv) * 0.055;
      for (let i = 0; i < n; i++) if (g1[i] - g2[i] < -t) m[i] = 1;
    } else if (S.mode === "contorno") {
      const gb = blur(gr, W, Hh, s * 0.7), t = 0.04 + (1 - sv) * 0.55, f2 = s * 0.7 * 2.5 / 8;
      for (let y = 1; y < Hh - 1; y++) for (let x0 = 1; x0 < W - 1; x0++) {
        const i = y * W + x0;
        const gx = gb[i - W + 1] + 2 * gb[i + 1] + gb[i + W + 1] - gb[i - W - 1] - 2 * gb[i - 1] - gb[i + W - 1];
        const gy = gb[i + W - 1] + 2 * gb[i + W] + gb[i + W + 1] - gb[i - W - 1] - 2 * gb[i - W] - gb[i - W + 1];
        if (Math.sqrt(gx * gx + gy * gy) * f2 > t) m[i] = 1;
      }
    } else {
      const gb = s > 1.2 ? blur(gr, W, Hh, s * 0.3) : gr;
      for (let i = 0; i < n; i++) if (gb[i] < sv) m[i] = 1;
    }
    if (S.shade !== "no") {
      const cell = Math.max(2, S.shadeCell * pxmm), gs = blur(gr, W, Hh, Math.max(1, cell * 0.5)), lv = S.shadeLvl / 100;
      for (let y = 0; y < Hh; y++) for (let x0 = 0; x0 < W; x0++) {
        const i = y * W + x0, v = gs[i];
        if (v >= lv) continue;
        const dk = clamp(1 - v / lv, 0, 1);
        if (S.shade === "solido") m[i] = 1;
        else if (S.shade === "puntos") {
          const row = Math.floor(y / cell), ox2 = row % 2 ? cell / 2 : 0;
          const cx2 = (x0 + ox2) % cell - cell / 2, cy = y % cell - cell / 2, r = cell * 0.5 * Math.sqrt(dk);
          if (cx2 * cx2 + cy * cy < r * r) m[i] = 1;
        } else {
          if ((x0 + y) % cell < cell * 0.55 * dk) m[i] = 1;
        }
      }
    }
    let f;
    if (S.smooth > 0) {
      f = new Float32Array(n);
      for (let i = 0; i < n; i++) f[i] = m[i];
      f = blur(f, W, Hh, S.smooth * pxmm);
      for (let i = 0; i < n; i++) m[i] = f[i] > 0.5 ? 1 : 0;
    }
    if (S.thick) {
      f = new Float32Array(n);
      for (let i = 0; i < n; i++) f[i] = m[i];
      f = blur(f, W, Hh, Math.abs(S.thick) * pxmm / 1.17);
      const t = S.thick > 0 ? 0.12 : 0.88;
      for (let i = 0; i < n; i++) m[i] = f[i] > t ? 1 : 0;
    }
    removeSmall(m, W, Hh, 1, S.clean * pxmm * pxmm, false);
    removeSmall(m, W, Hh, 0, S.holes * pxmm * pxmm, true);
    if (S.invert) for (let i = 0; i < n; i++) m[i] = 1 - m[i];
    return { m, W, H: Hh, pxmm };
  }, hex = function(c) {
    return [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  }, paint = function(res, ctx, color, transp, paper) {
    paper = paper || "#ffffff";
    const { m, W, H: H2 } = res, id = ctx.createImageData(W, H2), d = id.data, [r, g, b] = hex(color), [pr, pg, pb] = hex(paper);
    for (let i = 0, j = 0; i < m.length; i++, j += 4) {
      if (m[i]) {
        d[j] = r;
        d[j + 1] = g;
        d[j + 2] = b;
        d[j + 3] = 255;
      } else if (!transp) {
        d[j] = pr;
        d[j + 1] = pg;
        d[j + 2] = pb;
        d[j + 3] = 255;
      }
    }
    ctx.putImageData(id, 0, 0);
    for (const st2 of S.strokes) drawStroke(ctx, st2, W, H2, res.pxmm, color, transp, paper);
  }, drawStroke = function(ctx, st2, W, H2, pxmm, color, transp, paper) {
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = Math.max(0.5, st2.w * pxmm);
    if (st2.t === "e") {
      if (transp) ctx.globalCompositeOperation = "destination-out";
      ctx.strokeStyle = paper || "#ffffff";
    } else ctx.strokeStyle = color;
    const p = st2.pts;
    ctx.beginPath();
    ctx.moveTo(p[0] * W, p[1] * H2);
    if (p.length === 2) ctx.lineTo(p[0] * W + 0.01, p[1] * H2);
    for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i] * W, p[i + 1] * H2);
    ctx.stroke();
    ctx.restore();
  }, schedule = function(geo) {
    if (geo) geoDirty = true;
    clearTimeout(tm);
    $("#busy").classList.add("on");
    tm = setTimeout(run, 70);
  }, run = function() {
    if (!src) return;
    const g = geom(), wm = S.widthMm, hm = wm * g.height / g.width;
    const pxmm = Math.min(300 / MM, (LOW ? 1200 : 1800) / Math.max(wm, hm));
    RES = process(pxmm);
    if (cv.width !== RES.W || cv.height !== RES.H) {
      for (const c of [cv, ov, oc]) {
        c.width = RES.W;
        c.height = RES.H;
      }
      for (const c of [cv, ov, oc]) {
        c.style.width = RES.W + "px";
        c.style.height = RES.H + "px";
      }
      view.style.width = RES.W + "px";
      view.style.height = RES.H + "px";
      needFit = true;
    }
    composite();
    showOrig(true);
    if (needFit) {
      fit();
      needFit = false;
    }
    syncSize();
    $("#busy").classList.remove("on");
    geoDirty = false;
  }, composite = function() {
    if (!RES) return;
    paint(RES, cx, viewColor(), false, viewPaper());
    loV++;
    updLo();
    drawOv();
  }, updLo = function() {
    if (!RES || V.s >= 0.7) {
      lo.style.display = "none";
      return;
    }
    let w = RES.W, h = RES.H, c = cv;
    const goal = RES.W * V.s * 1.5;
    const steps = [];
    while (w * 0.5 >= goal && w > 64) {
      w = Math.round(w / 2);
      h = Math.round(h / 2);
      steps.push([w, h]);
    }
    if (!steps.length) {
      lo.style.display = "none";
      return;
    }
    const k = loV + "|" + w;
    if (k !== loK) {
      loK = k;
      for (const [a, b] of steps) {
        const d = mk(a, b), x = d.getContext("2d");
        x.imageSmoothingEnabled = true;
        x.imageSmoothingQuality = "high";
        x.drawImage(c, 0, 0, a, b);
        c = d;
      }
      lo.width = c.width;
      lo.height = c.height;
      lo.getContext("2d").drawImage(c, 0, 0);
    }
    lo.style.width = RES.W + "px";
    lo.style.height = RES.H + "px";
    lo.style.display = "block";
  }, showOrig = function(force) {
    oc.style.opacity = S.orig / 100;
    if (S.orig > 0 && RES && (force || !oc.dataset.ok)) {
      const x = oc.getContext("2d");
      x.clearRect(0, 0, oc.width, oc.height);
      x.drawImage(geom(), 0, 0, oc.width, oc.height);
      oc.dataset.ok = "1";
    }
    if (force && S.orig === 0) delete oc.dataset.ok;
  }, apply = function() {
    view.style.transform = `translate(${V.x}px,${V.y}px) scale(${V.s})`;
    cv.style.imageRendering = V.s > 2.2 ? "pixelated" : "auto";
    updLo();
    drawOv();
  }, fit = function() {
    if (!RES) return;
    const r = stage.getBoundingClientRect();
    if (r.width < 10) return;
    const pad = r.width < 500 ? 16 : 48;
    V.s = Math.min((r.width - pad * 2) / RES.W, (r.height - pad * 2 - 110) / RES.H);
    V.x = (r.width - RES.W * V.s) / 2;
    V.y = Math.max(56, (r.height - 90 - RES.H * V.s) / 2 + 20);
    apply();
  }, zoomAt = function(px, py, f) {
    const s = clamp(V.s * f, 0.03, 60);
    const k = s / V.s;
    V.x = px - (px - V.x) * k;
    V.y = py - (py - V.y) * k;
    V.s = s;
    apply();
  }, drawOv = function() {
    if (!RES) return;
    const W = ov.width, Hh = ov.height, px = RES.pxmm, lw = 1 / V.s;
    ox.clearRect(0, 0, W, Hh);
    if (S.grid) {
      const st2 = S.gridMm * px;
      ox.lineWidth = lw;
      for (let i = 0, x = 0; x <= W + 0.5; i++, x = i * st2) {
        ox.strokeStyle = i * S.gridMm % 50 === 0 ? "rgba(91,63,209,.55)" : "rgba(91,63,209,.22)";
        ox.beginPath();
        ox.moveTo(x, 0);
        ox.lineTo(x, Hh);
        ox.stroke();
      }
      for (let i = 0, y = 0; y <= Hh + 0.5; i++, y = i * st2) {
        ox.strokeStyle = i * S.gridMm % 50 === 0 ? "rgba(91,63,209,.55)" : "rgba(91,63,209,.22)";
        ox.beginPath();
        ox.moveTo(0, y);
        ox.lineTo(W, y);
        ox.stroke();
      }
      const cm = 10 * px, every = cm * V.s < 26 ? 5 : 1;
      ox.font = `600 ${11 * lw}px system-ui,sans-serif`;
      ox.fillStyle = "rgba(61,42,158,.85)";
      for (let i = every; i * cm < W - 4 * lw; i += every) ox.fillText(i + "", i * cm + 3 * lw, 12 * lw);
      for (let i = every; i * cm < Hh - 4 * lw; i += every) ox.fillText(i + "", 3 * lw, i * cm - 3 * lw);
    }
    const ln = (a, b, col) => {
      ox.strokeStyle = col;
      ox.lineWidth = 2 * lw;
      ox.setLineDash([]);
      ox.beginPath();
      ox.moveTo(a.x, a.y);
      ox.lineTo(b.x, b.y);
      ox.stroke();
      for (const p of [a, b]) {
        ox.beginPath();
        ox.arc(p.x, p.y, 4 * lw, 0, 7);
        ox.fillStyle = col;
        ox.fill();
      }
    };
    if (lineP) {
      ox.save();
      ox.lineCap = "round";
      ox.lineWidth = brush * px;
      ox.strokeStyle = viewColor();
      ox.beginPath();
      ox.moveTo(lineP.a.x, lineP.a.y);
      ox.lineTo(lineP.b.x, lineP.b.y);
      ox.stroke();
      ox.restore();
      label(lineP.a, lineP.b);
    }
    if (meas) {
      ln(meas.a, meas.b, "#e0245e");
      label(meas.a, meas.b);
    }
    if (cropR) {
      const x = Math.min(cropR.a.x, cropR.b.x), y = Math.min(cropR.a.y, cropR.b.y), w = Math.abs(cropR.a.x - cropR.b.x), h = Math.abs(cropR.a.y - cropR.b.y);
      ox.fillStyle = "rgba(20,16,30,.45)";
      ox.fillRect(0, 0, W, y);
      ox.fillRect(0, y + h, W, Hh - y - h);
      ox.fillRect(0, y, x, h);
      ox.fillRect(x + w, y, W - x - w, h);
      ox.strokeStyle = "#5b3fd1";
      ox.lineWidth = 2 * lw;
      ox.setLineDash([6 * lw, 4 * lw]);
      ox.strokeRect(x, y, w, h);
      ox.setLineDash([]);
      label({ x, y: y + h }, { x: x + w, y: y + h }, `${fmt(w / px / 10, 1)} × ${fmt(h / px / 10, 1)} cm`);
    }
  }, label = function(a, b, txt) {
    const lw = 1 / V.s, d = Math.hypot(b.x - a.x, b.y - a.y) / RES.pxmm;
    const t = txt || (d < 10 ? fmt(d, 1) + " mm" : fmt(d / 10, 2) + " cm");
    ox.font = `700 ${15 * lw}px system-ui,sans-serif`;
    const w = ox.measureText(t).width + 14 * lw, mx = (a.x + b.x) / 2 - w / 2, my = (a.y + b.y) / 2 - 34 * lw;
    ox.fillStyle = "rgba(23,21,28,.9)";
    ox.beginPath();
    ox.roundRect ? ox.roundRect(mx, my, w, 24 * lw, 6 * lw) : ox.rect(mx, my, w, 24 * lw);
    ox.fill();
    ox.fillStyle = "#fff";
    ox.fillText(t, mx + 7 * lw, my + 17 * lw);
  }, syncSize = function() {
    if (!src) return;
    const h = hmm();
    $("#dim").textContent = `${fmt(S.widthMm / 10, 1)} × ${fmt(h / 10, 1)} cm`;
    if (document.activeElement !== $("#wcm")) $("#wcm").value = fmt(S.widthMm / 10, 1);
    if (document.activeElement !== $("#hcm")) $("#hcm").value = fmt(h / 10, 1);
    for (const b of $$("#quick button")) b.setAttribute("aria-pressed", String(Math.abs(+b.dataset.c * 10 - S.widthMm) < 0.01));
    const px = 300 / MM;
    $("#outInfo").innerHTML = `Medida final: <b>${fmt(S.widthMm / 10, 2)} × ${fmt(h / 10, 2)} cm</b><br>Al imprimir a 300 ppp: ${Math.round(S.widthMm * px)} × ${Math.round(h * px)} píxeles (1 píxel = 0,085 mm)`;
  }, toImg = function(e) {
    const r = cv.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width * cv.width, y: (e.clientY - r.top) / r.height * cv.height };
  }, snap = function(a, p) {
    const ang = Math.atan2(p.y - a.y, p.x - a.x), d = Math.hypot(p.x - a.x, p.y - a.y), s = Math.round(ang / (Math.PI / 12)) * (Math.PI / 12);
    return { x: a.x + Math.cos(s) * d, y: a.y + Math.sin(s) * d };
  }, up = function(e) {
    if (!ptrs.has(e.pointerId)) return;
    ptrs.delete(e.pointerId);
    if (pinch) {
      if (ptrs.size < 2) pinch = null;
      act = null;
      return;
    }
    if (!act) return;
    const a = act;
    act = null;
    if (a.kind === "draw") {
      S.strokes.push(a.st);
      commit();
    } else if (a.kind === "line") {
      const l = lineP;
      lineP = null;
      if (Math.hypot(l.b.x - l.a.x, l.b.y - l.a.y) > 1) {
        S.strokes.push({ t: "p", w: brush, pts: [r5(l.a.x / cv.width), r5(l.a.y / cv.height), r5(l.b.x / cv.width), r5(l.b.y / cv.height)] });
        commit();
      }
      composite();
    } else if (a.kind === "crop") {
      if (Math.abs(cropR.a.x - cropR.b.x) > 8 && Math.abs(cropR.a.y - cropR.b.y) > 8) $("#cropbar").classList.add("on");
      else {
        cropR = null;
        drawOv();
      }
    }
  }, zoomCenter = function(f) {
    const r = stage.getBoundingClientRect();
    zoomAt(r.width / 2, r.height / 2, f);
  }, rot90 = function(dir) {
    if (!src) return;
    const old = S.crop;
    if (old) S.crop = dir > 0 ? { x: 1 - old.y - old.h, y: old.x, w: old.h, h: old.w } : { x: old.y, y: 1 - old.x - old.w, w: old.h, h: old.w };
    S.rot90 = ((S.rot90 + dir) % 4 + 4) % 4;
    mapPts(dir > 0 ? (x, y) => [1 - y, x] : (x, y) => [y, 1 - x]);
    schedule(true);
    commit();
    needFit = true;
  }, loadImg = function(url) {
    return new Promise((ok, no) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => no(new Error("img"));
      i.src = url;
    });
  }, toSrc = function(img) {
    const M2 = LOW ? 2800 : 3600, s = Math.min(1, M2 / Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height));
    const c = mk(Math.round((img.naturalWidth || img.width) * s), Math.round((img.naturalHeight || img.height) * s));
    const x = c.getContext("2d");
    x.fillStyle = "#fff";
    x.fillRect(0, 0, c.width, c.height);
    x.imageSmoothingQuality = "high";
    x.drawImage(img, 0, 0, c.width, c.height);
    return c;
  }, idb = function() {
    return new Promise((ok, no) => {
      let r;
      try {
        r = indexedDB.open("stencils", 1);
      } catch (e) {
        return no(e);
      }
      r.onupgradeneeded = () => r.result.createObjectStore("p", { keyPath: "id" });
      r.onsuccess = () => ok(r.result);
      r.onerror = () => no(r.error);
    });
  }, thumb = function() {
    if (!RES) return "";
    const s = 240 / Math.max(cv.width, cv.height), c = mk(Math.round(cv.width * s), Math.round(cv.height * s));
    const x = c.getContext("2d");
    x.fillStyle = "#fff";
    x.fillRect(0, 0, c.width, c.height);
    x.drawImage(cv, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.75);
  }, setStatus = function(t) {
    $("#status").textContent = t;
  }, changed = function() {
    if (P.id) {
      setStatus("Cambios sin guardar");
      clearTimeout(st);
      st = setTimeout(save, 2500);
    } else if (!P.up) setStatus("Ejemplo sin guardar");
  }, dataBlob = function(u) {
    const i = u.indexOf(","), type = u.slice(5, u.indexOf(";")), bin = atob(u.slice(i + 1)), a = new Uint8Array(bin.length);
    for (let k = 0; k < bin.length; k++) a[k] = bin.charCodeAt(k);
    return new Blob([a], { type });
  }, showLogin = function() {
    me = null;
    if ($("#login").hidden) {
      $("#login").hidden = false;
      setTimeout(() => $("#lEmail").focus(), 50);
    }
  }, layout = function() {
    const w = S.widthMm, h = hmm(), foot = $("#cCal").checked ? 20 : 8;
    if (E.paper === "exacto") return { pw: w + 2 * M, ph: h + TOP + foot, cols: 1, rows: 1, aw: w, ah: h, foot };
    let best = null;
    for (const o of [0, 1]) {
      const [pw, ph] = o ? [PAPER[E.paper][1], PAPER[E.paper][0]] : PAPER[E.paper];
      const aw = pw - 2 * M, ah = ph - TOP - foot;
      const cols = w <= aw ? 1 : Math.ceil((w - OVL) / (aw - OVL)), rows = h <= ah ? 1 : Math.ceil((h - OVL) / (ah - OVL));
      const n = cols * rows;
      if (!best || n < best.n || n === best.n && o === 0 && false) best = { pw, ph, aw, ah, cols, rows, n, foot };
    }
    return best;
  }, maxDpi = function() {
    const a = S.widthMm * hmm() / (MM * MM);
    return Math.floor(Math.sqrt((LOW ? 9e6 : 16e6) / a));
  }, expInfo = function() {
    for (const u of eSegs) u();
    $("#pdfOpts").style.display = E.fmt === "pdf" ? "grid" : "none";
    $("#lTr").style.display = E.fmt === "png" ? "flex" : "none";
    const dpi = Math.min(E.dpi, maxDpi()), w = S.widthMm / 10, h = hmm() / 10;
    let t = `Tamaño exacto: <b>${fmt(w, 2)} × ${fmt(h, 2)} cm</b> a ${dpi} ppp.`;
    if (dpi < E.dpi) t += ` El diseño es muy grande para ${E.dpi} ppp en este equipo, se hará a ${dpi} ppp.`;
    if (E.fmt === "pdf") {
      const L = layout(), n = L.cols * L.rows;
      t += n > 1 ? `<br>No entra en una hoja: saldrá en <b>${n} hojas</b> (${L.cols} × ${L.rows}) que se superponen 1 cm, numeradas para unirlas.` : "<br>Entra en una sola hoja.";
      t += "<br>Al imprimir elige <b>«Tamaño real»</b> o <b>«Escala 100 %»</b>, nunca «Ajustar a la página».";
    }
    $("#expInfo").innerHTML = t;
  }, loadScript = function(u) {
    return new Promise((ok, no) => {
      if (window.jspdf) return ok();
      const s = document.createElement("script");
      s.src = u;
      s.onload = ok;
      s.onerror = no;
      document.head.appendChild(s);
    });
  }, crc = function(b) {
    if (!CRC) {
      CRC = new Uint32Array(256);
      for (let n = 0; n < 256; n++) {
        let c2 = n;
        for (let k = 0; k < 8; k++) c2 = c2 & 1 ? 3988292384 ^ c2 >>> 1 : c2 >>> 1;
        CRC[n] = c2 >>> 0;
      }
    }
    let c = 4294967295;
    for (const v of b) c = CRC[(c ^ v) & 255] ^ c >>> 8;
    return (c ^ 4294967295) >>> 0;
  }, download = function(blob, fn) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = fn;
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      URL.revokeObjectURL(a.href);
      a.remove();
    }, 8e3);
  }, toast = function(t) {
    let el = $("#toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "toast";
      el.setAttribute("role", "status");
      document.body.appendChild(el);
    }
    el.textContent = t;
    el.classList.add("on");
    clearTimeout(tt);
    tt = setTimeout(() => el.classList.remove("on"), 3200);
  }, sample = function() {
    const W = 1e3, Hh = 1250, c = mk(W, Hh), x = c.getContext("2d");
    x.fillStyle = "#fff";
    x.fillRect(0, 0, W, Hh);
    const pet = (cx0, cy0, rx, ry, a, c1, c2) => {
      x.save();
      x.translate(cx0, cy0);
      x.rotate(a);
      const g = x.createRadialGradient(0, -ry * 0.4, 4, 0, 0, Math.max(rx, ry));
      g.addColorStop(0, c1);
      g.addColorStop(1, c2);
      x.fillStyle = g;
      x.beginPath();
      x.moveTo(-rx, 0);
      x.bezierCurveTo(-rx, -ry * 1.2, rx, -ry * 1.2, rx, 0);
      x.bezierCurveTo(rx * 0.7, ry * 0.8, -rx * 0.7, ry * 0.8, -rx, 0);
      x.fill();
      x.lineWidth = 5;
      x.strokeStyle = "#2a0710";
      x.stroke();
      x.restore();
    };
    x.strokeStyle = "#1d3b1f";
    x.lineWidth = 22;
    x.lineCap = "round";
    x.beginPath();
    x.moveTo(500, 640);
    x.bezierCurveTo(470, 820, 560, 960, 500, 1190);
    x.stroke();
    const leaf = (cx0, cy0, a) => {
      x.save();
      x.translate(cx0, cy0);
      x.rotate(a);
      const g = x.createLinearGradient(0, -60, 0, 60);
      g.addColorStop(0, "#6f9a5a");
      g.addColorStop(1, "#1f4020");
      x.fillStyle = g;
      x.beginPath();
      x.moveTo(0, 0);
      x.bezierCurveTo(70, -80, 190, -60, 240, 0);
      x.bezierCurveTo(190, 60, 70, 80, 0, 0);
      x.fill();
      x.lineWidth = 5;
      x.strokeStyle = "#10230f";
      x.stroke();
      x.beginPath();
      x.moveTo(8, 0);
      x.quadraticCurveTo(120, -8, 230, 0);
      x.lineWidth = 3;
      x.stroke();
      for (let i = 1; i < 6; i++) {
        x.beginPath();
        x.moveTo(i * 38, -2);
        x.lineTo(i * 38 + 30, -26 + i * 2);
        x.moveTo(i * 38, 2);
        x.lineTo(i * 38 + 30, 26 - i * 2);
        x.stroke();
      }
      x.restore();
    };
    leaf(510, 860, -0.5);
    leaf(490, 1e3, Math.PI + 0.45);
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * Math.PI * 2 + 0.3;
      pet(500 + Math.cos(a) * 190, 420 + Math.sin(a) * 165, 190, 150, a + Math.PI / 2, "#f2a1ad", "#7a1424");
    }
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * Math.PI * 2 + 1;
      pet(500 + Math.cos(a) * 95, 420 + Math.sin(a) * 85, 140, 115, a + Math.PI / 2, "#f6b9c2", "#9b1d31");
    }
    x.lineWidth = 6;
    x.strokeStyle = "#2a0710";
    x.fillStyle = "#b8293f";
    x.beginPath();
    x.ellipse(500, 415, 80, 64, 0, 0, 7);
    x.fill();
    x.stroke();
    x.beginPath();
    for (let t = 0; t < 14; t += 0.05) {
      const r = 6 + t * 5;
      x.lineTo(500 + Math.cos(t) * r, 412 + Math.sin(t) * r * 0.8);
    }
    x.lineWidth = 5;
    x.stroke();
    return c;
  };
  const $ = (s) => document.querySelector(s), $$ = (s) => Array.prototype.slice.call(document.querySelectorAll(s));
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const LOW = navigator.deviceMemory && navigator.deviceMemory <= 2 || navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2;
  (function() {
    try {
      const d = document.createElement("div");
      d.style.display = "flex";
      d.style.flexDirection = "column";
      d.style.rowGap = "1px";
      d.appendChild(document.createElement("div"));
      d.appendChild(document.createElement("div"));
      document.body.appendChild(d);
      const ok = d.scrollHeight === 1;
      d.parentNode.removeChild(d);
      if (!ok) document.documentElement.classList.add("nogap");
    } catch (e) {
    }
  })();
  const MM = 25.4, VIOLET = "#3d2a9e";
  const fmt = (n, d = 1) => (+n).toFixed(d).replace(".", ",");
  const num = (s) => parseFloat(String(s).replace(",", "."));
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const mk = (w, h) => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  };
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const S0 = { name: "Rosa de ejemplo", rot90: 0, rot: 0, flip: false, crop: null, widthMm: 100, bright: 0, contrast: 0, orig: 0, mode: "stencil", det: 50, detail: 0.35, sens: 55, thick: 0, smooth: 0.05, clean: 0.15, holes: 0, shade: "no", shadeLvl: 35, shadeCell: 0.9, invert: false, view: "violeta", grid: false, gridMm: 10, strokes: [] };
  let S = clone(S0);
  let P = { id: null, asset: null, created: null, up: false };
  let src = null, srcBlob = null, RES = null, GC = { k: "", c: null };
  let tool = "lapiz", brush = 0.5, penOnly = false;
  try {
    brush = +localStorage.getItem("st_brush") || 0.5;
    penOnly = localStorage.getItem("st_pen") === "1";
  } catch (e) {
  }
  const SL = [
    ["rot", "img1", "Enderezar", -45, 45, 0.5, (v) => fmt(v, 1) + "°", "Gira poco a poco para dejar el diseño derecho."],
    ["bright", "img2", "Brillo", -50, 50, 1, (v) => (v > 0 ? "+" : "") + v],
    ["contrast", "img2", "Contraste", -50, 100, 1, (v) => (v > 0 ? "+" : "") + v],
    ["orig", "img3", "Ver la foto original encima", 0, 100, 5, (v) => v + " %", "Súbelo para comparar que las líneas caigan exactas sobre la foto."],
    ["det", "st1", "Detalle", 0, 100, 1, (v) => v < 25 ? "Poco" : v < 45 ? "Menos" : v <= 55 ? "Normal" : v < 75 ? "Más" : "Mucho", "Más a la derecha = salen más líneas finas (plumas, texturas). Más a la izquierda = solo lo principal."],
    ["thick", "st1", "Grosor de línea", -0.15, 0.4, 0.01, (v) => Math.abs(v) < 5e-3 ? "Normal" : (v > 0 ? "+" : "") + fmt(v, 2) + " mm"],
    ["detail", "lin1", "Tamaño del trazo (Líneas, Contorno)", 0.1, 1.5, 0.05, (v) => fmt(v, 2) + " mm", "Solo para los tipos Líneas, Contorno y Blanco y negro."],
    ["sens", "lin1", "Cantidad de líneas (Líneas, Contorno, B/N)", 0, 100, 1, (v) => v],
    ["smooth", "lin2", "Suavizar bordes", 0, 0.5, 0.01, (v) => fmt(v, 2) + " mm"],
    ["clean", "lin2", "Quitar puntitos menores a", 0, 5, 0.1, (v) => fmt(v, 1) + " mm²"],
    ["holes", "lin2", "Rellenar huecos menores a", 0, 5, 0.1, (v) => fmt(v, 1) + " mm²"],
    ["shadeLvl", "lin3", "Sombrear zonas más oscuras que", 5, 80, 1, (v) => v + " %"],
    ["shadeCell", "lin3", "Separación de puntos o rayas", 0.4, 2.5, 0.05, (v) => fmt(v, 2) + " mm"]
  ];
  for (const [k, g, lab, mn, mx, st2, f, h] of SL) {
    const box = $(`[data-g=${g}]`);
    const d = document.createElement("div");
    d.className = "sl";
    d.innerHTML = `<label class="lab" for="r-${k}"><span>${lab}</span><b id="v-${k}"></b></label><input type="range" id="r-${k}" min="${mn}" max="${mx}" step="${st2}">${h ? `<small>${h}</small>` : ""}`;
    box.appendChild(d);
    const r = d.querySelector("input");
    r.addEventListener("input", () => {
      S[k] = +r.value;
      $("#v-" + k).textContent = f(S[k]);
      if (k === "orig") showOrig();
      else if (k === "rot") schedule(true);
      else schedule();
    });
    r.addEventListener("change", () => commit());
  }
  {
    const d = document.createElement("div");
    d.className = "sl";
    d.innerHTML = `<label class="lab" for="r-brush"><span>Grosor del trazo</span><b id="v-brush"></b></label><input type="range" id="r-brush" min="0.1" max="6" step="0.05">`;
    $("[data-g=pen1]").appendChild(d);
    const r = d.querySelector("input");
    r.value = brush;
    $("#v-brush").textContent = fmt(brush, 2) + " mm";
    r.addEventListener("input", () => {
      brush = +r.value;
      $("#v-brush").textContent = fmt(brush, 2) + " mm";
      try {
        localStorage.setItem("st_brush", brush);
      } catch (e) {
      }
    });
  }
  $("#cPen").checked = penOnly;
  $("#cPen").onchange = (e) => {
    penOnly = e.target.checked;
    try {
      localStorage.setItem("st_pen", penOnly ? "1" : "0");
    } catch (e2) {
    }
  };
  const segs = [
    seg("#segMode", () => S.mode, (v) => {
      S.mode = v;
      schedule();
      commit();
    }),
    seg("#segShade", () => S.shade, (v) => {
      S.shade = v;
      schedule();
      commit();
    }),
    seg("#segView", () => S.view, (v) => {
      S.view = v;
      composite();
      commit();
    }),
    seg("#segGrid", () => S.gridMm, (v) => {
      S.gridMm = +v;
      drawOv();
      commit();
    })
  ];
  const segTool = seg("#segTool2", () => tool, (v) => setTool(v));
  const PRE = [
    ["Stencil (recomendado)", { mode: "stencil", det: 50, thick: 0, smooth: 0.05, clean: 0.15, holes: 0, shade: "no", invert: false }],
    ["Línea fina", { mode: "lineas", detail: 0.2, sens: 62, thick: 0, smooth: 0.05, clean: 0.2, holes: 0, shade: "no" }],
    ["Tradicional", { mode: "lineas", detail: 0.45, sens: 48, thick: 0.15, smooth: 0.12, clean: 0.8, holes: 0.4, shade: "no" }],
    ["Realismo", { mode: "lineas", detail: 0.25, sens: 72, thick: 0, smooth: 0.04, clean: 0.15, holes: 0, shade: "puntos", shadeLvl: 38, shadeCell: 0.7 }],
    ["Contorno limpio", { mode: "contorno", detail: 0.5, sens: 45, thick: 0, smooth: 0.1, clean: 1, holes: 0, shade: "no" }],
    ["Lettering", { mode: "bn", detail: 0.1, sens: 55, thick: 0, smooth: 0.08, clean: 0.3, holes: 0.5, shade: "no" }],
    ["Blackwork", { mode: "bn", detail: 0.15, sens: 45, thick: 0, smooth: 0.1, clean: 0.6, holes: 0.6, shade: "no" }]
  ];
  let myPre = [];
  try {
    myPre = JSON.parse(localStorage.getItem("st_pre") || "[]");
  } catch (e) {
  }
  const PKEYS = ["mode", "det", "detail", "sens", "thick", "smooth", "clean", "holes", "shade", "shadeLvl", "shadeCell", "bright", "contrast", "invert"];
  renderPresets();
  $("#cInv").onchange = (e) => {
    S.invert = e.target.checked;
    schedule();
    commit();
  };
  $("#cGrid").onchange = (e) => {
    S.grid = e.target.checked;
    drawOv();
    commit();
  };
  $("#quick").innerHTML = [3, 5, 8, 10, 12, 15, 20, 25, 30].map((c) => `<button data-c="${c}">${c} cm</button>`).join("");
  $("#quick").onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    S.widthMm = +b.dataset.c * 10;
    syncSize();
    schedule();
    commit();
  };
  $("#wcm").addEventListener("change", (e) => {
    const v = num(e.target.value);
    if (v > 0.3 && v < 200) {
      S.widthMm = Math.round(v * 100) / 10;
      schedule();
      commit();
    }
    syncSize();
  });
  $("#hcm").addEventListener("change", (e) => {
    const v = num(e.target.value);
    if (v > 0.3 && v < 200 && src) {
      S.widthMm = Math.round(v * 10 / aspect() * 100) / 100;
      schedule();
      commit();
    }
    syncSize();
  });
  for (const i of ["#wcm", "#hcm"]) $(i).addEventListener("keydown", (e) => {
    if (e.key === "Enter") e.target.blur();
  });
  $(".tabs").onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    for (const t of $$(".tabs button")) t.setAttribute("aria-selected", String(t === b));
    for (const s of $$(".tab")) s.hidden = s.id !== "t-" + b.dataset.t;
  };
  const IC = {
    mover: '<path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V12m0-6.5v-1a1.5 1.5 0 0 1 3 0V12m0-5.5a1.5 1.5 0 0 1 3 0V12m0-3.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-2a6 6 0 0 1-5-2.7L3.6 14a1.5 1.5 0 0 1 2.5-1.7L8 15"/>',
    lapiz: '<path d="M4 20l1-5L16 4l4 4L9 19z"/><path d="M13.5 6.5l4 4"/>',
    borrador: '<path d="M8 20h12"/><path d="M4.5 15.5l9-9a2 2 0 0 1 2.8 0l2.2 2.2a2 2 0 0 1 0 2.8L11 19H8z"/><path d="M9 11l5 5"/>',
    recta: '<path d="M5 19L19 5"/><circle cx="5" cy="19" r="1.8"/><circle cx="19" cy="5" r="1.8"/>',
    medir: '<path d="M3 16.5L16.5 3 21 7.5 7.5 21z"/><path d="M7 13l2 2M10 10l2 2M13 7l2 2"/>',
    recortar: '<path d="M6 2v16h16"/><path d="M2 6h16v16"/>',
    undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
    redo: '<path d="M15 14l5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/>',
    fit: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'
  };
  const TL = [["mover", "Mover"], ["lapiz", "Lápiz"], ["borrador", "Borrador"], ["recta", "Recta"], ["medir", "Medir"], ["recortar", "Recortar"], 0, ["undo", "Deshacer"], ["redo", "Rehacer"], ["fit", "Ajustar"]];
  $("#tools").innerHTML = TL.map((t) => t ? `<button data-k="${t[0]}" title="${t[1]}"><svg viewBox="0 0 24 24">${IC[t[0]]}</svg>${t[1]}</button>` : "<i></i>").join("");
  $("#tools").onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    const k = b.dataset.k;
    if (k === "undo") undo();
    else if (k === "redo") redo();
    else if (k === "fit") fit();
    else setTool(k);
  };
  let H = [], R = [], last = JSON.stringify(S);
  const noStroke = (s) => {
    const o = JSON.parse(s);
    delete o.strokes;
    delete o.name;
    return JSON.stringify(o);
  };
  const aspect = () => {
    const g = geom();
    return g.height / g.width;
  };
  const hmm = () => S.widthMm * aspect();
  const stage = $("#stage"), view = $("#view"), cv = $("#cv"), ov = $("#ov"), oc = $("#orig");
  const cx = cv.getContext("2d"), ox = ov.getContext("2d");
  let V = { s: 1, x: 0, y: 0 }, needFit = true;
  const viewColor = () => S.view === "violeta" ? VIOLET : "#111111";
  const viewPaper = () => S.view === "violeta" ? "#f1eefa" : "#ffffff";
  let tm = 0, geoDirty = false;
  const lo = document.createElement("canvas");
  lo.id = "lo";
  lo.style.cssText = "position:absolute;left:0;top:0;pointer-events:none;display:none";
  view.insertBefore(lo, cv.nextSibling);
  let loV = 0, loK = "";
  let fitted = false;
  if (window.ResizeObserver) {
    const ro = new ResizeObserver(() => {
      if (RES && !fitted) {
        fit();
        fitted = true;
      }
    });
    ro.observe(stage);
  }
  window.addEventListener("resize", () => {
    clearTimeout(window._rz);
    window._rz = setTimeout(fit, 150);
  });
  let meas = null, cropR = null, lineP = null;
  const ptrs = /* @__PURE__ */ new Map();
  let act = null, pinch = null, space = false;
  const sp = (e) => {
    const r = stage.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const onDown = (e) => {
    if (e.target.closest && e.target.closest(".tools,#cropbar")) return;
    if (!RES) return;
    e.preventDefault();
    try {
      if (stage.setPointerCapture && typeof e.pointerId === "number") stage.setPointerCapture(e.pointerId);
    } catch (_) {
    }
    ptrs.set(e.pointerId, sp(e));
    if (ptrs.size === 2) {
      if (act && act.kind === "draw") composite();
      act = null;
      lineP = null;
      const [a, b] = [...ptrs.values()];
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), c: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, s: V.s, x: V.x, y: V.y };
      drawOv();
      return;
    }
    if (ptrs.size > 2) return;
    const t = e.button === 1 || e.button === 2 || space ? "mover" : penOnly && e.pointerType === "touch" ? "mover" : tool;
    const p = toImg(e);
    if (t === "mover") act = { kind: "pan", p: sp(e), x: V.x, y: V.y };
    else if (t === "lapiz" || t === "borrador") {
      act = { kind: "draw", st: { t: t === "lapiz" ? "p" : "e", w: brush, pts: [r5(p.x / cv.width), r5(p.y / cv.height)] }, lp: p };
      drawStroke(cx, act.st, cv.width, cv.height, RES.pxmm, viewColor(), false);
    } else if (t === "recta") {
      lineP = { a: p, b: p };
      act = { kind: "line" };
    } else if (t === "medir") {
      meas = { a: p, b: p };
      act = { kind: "meas" };
    } else if (t === "recortar") {
      cropR = { a: p, b: p };
      act = { kind: "crop" };
      $("#cropbar").classList.remove("on");
    }
    drawOv();
  };
  const r5 = (v) => Math.round(v * 1e5) / 1e5;
  const onMove = (e) => {
    if (!ptrs.has(e.pointerId)) return;
    ptrs.set(e.pointerId, sp(e));
    if (pinch && ptrs.size >= 2) {
      const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y), c = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const s = clamp(pinch.s * d / pinch.d, 0.03, 60), ix = (pinch.c.x - pinch.x) / pinch.s, iy = (pinch.c.y - pinch.y) / pinch.s;
      V.s = s;
      V.x = c.x - ix * s;
      V.y = c.y - iy * s;
      apply();
      return;
    }
    if (!act) return;
    if (act.kind === "pan") {
      const q = sp(e);
      V.x = act.x + q.x - act.p.x;
      V.y = act.y + q.y - act.p.y;
      apply();
      return;
    }
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    if (act.kind === "draw") {
      const st2 = act.st;
      lo.style.display = "none";
      cx.save();
      cx.lineCap = "round";
      cx.lineJoin = "round";
      cx.lineWidth = Math.max(0.5, st2.w * RES.pxmm);
      cx.strokeStyle = st2.t === "e" ? viewPaper() : viewColor();
      cx.beginPath();
      cx.moveTo(act.lp.x, act.lp.y);
      for (const ev of evs.length ? evs : [e]) {
        const p2 = toImg(ev);
        if (Math.hypot(p2.x - act.lp.x, p2.y - act.lp.y) < 0.6) continue;
        cx.lineTo(p2.x, p2.y);
        st2.pts.push(r5(p2.x / cv.width), r5(p2.y / cv.height));
        act.lp = p2;
      }
      cx.stroke();
      cx.restore();
      return;
    }
    let p = toImg(e);
    if (act.kind === "line") {
      if (e.shiftKey) p = snap(lineP.a, p);
      lineP.b = p;
    } else if (act.kind === "meas") {
      if (e.shiftKey) p = snap(meas.a, p);
      meas.b = p;
    } else if (act.kind === "crop") {
      cropR.b = { x: clamp(p.x, 0, cv.width), y: clamp(p.y, 0, cv.height) };
    }
    drawOv();
  };
  if (window.PointerEvent) {
    stage.addEventListener("pointerdown", onDown);
    stage.addEventListener("pointermove", onMove);
    stage.addEventListener("pointerup", up);
    stage.addEventListener("pointercancel", up);
  } else {
    const fake = (e, id, type) => ({ pointerId: id, clientX: e.clientX, clientY: e.clientY, pointerType: type, button: e.button || 0, target: e.target, shiftKey: !!e.shiftKey, preventDefault() {
    } });
    const T = (fn) => (e) => {
      if (e.target.closest && e.target.closest(".tools,#cropbar")) return;
      e.preventDefault();
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        fn(fake({ clientX: t.clientX, clientY: t.clientY, target: e.target }, "t" + t.identifier, "touch"));
      }
    };
    stage.addEventListener("touchstart", T(onDown), { passive: false });
    stage.addEventListener("touchmove", T(onMove), { passive: false });
    stage.addEventListener("touchend", T(up));
    stage.addEventListener("touchcancel", T(up));
    stage.addEventListener("mousedown", (e) => onDown(fake(e, "m", "mouse")));
    window.addEventListener("mousemove", (e) => onMove(fake(e, "m", "mouse")));
    window.addEventListener("mouseup", (e) => up(fake(e, "m", "mouse")));
  }
  stage.addEventListener("wheel", (e) => {
    if (!RES) return;
    e.preventDefault();
    const q = sp(e);
    if (e.ctrlKey || e.metaKey || Math.abs(e.deltaY) >= Math.abs(e.deltaX) && !e.shiftKey) zoomAt(q.x, q.y, Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 18e-4)));
    else {
      V.x -= e.deltaX;
      V.y -= e.deltaY;
      apply();
    }
  }, { passive: false });
  stage.addEventListener("contextmenu", (e) => e.preventDefault());
  document.addEventListener("keydown", (e) => {
    if (e.target.closest("input,textarea,select")) return;
    const k = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && k === "z") {
      e.preventDefault();
      e.shiftKey ? redo() : undo();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && k === "y") {
      e.preventDefault();
      redo();
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (k === " ") {
      space = true;
      e.preventDefault();
      return;
    }
    const m = { b: "lapiz", p: "lapiz", e: "borrador", l: "recta", m: "medir", h: "mover", c: "recortar" }[k];
    if (m) setTool(m);
    if (k === "0") fit();
    if (k === "+" || k === "=") zoomCenter(1.25);
    if (k === "-") zoomCenter(0.8);
    if (k === "escape") {
      meas = null;
      cropR = null;
      $("#cropbar").classList.remove("on");
      drawOv();
    }
  });
  document.addEventListener("keyup", (e) => {
    if (e.key === " ") space = false;
  });
  const mapPts = (f) => {
    for (const st2 of S.strokes) {
      const p = st2.pts;
      for (let i = 0; i < p.length; i += 2) {
        const q = f(p[i], p[i + 1]);
        p[i] = r5(q[0]);
        p[i + 1] = r5(q[1]);
      }
    }
  };
  $("#bRotR").onclick = () => rot90(1);
  $("#bRotL").onclick = () => rot90(-1);
  $("#bFlip").onclick = () => {
    if (!src) return;
    S.flip = !S.flip;
    S.rot90 = (4 - S.rot90) % 4;
    S.rot = -S.rot;
    if (S.crop) S.crop = __spreadProps(__spreadValues({}, S.crop), { x: 1 - S.crop.x - S.crop.w });
    mapPts((x, y) => [1 - x, y]);
    syncUI();
    schedule(true);
    commit();
  };
  $("#bCrop").onclick = () => {
    setTool("recortar");
    toast("Arrastra sobre la hoja para marcar el recorte");
  };
  $("#bUncrop").onclick = () => {
    if (!S.crop) return;
    const c = S.crop;
    mapPts((x, y) => [c.x + x * c.w, c.y + y * c.h]);
    S.crop = null;
    needFit = true;
    schedule(true);
    commit();
  };
  $("#bCropNo").onclick = () => {
    cropR = null;
    $("#cropbar").classList.remove("on");
    drawOv();
  };
  $("#bCropOk").onclick = () => {
    const W = cv.width, Hh = cv.height, x = Math.min(cropR.a.x, cropR.b.x) / W, y = Math.min(cropR.a.y, cropR.b.y) / Hh, w = Math.abs(cropR.a.x - cropR.b.x) / W, h = Math.abs(cropR.a.y - cropR.b.y) / Hh;
    const c = S.crop || { x: 0, y: 0, w: 1, h: 1 };
    const keepScale = confirmScale.checked;
    S.crop = { x: c.x + x * c.w, y: c.y + y * c.h, w: w * c.w, h: h * c.h };
    if (keepScale) S.widthMm = Math.round(S.widthMm * w * 100) / 100;
    mapPts((px, py) => [(px - x) / w, (py - y) / h]);
    S.strokes = S.strokes.filter((st2) => st2.pts.some((v, i) => v >= 0 && v <= 1));
    cropR = null;
    $("#cropbar").classList.remove("on");
    needFit = true;
    setTool("lapiz");
    schedule(true);
    commit();
  };
  const confirmScale = document.createElement("input");
  confirmScale.type = "checkbox";
  confirmScale.checked = true;
  confirmScale.id = "cKeep";
  {
    const l = document.createElement("label");
    l.className = "chk";
    l.style.minHeight = "40px";
    l.style.padding = "0 6px";
    l.append(confirmScale, " Mantener escala");
    $("#cropbar").append(l);
  }
  $("#bAuto").onclick = () => {
    if (!src) return;
    const g = geom(), c = mk(200, Math.max(1, Math.round(200 * g.height / g.width))), x = c.getContext("2d");
    x.drawImage(g, 0, 0, c.width, c.height);
    const d = x.getImageData(0, 0, c.width, c.height).data, v = [];
    for (let j = 0; j < d.length; j += 4) v.push((0.299 * d[j] + 0.587 * d[j + 1] + 0.114 * d[j + 2]) / 255);
    v.sort((a, b) => a - b);
    const lo2 = v[Math.floor(v.length * 0.02)], hi = v[Math.floor(v.length * 0.98)], k = 1 / Math.max(0.1, hi - lo2);
    S.contrast = Math.round(clamp((k - 1) * 40, -50, 100));
    const kk = S.contrast >= 0 ? 1 + S.contrast / 40 : 1 + S.contrast / 100;
    S.bright = Math.round(clamp(-(((lo2 + hi) / 2 - 0.5) * kk) * 100, -50, 50));
    syncUI();
    schedule();
    commit();
  };
  $("#bClear").onclick = (e) => {
    const b = e.currentTarget;
    if (!S.strokes.length) return;
    if (b.dataset.sure) {
      S.strokes = [];
      delete b.dataset.sure;
      b.textContent = "Borrar todas las correcciones";
      composite();
      commit();
    } else {
      b.dataset.sure = 1;
      b.textContent = "Toca otra vez para confirmar";
      setTimeout(() => {
        delete b.dataset.sure;
        b.textContent = "Borrar todas las correcciones";
      }, 3e3);
    }
  };
  $("#name").addEventListener("change", (e) => {
    S.name = e.target.value.trim() || "Sin nombre";
    commit();
  });
  async function openFile(f) {
    if (!f || !/^image\//.test(f.type) && !/\.(jpe?g|png|webp|gif|heic)$/i.test(f.name)) {
      toast("Ese archivo no es una imagen");
      return;
    }
    const url = URL.createObjectURL(f);
    try {
      const img = await loadImg(url);
      src = toSrc(img);
      GC.k = "";
      srcBlob = await new Promise((r) => src.toBlob(r, /png/i.test(f.type) ? "image/png" : "image/jpeg", 0.95));
      const keep = { mode: S.mode, det: S.det, detail: S.detail, sens: S.sens, thick: S.thick, smooth: S.smooth, clean: S.clean, holes: S.holes, shade: S.shade, shadeLvl: S.shadeLvl, shadeCell: S.shadeCell, view: S.view, grid: S.grid, gridMm: S.gridMm };
      S = __spreadProps(__spreadValues(__spreadValues({}, clone(S0)), keep), { name: f.name.replace(/\.[^.]+$/, "").slice(0, 60) || "Nuevo stencil" });
      P = { id: null, asset: null, created: null, up: true };
      $("#note").style.display = "none";
      syncUI();
      resetHist();
      needFit = true;
      run();
      save();
    } catch (e) {
      toast("No se pudo abrir la imagen");
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  $("#bOpen").onclick = () => $("#file").click();
  $("#file").onchange = (e) => {
    openFile(e.target.files[0]);
    e.target.value = "";
  };
  const drop = $("#drop");
  for (const el of [drop, stage]) {
    el.addEventListener("dragover", (e) => {
      e.preventDefault();
      drop.classList.add("over");
    });
    el.addEventListener("dragleave", () => drop.classList.remove("over"));
    el.addEventListener("drop", (e) => {
      e.preventDefault();
      drop.classList.remove("over");
      openFile(e.dataTransfer.files[0]);
    });
  }
  document.addEventListener("paste", (e) => {
    const items = e.clipboardData && e.clipboardData.items || [];
    for (let i = 0; i < items.length; i++) if (/^image\//.test(items[i].type)) {
      openFile(items[i].getAsFile());
      break;
    }
  });
  let me = null, mode = "?";
  async function api(method, url, body, raw) {
    const o = { method, headers: { "X-Stencil": "1" }, credentials: "same-origin" };
    if (body !== void 0) {
      if (raw) {
        o.body = body;
        o.headers["Content-Type"] = body.type || "application/octet-stream";
      } else {
        o.body = JSON.stringify(body);
        o.headers["Content-Type"] = "application/json";
      }
    }
    let r;
    try {
      r = await fetch(url, o);
    } catch (e) {
      throw new Error("Sin conexión con el servidor.");
    }
    if (r.status === 401 && url !== "api/login") {
      showLogin();
      throw new Error("Inicia sesión otra vez.");
    }
    let d = null;
    try {
      d = await r.json();
    } catch (e) {
    }
    if (!r.ok) throw new Error(d && d.error || "Error " + r.status);
    return d;
  }
  const serverStore = {
    list: () => api("GET", "api/projects"),
    get: (id) => api("GET", "api/projects/" + encodeURIComponent(id)),
    async put(rec, blob) {
      if (blob) await api("PUT", "api/projects/" + rec.id + "/image", blob, true);
      const d = Object.assign({}, rec);
      delete d.id;
      return api("PUT", "api/projects/" + rec.id, d);
    },
    image: (rec) => loadImg("api/projects/" + rec.id + "/image?v=" + (rec.updated || 0)),
    del: (rec) => api("DELETE", "api/projects/" + rec.id)
  };
  let IDB = null;
  async function tx(m, fn) {
    const d = IDB || (IDB = await idb());
    return new Promise((ok, no) => {
      const t = d.transaction("p", m);
      const q = fn(t.objectStore("p"));
      t.oncomplete = () => ok(q && q.result);
      t.onerror = () => no(t.error);
      t.onabort = () => no(t.error || new Error("No hay espacio en este equipo."));
    });
  }
  const localStore = {
    async list() {
      return (await tx("readonly", (s) => s.getAll()) || []).map((r) => {
        const o = Object.assign({}, r);
        delete o.img;
        return o;
      });
    },
    async get(id) {
      const r = await tx("readonly", (s) => s.get(id));
      if (!r) throw new Error("No encontrado");
      return r;
    },
    async put(rec, blob) {
      let img;
      if (blob) img = { buf: await readBuf(blob), type: blob.type || "image/jpeg" };
      else {
        const o = await tx("readonly", (s) => s.get(rec.id));
        img = o && o.img;
      }
      const r = Object.assign({}, rec, { img, updated: Date.now() });
      await tx("readwrite", (s) => s.put(r));
      return r;
    },
    async image(rec) {
      const r = rec.img ? rec : await localStore.get(rec.id);
      const u = URL.createObjectURL(new Blob([r.img.buf], { type: r.img.type }));
      try {
        return await loadImg(u);
      } finally {
        setTimeout(() => URL.revokeObjectURL(u), 2e3);
      }
    },
    del: (rec) => tx("readwrite", (s) => s.delete(rec.id))
  };
  let store = serverStore;
  let saving = false, again = false, st = 0;
  async function save() {
    if (!src) return;
    if (!me) {
      showLogin();
      return;
    }
    if (saving) {
      again = true;
      return;
    }
    saving = true;
    setStatus("Guardando…");
    try {
      if (!P.id) {
        P.id = newId();
        P.created = Date.now();
        P.up = true;
      }
      if (P.up && !srcBlob) srcBlob = await new Promise((r) => src.toBlob(r, "image/jpeg", 0.95));
      const rec = { id: P.id, name: S.name, state: JSON.stringify(S), thumb: thumb(), wmm: S.widthMm, hmm: hmm(), created: P.created };
      await store.put(rec, P.up ? srcBlob : null);
      P.up = false;
      try {
        localStorage.setItem("st_last", P.id);
      } catch (e) {
      }
      setStatus(mode === "local" ? "Guardado en este equipo" : "Guardado");
    } catch (e) {
      setStatus("No se pudo guardar");
      toast(e.message || "No se pudo guardar.");
    }
    saving = false;
    if (again) {
      again = false;
      save();
    }
  }
  $("#bSave").onclick = save;
  async function openRec(rec) {
    try {
      setStatus("Abriendo…");
      const img = await store.image(rec);
      src = toSrc(img);
      GC.k = "";
      srcBlob = null;
      const st0 = JSON.parse(rec.state);
      if (st0.det == null) Object.assign(st0, { mode: "stencil", det: 50, thick: 0, smooth: 0.05, clean: 0.15, holes: 0, shade: "no", invert: false });
      S = __spreadValues(__spreadValues({}, clone(S0)), st0);
      P = { id: rec.id, created: rec.created, up: false };
      $("#note").style.display = "none";
      syncUI();
      resetHist();
      needFit = true;
      run();
      setStatus(mode === "local" ? "Guardado en este equipo" : "Guardado");
      try {
        localStorage.setItem("st_last", rec.id);
      } catch (e) {
      }
    } catch (e) {
      setStatus("No se pudo abrir");
      toast("No se pudo abrir ese diseño");
    }
  }
  const dProj = $("#dProj");
  $("#bProj").onclick = async () => {
    if (!me) {
      showLogin();
      return;
    }
    $("#fPw").hidden = true;
    openM(dProj);
    await listProj();
  };
  $("#bNew").onclick = () => {
    closeM(dProj);
    $("#file").click();
  };
  async function listProj() {
    const L = $("#projList"), M2 = $("#projMsg");
    L.innerHTML = "";
    M2.className = "msg";
    M2.textContent = "Cargando tus diseños…";
    try {
      const rows = (await store.list()).sort((a, b) => (b.updated || 0) - (a.updated || 0));
      M2.textContent = mode === "local" ? "Tus diseños se guardan en este equipo. Para no perderlos, agrega la app a la pantalla de inicio y guarda una copia de vez en cuando (botón de abajo). Con la copia también puedes pasarlos a otro equipo." : "Se guardan en tu servidor: los ves desde la compu, el iPad o el celular, en cualquier lugar con internet.";
      if (!rows.length) {
        L.innerHTML = '<div class="empty">Todavía no guardaste ningún diseño. Abre una foto y se guardará sola.</div>';
        return;
      }
      L.innerHTML = rows.map((r, i) => `<div class="card"><button class="th" data-o="${i}" aria-label="Abrir"><img alt=""></button><div class="meta"><b></b><span>${fmt((+r.wmm || 0) / 10, 1)} × ${fmt((+r.hmm || 0) / 10, 1)} cm · ${(/* @__PURE__ */ new Date(+r.updated || 0)).toLocaleDateString("es-BO", { day: "numeric", month: "short" })}</span></div><div class="acts"><button data-o="${i}">Abrir</button><button data-d="${i}" class="warn">Eliminar</button></div></div>`).join("");
      $$("#projList .card").forEach((c, i) => {
        const r = rows[i];
        c.querySelector("b").textContent = r.name || "Sin nombre";
        if (/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(r.thumb || "")) c.querySelector("img").src = r.thumb;
      });
      L.onclick = async (e) => {
        const b = e.target.closest("button");
        if (!b) return;
        if (b.dataset.o != null) {
          closeM(dProj);
          try {
            openRec(await store.get(rows[+b.dataset.o].id));
          } catch (err) {
            toast(err.message);
          }
        } else if (b.dataset.d != null) {
          if (!b.dataset.sure) {
            b.dataset.sure = 1;
            b.textContent = "¿Seguro?";
            setTimeout(() => {
              delete b.dataset.sure;
              b.textContent = "Eliminar";
            }, 3e3);
            return;
          }
          try {
            await store.del(rows[+b.dataset.d]);
            if (P.id === rows[+b.dataset.d].id) {
              P.id = null;
              setStatus("Eliminado");
            }
            listProj();
          } catch (_) {
            toast("No se pudo eliminar");
          }
        }
      };
    } catch (e) {
      M2.className = "msg err";
      M2.textContent = e.message || "No se pudieron cargar los diseños.";
    }
  }
  for (const b of $$("[data-close]")) b.onclick = () => closeM(b.closest(".modal"));
  for (const m of $$(".modal")) m.addEventListener("click", (e) => {
    if (e.target === m) closeM(m);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      for (const m of $$(".modal")) if (!m.hidden) closeM(m);
    }
  }, true);
  const hoy = () => {
    const d = /* @__PURE__ */ new Date(), p = (n) => (n < 10 ? "0" : "") + n;
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
  };
  $("#bBackup").onclick = async () => {
    const M2 = $("#projMsg");
    M2.className = "msg";
    M2.textContent = "Preparando la copia…";
    try {
      const rows = await store.list(), items = [];
      for (const r of rows) {
        const full = await store.get(r.id), img = await store.image(full), c = mk(img.naturalWidth || img.width, img.naturalHeight || img.height), x = c.getContext("2d");
        x.fillStyle = "#fff";
        x.fillRect(0, 0, c.width, c.height);
        x.drawImage(img, 0, 0);
        items.push({ name: full.name, state: full.state, thumb: full.thumb, wmm: full.wmm, hmm: full.hmm, created: full.created, image: c.toDataURL("image/jpeg", 0.95) });
      }
      if (!items.length) {
        M2.textContent = "No hay diseños para copiar.";
        return;
      }
      const blob = new Blob([JSON.stringify({ app: "estudio-stencils", v: 1, fecha: Date.now(), items })], { type: "application/json" });
      download(blob, "copia-stencils-" + hoy() + ".json");
      M2.textContent = "Copia lista con " + items.length + " diseños. Guárdala en tu nube, correo o WhatsApp.";
    } catch (e) {
      M2.className = "msg err";
      M2.textContent = "No se pudo preparar la copia: " + (e.message || "error");
    }
  };
  $("#bRestore").onclick = () => $("#fRestore").click();
  $("#fRestore").onchange = async (e) => {
    const f = e.target.files[0];
    e.target.value = "";
    if (!f) return;
    const M2 = $("#projMsg");
    M2.className = "msg";
    M2.textContent = "Recuperando…";
    try {
      const data = JSON.parse(await new Promise((ok, no) => {
        const r = new FileReader();
        r.onload = () => ok(r.result);
        r.onerror = () => no(r.error);
        r.readAsText(f);
      }));
      if (!data || data.app !== "estudio-stencils" || !Array.isArray(data.items)) throw new Error("Ese archivo no es una copia de esta app.");
      let n = 0;
      for (const it of data.items) {
        if (typeof it.state !== "string" || !/^data:image\/(jpeg|png);base64,/.test(it.image || "")) continue;
        const blob = dataBlob(it.image);
        await store.put({ id: newId(), name: String(it.name || "Sin nombre").slice(0, 100), state: it.state, thumb: /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(it.thumb || "") ? it.thumb : "", wmm: +it.wmm || 100, hmm: +it.hmm || 100, created: +it.created || Date.now() }, blob);
        n++;
      }
      M2.textContent = "Se recuperaron " + n + " diseños.";
      await listProj();
      M2.textContent = "Se recuperaron " + n + " diseños.";
    } catch (err) {
      M2.className = "msg err";
      M2.textContent = err.message || "No se pudo recuperar la copia.";
    }
  };
  $("#fLogin").addEventListener("submit", async (e) => {
    e.preventDefault();
    const m = $("#lMsg"), b = $("#fLogin button");
    m.textContent = "";
    b.disabled = true;
    try {
      const d = await api("POST", "api/login", { email: $("#lEmail").value, password: $("#lPw").value });
      $("#lPw").value = "";
      onLogin(d);
    } catch (err) {
      m.textContent = err.message;
    }
    b.disabled = false;
  });
  async function onLogin(d) {
    me = d;
    $("#login").hidden = true;
    $("#who").textContent = d.email || "";
    $("#acct").hidden = !!d.local;
    if (P.up && !P.id) {
      save();
      return;
    }
    let id = null;
    try {
      id = localStorage.getItem("st_last");
    } catch (e) {
    }
    if (id && !P.id) {
      try {
        openRec(await store.get(id));
      } catch (e) {
      }
    }
  }
  $("#bOut").onclick = async () => {
    try {
      await api("POST", "api/logout", {});
    } catch (e) {
    }
    try {
      localStorage.removeItem("st_last");
    } catch (e) {
    }
    location.reload();
  };
  $("#bPw").onclick = () => {
    $("#fPw").hidden = !$("#fPw").hidden;
    if (!$("#fPw").hidden) $("#pwCur").focus();
  };
  $("#fPw").addEventListener("submit", async (e) => {
    e.preventDefault();
    const m = $("#pwMsg");
    m.className = "msg";
    m.textContent = "Guardando…";
    try {
      await api("POST", "api/password", { current: $("#pwCur").value, next: $("#pwNew").value });
      $("#pwCur").value = $("#pwNew").value = "";
      m.textContent = "Contraseña cambiada. Se cerró la sesión en los demás equipos.";
    } catch (err) {
      m.className = "msg err";
      m.textContent = err.message;
    }
  });
  const E = { fmt: "pdf", paper: "carta", dpi: 300, col: "negro" };
  try {
    Object.assign(E, JSON.parse(localStorage.getItem("st_exp") || "{}"));
  } catch (e) {
  }
  const PAPER = { carta: [215.9, 279.4], a4: [210, 297], oficio: [215.9, 330.2] };
  const eSegs = [seg("#segFmt", () => E.fmt, (v) => {
    E.fmt = v;
    expInfo();
  }), seg("#segPaper", () => E.paper, (v) => {
    E.paper = v;
    expInfo();
  }), seg("#segDpi", () => E.dpi, (v) => {
    E.dpi = +v;
    expInfo();
  }), seg("#segCol", () => E.col, (v) => {
    E.col = v;
    expInfo();
  })];
  const M = 8, TOP = 10, OVL = 10;
  $("#cCal").onchange = expInfo;
  $("#bExp").onclick = () => {
    if (!src) return;
    $("#expMsg").textContent = "";
    $("#bShare").hidden = true;
    $("#aOpen").hidden = true;
    expInfo();
    openM($("#dExp"));
  };
  let CRC;
  async function pngDpi(blob, dpi) {
    const b = new Uint8Array(await readBuf(blob));
    let p = 8;
    while (p < b.length) {
      const len = (b[p] << 24 | b[p + 1] << 16 | b[p + 2] << 8 | b[p + 3]) >>> 0, ty = String.fromCharCode(...b.subarray(p + 4, p + 8));
      if (ty === "pHYs") return blob;
      if (ty === "IDAT") break;
      p += 12 + len;
    }
    const ch = new Uint8Array(21), dv = new DataView(ch.buffer), ppm = Math.round(dpi / 0.0254);
    dv.setUint32(0, 9);
    ch.set([112, 72, 89, 115], 4);
    dv.setUint32(8, ppm);
    dv.setUint32(12, ppm);
    ch[16] = 1;
    dv.setUint32(17, crc(ch.subarray(4, 17)));
    const out = new Uint8Array(b.length + 21);
    out.set(b.subarray(0, 33));
    out.set(ch, 33);
    out.set(b.subarray(33), 54);
    return new Blob([out], { type: "image/png" });
  }
  const slug = (s) => (s || "stencil").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\w-]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 50) || "stencil";
  $("#bDo").onclick = async () => {
    const msg = $("#expMsg"), btn = $("#bDo");
    msg.className = "msg";
    msg.textContent = "Preparando el archivo a tamaño real…";
    btn.disabled = true;
    try {
      localStorage.setItem("st_exp", JSON.stringify(E));
    } catch (e) {
    }
    await new Promise((r) => setTimeout(r, 30));
    try {
      const dpi = Math.min(E.dpi, maxDpi()), pxmm = dpi / MM, res = process(pxmm), col = E.col === "violeta" ? VIOLET : "#000000";
      const tr = E.fmt === "png" && $("#cTr").checked;
      let c = mk(res.W, res.H);
      paint(res, c.getContext("2d"), col, tr);
      if ($("#cMir").checked) {
        const c2 = mk(res.W, res.H), x = c2.getContext("2d");
        x.translate(res.W, 0);
        x.scale(-1, 1);
        x.drawImage(c, 0, 0);
        c = c2;
      }
      const wcm = fmt(S.widthMm / 10, 1), hcm = fmt(hmm() / 10, 1), nm = `${slug(S.name)}_${wcm}x${hcm}cm`.replace(/,/g, ".");
      let blob, fn;
      if (E.fmt === "png") {
        blob = await pngDpi(await new Promise((r) => c.toBlob(r, "image/png")), dpi);
        fn = nm + ".png";
      } else {
        msg.textContent = "Armando el PDF…";
        await loadScript("vendor/jspdf.umd.min.js");
        const { jsPDF } = window.jspdf, L = layout(), w = S.widthMm, h = hmm(), n = L.cols * L.rows;
        const doc = new jsPDF({ unit: "mm", format: [L.pw, L.ph], orientation: L.pw > L.ph ? "l" : "p", compress: true });
        for (let r = 0; r < L.rows; r++) for (let k = 0; k < L.cols; k++) {
          if (r || k) doc.addPage([L.pw, L.ph], L.pw > L.ph ? "l" : "p");
          const sx = k * (L.aw - OVL), sy = r * (L.ah - OVL), tw = Math.min(L.aw, w - sx), th = Math.min(L.ah, h - sy);
          const x0 = n === 1 ? (L.pw - tw) / 2 : M, y0 = TOP;
          const px0 = Math.round(sx * pxmm), py0 = Math.round(sy * pxmm), pw = Math.min(c.width - px0, Math.round(tw * pxmm)), ph = Math.min(c.height - py0, Math.round(th * pxmm));
          const t = mk(pw, ph);
          t.getContext("2d").drawImage(c, -px0, -py0);
          doc.addImage(t, "PNG", x0, y0, pw / pxmm, ph / pxmm, void 0, "FAST");
          doc.setDrawColor(150);
          doc.setLineWidth(0.1);
          for (const [a, b] of [[x0, y0], [x0 + pw / pxmm, y0], [x0, y0 + ph / pxmm], [x0 + pw / pxmm, y0 + ph / pxmm]]) {
            doc.line(a - 3, b, a - 1, b);
            doc.line(a + 1, b, a + 3, b);
            doc.line(a, b - 3, a, b - 1);
            doc.line(a, b + 1, a, b + 3);
          }
          if (n > 1) {
            doc.setLineDashPattern([1.5, 1.5], 0);
            doc.setDrawColor(91, 63, 209);
            if (k < L.cols - 1) doc.line(x0 + tw - OVL, y0, x0 + tw - OVL, y0 + th);
            if (r < L.rows - 1) doc.line(x0, y0 + th - OVL, x0 + tw, y0 + th - OVL);
            doc.setLineDashPattern([], 0);
          }
          doc.setFontSize(8);
          doc.setTextColor(90);
          doc.text(`${S.name.replace(/[^\x20-\xFF]/g, "")} - ${wcm} x ${hcm} cm${n > 1 ? ` - Hoja ${r * L.cols + k + 1} de ${n} (fila ${r + 1}, columna ${k + 1}). La linea punteada marca donde se superpone la siguiente hoja.` : ""}`, M, 6);
          if ($("#cCal").checked) {
            const yb = L.ph - L.foot + 4;
            doc.setDrawColor(0);
            doc.setLineWidth(0.2);
            doc.rect(M, yb, 10, 10);
            doc.setFontSize(8);
            doc.setTextColor(60);
            doc.text("Este cuadro debe medir exactamente 1 cm por lado.", M + 13, yb + 4);
            doc.text('Si no mide 1 cm, imprime otra vez con "Tamano real" o "Escala 100 %".', M + 13, yb + 8);
          }
        }
        blob = doc.output("blob");
        fn = nm + ".pdf";
      }
      download(blob, fn);
      msg.textContent = "Listo: " + fn + ". Revisa tu carpeta de descargas.";
      if (openUrl) URL.revokeObjectURL(openUrl);
      openUrl = URL.createObjectURL(blob);
      const ao = $("#aOpen");
      ao.href = openUrl;
      ao.hidden = false;
      try {
        lastFile = new File([blob], fn, { type: /\.pdf$/.test(fn) ? "application/pdf" : "image/png" });
        $("#bShare").hidden = !(navigator.canShare && navigator.canShare({ files: [lastFile] }));
      } catch (e) {
        lastFile = null;
      }
    } catch (e) {
      msg.className = "msg err";
      msg.textContent = "No se pudo preparar el archivo. Prueba con 300 ppp o un tamaño menor.";
    }
    btn.disabled = false;
  };
  let lastFile = null, openUrl = null;
  $("#bShare").onclick = () => {
    if (lastFile) navigator.share({ files: [lastFile], title: lastFile.name }).catch(() => {
    });
  };
  let tt;
  src = sample();
  srcBlob = null;
  syncUI();
  setTool("lapiz");
  resetHist();
  requestAnimationFrame(() => {
    run();
    fit();
    fitted = true;
  });
  boot();
  async function boot() {
    let r = null, cached = null;
    try {
      cached = localStorage.getItem("st_mode");
    } catch (e) {
    }
    try {
      r = await fetch("api/me", { credentials: "same-origin", headers: { "X-Stencil": "1" } });
    } catch (e) {
    }
    const isApi = r && (r.status === 200 || r.status === 401) && /json/.test(r.headers.get("content-type") || "");
    if (isApi) {
      mode = "server";
      store = serverStore;
      try {
        localStorage.setItem("st_mode", "server");
      } catch (e) {
      }
      if (r.status === 200) onLogin(await r.json());
      else showLogin();
      return;
    }
    if (!r && cached === "server") {
      mode = "server";
      setStatus("Sin conexión");
      toast("Sin conexión con el servidor. Puedes trabajar, pero se guardará cuando vuelva internet.");
      return;
    }
    mode = "local";
    store = localStore;
    try {
      localStorage.setItem("st_mode", "local");
    } catch (e) {
    }
    onLogin({ email: "", local: true });
  }
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {
  });
}
