

(() => {
  'use strict';
  const num = v => typeof v === 'number' && Number.isFinite(v);
  const D2R = Math.PI / 180, R2D = 180 / Math.PI;

  

  

  const makeLCC = (p1, p2, p0, l0) => {
    const phi1 = p1 * D2R, phi2 = p2 * D2R, phi0 = p0 * D2R, lam0 = l0 * D2R;
    const t = phi => Math.tan(Math.PI / 4 + phi / 2);
    const n = Math.log(Math.cos(phi1) / Math.cos(phi2)) / Math.log(t(phi2) / t(phi1));
    const F = Math.cos(phi1) * Math.pow(t(phi1), n) / n;
    const rho = phi => F / Math.pow(t(phi), n);
    const rho0 = rho(phi0);
    return {
      n, F, rho0, lam0,
      

      fwd(lon, lat) { const r = rho(lat * D2R), th = n * (lon * D2R - lam0); return [r * Math.sin(th), rho0 - r * Math.cos(th)]; },
      

      inv(x, y) {
        const dy = rho0 - y; const r = Math.sign(n) * Math.hypot(x, dy); const th = Math.atan2(x, dy);
        const lat = (2 * Math.atan(Math.pow(F / r, 1 / n)) - Math.PI / 2) * R2D; const lon = (lam0 + th / n) * R2D;
        return [lon, lat];
      },
    };
  };
  const LCC = makeLCC(45, 60, 53, -7.5);
  

  const LCC_EU = makeLCC(35, 65, 52, 10);
  const DOMAIN_IE = { west: -35, east: 20, south: 40, north: 66 }, DOMAIN_EU = { west: -30, east: 45, south: 30, north: 72 };
  const project = (lon, lat) => LCC.fwd(lon, lat);
  const unproject = (x, y) => LCC.inv(x, y);

  

  

  

  

  

  const SC = (typeof window !== 'undefined' && window.AIWScales) || (typeof require === 'function' ? require('./scales.js') : null);
  if (!SC) throw new Error('web/scales.js must load before charts.js');
  const hex = c => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  const BAND = 2;
  const bandColour = v => SC.rgb('t850', v);
  const toHex = c => '#' + c.map(x => x.toString(16).padStart(2, '0')).join('');
  const t850Gradient = (lo, hi) => SC.gradient('t850', lo, hi);
  

  const thickColour = v => SC.colour('thickness', v);
  

  const JET_STOPS = SC.SCALES.jet250.edges.map((k, i) => [k, SC.SCALES.jet250.colours[i]]);
  const jetColour = kt => SC.rgb('jet250', kt);
  

  const windColour = kt => SC.colour('wind10', kt);
  const KT_PER_MS = 1.943844;

  

  function decodeField(f, ny, nx) {
    const bin = atob(f.data); const n = bin.length / 2; const out = new Float32Array(n);
    for (let k = 0; k < n; k++) { let v = bin.charCodeAt(2 * k) | (bin.charCodeAt(2 * k + 1) << 8); if (v & 0x8000) v -= 0x10000; out[k] = v / f.scale; }
    if (n !== ny * nx) throw new Error(`grid ${n} values, ${ny} x ${nx} wanted`);
    return out;
  }
  function decodeStep(doc) {
    const g = doc.grid; const fields = {};
    for (const [k, f] of Object.entries(doc.fields)) fields[k] = decodeField(f, g.ny, g.nx);
    return { doc, grid: g, fields, centres: doc.centres || [] };
  }
  

  function sample(step, name, lon, lat) {
    const g = step.grid, v = step.fields[name]; if (!v) return null;
    const fx = (lon - g.west) / g.dlon, fy = (g.north - lat) / g.dlat;
    if (fx < 0 || fy < 0 || fx > g.nx - 1 || fy > g.ny - 1) return null;
    const i = Math.min(g.nx - 2, Math.floor(fx)), j = Math.min(g.ny - 2, Math.floor(fy)), ax = fx - i, ay = fy - j;
    const k = j * g.nx + i;
    return v[k] * (1 - ax) * (1 - ay) + v[k + 1] * ax * (1 - ay) + v[k + g.nx] * (1 - ax) * ay + v[k + g.nx + 1] * ax * ay;
  }

  

  function contourLines(step, name, level) {
    const M = window.AIWMap; const g = step.grid;
    const segs = M.contours(step.fields[name], g.nx, g.ny, level, null);
    return M.joinSegments(segs).map(ln => ({ level, closed: ln.closed, pts: M.smooth(ln.pts, ln.closed).map(([i, j]) => [g.west + i * g.dlon, g.north - j * g.dlat]) }));
  }
  const levelsBetween = (lo, hi, step, offset = 0) => { const out = []; for (let v = Math.ceil((lo - offset) / step) * step + offset; v <= hi; v += step) out.push(Math.round(v * 1000) / 1000); return out; };

  

  const CHARTS = {
    sfc850: { name: 'Surface & 850 hPa', short: 'Surface · 850' },
    h500: { name: '500 hPa & thickness', short: '500 · thickness' },
    wind10: { name: '10 m wind & MSLP', short: 'Wind · MSLP', europe: true },
    jet250: { name: '250 hPa jet', short: 'Jet 250', europe: true },
  };
  const STEP_LABELS = step => `T+${step}`;

  

  function mount(root, opts) {
    

    const P = opts.projection === 'europe' ? LCC_EU : LCC;
    const DOM = opts.projection === 'europe' ? DOMAIN_EU : DOMAIN_IE;
    const project = (lon, lat) => P.fwd(lon, lat), unproject = (x, y) => P.inv(x, y);
    let wind = null;   

    const canvas = root.querySelector('canvas.chart'); const ctx = canvas.getContext('2d');
    const shade = document.createElement('canvas'); const sctx = shade.getContext('2d');
    let W = 0, H = 0, dpr = 1;
    const view = opts.view || { cx: 0, cy: 0, k: 1 };   

    let step = null, chart = opts.chart || 'sfc850', basemap = opts.basemap || null, region = opts.region || null;
    const lines = { cache: new Map() };
    let raf = 0;

    

    

    const fullFrame = () => (region && region.charts ? region.charts : { centre: [53.4, -8.0], span_lat: 7.5 });
    function fitOf(r) {
      if (r.lonlat) {
        

        const [w, s, e, n] = r.lonlat; const pts = [];
        for (let q = 0; q <= 8; q++) { const lo = w + (e - w) * q / 8, la = s + (n - s) * q / 8; pts.push(project(lo, s), project(lo, n), project(w, la), project(e, la)); }
        const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
        const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
        return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, k: 0.9 * Math.min(W / Math.max(1e-9, x1 - x0), H / Math.max(1e-9, y1 - y0)) };
      }
      const [lat, lon] = r.centre; const [cx, cy] = project(lon, lat);
      const [, yN] = project(lon, Math.min(DOM.north, lat + r.span_lat / 2)), [, yS] = project(lon, Math.max(DOM.south, lat - r.span_lat / 2));
      return { cx, cy, k: H / Math.max(1e-9, (yN - yS)) };
    }
    function fitRegion() {
      const f = fitOf(opts.frame || fullFrame());
      view.cx = f.cx; view.cy = f.cy; view.k = f.k; view.k0 = f.k; view.kFull = fitOf(fullFrame()).k;
    }
    const toScreen = (x, y) => [W / 2 + (x - view.cx) * view.k, H / 2 - (y - view.cy) * view.k];
    const fromScreen = (sx, sy) => [view.cx + (sx - W / 2) / view.k, view.cy - (sy - H / 2) / view.k];
    const kmPerPx = () => { const [lon1, lat1] = unproject(...fromScreen(W / 2, H / 2)), [lon2, lat2] = unproject(...fromScreen(W / 2, H / 2 + 50)); return haversine(lat1, lon1, lat2, lon2) / 50; };
    function haversine(lat1, lon1, lat2, lon2) { const a = Math.sin((lat2 - lat1) * D2R / 2) ** 2 + Math.cos(lat1 * D2R) * Math.cos(lat2 * D2R) * Math.sin((lon2 - lon1) * D2R / 2) ** 2; return 2 * 6371 * Math.asin(Math.sqrt(Math.min(1, a))); }

    function size() {
      W = root.clientWidth || 360; H = Math.round(W * (opts.aspect || 1.15));
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
      shade.width = W; shade.height = H;
      if (!view.k0) fitRegion(); else {   }
    }
    function clamp() {
      const k0 = view.k0 || view.k; view.k = Math.max(Math.min(k0, view.kFull || k0) * 0.6, Math.min(k0 * 12, view.k));   

      

      const d = step ? step.grid : DOM;
      const [x0, y0] = project(d.west, d.south), [x1, y1] = project(d.east, d.north);
      const [xw, ] = project(d.west, d.north), [xe, ] = project(d.east, d.north);
      view.cx = Math.max(Math.min(x0, xw), Math.min(Math.max(x1, xe), view.cx)); view.cy = Math.max(y0, Math.min(y1, view.cy));
    }

    

    

    let vMin = Infinity, vMax = -Infinity;
    const seen = t => { if (t < vMin) vMin = t; if (t > vMax) vMax = t; };
    function paintShading() {
      sctx.clearRect(0, 0, W, H);
      if (!step || (chart !== 'sfc850' && chart !== 'jet250')) return;
      if (chart === 'jet250') return paintJet();
      const img = sctx.createImageData(W, H); const px = img.data; const g = step.grid; const v = step.fields.t850_c;
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          const [X, Y] = fromScreen(x + 0.5, y + 0.5); const [lon, lat] = unproject(X, Y);
          const fx = (lon - g.west) / g.dlon, fy = (g.north - lat) / g.dlat;
          if (fx < 0 || fy < 0 || fx > g.nx - 1 || fy > g.ny - 1) continue;
          const i = Math.min(g.nx - 2, Math.floor(fx)), j = Math.min(g.ny - 2, Math.floor(fy)), ax = fx - i, ay = fy - j, k = j * g.nx + i;
          const t = v[k] * (1 - ax) * (1 - ay) + v[k + 1] * ax * (1 - ay) + v[k + g.nx] * (1 - ax) * ay + v[k + g.nx + 1] * ax * ay;
          seen(t); const c = bandColour(t); const o = (y * W + x) * 4; px[o] = c[0]; px[o + 1] = c[1]; px[o + 2] = c[2]; px[o + 3] = 255;
        }
      }
      sctx.putImageData(img, 0, 0);
    }

    

    function paintJet() {
      const g = step.grid, u = step.fields.u250_kt, v = step.fields.v250_kt; if (!u || !v) return;
      const img = sctx.createImageData(W, H); const px = img.data;
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          const [X, Y] = fromScreen(x + 0.5, y + 0.5); const [lon, lat] = unproject(X, Y);
          const fx = (lon - g.west) / g.dlon, fy = (g.north - lat) / g.dlat;
          if (fx < 0 || fy < 0 || fx > g.nx - 1 || fy > g.ny - 1) continue;
          const i = Math.min(g.nx - 2, Math.floor(fx)), j = Math.min(g.ny - 2, Math.floor(fy)), ax = fx - i, ay = fy - j, k = j * g.nx + i;
          const bl = a => a[k] * (1 - ax) * (1 - ay) + a[k + 1] * ax * (1 - ay) + a[k + g.nx] * (1 - ax) * ay + a[k + g.nx + 1] * ax * ay;
          const sp = Math.hypot(bl(u), bl(v)); seen(sp); const c = jetColour(sp); if (!c) continue;
          const o = (y * W + x) * 4; px[o] = c[0]; px[o + 1] = c[1]; px[o + 2] = c[2]; px[o + 3] = 255;
        }
      }
      sctx.putImageData(img, 0, 0);
    }
    

    function drawArrows(uName, vName, toKt, spacing, minKt, colour, maxLen) {
      const u = step.fields[uName], v = step.fields[vName]; if (!u || !v) return 0;
      let n = 0; ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      for (let sy = spacing / 2; sy < H; sy += spacing) {
        for (let sx = spacing / 2; sx < W; sx += spacing) {
          const [lon, lat] = unproject(...fromScreen(sx, sy));
          const uu = sample(step, uName, lon, lat), vv = sample(step, vName, lon, lat); if (uu === null || vv === null) continue;
          const kt = Math.hypot(uu, vv) * toKt; if (toKt !== 1) seen(kt); if (!(kt >= minKt) || kt < 0.5) continue;
          

          const d = 0.05 / Math.max(1e-6, Math.hypot(uu, vv));
          const [ax, ay] = toScreen(...project(lon + uu * d / Math.max(0.2, Math.cos(lat * D2R)), lat + vv * d));
          let dx = ax - sx, dy = ay - sy; const m = Math.hypot(dx, dy) || 1; dx /= m; dy /= m;
          const len = Math.min(maxLen, 6 + kt * maxLen / (toKt === 1 ? 180 : 60));
          const x0 = sx - dx * len / 2, y0 = sy - dy * len / 2, x1 = sx + dx * len / 2, y1 = sy + dy * len / 2;
          

          const lw = kt >= 34 * (toKt === 1 ? 2 : 1) ? 2 : 1.4, hs = 5;
          const head = () => { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x1 - dx * hs - dy * hs * 0.6, y1 - dy * hs + dx * hs * 0.6); ctx.lineTo(x1 - dx * hs + dy * hs * 0.6, y1 - dy * hs - dx * hs * 0.6); ctx.closePath(); };
          for (const [ink, w] of [['rgba(20,32,43,.8)', lw + 1.6], [colour(kt), lw]]) {
            ctx.strokeStyle = ink; ctx.fillStyle = ink; ctx.lineWidth = w;
            ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
            head(); ctx.fill(); if (w > lw) ctx.stroke();
          }
          n++;
        }
      }
      ctx.restore(); return n;
    }
    function drawJetMaxima(dark) {
      const jet = step.doc.jet; if (!jet || !jet.maxima) return;
      ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
      for (const mx of jet.maxima) {
        const [sx, sy] = toScreen(...project(mx.lon, mx.lat)); if (sx < 10 || sy < 10 || sx > W - 10 || sy > H - 10) continue;
        ctx.font = '800 12px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'; ctx.lineWidth = 4; ctx.strokeStyle = dark ? 'rgba(15,22,32,.9)' : 'rgba(255,255,255,.95)'; ctx.fillStyle = dark ? '#ffd1e4' : '#6a0f3a';
        const t = `${mx.kt} kt`; ctx.strokeText(t, sx, sy - 9); ctx.fillText(t, sx, sy - 9);
        ctx.beginPath(); ctx.arc(sx, sy + 2, 3, 0, 2 * Math.PI); ctx.fill();
      }
      ctx.restore();
    }

    function path(pts) { ctx.beginPath(); let first = true; for (const [lon, lat] of pts) { const [sx, sy] = toScreen(...project(lon, lat)); if (first) { ctx.moveTo(sx, sy); first = false; } else ctx.lineTo(sx, sy); } }
    function linesFor(name, level) {
      const key = `${step.doc.run}/${step.doc.step_h}/${name}/${level}`; let l = lines.cache.get(key);
      if (!l) { l = contourLines(step, name, level); lines.cache.set(key, l); if (lines.cache.size > 600) lines.cache.delete(lines.cache.keys().next().value); }
      return l;
    }
    

    function labelLines(lns, text, style, boxes, every = 140) {
      ctx.save(); ctx.font = style.font || '600 11px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round'; ctx.lineWidth = 3; ctx.strokeStyle = style.halo || 'rgba(255,255,255,.9)'; ctx.fillStyle = style.ink || '#111';
      for (const ln of lns) {
        const scr = ln.pts.map(([lon, lat]) => toScreen(...project(lon, lat)));
        let acc = 0, next = every / 2;
        for (let k = 1; k < scr.length; k++) {
          const seg = Math.hypot(scr[k][0] - scr[k - 1][0], scr[k][1] - scr[k - 1][1]);
          while (acc + seg >= next) {
            const f = (next - acc) / seg; const x = scr[k - 1][0] + (scr[k][0] - scr[k - 1][0]) * f, y = scr[k - 1][1] + (scr[k][1] - scr[k - 1][1]) * f;
            next += every;
            const w = ctx.measureText(text(ln.level)).width / 2 + 4, bx = [x - w, y - 7, x + w, y + 7];
            if (bx[0] < 2 || bx[1] < 2 || bx[2] > W - 2 || bx[3] > H - 2) continue;   

            if (boxes.some(o => !(bx[2] < o[0] - 4 || bx[0] > o[2] + 4 || bx[3] < o[1] - 3 || bx[1] > o[3] + 3))) continue;
            boxes.push(bx); ctx.strokeText(text(ln.level), x, y); ctx.fillText(text(ln.level), x, y);
          }
          acc += seg;
        }
      }
      ctx.restore();
    }
    function drawLines(lns, stroke, width, dash) { ctx.save(); ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.setLineDash(dash || []); ctx.lineJoin = 'round'; for (const ln of lns) { path(ln.pts); if (ln.closed) ctx.closePath(); ctx.stroke(); } ctx.restore(); }

    function drawBasemap(dark) {
      if (!basemap) return;
      ctx.save(); ctx.lineJoin = 'round';
      if (opts.land && !step) {   

        ctx.fillStyle = dark ? '#1b2633' : '#f3f0e8'; for (const c of basemap.coast) if (c.length > 3) { path(c); ctx.fill(); }
      }
      ctx.strokeStyle = dark ? 'rgba(235,240,245,.85)' : 'rgba(20,32,43,.85)'; ctx.lineWidth = 1.1; for (const c of basemap.coast) { path(c); ctx.stroke(); }
      ctx.strokeStyle = dark ? 'rgba(235,240,245,.45)' : 'rgba(20,32,43,.4)'; ctx.lineWidth = 0.8; ctx.setLineDash([3, 3]); for (const b of basemap.borders) { path(b); ctx.stroke(); }
      ctx.restore();
    }
    function drawGraticule(dark) {
      const d = step ? step.grid : DOM;
      ctx.save(); ctx.strokeStyle = dark ? 'rgba(200,210,220,.25)' : 'rgba(20,32,43,.18)'; ctx.lineWidth = 0.7; ctx.setLineDash([2, 4]);
      ctx.font = '10px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'; ctx.fillStyle = dark ? 'rgba(220,230,240,.8)' : 'rgba(20,32,43,.65)';
      for (let lat = Math.ceil(d.south / 5) * 5; lat <= d.north; lat += 5) {
        const pts = []; for (let lon = d.west; lon <= d.east + 1e-9; lon += 1) pts.push([Math.min(lon, d.east), lat]);
        path(pts); ctx.stroke();
        const [sx, sy] = toScreen(...project(unproject(...fromScreen(6, H / 2))[0], lat)); if (sy > 10 && sy < H - 10) ctx.fillText(`${lat}°N`, 4, sy - 3);
      }
      for (let lon = Math.ceil(d.west / 5) * 5; lon <= d.east; lon += 5) {
        const pts = []; for (let lat = d.south; lat <= d.north + 1e-9; lat += 1) pts.push([lon, Math.min(lat, d.north)]);
        path(pts); ctx.stroke();
        const [sx] = toScreen(...project(lon, unproject(...fromScreen(W / 2, H - 6))[1])); if (sx > 16 && sx < W - 16) ctx.fillText(lon < 0 ? `${-lon}°W` : lon > 0 ? `${lon}°E` : '0°', sx - 10, H - 4);
      }
      

      ctx.setLineDash([]); ctx.strokeStyle = dark ? 'rgba(200,210,220,.5)' : 'rgba(20,32,43,.5)'; ctx.lineWidth = 1;
      const edge = []; for (let lon = d.west; lon <= d.east; lon += 1) edge.push([lon, d.north]); for (let lat = d.north; lat >= d.south; lat -= 1) edge.push([d.east, lat]);
      for (let lon = d.east; lon >= d.west; lon -= 1) edge.push([lon, d.south]); for (let lat = d.south; lat <= d.north; lat += 1) edge.push([d.west, lat]);
      path(edge); ctx.closePath(); ctx.stroke();
      ctx.restore();
    }
    

    

    function placeCentres(boxes) {
      const out = [];
      for (const c of (step && step.centres) || []) {
        const [sx, sy] = toScreen(...project(c.lon, c.lat));
        const bx = [sx - 16, sy - 18, sx + 16, sy + 21];
        if (bx[0] < 2 || bx[1] < 2 || bx[2] > W - 2 || bx[3] > H - 2) continue;
        if (boxes.some(o => !(bx[2] < o[0] || bx[0] > o[2] || bx[3] < o[1] || bx[1] > o[3]))) continue;
        boxes.push(bx); out.push({ c, sx, sy });
      }
      return out;
    }
    function drawCentres(dark, placed) {
      ctx.save(); ctx.textAlign = 'center'; ctx.lineJoin = 'round';
      for (const { c, sx, sy } of placed || []) {
        ctx.font = '800 22px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(255,255,255,.9)';
        ctx.fillStyle = c.kind === 'L' ? '#c62828' : '#1b4ea6'; ctx.strokeText(c.kind, sx, sy); ctx.fillText(c.kind, sx, sy);
        ctx.font = '700 11px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'; ctx.lineWidth = 3; ctx.fillStyle = dark ? '#eef2f6' : '#14202b';
        ctx.strokeText(String(Math.round(c.hpa)), sx, sy + 15); ctx.fillText(String(Math.round(c.hpa)), sx, sy + 15);
      }
      ctx.restore();
    }

    function draw() {
      raf = 0; clamp(); vMin = Infinity; vMax = -Infinity;
      

      canvas.dataset.zoom = (view.k / (view.kFull || view.k)).toFixed(3); canvas.dataset.frame = (opts.frame && opts.frame.name) || '';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      const dark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches && document.documentElement.getAttribute('data-theme') !== 'light';
      

      ctx.fillStyle = opts.land && !step ? (dark ? '#0c1a27' : '#d6e4ee') : (dark ? '#0f1620' : '#f4f6f8'); ctx.fillRect(0, 0, W, H);
      if (!step) {
        drawBasemap(dark); if (opts.graticule !== false) drawGraticule(dark);
        

        if (opts.overlay) { try { opts.overlay({ ctx, toScreen: (lon, lat) => toScreen(...project(lon, lat)), fromScreen: (sx, sy) => unproject(...fromScreen(sx, sy)), W, H, dark, kmPerPx: kmPerPx() }); } catch (e) { console.error(e); } }
        if (opts.onDraw) opts.onDraw({ ready: false }); return;
      }
      const boxes = [];
      const cent = placeCentres(boxes);   

      const kmpx = kmPerPx();
      let arrows = null;
      if (chart === 'sfc850') {
        paintShading(); ctx.drawImage(shade, 0, 0, W, H);
        drawBasemap(dark); drawGraticule(dark);
        

        const f2 = step.doc.fields.t2m_c; const l2 = levelsBetween(f2.min, f2.max, 2);
        for (const lv of l2) { const lns = linesFor('t2m_c', lv); drawLines(lns, lv === 0 ? 'rgba(90,20,120,.95)' : 'rgba(90,20,120,.6)', lv === 0 ? 1.6 : 0.8, [2, 3]); if (kmpx < 9 || lv % 4 === 0) labelLines(lns, v => `${v}°`, { ink: '#5a1478', font: '600 10px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif' }, boxes, 180); }
        

        for (const lv of [0, -5]) { const lns = linesFor('t850_c', lv); drawLines(lns, lv === 0 ? '#1d3f8f' : '#4a2a9c', 2.2); labelLines(lns, v => `${v}°C 850`, { ink: lv === 0 ? '#1d3f8f' : '#4a2a9c' }, boxes, 200); }
        

        const fp = step.doc.fields.mslp_hpa; const iv = kmpx < (opts.isobar2kmpx || 5) ? 2 : 4; const lp = levelsBetween(fp.min, fp.max, iv);
        for (const lv of lp) { const lns = linesFor('mslp_hpa', lv); drawLines(lns, dark ? '#f3f6f9' : '#14202b', lv % 20 === 0 ? 1.8 : 1.1); labelLines(lns, v => String(v), { ink: dark ? '#f3f6f9' : '#14202b', halo: dark ? 'rgba(15,22,32,.85)' : 'rgba(255,255,255,.9)' }, boxes, 150); }
        drawCentres(dark, cent);
      } else if (chart === 'wind10') {
        drawBasemap(dark); drawGraticule(dark);
        const fp = step.doc.fields.mslp_hpa; const iv = kmpx < (opts.isobar2kmpx || 5) ? 2 : 4; const lp = levelsBetween(fp.min, fp.max, iv);
        for (const lv of lp) { const lns = linesFor('mslp_hpa', lv); drawLines(lns, dark ? 'rgba(243,246,249,.75)' : 'rgba(20,32,43,.7)', lv % 20 === 0 ? 1.5 : 0.9); labelLines(lns, v => String(v), { ink: dark ? '#f3f6f9' : '#14202b', halo: dark ? 'rgba(15,22,32,.85)' : 'rgba(255,255,255,.9)', font: '600 10px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif' }, boxes, 170); }
        arrows = step.fields.u10_ms ? drawArrows('u10_ms', 'v10_ms', KT_PER_MS, opts.arrowPx || 30, 0, windColour, 22) : 0;
        drawCentres(dark, cent);
      } else if (chart === 'jet250') {
        paintShading(); ctx.drawImage(shade, 0, 0, W, H);
        drawBasemap(dark); drawGraticule(dark);
        for (const lv of [60, 80, 100, 120, 140, 160, 180]) { const lns = linesFor('jet_kt', lv); drawLines(lns, dark ? 'rgba(230,236,245,.55)' : 'rgba(40,40,90,.45)', lv === 100 ? 1.3 : 0.8); labelLines(lns, v => `${v}`, { ink: dark ? '#e6ecf5' : '#28285a', font: '600 10px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif' }, boxes, 220); }
        arrows = drawArrows('u250_kt', 'v250_kt', 1, opts.arrowPx || 34, 60, () => (dark ? '#f4f6fb' : '#1a1f3a'), 24);
        drawJetMaxima(dark);
      } else {
        drawBasemap(dark); drawGraticule(dark);
        

        const ft = step.doc.fields.thick_dam; const lt = levelsBetween(ft.min, ft.max, 6);
        for (const lv of lt) { const lns = linesFor('thick_dam', lv); drawLines(lns, thickColour(lv), lv === 528 ? 2.6 : 1.2, [7, 4]); labelLines(lns, v => `${v}`, { ink: thickColour(lv) }, boxes, 170); }
        

        const fh = step.doc.fields.gh500_dam; const lh = levelsBetween(fh.min, fh.max, 6);
        for (const lv of lh) { const lns = linesFor('gh500_dam', lv); drawLines(lns, dark ? '#7fb8ff' : '#0b4f9c', 1.4); labelLines(lns, v => `${v}`, { ink: dark ? '#7fb8ff' : '#0b4f9c' }, boxes, 160); }
        

        const fp = step.doc.fields.mslp_hpa; const iv = kmpx < (opts.isobar2kmpx || 5) ? 2 : 4; const lp = levelsBetween(fp.min, fp.max, iv);
        for (const lv of lp) { const lns = linesFor('mslp_hpa', lv); drawLines(lns, dark ? 'rgba(243,246,249,.8)' : 'rgba(20,32,43,.75)', 0.9); labelLines(lns, v => String(v), { ink: dark ? '#f3f6f9' : '#14202b', halo: dark ? 'rgba(15,22,32,.85)' : 'rgba(255,255,255,.9)', font: '600 10px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif' }, boxes, 170); }
        drawCentres(dark, cent);
      }
      canvas.style.touchAction = 'none';
      if (opts.onDraw) opts.onDraw({ ready: true, range: vMin <= vMax ? { min: vMin, max: vMax } : null, chart, kmPerPx: kmpx, isobarStep: kmpx < (opts.isobar2kmpx || 5) ? 2 : 4, k: view.k / (view.k0 || view.k), arrows, wind: !!step.fields.u10_ms });
    }
    const redraw = () => { if (!raf) raf = requestAnimationFrame(draw); };

    

    const ptr = new Map(); let pinch = null;
    const local = e => { const b = canvas.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    function zoomAt(f, sx, sy) { const [X, Y] = fromScreen(sx, sy); const k0 = view.k0 || view.k; const k1 = Math.max(Math.min(k0, view.kFull || k0) * 0.6, Math.min(k0 * 12, view.k * f)); view.k = k1; const [X2, Y2] = fromScreen(sx, sy); view.cx += X - X2; view.cy += Y - Y2; redraw(); }
    canvas.addEventListener('pointerdown', e => { ptr.set(e.pointerId, local(e)); canvas.setPointerCapture(e.pointerId); if (ptr.size === 2) { const [a, b] = [...ptr.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), k: view.k }; } });
    canvas.addEventListener('pointermove', e => {
      if (!ptr.has(e.pointerId)) return; const prev = ptr.get(e.pointerId), cur = local(e); ptr.set(e.pointerId, cur);
      if (ptr.size === 2 && pinch) { const [a, b] = [...ptr.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch.d > 0) zoomAt((pinch.k * d / pinch.d) / view.k, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); e.preventDefault(); }
      else if (ptr.size === 1) { view.cx -= (cur[0] - prev[0]) / view.k; view.cy += (cur[1] - prev[1]) / view.k; redraw(); e.preventDefault(); }
    });
    const up = e => { ptr.delete(e.pointerId); if (ptr.size < 2) pinch = null; };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', e => { e.preventDefault(); const [x, y] = local(e); zoomAt(e.deltaY < 0 ? 1.25 : 0.8, x, y); }, { passive: false });
    canvas.addEventListener('dblclick', e => { const [x, y] = local(e); zoomAt(2, x, y); });
    root.querySelectorAll('[data-czoom]').forEach(b => b.addEventListener('click', () => { const z = b.getAttribute('data-czoom'); if (z === 'reset') { if (opts.frame && opts.onReset) opts.onReset(); else { fitRegion(); redraw(); } } else zoomAt(z === 'in' ? 1.6 : 1 / 1.6, W / 2, H / 2); }));
    const onResize = () => { if (!canvas.isConnected) { window.removeEventListener('resize', onResize); return; } const k = view.k / (W || 1); size(); view.k = k * W; redraw(); };
    window.addEventListener('resize', onResize);
    canvas.style.touchAction = 'none';
    

    function attachWind() {
      if (!step) return;
      const g = step.grid;
      if (step.fields.u250_kt && step.fields.v250_kt && !step.fields.jet_kt) {
        const u = step.fields.u250_kt, v = step.fields.v250_kt, sp = new Float32Array(u.length);
        for (let q = 0; q < u.length; q++) sp[q] = Math.hypot(u[q], v[q]);
        step.fields.jet_kt = sp;
      }
      delete step.fields.u10_ms; delete step.fields.v10_ms;
      if (wind && wind.run === step.doc.run && wind.step === step.doc.step_h && wind.u.length === g.nx * g.ny) { step.fields.u10_ms = wind.u; step.fields.v10_ms = wind.v; }
    }
    size(); draw();
    return {
      view, redraw,
      setStep(doc) { step = doc ? decodeStep(doc) : null; attachWind(); redraw(); return step; },
      

      setWind(w) { wind = w || null; attachWind(); redraw(); },
      setChart(c) { chart = CHARTS[c] ? c : 'sfc850'; redraw(); return chart; },
      setBasemap(b) { basemap = b; redraw(); },
      setRegion(r) { region = r; fitRegion(); redraw(); },
      fit() { fitRegion(); redraw(); },
      valueAt(sx, sy) { if (!step) return null; const [lon, lat] = unproject(...fromScreen(sx, sy)); const out = { lon, lat }; for (const k of Object.keys(step.fields)) out[k] = sample(step, k, lon, lat); return out; },
      kmPerPx,
    };
  }

  window.AIWCharts = { mount, project, unproject, CHARTS, STEP_LABELS, t850Gradient, thickColour, bandColour: v => toHex(bandColour(v)), decodeField, levelsBetween, LCC, LCC_EU,
    JET_STOPS, jetColour: kt => { const c = jetColour(kt); return c ? toHex(c) : null; }, windColour, KT_PER_MS, DOMAIN_EU };
})();
