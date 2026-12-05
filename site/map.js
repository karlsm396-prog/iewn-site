

(() => {
  'use strict';
  const PIC_BASE = (document.querySelector('meta[name="aiw-pic-base"]') || {}).content || '';

  const NS = 'http://www.w3.org/2000/svg';
  let current = null;  

  window.addEventListener('resize', () => { if (current) current(); });
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = v => typeof v === 'number' && Number.isFinite(v);

  

  const merc = (lon, lat) => [(lon + 180) / 360, (1 - Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)) / Math.PI) / 2];
  

  

  

  const L_A = 6378137.0, L_F = 1 / 298.257222101, L_E2 = L_F * (2 - L_F), L_E = Math.sqrt(L_E2);
  const lq = phi => { const s = Math.sin(phi); return (1 - L_E2) * (s / (1 - L_E2 * s * s) - (1 / (2 * L_E)) * Math.log((1 - L_E * s) / (1 + L_E * s))); };
  const L_PHI0 = 52 * Math.PI / 180, L_QP = lq(Math.PI / 2), L_B0 = Math.asin(lq(L_PHI0) / L_QP), L_RQ = L_A * Math.sqrt(L_QP / 2);
  const L_D = L_A * (Math.cos(L_PHI0) / Math.sqrt(1 - L_E2 * Math.sin(L_PHI0) ** 2)) / (L_RQ * Math.cos(L_B0));
  function laea(lon, lat) {
    const phi = lat * Math.PI / 180, lam = (lon - 10) * Math.PI / 180;
    const beta = Math.asin(Math.max(-1, Math.min(1, lq(phi) / L_QP)));
    const b = L_RQ * Math.sqrt(2 / (1 + Math.sin(L_B0) * Math.sin(beta) + Math.cos(L_B0) * Math.cos(beta) * Math.cos(lam)));
    return [4321000 + b * L_D * Math.cos(beta) * Math.sin(lam), 3210000 + (b / L_D) * (Math.cos(L_B0) * Math.sin(beta) - Math.sin(L_B0) * Math.cos(beta) * Math.cos(lam))];
  }
  function invLaea(x, y) {
    const xx = (x - 4321000) / L_D, yy = L_D * (y - 3210000), rho = Math.hypot(xx, yy);
    if (rho < 1e-9) return [10, 52];
    const ce = 2 * Math.asin(Math.min(1, rho / (2 * L_RQ)));
    const beta = Math.asin(Math.cos(ce) * Math.sin(L_B0) + yy * Math.sin(ce) * Math.cos(L_B0) / rho);
    const lam = Math.atan2(xx * Math.sin(ce), rho * Math.cos(L_B0) * Math.cos(ce) - yy * Math.sin(L_B0) * Math.sin(ce));
    const e2 = L_E2, phi = beta + (e2 / 3 + 31 * e2 * e2 / 180 + 517 * e2 ** 3 / 5040) * Math.sin(2 * beta) + (23 * e2 * e2 / 360 + 251 * e2 ** 3 / 3780) * Math.sin(4 * beta) + (761 * e2 ** 3 / 45360) * Math.sin(6 * beta);
    return [10 + lam * 180 / Math.PI, phi * 180 / Math.PI];
  }
  const isLaea = coast => !!(coast && coast.projection && coast.projection.name === 'laea');
  function project(coast, lon, lat) {
    if (isLaea(coast)) { const p = coast.projection, [x, y] = laea(lon, lat); return [(x - p.xmin) * p.scale, (p.ymax - y) * p.scale]; }
    const [x0, y0] = merc(coast.box.west, coast.box.north);
    const [x1] = merc(coast.box.east, coast.box.south);
    const s = coast.width / (x1 - x0);
    const [x, y] = merc(lon, lat);
    return [(x - x0) * s, (y - y0) * s];
  }
  

  function unproject(coast, x, y) {
    if (isLaea(coast)) { const p = coast.projection; return invLaea(p.xmin + x / p.scale, p.ymax - y / p.scale); }
    const [x0, y0] = merc(coast.box.west, coast.box.north);
    const [x1] = merc(coast.box.east, coast.box.south);
    const s = coast.width / (x1 - x0);
    const mx = x / s + x0, my = y / s + y0;
    return [mx * 360 - 180, Math.atan(Math.sinh(Math.PI * (1 - 2 * my))) * 180 / Math.PI];
  }
  

  

  

  

  const MODEL_ISO_STEP = 5;
  function modelIsoLayer(coast, step, field = 't2m_c') {
    if (!step || !step.fields || !step.fields[field] || !step.grid) return null;
    const g = step.grid, f = step.fields[field];
    const bin = atob(f.data), n = bin.length / 2, v0 = new Float32Array(n);
    for (let k = 0; k < n; k++) { let x = bin.charCodeAt(2 * k) | (bin.charCodeAt(2 * k + 1) << 8); if (x & 0x8000) x -= 0x10000; v0[k] = x / f.scale; }
    if (n !== g.nx * g.ny) return null;
    const st = MODEL_ISO_STEP, nx = Math.floor(coast.width / st) + 1, ny = Math.floor(coast.height / st) + 1, values = new Array(nx * ny).fill(null);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const [lon, lat] = unproject(coast, i * st, j * st);
      const fx = (lon - g.west) / g.dlon, fy = (g.north - lat) / g.dlat;
      if (!(fx >= 0 && fy >= 0 && fx <= g.nx - 1 && fy <= g.ny - 1)) continue;
      const a = Math.min(g.nx - 2, Math.floor(fx)), b = Math.min(g.ny - 2, Math.floor(fy)), ax = fx - a, ay = fy - b, k = b * g.nx + a;
      values[j * nx + i] = Math.round((v0[k] * (1 - ax) * (1 - ay) + v0[k + 1] * ax * (1 - ay) + v0[k + g.nx] * (1 - ax) * ay + v0[k + g.nx + 1] * ax * ay) * 10) / 10;
    }
    return { values, grid: { nx, ny, step: st }, valid_at: step.valid_at, run: step.run, step_h: step.step_h, space: 'coast', region: coast.region,
      stations_used: 'model', fit_rms_c: null, fit_max_c: null, kind: 'model', label: 'Isotherms: ECMWF 2 m temperature (model)' };
  }

  

  

  

  

  const MODEL_FLOW_STEP = 6, KT_PER_MS = 1.943844;
  function modelFlowField(coast, doc) {
    if (!doc || !doc.u || !doc.v || !doc.grid) return null;
    const g = doc.grid, step = MODEL_FLOW_STEP;
    const nx = Math.ceil(coast.width / step) + 1, ny = Math.ceil(coast.height / step) + 1, n = nx * ny;
    const spd = new Float32Array(n), ux = new Float32Array(n), uy = new Float32Array(n), has = new Uint8Array(n), okm = new Uint8Array(n).fill(1);
    let lo = Infinity, hi = -Infinity, nodes = 0;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const [lon, lat] = unproject(coast, i * step, j * step);
      const gx = (lon - g.west) / g.dlon, gy = (g.north - lat) / g.dlat, i0 = Math.floor(gx), j0 = Math.floor(gy);
      if (i0 < 0 || j0 < 0 || i0 >= g.nx - 1 || j0 >= g.ny - 1) continue;
      const fx = gx - i0, fy = gy - j0, k = j0 * g.nx + i0;
      const w00 = (1 - fx) * (1 - fy), w10 = fx * (1 - fy), w01 = (1 - fx) * fy, w11 = fx * fy;
      const u = doc.u[k] * w00 + doc.u[k + 1] * w10 + doc.u[k + g.nx] * w01 + doc.u[k + g.nx + 1] * w11;
      const v = doc.v[k] * w00 + doc.v[k + 1] * w10 + doc.v[k + g.nx] * w01 + doc.v[k + g.nx + 1] * w11;
      const m = Math.hypot(u, v), q = j * nx + i;
      spd[q] = m * KT_PER_MS; has[q] = 1; nodes++;
      if (m > 1e-6) { ux[q] = u / m; uy[q] = -v / m; }
      if (spd[q] < lo) lo = spd[q]; if (spd[q] > hi) hi = spd[q];
    }
    return { nx, ny, step, spd, ux, uy, has, okm, model: true, lo, hi, nodes };
  }

  

  

  function pressureText(hpa, layer, tenths) {
    if (!num(hpa)) return '';
    if (layer === 'enthusiast' && tenths) return String(Math.round(hpa * 10) % 1000).padStart(3, '0');
    return String(Math.round(hpa));
  }

  

  

  function barbPath(x, y, dirDeg, kt, r = 4.5, len = 24) {
    if (!num(dirDeg) || !num(kt)) return '';
    const k = Math.round(kt / 5) * 5;
    if (k < 5) return '';
    const a = dirDeg * Math.PI / 180, ux = Math.sin(a), uy = -Math.cos(a);
    const px = -uy, py = ux;                         

    const sx = x + ux * r, sy = y + uy * r, ex = x + ux * (r + len), ey = y + uy * (r + len);
    let d = `M${sx.toFixed(1)},${sy.toFixed(1)}L${ex.toFixed(1)},${ey.toFixed(1)}`;
    let left = k, pos = 0;
    const at = t => [ex - ux * t, ey - uy * t];
    while (left >= 50) { const [ax, ay] = at(pos), [bx, by] = at(pos + 5); d += `M${ax.toFixed(1)},${ay.toFixed(1)}L${(ax + px * 10 + ux * 1).toFixed(1)},${(ay + py * 10 + uy * 1).toFixed(1)}L${bx.toFixed(1)},${by.toFixed(1)}Z`; pos += 7; left -= 50; }
    while (left >= 10) { const [ax, ay] = at(pos); d += `M${ax.toFixed(1)},${ay.toFixed(1)}l${(px * 10 + ux * 3).toFixed(1)},${(py * 10 + uy * 3).toFixed(1)}`; pos += 4; left -= 10; }
    if (left >= 5) { if (pos === 0) pos = 4; const [ax, ay] = at(pos); d += `M${ax.toFixed(1)},${ay.toFixed(1)}l${(px * 5 + ux * 1.5).toFixed(1)},${(py * 5 + uy * 1.5).toFixed(1)}`; }
    return d;
  }

  

  

  

  

  

  

  const PLOT_BOX = { l: 28, r: 30, t: 15, b: 17 };
  const BADGE_BOX = { l: 11, r: 11, t: 7.5, b: 7.5 };
  const WIND_BOX = { l: 22, r: 22, t: 8, b: 8 };
  

  

  

  const FLOW_UNITS_PER_KT_S = 6.0, FLOW_STILL_PX = 26, FLOW_KEEP = 0.93;
  const PLOT_FROM_PX = 900;
  

  const NUDGES = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1], [2, 0], [-2, 0], [0, 2], [0, -2]];
  

  

  function layout(points, w, h, sel, hasTemp, plots = true, pre = [], bbox0 = BADGE_BOX, widthOf = null) {
    const order = points.slice().sort((a, b) => (b.id === sel) - (a.id === sel) || a.rank - b.rank || a.name.localeCompare(b.name));
    const boxes = pre.slice(), placed = new Set(), badges = new Set(), dots = new Set(), hidden = new Set(), shift = new Map();
    const hit = bx => boxes.some(o => !(bx[2] < o[0] || bx[0] > o[2] || bx[3] < o[1] || bx[1] > o[3]));
    const visible = p => !(p.sx < -10 || p.sy < -10 || p.sx > w + 10 || p.sy > h + 10);
    for (const p of order) {
      if (!visible(p) || (!plots && p.id !== sel)) continue;
      const bx = [p.sx - PLOT_BOX.l, p.sy - PLOT_BOX.t, p.sx + PLOT_BOX.r, p.sy + PLOT_BOX.b];
      if (!hit(bx)) { boxes.push(bx); placed.add(p.id); }
    }
    for (const p of order) {
      if (!visible(p) || placed.has(p.id)) continue;
      const lw = widthOf ? widthOf(p.id) : null;
      const bbox = num(lw) ? { l: lw / 2 + 1, r: lw / 2 + 1, t: bbox0.t, b: bbox0.b } : bbox0;
      const bx = [p.sx - bbox.l, p.sy - bbox.t, p.sx + bbox.r, p.sy + bbox.b];
      const hasLabel = !hasTemp || hasTemp(p.id);
      if (hasLabel && !hit(bx)) { boxes.push(bx); badges.add(p.id); continue; }
      if (hasLabel && p.hideOnClash) {
        

        

        

        const dot = [p.sx - 3, p.sy - 3, p.sx + 3, p.sy + 3];
        const w2 = bbox.l + bbox.r, h2 = bbox.t + bbox.b;
        const at = hit(dot) ? null : NUDGES.map(([fx, fy]) => [fx * (w2 * 0.5 + 4), fy * (h2 * 0.5 + 5)])
          .map(([dx, dy]) => ({ dx, dy, bx: [p.sx + dx - bbox.l, p.sy + dy - bbox.t, p.sx + dx + bbox.r, p.sy + dy + bbox.b] }))
          .find(c => !(c.bx[0] < -2 || c.bx[1] < -2 || c.bx[2] > w + 2 || c.bx[3] > h + 2) && !hit(c.bx));
        if (at) { boxes.push(at.bx, dot); badges.add(p.id); shift.set(p.id, [at.dx, at.dy]); continue; }
        if (p.id !== sel) { hidden.add(p.id); continue; }
      }
      dots.add(p.id);
    }
    return { placed, badges, dots, hidden, boxes, shift };
  }

  

  

  

  

  

  

  const SC = (typeof window !== 'undefined' && window.AIWScales) || (typeof require === 'function' ? require('./scales.js') : null);
  if (!SC) throw new Error('web/scales.js must load before map.js');
  const ISO_STEP = 1;
  const COLD_BELOW_C = 4;
  const hex = c => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  const colourAt = v => SC.rgb('t2m', v);
  const toHex = c => '#' + c.map(x => x.toString(16).padStart(2, '0')).join('');
  const bandColour = v => SC.colour('t2m', v);

  

  const WIND_STEP = 5;
  const windRgb = v => SC.rgb('wind10', v);
  const windColour = v => SC.colour('wind10', v);
  const windGradient = (lo, hi) => SC.gradient('wind10', lo, hi);
  

  

  const RAIN_SCALE = { rain: 'rain_1h', rain24: 'rain_24h' };
  const rainColour = (v, period = 'rain') => SC.colour(RAIN_SCALE[period] || 'rain_1h', v);
  const rainGradient = (lo, hi, period = 'rain') => SC.gradient(RAIN_SCALE[period] || 'rain_1h', lo, hi);
  

  

  

  const RAIN24_MIN_H = 18;
  const VALUES = {
    temp: { field: 't_c', ok: s => num(s.t_c), text: s => fmt1(s.t_c), colour: s => bandColour(s.t_c) },
    rain: { field: 'rain_mm', ok: s => num(s.rain_mm), text: s => fmt1(s.rain_mm), colour: s => rainColour(s.rain_mm) },
    rain24: { field: 'rain_24h_mm', ok: s => num(s.rain_24h_mm) && (s.rain_24h_complete || (num(s.rain_24h_hours) && s.rain_24h_hours >= RAIN24_MIN_H)),
      text: s => fmt1(s.rain_24h_mm) + (s.rain_24h_complete ? '' : '+'), colour: s => rainColour(s.rain_24h_mm, 'rain24') },
    

    

    

    

    gust: { field: 'gust_kt', ok: s => !GB_NATIONS.has(s.nation) && (num(s.gust_kt) || num(s.gust_under_kt) || num(s.wind_max1_kt)),
      text: s => num(s.gust_kt) ? String(Math.round(s.gust_kt)) + (s.gust_flag === 'ceiling' ? '+' : '') : num(s.gust_under_kt) ? '<' + s.gust_under_kt : String(Math.round(s.wind_max1_kt)),
      colour: s => num(s.gust_kt) ? windColour(s.gust_kt) : num(s.gust_under_kt) ? windColour(0) : windColour(s.wind_max1_kt),
      cls: s => num(s.gust_kt) ? '' : num(s.gust_under_kt) ? ' under' : ' max1' },
    

    

    since: { field: 'rain_since_warning_mm', ok: s => num(s.rain_since_warning_mm),
      text: s => fmt1(s.rain_since_warning_mm) + (s.rain_since_warning_complete ? '' : '+'), colour: s => rainColour(s.rain_since_warning_mm, 'rain24') },
    

    pressure: { field: 'msl_hpa', ok: s => num(s.msl_hpa), text: s => String(Math.round(s.msl_hpa)), colour: s => pressureColour(s.msl_hpa) },
    

    

    wind: { field: 'wind_kt', ok: s => num(s.wind_kt), text: s => String(Math.round(s.wind_kt)), colour: s => windColour(s.wind_kt), dir: s => (num(s.wind_kt) && s.wind_kt >= 0.5 ? s.wind_dir_deg : null) },
    qnh: { field: 'qnh_hpa', ok: s => num(s.qnh_hpa), text: s => String(Math.round(s.qnh_hpa)), colour: s => pressureColour(s.qnh_hpa) },
    

    

    river: { field: 'river_txt', ok: s => typeof s.river_txt === 'string' && s.river_txt !== '', text: s => s.river_txt, colour: s => s.river_col || '#9aa3ab', cls: s => s.river_cls ? ' ' + s.river_cls : '' },
  };
  const GB_NATIONS = new Set(['england', 'scotland', 'wales']);
  const pressureColour = p => (num(p) ? SC.colour('pressure', p) : '#999');
  const pressureGradient = (lo, hi) => SC.gradient('pressure', lo, hi);
  const valueOf = v => VALUES[v] ? v : 'temp';
  

  

  

  function inkOn(hexc) {
    const [r, g, b] = hex(hexc).map(x => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; });
    const L = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    return (L + 0.05) / 0.05 >= 1.05 / (L + 0.05) ? '#000000' : '#ffffff';
  }
  

  const keyGradient = (lo, hi) => SC.gradient('t2m', lo, hi);

  

  function smooth(pts, closed) {
    let p = pts;
    for (let it = 0; it < 2; it++) {
      if (p.length < 3) break;
      const q = closed ? [] : [p[0]], n = p.length;
      for (let k = 0; k < (closed ? n - 1 : n - 1); k++) {
        const a = p[k], b = p[k + 1];
        q.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
      }
      if (closed) q.push(q[0]); else q.push(p[n - 1]);
      p = q;
    }
    return p;
  }

  

  

  function contours(v, nx, ny, level, ok) {
    const segs = [];
    const at = (i, j) => v[j * nx + i];
    for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1);
      if (a == null || b == null || c == null || d == null) continue;
      if (ok && !(ok(i, j) && ok(i + 1, j) && ok(i + 1, j + 1) && ok(i, j + 1))) continue;
      const code = (a >= level ? 8 : 0) | (b >= level ? 4 : 0) | (c >= level ? 2 : 0) | (d >= level ? 1 : 0);
      if (code === 0 || code === 15) continue;
      const T = () => [i + (level - a) / (b - a), j], R = () => [i + 1, j + (level - b) / (c - b)];
      const B = () => [i + (level - d) / (c - d), j + 1], L = () => [i, j + (level - a) / (d - a)];
      const add = (p, q) => segs.push([p[0], p[1], q[0], q[1]]);
      const centre = (a + b + c + d) / 4 >= level;
      switch (code) {
        case 1: case 14: add(L(), B()); break;
        case 2: case 13: add(B(), R()); break;
        case 3: case 12: add(L(), R()); break;
        case 4: case 11: add(T(), R()); break;
        case 6: case 9: add(T(), B()); break;
        case 7: case 8: add(L(), T()); break;
        case 5: if (centre) { add(L(), T()); add(B(), R()); } else { add(L(), B()); add(T(), R()); } break;
        case 10: if (centre) { add(T(), R()); add(L(), B()); } else { add(L(), T()); add(B(), R()); } break;
      }
    }
    return segs;
  }

  

  function joinSegments(segs) {
    const key = (x, y) => x.toFixed(5) + ',' + y.toFixed(5);
    const ends = new Map();
    segs.forEach((s, k) => { for (const e of [key(s[0], s[1]), key(s[2], s[3])]) { if (!ends.has(e)) ends.set(e, []); ends.get(e).push(k); } });
    const used = new Uint8Array(segs.length), out = [];
    const next = (pt, from) => { const l = ends.get(key(pt[0], pt[1])) || []; return l.find(k => k !== from && !used[k]); };
    for (let k0 = 0; k0 < segs.length; k0++) {
      if (used[k0]) continue;
      used[k0] = 1;
      const s0 = segs[k0];
      let line = [[s0[0], s0[1]], [s0[2], s0[3]]];
      for (const dir of [1, 0]) {          

        let cur = k0;
        for (;;) {
          const tip = dir ? line[line.length - 1] : line[0];
          const k = next(tip, cur); if (k === undefined) break;
          used[k] = 1; cur = k;
          const s = segs[k], p = [s[0], s[1]], q = [s[2], s[3]];
          const far = key(p[0], p[1]) === key(tip[0], tip[1]) ? q : p;
          if (dir) line.push(far); else line.unshift(far);
        }
      }
      const f = line[0], l = line[line.length - 1];
      out.push({ pts: line, closed: line.length > 3 && key(f[0], f[1]) === key(l[0], l[1]) });
    }
    return out;
  }

  

  

  

  function labelSpots(lines, level, minLen, every) {
    const out = [];
    for (const ln of lines) {
      let len = 0;
      for (let k = 1; k < ln.pts.length; k++) len += Math.hypot(ln.pts[k][0] - ln.pts[k - 1][0], ln.pts[k][1] - ln.pts[k - 1][1]);
      if (len < minLen) continue;
      if (ln.closed) { const top = ln.pts.reduce((m, p) => (p[1] < m[1] ? p : m)); out.push({ level, x: top[0], y: top[1], kind: 'end' }); }
      else { out.push({ level, x: ln.pts[0][0], y: ln.pts[0][1], kind: 'end' }); out.push({ level, x: ln.pts[ln.pts.length - 1][0], y: ln.pts[ln.pts.length - 1][1], kind: 'end' }); }
      if (every && len > 2 * every) {
        let acc = 0, next = every;
        for (let k = 1; k < ln.pts.length; k++) {
          const seg = Math.hypot(ln.pts[k][0] - ln.pts[k - 1][0], ln.pts[k][1] - ln.pts[k - 1][1]);
          while (acc + seg >= next && next <= len - every / 2) {
            const f = (next - acc) / seg;
            out.push({ level, x: ln.pts[k - 1][0] + (ln.pts[k][0] - ln.pts[k - 1][0]) * f, y: ln.pts[k - 1][1] + (ln.pts[k][1] - ln.pts[k - 1][1]) * f, kind: 'mid' });
            next += every;
          }
          acc += seg;
        }
      }
    }
    return out;
  }

  function el(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) if (attrs[k] !== undefined && attrs[k] !== null) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  const fmt1 = v => (Math.round(v * 10) / 10).toFixed(1).replace(/\.0$/, '');

  function plot(g, p, st, layer) {
    const x = p.sx, y = p.sy;
    const cls = 'stn' + (st.stale ? ' stale' : '') + (st.source === 'camp' ? ' camp' : '') + (st.source === 'marine_institute' ? ' buoy' : '') + (st.source === 'mi_coastal' ? ' coastal' : '');
    const s = el('g', { class: cls, 'data-id': st.id }, g);
    

    const calm = num(st.wind_kt) && Math.round(st.wind_kt / 5) * 5 < 5;
    const b = barbPath(x, y, st.wind_dir_deg, st.wind_kt);
    if (b) el('path', { d: b, class: 'barb' }, s);
    if (st.source === 'marine_institute' || st.source === 'mi_coastal') el('rect', { x: x - 4, y: y - 4, width: 8, height: 8, class: 'dot' }, s);
    else el('circle', { cx: x, cy: y, r: 4.5, class: 'dot' }, s);
    if (calm) el('circle', { cx: x, cy: y, r: 7.5, class: 'calm' }, s);
    const t = (txt, tx, ty, anchor, c) => { if (txt === '') return; const e = el('text', { x: tx, y: ty, 'text-anchor': anchor, class: c }, s); e.textContent = txt; };
    t(num(st.t_c) ? fmt1(st.t_c) : '', x - 7, y - 3, 'end', 't');
    t(num(st.td_c) ? fmt1(st.td_c) : '', x - 7, y + 12, 'end', 'td');
    

    t(st.source === 'metar' ? pressureText(st.qnh_hpa, layer, false) : pressureText(st.msl_hpa, layer, st.source !== 'met_eireann'), x + 7, y - 3, 'start', 'p');
    t(num(st.rain_mm) && st.rain_mm > 0 ? fmt1(st.rain_mm) : '', x + 7, y + 12, 'start', 'rr');
    el('circle', { cx: x, cy: y, r: 12, class: 'hit' }, s);
  }

  

  const HAZARD_COLOUR = { river: '#2a6ef0', surface_water: '#1aa9a0', flash_flood: '#143d99', tidal: '#0b3d91', coastal: '#1b5fb4',
    wave_overtopping: '#3b7dd8', compound: '#8a2be2', coastal_erosion: '#9a6b2f', wildfire: '#e0471a', snow_ice: '#6fb3e0',
    falling_trees: '#2e7d32', wind: '#7b4fb5' };
  const hazardColour = h => HAZARD_COLOUR[h] || '#555';
  

  function areaOf(counties, area, nations, areas) {
    if (!area) return null;
    

    

    if (area.kind === 'area') {
      if (!areas || !areas.nations) return null;
      for (const [nk, n] of Object.entries(areas.nations)) {
        const a = n.areas && n.areas[area.slug];
        if (a) return { kind: 'area', slug: area.slug, name: a.name, parent: n.name, level: a.areas ? 'a region' : n.level.replace(/s$/, '').toLowerCase(), bbox: a.bbox, counties: [], paths: a.paths, space: 'coast' };
        if (nk === 'england') for (const r of Object.values(n.areas || {})) { const c = r.areas && r.areas[area.slug]; if (c) return { kind: 'area', slug: area.slug, name: c.name, parent: r.name, level: 'a county or unitary authority', bbox: c.bbox, counties: [], paths: c.paths, space: 'coast' }; }
      }
      return null;
    }
    

    if (area.kind === 'nation') { const n = nations && nations.nations && nations.nations[area.slug]; return n ? { kind: 'nation', slug: area.slug, name: n.name, bbox: n.bbox, counties: [], paths: n.paths, space: 'coast' } : null; }
    if (area.kind === 'island') { const i = nations && nations.island; return i ? { kind: 'island', slug: 'ireland', name: i.name, bbox: i.bbox, counties: [], paths: [], space: 'coast' } : null; }
    if (!counties) return null;
    

    if (area.kind === 'country') { const c = counties.counties[area.slug]; return c ? { kind: 'country', slug: area.slug, name: c.name, region: c.region, bbox: c.bbox, counties: [area.slug], paths: c.paths, space: 'coast', micro: !!c.micro } : null; }
    if (area.kind === 'eu_region') { const r = counties.provinces[area.slug]; return r ? { kind: 'eu_region', slug: area.slug, name: r.name, bbox: r.bbox, counties: r.counties, complete: true, paths: r.counties.flatMap(sl => (counties.counties[sl] || { paths: [] }).paths), space: 'coast' } : null; }
    if (area.kind === 'county') { const c = counties.counties[area.slug]; return c ? { kind: 'county', slug: area.slug, name: c.name, bbox: c.bbox, counties: [area.slug], paths: c.paths, reason: c.reason || null } : null; }
    const p = counties.provinces[area.slug]; if (!p) return null;
    return { kind: 'province', slug: area.slug, name: p.name, bbox: p.bbox, counties: p.counties, complete: p.complete,
      paths: p.counties.flatMap(sl => counties.counties[sl].paths) };
  }

  function mount(root, data, coast, opts) {
    opts = opts || {};
    const svg = root.querySelector('svg.mesomap');
    let st, pts;
    const setStations = d => {
      st = new Map(d.stations.map(s => [s.id, s]));
      pts = d.stations.map(s => { const [px, py] = project(coast, s.lon, s.lat); return { id: s.id, rank: s.rank, name: s.name, hideOnClash: !!s.hideOnClash, px, py }; });
    };
    setStations(data);
    const view = opts.view || { k: 1, tx: 0, ty: 0 };
    let W = 0, H = 0, s0 = 1, raf = 0;
    let lastHidden = [];   

    

    

    

    const sub = (() => {
      if (!opts.subBox) return { x: 0, y: 0, w: coast.width, h: coast.height, s: 1, on: false };
      const [x0, y0] = project(coast, opts.subBox.west, opts.subBox.north), [x1, y1] = project(coast, opts.subBox.east, opts.subBox.south);
      return { x: x0, y: y0, w: x1 - x0, h: y1 - y0, s: (x1 - x0) / 1000, on: true };
    })();
    const subT = sub.on ? `translate(${sub.x.toFixed(3)},${sub.y.toFixed(3)}) scale(${sub.s.toFixed(6)})` : null;
    const toCoast = (x, y) => (sub.on ? [sub.x + x * sub.s, sub.y + y * sub.s] : [x, y]);
    const MAX_K = 16;   

    

    

    const land = el('g', { class: 'land' }, svg);
    const clipId = 'aiw-land-' + Math.random().toString(36).slice(2, 8);
    const clip = el('clipPath', { id: clipId }, el('defs', {}, svg));
    

    

    

    

    const satImg = el('image', { x: 0, y: 0, width: coast.width, height: coast.height, preserveAspectRatio: 'none', class: 'sat', visibility: 'hidden' }, land);
    for (const d of coast.land) { el('path', { d, class: 'shore' }, land); el('path', { d }, clip); }
    const isoImg = el('image', { x: sub.x, y: sub.y, width: sub.w, height: sub.h, preserveAspectRatio: 'none', 'clip-path': `url(#${clipId})`, class: 'iso', visibility: 'hidden' }, land);
    if (opts.relief) {
      const rel = el('image', { href: opts.relief, x: sub.x, y: sub.y, width: sub.w, height: sub.h, preserveAspectRatio: 'none', 'clip-path': `url(#${clipId})`, class: 'relief' }, land);
      rel.addEventListener('error', () => rel.remove());
    }
    for (const d of coast.lakes) el('path', { d, class: 'lake' }, land);
    const outline = el('g', { class: 'outline' }, land);
    for (const d of coast.land) el('path', { d }, outline);
    

    

    const cty = el('g', subT ? { class: 'counties', transform: subT } : { class: 'counties' }, land);
    const counties = opts.counties || null;
    if (counties) for (const [slug, c] of Object.entries(counties.counties)) for (const d of c.paths) el('path', { d, class: 'cty', 'data-county': slug }, cty);
    if (opts.tapAll) cty.classList.add('tapall');   

    

    const nat = el('g', { class: 'nations' }, land);
    const nations = opts.nations || null;
    if (nations && nations.nations) for (const [slug, n] of Object.entries(nations.nations)) for (const d of n.paths) el('path', { d, class: 'nat', 'data-nation': slug }, nat);
    

    

    const wpoly = el('g', { class: 'wpolys', visibility: 'hidden' }, land);
    const WP_FILL = { yellow: 'rgba(255,214,0,.38)', amber: 'rgba(255,140,0,.42)', orange: 'rgba(255,140,0,.42)', red: 'rgba(200,0,0,.45)' };
    function setWarnPolys(list) {
      wpoly.textContent = '';
      for (const w of list || []) {
        const d = 'M' + w.pts.map(([la, lo]) => { const [x, y] = project(coast, lo, la); return `${x.toFixed(1)},${y.toFixed(1)}`; }).join('L') + 'Z';
        el('path', { d, class: 'wp lv-' + w.level + (w.started ? '' : ' later'), style: `fill:${WP_FILL[w.level] || 'rgba(120,120,130,.3)'}` }, wpoly);
      }
    }
    setWarnPolys(opts.warnPolys);
    

    

    const rlines = el('g', { class: 'rlines', visibility: 'hidden' }, land);
    function setRiverLines(list) {
      rlines.textContent = '';
      for (const r of list || []) for (const ln of r.lines || []) {
        if (!ln || ln.length < 2) continue;
        const d = 'M' + ln.map(([lo, la]) => { const [x, y] = project(coast, lo, la); return `${x.toFixed(1)},${y.toFixed(1)}`; }).join('L');
        el('path', { d, class: 'rl lv-' + r.level }, rlines);
      }
    }
    setRiverLines(opts.riverLines);
    const showRiverLines = () => rlines.setAttribute('visibility', rlines.childElementCount && valueOf(opts.value) === 'river' && (opts.mode === 'stations' || opts.mode === 'radar' || opts.mode === 'sat') ? 'visible' : 'hidden');
    showRiverLines();
    const showWarnPolys = () => wpoly.setAttribute('visibility', wpoly.childElementCount && valueOf(opts.value) === 'since' && (opts.mode === 'stations' || opts.mode === 'radar' || opts.mode === 'sat') ? 'visible' : 'hidden');
    

    

    

    

    const LEVEL_FILL = { yellow: 'rgba(217,164,0,.75)', orange: 'rgba(224,112,0,.8)', red: 'rgba(198,40,40,.8)' };
    for (const [lv, fill] of Object.entries(LEVEL_FILL)) {
      const hatch = el('pattern', { id: `${clipId}-hatch-${lv}`, width: 6, height: 6, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, svg.querySelector('defs'));
      el('rect', { width: 3, height: 6, fill }, hatch);
    }
    let levels = {};
    function setLevels(lv) {
      levels = lv || {};
      for (const pth of cty.querySelectorAll('path.cty')) {
        const slug = pth.getAttribute('data-county'), v = levels[slug];
        pth.classList.remove('lv-yellow', 'lv-orange', 'lv-red', 'lv-later', 'lv-on'); pth.style.fill = '';
        if (!v || !['yellow', 'orange', 'red'].includes(v.level)) { pth.removeAttribute('data-level'); continue; }
        pth.classList.add('lv-' + v.level, 'lv-on');
        if (v.later) { pth.classList.add('lv-later'); pth.style.fill = `url(#${clipId}-hatch-${v.level})`; }
        pth.setAttribute('data-level', v.level);
      }
    }
    const fog = el('path', { class: 'areafog', 'fill-rule': 'evenodd', visibility: 'hidden' }, land);
    const areaG = el('g', { class: 'area' }, land);
    let area = null;
    function showArea() {
      areaG.textContent = '';
      if (!area || !area.paths.length) { fog.setAttribute('visibility', 'hidden'); svg.classList.remove('area-on'); return; }
      

      const inSub = area.space !== 'coast' && sub.on;
      if (inSub) { areaG.setAttribute('transform', subT); fog.setAttribute('transform', subT); } else { areaG.removeAttribute('transform'); fog.removeAttribute('transform'); }
      

      

      

      for (const d of area.paths) el('path', { d, class: 'case' }, areaG);
      for (const d of area.paths) el('path', { d }, areaG);
      fog.setAttribute('d', ''); fog.setAttribute('visibility', 'hidden'); svg.classList.add('area-on');
    }
    const isoLines = el('g', { class: 'isolines', 'clip-path': `url(#${clipId})` }, land);
    const radarImg = el('image', { x: 0, y: 0, width: coast.width, height: coast.height, preserveAspectRatio: 'none', class: 'radar', visibility: 'hidden' }, land);
    const plots = el('g', { class: 'plots' }, svg);
    

    let hots = [];
    const setHotspots = list => { hots = (list || []).filter(h => h.position && num(h.position.lat) && num(h.position.lon)).map(h => { const [px, py] = project(coast, h.position.lon, h.position.lat); return { id: h.id, county: h.county, hazard: h.hazard, name: h.name, alert: h.alert || null, px, py }; }); };
    setHotspots(opts.hotspots);
    

    

    const pics = { radar: opts.radar || null, sat: opts.satellite || null, idx: { radar: -1, sat: -1 }, stream: opts.satStream || 'ir', warmed: new Set() };
    function picFrames(mode) {
      if (mode === 'radar') return (pics.radar && pics.radar.frames) || [];
      if (mode === 'sat') { const st = pics.sat && pics.sat.streams && pics.sat.streams[pics.stream]; return (st && st.frames) || []; }
      return [];
    }
    

    const shownKind = f => f.shown || (f.product === 'vis' ? 'visible' : f.product === 'fog' ? 'fog' : 'infrared');
    function picHref(mode, f) { return `${PIC_BASE}${f.file}?v=${f.stamp}${mode === 'sat' ? '-' + (f.product || '') : ''}`; }
    function showPictures(mode) {
      const onSat = mode === 'sat', onRadar = mode === 'radar';
      svg.classList.toggle('sat-on', onSat);
      const fs = picFrames(mode), n = fs.length;
      if (n && (pics.idx[mode] < 0 || pics.idx[mode] >= n)) pics.idx[mode] = n - 1;
      const f = n ? fs[pics.idx[mode]] : null;
      satImg.setAttribute('visibility', onSat && f ? 'visible' : 'hidden');
      radarImg.setAttribute('visibility', onRadar && f ? 'visible' : 'hidden');
      if (f) (onSat ? satImg : radarImg).setAttribute('href', picHref(mode, f));
      

      const rr = pics.radar && pics.radar.rect;
      if (rr && rr.length === 4) { radarImg.setAttribute('x', rr[0]); radarImg.setAttribute('y', rr[1]); radarImg.setAttribute('width', rr[2]); radarImg.setAttribute('height', rr[3]); }
      else { radarImg.setAttribute('x', 0); radarImg.setAttribute('y', 0); radarImg.setAttribute('width', coast.width); radarImg.setAttribute('height', coast.height); }
      pics.shown = f && onSat ? { kind: shownKind(f), valid_at: f.valid_at, product: f.product || null } : null;
      

      if (f && !pics.warmed.has(mode + ':' + f.stamp + pics.stream)) {
        pics.warmed.add(mode + ':' + f.stamp + pics.stream);
        for (const g of fs) { const im = new Image(); im.src = picHref(mode, g); }
      }
      return f || null;
    }
    

    

    

    

    

    const flowCv = document.createElement('canvas'); flowCv.className = 'flow'; flowCv.setAttribute('aria-hidden', 'true');
    svg.insertAdjacentElement('afterend', flowCv);
    const flow = { parts: [], raf: 0, on: false, boxes: [], f: null, t: 0, dpr: 1 };
    const stillMotion = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    

    function flowAt(f, x, y) {
      const gx = x / f.step, gy = y / f.step, i = Math.floor(gx), j = Math.floor(gy);
      if (i < 0 || j < 0 || i >= f.nx - 1 || j >= f.ny - 1) return null;
      const k = j * f.nx + i, ks = [k, k + 1, k + f.nx, k + f.nx + 1];
      for (const q of ks) if (!f.has[q] || f.okm[q] !== 1) return null;
      const fx = gx - i, fy = gy - j, w = [(1 - fx) * (1 - fy), fx * (1 - fy), (1 - fx) * fy, fx * fy];
      let sp = 0, ux = 0, uy = 0;
      for (let q = 0; q < 4; q++) { sp += f.spd[ks[q]] * w[q]; ux += f.ux[ks[q]] * w[q]; uy += f.uy[ks[q]] * w[q]; }
      const m = Math.hypot(ux, uy); if (m < 1e-6) return null;
      return { sp, ux: ux / m, uy: uy / m };
    }
    function flowSpawn(f, p) {
      for (let tries = 0; tries < 12; tries++) {
        const x = Math.random() * coast.width, y = Math.random() * coast.height;
        if (flowAt(f, x, y)) { p.x = x; p.y = y; p.age = 0; p.life = 40 + Math.random() * 80; return true; }
      }
      p.age = p.life = 0; return false;
    }
    

    

    const flowInk = sp => inkOn(windColour(sp)) === '#ffffff' ? 'rgba(255,255,255,.85)' : 'rgba(20,32,43,.7)';
    

    

    let plotInk = 'rgba(16,32,46,.78)';
    const readPlotInk = () => { try { const c = getComputedStyle(root).getPropertyValue('--plot-ink').trim(); if (/^#[0-9a-f]{6}$/i.test(c)) plotInk = `rgba(${parseInt(c.slice(1, 3), 16)},${parseInt(c.slice(3, 5), 16)},${parseInt(c.slice(5, 7), 16)},.78)`; } catch (e) {   } };
    function modelInk(x, y) {
      const a = layers.wind && layers.wind.flow;
      const s = a && isoImg.getAttribute('visibility') === 'visible' ? flowAt(a, x, y) : null;
      return s ? flowInk(s.sp) : plotInk;
    }
    const model = { on: false, doc: null, field: null };
    function flowClear() { const c = flowCv.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, flowCv.width, flowCv.height); }
    function flowBoxes(c) {
      const d = flow.dpr;
      for (const b of flow.boxes) c.clearRect((b[0] - 2) * d, (b[1] - 2) * d, (b[2] - b[0] + 4) * d, (b[3] - b[1] + 4) * d);
    }
    function flowFrame(ts) {
      flow.raf = 0;
      if (!flow.on || !flow.f || !svg.isConnected) return;
      const f = flow.f, c = flowCv.getContext('2d'), d = flow.dpr, sc = s0 * view.k;
      const dt = Math.min(0.05, flow.t ? (ts - flow.t) / 1000 : 0.016); flow.t = ts;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.globalCompositeOperation = 'destination-in'; c.fillStyle = `rgba(0,0,0,${Math.pow(FLOW_KEEP, dt * 60).toFixed(3)})`; c.fillRect(0, 0, flowCv.width, flowCv.height);
      c.globalCompositeOperation = 'source-over'; c.lineCap = 'round';
      for (const p of flow.parts) {
        if (p.age >= p.life && !flowSpawn(f, p)) continue;
        const s = flowAt(f, p.x, p.y);
        if (!s) { p.age = p.life; continue; }
        const dist = s.sp * FLOW_UNITS_PER_KT_S * dt;   

        const x1 = p.x + s.ux * dist, y1 = p.y + s.uy * dist;
        c.strokeStyle = f.model ? modelInk(p.x, p.y) : flowInk(s.sp); c.lineWidth = (f.model ? 0.8 + Math.min(1.4, s.sp / 30) : 1.1 + Math.min(2, s.sp / 25)) * d;
        c.beginPath(); c.moveTo((p.x * sc + view.tx) * d, (p.y * sc + view.ty) * d); c.lineTo((x1 * sc + view.tx) * d, (y1 * sc + view.ty) * d); c.stroke();
        p.x = x1; p.y = y1; p.age++;
      }
      flowBoxes(c);
      flow.raf = requestAnimationFrame(flowFrame);
    }
    

    function flowStill() {
      flowClear();
      const f = flow.f; if (!f) return;
      const c = flowCv.getContext('2d'), d = flow.dpr, sc = s0 * view.k;
      c.setTransform(d, 0, 0, d, 0, 0); c.lineCap = 'round';
      const hitBox = (x, y) => flow.boxes.some(b => x >= b[0] - 4 && x <= b[2] + 4 && y >= b[1] - 4 && y <= b[3] + 4);
      for (let y = FLOW_STILL_PX / 2; y < H; y += FLOW_STILL_PX) for (let x = FLOW_STILL_PX / 2; x < W; x += FLOW_STILL_PX) {
        const s = flowAt(f, (x - view.tx) / sc, (y - view.ty) / sc);
        if (!s || hitBox(x, y)) continue;
        const L = 5 + Math.min(14, s.sp * 0.45), ex = x + s.ux * L, ey = y + s.uy * L;
        c.strokeStyle = f.model ? modelInk((x - view.tx) / sc, (y - view.ty) / sc) : flowInk(s.sp); c.lineWidth = 1.2 + Math.min(1.6, s.sp / 25);
        c.beginPath(); c.moveTo(x - s.ux * L * 0.4, y - s.uy * L * 0.4); c.lineTo(ex, ey); c.stroke();
        c.beginPath(); c.moveTo(ex - s.ux * 4 - s.uy * 3, ey - s.uy * 4 + s.ux * 3); c.lineTo(ex, ey); c.lineTo(ex - s.ux * 4 + s.uy * 3, ey - s.uy * 4 - s.ux * 3); c.stroke();
      }
    }
    function flowSet(on, f) {
      flow.f = f || null; flow.on = !!(on && flow.f);
      flowCv.style.display = flow.on ? '' : 'none';
      if (!flow.on) { if (flow.raf) cancelAnimationFrame(flow.raf); flow.raf = 0; flow.parts = []; flowClear(); return; }
      if (stillMotion()) { flowStill(); return; }
      const n = Math.min(2000, Math.max(200, Math.round(W * H / 260)));
      if (flow.parts.length !== n) { flow.parts = []; for (let q = 0; q < n; q++) { const p = {}; flowSpawn(flow.f, p); p.age = Math.random() * p.life; flow.parts.push(p); } }
      flowClear(); flow.t = 0;
      if (!flow.raf && document.visibilityState !== 'hidden') flow.raf = requestAnimationFrame(flowFrame);
    }
    document.addEventListener('visibilitychange', () => {
      if (!flow.on || stillMotion()) return;
      if (document.visibilityState === 'hidden') { if (flow.raf) cancelAnimationFrame(flow.raf); flow.raf = 0; }
      else if (!flow.raf && svg.isConnected) { flow.t = 0; flow.raf = requestAnimationFrame(flowFrame); }
    });

    

    const layerData = { iso: opts.iso || null, wind: opts.wind || null };
    const layers = { iso: null, wind: null };
    const sig = a => (a && a.values ? `${a.valid_at}|${a.stations_used}|${a.fit_rms_c}|${a.fit_max_c}` : '');
    let landMask = null;
    function maskFor(nx, ny, step) {
      if (landMask && landMask.nx === nx && landMask.ny === ny) return landMask.ok;
      

      const cv = document.createElement('canvas'); cv.width = nx; cv.height = ny;
      const cx = cv.getContext('2d');
      cx.setTransform(1 / step, 0, 0, 1 / step, 0.5, 0.5);
      for (const d of coast.land) cx.fill(new Path2D(d));
      const px = cx.getImageData(0, 0, nx, ny).data;
      const ok0 = new Uint8Array(nx * ny);
      for (let k = 0; k < nx * ny; k++) ok0[k] = px[k * 4 + 3] > 0 ? 1 : 0;
      const okm = new Uint8Array(nx * ny);
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        let on = 0;
        for (let dj = -1; dj <= 1 && !on; dj++) for (let di = -1; di <= 1 && !on; di++) {
          const ii = i + di, jj = j + dj;
          if (ii >= 0 && jj >= 0 && ii < nx && jj < ny && ok0[jj * nx + ii]) on = 1;
        }
        okm[j * nx + i] = on;
      }
      landMask = { nx, ny, ok: okm };
      return okm;
    }
    function buildLayer(kind) {
      const a = layerData[kind];
      if (!a || !a.values || !a.grid) return null;
      const { nx, ny, step } = a.grid, v = a.values;
      const okm = maskFor(nx, ny, step);
      const ok = (i, j) => okm[j * nx + i] === 1;
      const rgb = kind === 'wind' ? windRgb : colourAt, lineStep = kind === 'wind' ? WIND_STEP : ISO_STEP;
      

      const IW = Math.round(coast.width / 2), IH = Math.round(coast.height / 2);
      const img = document.createElement('canvas'); img.width = IW; img.height = IH;
      const ic = img.getContext('2d'), id = ic.createImageData(IW, IH), o = id.data;
      for (let y = 0; y < IH; y++) {
        const gy = ((y + 0.5) * coast.height / IH) / step, j = Math.min(ny - 2, Math.floor(gy)), fy = gy - j;
        for (let x = 0; x < IW; x++) {
          const gx = ((x + 0.5) * coast.width / IW) / step, i = Math.min(nx - 2, Math.floor(gx)), fx = gx - i;
          const a0 = v[j * nx + i], a1 = v[j * nx + i + 1], a2 = v[(j + 1) * nx + i], a3 = v[(j + 1) * nx + i + 1];
          if (a0 == null || a1 == null || a2 == null || a3 == null) continue;
          const c = rgb((a0 * (1 - fx) + a1 * fx) * (1 - fy) + (a2 * (1 - fx) + a3 * fx) * fy);
          const k = (y * IW + x) * 4; o[k] = c[0]; o[k + 1] = c[1]; o[k + 2] = c[2]; o[k + 3] = 255;
        }
      }
      ic.putImageData(id, 0, 0);
      

      const vals = v.filter(x => x != null);
      let lo = Math.ceil(Math.min(...vals) / lineStep) * lineStep;
      const hi = Math.floor(Math.max(...vals) / lineStep) * lineStep;
      if (kind === 'wind' && lo < lineStep) lo = lineStep;
      const lines = [], spots = [];
      for (let L = lo; L <= hi; L += lineStep) {
        const ls = joinSegments(contours(v, nx, ny, L, ok));
        for (const ln of ls) lines.push({ level: L, pts: smooth(ln.pts.map(p => [p[0] * step, p[1] * step]), ln.closed), closed: ln.closed });
        for (const sp of labelSpots(ls, L, 40 / step, 120 / step)) spots.push({ level: sp.level, x: sp.x * step, y: sp.y * step, kind: sp.kind });
      }
      

      

      let flow = null;
      if (kind === 'wind' && Array.isArray(a.direction) && a.direction.length === v.length) {
        const n = v.length, spd = new Float32Array(n), ux = new Float32Array(n), uy = new Float32Array(n), has = new Uint8Array(n);
        for (let q = 0; q < n; q++) {
          const d = a.direction[q];
          if (v[q] == null || d == null) continue;
          const r = d * Math.PI / 180; spd[q] = v[q]; ux[q] = -Math.sin(r); uy[q] = Math.cos(r); has[q] = 1;
        }
        flow = { nx, ny, step, spd, ux, uy, has, okm };
      }
      return { href: img.toDataURL('image/png'), lines, spots, lo, hi, kind, flow };
    }
    function showLayer(mode) {
      showPictures(mode);
      const kind = mode === 'iso' || mode === 'wind' ? mode : null;
      if (kind && !layers[kind]) { try { layers[kind] = buildLayer(kind); } catch (e) { console.error(e); layers[kind] = null; } }
      const lay = kind && layers[kind];
      

      

      cty.classList.toggle('nowarn', !!lay);
      isoImg.setAttribute('visibility', lay ? 'visible' : 'hidden');
      

      

      if (lay) {
        const whole = !sub.on || (layerData[kind] && layerData[kind].space === 'coast' && layerData[kind].region === coast.region);
        if (whole) { isoImg.setAttribute('x', 0); isoImg.setAttribute('y', 0); isoImg.setAttribute('width', coast.width); isoImg.setAttribute('height', coast.height); }
        else { isoImg.setAttribute('x', sub.x); isoImg.setAttribute('y', sub.y); isoImg.setAttribute('width', sub.w); isoImg.setAttribute('height', sub.h); }
      }
      isoLines.textContent = '';
      

      

      const mf = kind === 'wind' && model.on && model.field;
      flowSet(kind === 'wind' && (mf || lay), mf ? model.field : lay && lay.flow);
      if (lay) {
        isoImg.setAttribute('href', lay.href);
        for (const ln of lay.lines) {
          el('path', { d: 'M' + ln.pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join('L') + (ln.closed ? 'Z' : ''), class: 'isoline' + (kind === 'iso' && ln.level === COLD_BELOW_C ? ' cold' : '') + (kind === 'iso' && ln.level === 0 ? ' zero' : '') + (kind === 'wind' ? ' wind' : '') }, isoLines);
        }
      }
    }

    

    

    function viewRange(kind, sc) {
      const a = layerData[kind]; if (!a || !a.values || !a.grid) return null;
      const { nx, ny, step } = a.grid, v = a.values, okm = maskFor(nx, ny, step);
      const whole = !sub.on || (a.space === 'coast' && a.region === coast.region);
      const ox = whole ? 0 : sub.x, oy = whole ? 0 : sub.y, f = whole ? 1 : sub.s;
      const x0 = -view.tx / sc, x1 = (W - view.tx) / sc, y0 = -view.ty / sc, y1 = (H - view.ty) / sc;
      let mn = Infinity, mx = -Infinity;
      for (let j = 0; j < ny; j++) {
        const y = oy + j * step * f; if (y < y0 || y > y1) continue;
        for (let i = 0; i < nx; i++) {
          const x = ox + i * step * f; if (x < x0 || x > x1) continue;
          const k = j * nx + i, q = v[k]; if (q == null || !okm[k]) continue;
          if (q < mn) mn = q; if (q > mx) mx = q;
        }
      }
      return mn <= mx ? { min: mn, max: mx } : null;
    }
    function size() {
      W = root.clientWidth || 360; H = Math.round(W * coast.height / coast.width);
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('width', W); svg.setAttribute('height', H);
      s0 = W / coast.width;
      flow.dpr = Math.min(2, window.devicePixelRatio || 1);
      flowCv.width = Math.round(W * flow.dpr); flowCv.height = Math.round(H * flow.dpr);
      flowCv.style.width = W + 'px'; flowCv.style.height = H + 'px';
    }
    function clamp() {
      view.k = Math.max(1, Math.min(MAX_K, view.k));
      const sw = W * view.k, sh = H * view.k;
      view.tx = Math.min(0, Math.max(W - sw, view.tx)); view.ty = Math.min(0, Math.max(H - sh, view.ty));
    }
    function draw() {
      raf = 0; clamp();
      const sc = s0 * view.k;
      land.setAttribute('transform', `translate(${view.tx.toFixed(2)},${view.ty.toFixed(2)}) scale(${sc.toFixed(5)})`);
      for (const p of pts) { p.sx = p.px * sc + view.tx; p.sy = p.py * sc + view.ty; }
      

      

      const kind = (opts.mode === 'iso' || opts.mode === 'wind') && layers[opts.mode] ? opts.mode : 'stations';
      const lay = kind === 'stations' ? null : layers[kind];
      const at = lay ? (layerData[kind].values_at || {}) : null;
      const valAt = id => (at && at[id] ? at[id] : null);
      const plotMode = !lay && coast.width * sc >= PLOT_FROM_PX;
      plots.textContent = '';
      const pre = [];
      

      

      const putLabels = (spots, boxes) => {
        for (const sp of spots) {
          const x = sp.x * sc + view.tx, y = sp.y * sc + view.ty;
          if (x < 10 || y < 8 || x > W - 10 || y > H - 8) continue;
          const bx = [x - 12, y - 8, x + 12, y + 8];
          if (boxes.some(o => !(bx[2] < o[0] - 6 || bx[0] > o[2] + 6 || bx[3] < o[1] - 4 || bx[1] > o[3] + 4))) continue;
          boxes.push(bx);
          const t = el('text', { x, y: y + 4, 'text-anchor': 'middle', class: 'isolab' + (kind === 'iso' && sp.level < COLD_BELOW_C ? ' cold' : '') + (kind === 'iso' && sp.level === 0 ? ' zero' : '') + (kind === 'wind' ? ' wind' : '') }, plots);
          t.textContent = kind === 'iso' ? `${sp.level}°` : `${sp.level}`;
        }
      };
      if (lay) putLabels(lay.spots.filter(s => s.kind === 'end'), pre);
      

      const val = VALUES[valueOf(opts.value)];
      const hasVal = kind === 'stations' ? (id => !!val.ok(st.get(id))) : kind === 'iso' ? (() => false) : (id => !!valAt(id) && num(valAt(id)[0]));
      const shown = kind === 'wind' ? pts.filter(p => st.get(p.id).source !== 'camp') : pts;
      const labelW = opts.exactLabels && kind === 'stations' ? (id => { const s = st.get(id); return val.ok(s) ? Math.max(17, 6.4 * String(val.text(s)).length + 6) : null; }) : null;
      const { placed, badges, dots, hidden, boxes, shift } = layout(shown, W, H, opts.selected, hasVal, plotMode, pre, kind === 'wind' ? WIND_BOX : BADGE_BOX, labelW);
      lastHidden = [...hidden];
      if (lay) putLabels(lay.spots.filter(s => s.kind !== 'end'), boxes);
      for (const p of shown) if (dots.has(p.id)) {
        const s = st.get(p.id);
        const g = el('g', { class: 'stn mini' + (s.stale ? ' stale' : ''), 'data-id': p.id }, plots);
        el('circle', { cx: p.sx, cy: p.sy, r: 2.6, class: 'dot' }, g); el('circle', { cx: p.sx, cy: p.sy, r: 7, class: 'hit' }, g);
      }
      const pill = (g, x, y, w, txt, fill, cls) => {
        el('rect', { x, y: y - 7.5, width: w, height: 15, rx: 4, class: 'bg' + (cls ? ' ' + cls : ''), style: fill ? `fill:${fill}` : null }, g);
        const t = el('text', { x: x + w / 2, y: y + 3.8, 'text-anchor': 'middle', class: 'bt', style: fill ? `fill:${inkOn(fill)}` : null }, g); t.textContent = txt;
      };
      for (const p0 of shown) if (badges.has(p0.id)) {
        const s = st.get(p0.id), off = shift.get(p0.id);
        const g = el('g', { class: 'stn badge' + (s.stale ? ' stale' : '') + (s.source === 'camp' ? ' camp' : '') + (off ? ' nudged' : ''), 'data-id': p0.id }, plots);
        

        if (off) {
          const ux = off[0], uy = off[1], n = Math.hypot(ux, uy) || 1, ex = p0.sx + ux - (ux / n) * 6, ey = p0.sy + uy - (uy / n) * 6;
          el('path', { d: `M${p0.sx.toFixed(1)},${p0.sy.toFixed(1)}L${ex.toFixed(1)},${ey.toFixed(1)}`, class: 'leader' }, g);
          el('circle', { cx: p0.sx, cy: p0.sy, r: 2.2, class: 'dot' }, g);
        }
        const p = off ? { id: p0.id, sx: p0.sx + off[0], sy: p0.sy + off[1] } : p0;
        if (kind === 'wind') {
          const [spd, gust] = valAt(p.id);
          const t1 = String(Math.round(spd)), t2 = num(gust) ? `G${Math.round(gust)}` : '';
          const w1 = Math.max(17, 6.4 * t1.length + 6), w2 = t2 ? 6.4 * t2.length + 6 : 0, x0 = p.sx - (w1 + w2) / 2;
          pill(g, x0, p.sy, w1, t1, windColour(spd), 'tc');
          if (t2) pill(g, x0 + w1, p.sy, w2, t2, windColour(gust), 'tc gust');
          el('rect', { x: x0, y: p.sy - 7.5, width: w1 + w2, height: 15, class: 'hit' }, g);
          continue;
        }
        const txt = val.text(s);
        const bw = Math.max(17, 6.4 * txt.length + 6);
        

        

        if (val.dir && num(val.dir(s))) {
          const a = (val.dir(s) + 180) * Math.PI / 180, dx = Math.sin(a), dy = -Math.cos(a), r0 = 9, r1 = 21;
          const x1 = p.sx + dx * r1, y1 = p.sy + dy * r1;
          el('path', { d: `M${(p.sx + dx * r0).toFixed(1)},${(p.sy + dy * r0).toFixed(1)}L${x1.toFixed(1)},${y1.toFixed(1)}M${(x1 - dx * 5 + dy * 3.5).toFixed(1)},${(y1 - dy * 5 - dx * 3.5).toFixed(1)}L${x1.toFixed(1)},${y1.toFixed(1)}L${(x1 - dx * 5 - dy * 3.5).toFixed(1)},${(y1 - dy * 5 + dx * 3.5).toFixed(1)}`, class: 'warrow' }, g);
        }
        pill(g, p.sx - bw / 2, p.sy, bw, txt, val.colour(s), 'tc ' + valueOf(opts.value) + (val.cls ? val.cls(s) : ''));
        el('rect', { x: p.sx - bw / 2, y: p.sy - 7.5, width: bw, height: 15, class: 'hit' }, g);
      }
      for (const p of pts) if (placed.has(p.id)) plot(plots, p, st.get(p.id), opts.layer);
      

      let hotsDrawn = 0;
      if (area && area.counties.length) {
        const inArea = hots.filter(h => area.counties.includes(h.county));
        const ps = area.kind === 'province' ? 0.72 : 1;   

        const at = new Map();
        for (const h of inArea) { const key = `${h.px.toFixed(2)},${h.py.toFixed(2)}`; if (!at.has(key)) at.set(key, []); at.get(key).push(h); }
        for (const group of at.values()) group.forEach((h, i) => {
          const n = group.length, ang = n > 1 ? (i / n) * 2 * Math.PI - Math.PI / 2 : 0, r = n > 1 ? 9 : 0;
          const x = h.px * sc + view.tx + r * Math.cos(ang), y = h.py * sc + view.ty + r * Math.sin(ang);
          if (x < -12 || y < -12 || x > W + 12 || y > H + 12) return;
          

          

          const al = h.alert || {};
          const g = el('g', { class: 'hs' + (opts.selectedHotspot === h.id ? ' sel' : '') + (al.level ? ' warn lv-' + al.level : '') + (al.at_record ? ' rec' : ''), 'data-hs': h.id }, plots);
          if (al.level) el('circle', { cx: x, cy: y - 3.5 * ps, r: 9.5 * ps, class: 'ring' }, g);
          if (al.at_record) el('circle', { cx: x, cy: y - 3.5 * ps, r: 12.5 * ps, class: 'ring rec' }, g);
          el('path', { d: `M${x.toFixed(1)},${(y + 1).toFixed(1)}l${(-5.5 * ps).toFixed(1)},${(-9 * ps).toFixed(1)}h${(11 * ps).toFixed(1)}Z`, class: 'pin', style: `fill:${hazardColour(h.hazard)}` }, g);
          el('circle', { cx: x, cy: y - 2, r: 9, class: 'hit' }, g);
          hotsDrawn++;
        });
      }
      if (opts.selected) { const p = pts.find(q => q.id === opts.selected); if (p) el('circle', { cx: p.sx, cy: p.sy, r: 11, class: 'sel' }, plots); }
      svg.style.touchAction = view.k > 1.001 ? 'none' : 'pan-y';
      flow.boxes = kind === 'wind' ? boxes : [];
      if (flow.on) { if (stillMotion()) flowStill(); else flowClear(); }
      if (opts.onDraw) opts.onDraw({ range: lay ? viewRange(kind, sc) : null, model: !!(kind === 'wind' && model.on && model.field), placed: placed.size, badges: badges.size, dots: dots.size, hidden: lastHidden.slice(), k: view.k, plotMode, mode: kind, value: kind === 'stations' ? valueOf(opts.value) : null, hotspots: hotsDrawn, area: area ? area.slug : null, iso: kind === 'iso', flow: !!(kind === 'wind' && flow.f), still: !!(flow.on && stillMotion()) });
    }
    const redraw = () => { if (!raf) raf = requestAnimationFrame(draw); };
    function zoomAt(f, cx, cy) {
      const k1 = Math.max(1, Math.min(MAX_K, view.k * f)); const r = k1 / view.k;
      view.tx = cx - (cx - view.tx) * r; view.ty = cy - (cy - view.ty) * r; view.k = k1; redraw();
    }

    

    const ptr = new Map(); let pinch = null, moved = 0, down = null, downTarget = null;
    const local = e => { const b = svg.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    svg.addEventListener('pointerdown', e => {
      ptr.set(e.pointerId, local(e)); moved = 0; down = local(e); downTarget = e.target;
      if (ptr.size === 2) { const [a, b] = [...ptr.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), k: view.k }; }
      if (view.k > 1.001 || ptr.size === 2) svg.setPointerCapture(e.pointerId);
    });
    svg.addEventListener('pointermove', e => {
      if (!ptr.has(e.pointerId)) return;
      const prev = ptr.get(e.pointerId), cur = local(e); ptr.set(e.pointerId, cur);
      if (ptr.size === 2 && pinch) {
        const [a, b] = [...ptr.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (pinch.d > 0) zoomAt((pinch.k * d / pinch.d) / view.k, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
        moved += 10; e.preventDefault();
      } else if (ptr.size === 1 && view.k > 1.001) {
        view.tx += cur[0] - prev[0]; view.ty += cur[1] - prev[1]; moved += Math.abs(cur[0] - prev[0]) + Math.abs(cur[1] - prev[1]); redraw(); e.preventDefault();
      } else moved += Math.abs(cur[0] - prev[0]) + Math.abs(cur[1] - prev[1]);
    });
    const up = e => {
      if (ptr.size === 1 && moved < 8 && down) {
        

        

        const tg = downTarget || e.target;
        const hs = tg.closest && tg.closest('[data-hs]');
        if (hs && opts.onHotspot) opts.onHotspot(hs.getAttribute('data-hs'));
        const t = !hs && tg.closest && tg.closest('[data-id]');
        if (t && opts.onSelect) opts.onSelect(t.getAttribute('data-id'));
        

        

        const c = !hs && !t && tg.closest && tg.closest(opts.tapAll ? 'path.cty' : 'path.cty[data-level]');
        if (c && opts.onCounty) opts.onCounty(c.getAttribute('data-county'));
      }
      ptr.delete(e.pointerId); if (ptr.size < 2) pinch = null;
    };
    svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', e => { ptr.delete(e.pointerId); pinch = null; });
    svg.addEventListener('wheel', e => { e.preventDefault(); const [x, y] = local(e); zoomAt(e.deltaY < 0 ? 1.25 : 0.8, x, y); }, { passive: false });
    svg.addEventListener('dblclick', e => { const [x, y] = local(e); zoomAt(2, x, y); });
    root.querySelectorAll('[data-zoom]').forEach(b => b.addEventListener('click', () => {
      const z = b.getAttribute('data-zoom');
      if (z === 'reset') { if (area && opts.onAreaReset) opts.onAreaReset(); else { view.k = 1; view.tx = 0; view.ty = 0; redraw(); } } else zoomAt(z === 'in' ? 1.6 : 1 / 1.6, W / 2, H / 2);
    }));
    

    

    function fitArea() {
      if (!area || !area.bbox) return false;
      

      const bb = area.space === 'coast' || !sub.on ? area.bbox : [...toCoast(area.bbox[0], area.bbox[1]), ...toCoast(area.bbox[2], area.bbox[3])];
      const [x0, y0, x1, y1] = bb, bw = Math.max(1, x1 - x0), bh = Math.max(1, y1 - y0);
      const k = Math.max(1, Math.min(MAX_K, 0.92 * Math.min(W / (bw * s0), H / (bh * s0))));
      const sc = s0 * k;
      view.k = k; view.tx = W / 2 - (x0 + bw / 2) * sc; view.ty = H / 2 - (y0 + bh / 2) * sc;
      return true;
    }
    function setArea(a, fit = true) {
      area = areaOf(counties, a, nations, opts.areas || null);
      showArea();
      if (area && fit) fitArea(); else if (!area && fit) { view.k = 1; view.tx = 0; view.ty = 0; }
      redraw();
      return area;
    }
    

    size();
    if (opts.area) setArea(opts.area, !(opts.view && opts.view.k > 1.001));
    if (opts.levels) setLevels(opts.levels);
    current = () => { if (!svg.isConnected) return; size(); redraw(); };
    size(); showLayer(opts.mode); showWarnPolys(); draw();
    return { view, redraw, select(id) { opts.selected = id; redraw(); },
      setArea, fitArea: () => { if (fitArea()) redraw(); }, area: () => area, setLevels, hidden: () => lastHidden.slice(),
      selectHotspot(id) { opts.selectedHotspot = id; redraw(); },
      setHotspots(list) { setHotspots(list); redraw(); },
      hotspotAt(id) { const h = hots.find(x => x.id === id); return h ? { px: h.px, py: h.py } : null; },
      setMode(m) { opts.mode = m; showLayer(m); showWarnPolys(); showRiverLines(); redraw(); return !!((m === 'iso' || m === 'wind') && layers[m]); },
      

      setModelFlow(doc, on) { if (doc !== model.doc) { model.doc = doc || null; model.field = doc ? modelFlowField(coast, doc) : null; } model.on = !!on; readPlotInk(); showLayer(opts.mode); redraw(); return !!(model.on && model.field); },
      modelFlow() { return { on: model.on, nodes: model.field ? model.field.nodes : 0, lo: model.field ? model.field.lo : null, hi: model.field ? model.field.hi : null, flowing: flow.on && !!flow.raf, model: !!(flow.f && flow.f.model), particles: flow.parts.length }; },
      

      setValue(v) { opts.value = valueOf(v); showWarnPolys(); showRiverLines(); redraw(); return opts.value; },
      setRiverLines(list) { setRiverLines(list); showRiverLines(); },
      setWarnPolys(list) { setWarnPolys(list); showWarnPolys(); },
      value() { return valueOf(opts.value); },
      flowAt(x, y) { return flow.f ? flowAt(flow.f, x, y) : null; },
      flowing() { return flow.on && !!flow.raf; },
      

      picFrames, picIndex(mode) { return pics.idx[mode]; }, picShown() { return pics.shown || null; },
      setFrame(mode, i) { const fs = picFrames(mode); if (!fs.length) return null; pics.idx[mode] = Math.max(0, Math.min(fs.length - 1, i)); return showPictures(opts.mode); },
      setStream(s) { pics.stream = s; pics.idx.sat = -1; return showPictures(opts.mode); },
      setPictures(radar, satellite) {
        const was = { radar: picFrames('radar'), sat: picFrames('sat') };
        pics.radar = radar || null; pics.sat = satellite || null;
        

        for (const mode of ['radar', 'sat']) {
          const fs = picFrames(mode), old = was[mode], i = pics.idx[mode];
          if (!fs.length) { pics.idx[mode] = -1; continue; }
          if (i < 0 || i >= old.length - 1) pics.idx[mode] = fs.length - 1;
          else { const k = fs.findIndex(f => f.stamp === old[i].stamp); pics.idx[mode] = k >= 0 ? k : fs.length - 1; }
        }
        return showPictures(opts.mode);
      },
      isoRange() { return layers.iso ? [layers.iso.lo, layers.iso.hi] : null; },
      layerRange(k) { return layers[k] ? [layers[k].lo, layers[k].hi] : null; },
      

      setData(d) {
        setStations(d);
        for (const [k, nv] of [['iso', d.isotherms || null], ['wind', d.isotachs || null]]) {
          if (sig(nv) !== sig(layerData[k])) { layerData[k] = nv; layers[k] = null; }
        }
        showLayer(opts.mode); redraw();
      },
      centre(id) {
      const p = pts.find(q => q.id === id); if (!p) return;
      if (view.k < 3) view.k = 3; const sc = s0 * view.k; view.tx = W / 2 - p.px * sc; view.ty = H / 2 - p.py * sc; redraw();
    } };
  }

  window.AIWMap = { mount, project, unproject, laea, invLaea, isLaea, modelFlowField, KT_PER_MS, layout, barbPath, pressureText, PLOT_FROM_PX, bandColour, keyGradient, smooth, contours, joinSegments, labelSpots, ISO_STEP, COLD_BELOW_C,
    windColour, windGradient, rainColour, rainGradient, pressureColour, pressureGradient, GB_NATIONS, VALUES: Object.keys(VALUES), RAIN24_MIN_H, inkOn, WIND_STEP, FLOW_UNITS_PER_KT_S, HAZARD_COLOUR, hazardColour, areaOf, modelIsoLayer };
})();
