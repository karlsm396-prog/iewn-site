

(function () {
  'use strict';
  const DEF =  {
    "t2m": { "kind": "bands", "unit": "°C", "title": "2 m temperature", "lo": -40, "step": 2, "tick": 10,
      "colours": ["#1e0032", "#290044", "#350056", "#41016a", "#49037a", "#48138f", "#3f289f", "#3239ad", "#254bb2", "#1358bb",
        "#0f64bf", "#1a71c4", "#277ec9", "#388ace", "#4896d3", "#59a3da", "#6ab0e0", "#7bbde7", "#8acaf0", "#9dd9f8",
        "#a5f0e9", "#96e4b6", "#77d3a0", "#5abf8d", "#2ba37b", "#7eb44a", "#aaca47", "#d7de4b", "#fdee52", "#ffd53c",
        "#f39212", "#ea7a09", "#e66700", "#de560a", "#da3d0f", "#ce2c1d", "#be241f", "#ae1c21", "#9d111f", "#86101f",
        "#700e1d", "#630539", "#870c62"] },
    "t850": { "kind": "same_as", "same_as": "t2m", "unit": "°C", "title": "850 hPa temperature", "lo": -32, "hi": 32, "tick": 5 },
    "wind10": { "kind": "bands", "unit": "kt", "title": "Wind", "lo": 0, "step": 5, "tick": 10,
      "colours": ["#def0e4", "#b0e0cc", "#74c9c7", "#48a7ce", "#3c7aca", "#4c52ba", "#633baa", "#742c9c", "#752089", "#641470",
        "#550e5c", "#460b4d", "#37083e", "#2e0634", "#26052c", "#1e0424"] },
    "jet250": { "kind": "edges", "unit": "kt", "title": "250 hPa wind", "hi": 180, "tick": 20,
      "edges": [60, 80, 100, 120, 140, 160], "colours": ["#d4e9fb", "#9ccbf2", "#5a9fe2", "#7f5fd3", "#b23fae", "#e02f6b"] },
    "radar_rate": { "kind": "edges", "unit": "mm/h", "title": "Rainfall radar", "hi": 64,
      "edges": [0.1, 0.25, 0.5, 1.0, 2.0, 4.0, 8.0, 16.0, 32.0],
      "colours": ["#a8d8ff", "#5aaaff", "#2a6ef0", "#1ec83c", "#f0dc00", "#ff9600", "#f02828", "#c800a0", "#ffffff"] },
    "rain_1h": { "kind": "stops", "unit": "mm", "title": "Rain in the hour", "ticks": [0, 1, 2, 5, 10, 20],
      "stops": [[0, "#e9edf0"], [0.2, "#cfe4f7"], [1, "#8fc1ea"], [2, "#4f93d8"], [5, "#2a5fbf"], [10, "#4b2f9e"], [20, "#2a1156"]] },
    "rain_24h": { "kind": "stops", "unit": "mm", "title": "Rain in 24 hours", "ticks": [0, 5, 10, 20, 35, 60],
      "stops": [[0, "#e9edf0"], [1, "#cfe4f7"], [5, "#8fc1ea"], [10, "#4f93d8"], [20, "#2a5fbf"], [35, "#4b2f9e"], [60, "#2a1156"]] },
    "pressure": { "kind": "stops", "unit": "hPa", "title": "Pressure", "ticks": [960, 980, 1000, 1013, 1025, 1040],
      "stops": [[960, "#2b2d7a"], [980, "#3b63c4"], [1000, "#7fb2e5"], [1013, "#e8ecef"], [1025, "#f1b26b"], [1040, "#c94c2f"]] },
    "thickness": { "kind": "stops", "unit": "dam", "title": "1000–500 hPa thickness", "ticks": [504, 516, 528, 540, 552, 564],
      "stops": [[500, "#1b2466"], [516, "#2d48a8"], [528, "#4c84d8"], [540, "#6aa84f"], [552, "#e0a800"], [564, "#e07000"], [576, "#c62828"]] },
    "river_pct": { "kind": "edges", "unit": "percentile", "title": "River level against the gauge's own record", "hi": 100, "ticks": [0, 10, 25, 75, 90, 99],
      "edges": [0, 10, 25, 75, 90, 95, 99], "colours": ["#8c510a", "#d8b365", "#cdd7dc", "#92c5de", "#4393c3", "#1f4e9e", "#3b0f70"],
      "labels": ["very low (under the 10th percentile)", "low (10th to 25th)", "normal (25th to 75th)", "above normal (75th to 90th)", "high (90th to 95th)", "very high (95th to 99th)", "exceptional (99th and above)"] },
    "river_official": { "kind": "edges", "unit": "level", "title": "River level against the service's published thresholds", "hi": 4, "ticks": [0, 1, 2, 3],
      "edges": [0, 1, 2, 3], "colours": ["#5b9bd5", "#f2d21b", "#f08a1c", "#d62828"],
      "labels": ["below the first published threshold", "at or above the first threshold", "at or above the second threshold", "at or above the third threshold"] }
  } ;

  const hex = c => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  const toHex = c => '#' + c.map(x => x.toString(16).padStart(2, '0')).join('');
  const num = v => typeof v === 'number' && Number.isFinite(v);
  const RGB = {};
  for (const [k, s] of Object.entries(DEF)) {
    if (s.colours) RGB[k] = s.colours.map(hex);
    if (s.stops) RGB[k] = s.stops.map(([t, c]) => [t, hex(c)]);
  }
  

  function range(name) {
    const s = DEF[name];
    if (s.kind === 'bands') return [s.lo, s.lo + s.step * s.colours.length];
    if (s.kind === 'same_as') return [s.lo, s.hi];
    if (s.kind === 'edges') return [s.edges[0], s.hi];
    return [s.stops[0][0], s.stops[s.stops.length - 1][0]];
  }
  

  function rgb(name, v) {
    const s = DEF[name];
    if (!s) throw new Error('no colour scale ' + name);
    if (!num(v)) return null;
    if (s.kind === 'bands') {
      const k = Math.floor((v - s.lo) / s.step);
      return RGB[name][Math.max(0, Math.min(RGB[name].length - 1, k))];
    }
    if (s.kind === 'same_as') {
      const b = DEF[s.same_as];
      return rgb(s.same_as, Math.max(s.lo, Math.min(s.hi - b.step / 2, v)));
    }
    if (s.kind === 'edges') {
      if (v < s.edges[0]) return null;
      let k = 0;
      for (let i = 1; i < s.edges.length; i++) if (v >= s.edges[i]) k = i;
      return RGB[name][k];
    }
    const st = RGB[name];
    if (v <= st[0][0]) return st[0][1];
    for (let k = 1; k < st.length; k++) if (v <= st[k][0]) {
      const [t0, c0] = st[k - 1], [t1, c1] = st[k], f = (v - t0) / (t1 - t0);
      return [0, 1, 2].map(q => Math.round(c0[q] + (c1[q] - c0[q]) * f));
    }
    return st[st.length - 1][1];
  }
  const colour = (name, v) => { const c = rgb(name, v); return c ? toHex(c) : null; };
  

  function steps(name, lo, hi) {
    const s = DEF[name], out = [];
    if (s.kind === 'bands' || s.kind === 'same_as') {
      const st = s.kind === 'bands' ? s.step : DEF[s.same_as].step;
      for (let a = lo; a < hi - 1e-9; a += st) out.push([a, Math.min(hi, a + st), colour(name, a + st / 2)]);
    } else if (s.kind === 'edges') {
      for (let i = 0; i < s.edges.length; i++) out.push([s.edges[i], i + 1 < s.edges.length ? s.edges[i + 1] : hi, s.colours[i]]);
    }
    return out;
  }
  

  function gradient(name, lo, hi) {
    const s = DEF[name], r = range(name);
    lo = num(lo) ? lo : r[0]; hi = num(hi) ? hi : r[1];
    const pc = t => ((t - lo) / (hi - lo) * 100).toFixed(2) + '%';
    if (s.kind === 'stops') {
      const parts = [`${colour(name, lo)} 0%`];
      for (const [t, c] of s.stops) if (t > lo && t < hi) parts.push(`${c} ${pc(t)}`);
      parts.push(`${colour(name, hi)} 100%`);
      return `linear-gradient(90deg, ${parts.join(', ')})`;
    }
    const parts = [];
    for (const [a, b, c] of steps(name, lo, hi)) if (b > lo && a < hi) parts.push(`${c} ${pc(Math.max(lo, a))}`, `${c} ${pc(Math.min(hi, b))}`);
    return `linear-gradient(90deg, ${parts.join(', ')})`;
  }
  function ticks(name) {
    const s = DEF[name], [lo, hi] = range(name);
    if (s.ticks) return s.ticks.slice();
    const out = [];
    for (let t = Math.ceil(lo / s.tick) * s.tick; t <= hi + 1e-9; t += s.tick) out.push(t);
    return out;
  }
  const esc = x => String(x).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const fmt = v => (Math.abs(v - Math.round(v)) < 1e-9 ? String(Math.round(v)) : v.toFixed(1)).replace('-', '−');
  

  

  const r1 = v => Math.round(v * 10) / 10;
  function marksHtml(name, o) {
    const s = DEF[name], [lo, hi] = range(name);
    const pos = v => (Math.max(0, Math.min(1, (v - lo) / (hi - lo))) * 100).toFixed(2);
    

    const near = o && num(o.min) && num(o.max) && Math.abs(pos(o.max) - pos(o.min)) < 9;
    const lean = k => (near ? `;transform:translateX(${k === 'min' ? '-100%' : '0'})` : '');
    return [['min', o && o.min], ['max', o && o.max]].filter(([, v]) => num(v))
      .map(([k, v]) => `<span class="scmark ${k}" style="left:${pos(v)}%${lean(k)}" title="${k === 'min' ? 'Lowest' : 'Highest'} in view: ${fmt(r1(v))} ${esc(s.unit)}"><b>${fmt(r1(v))}</b>▼</span>`).join('');
  }
  const viewText = o => (o && num(o.min) && num(o.max) ? `· in view ${fmt(r1(o.min))} to ${fmt(r1(o.max))}` : '');
  function legend(name, opts) {
    const o = opts || {}, s = DEF[name], [lo, hi] = range(name);
    const pos = v => (Math.max(0, Math.min(1, (v - lo) / (hi - lo))) * 100).toFixed(2);
    

    const edge = t => (pos(t) <= 0.5 ? ';transform:none' : pos(t) >= 99.5 ? ';transform:translateX(-100%)' : '');
    const tk = ticks(name).map(t => `<span style="left:${pos(t)}%${edge(t)}">${fmt(t)}</span>`).join('');
    return `<div class="sclegend" data-scale="${esc(name)}"><div class="sctitle"><b>${esc(o.title || s.title)}, ${esc(s.unit)}</b>` +
      `<span class="tiny"> · fixed scale ${fmt(lo)} to ${fmt(hi)} <span class="scview">${viewText(o)}</span></span></div>` +
      `<div class="scmarks">${marksHtml(name, o)}</div><div class="isobar" style="background:${gradient(name)}"></div><div class="isoticks">${tk}</div></div>`;
  }
  

  function setMarks(root, name, mm) {
    if (!root || !root.querySelectorAll) return;
    for (const lg of root.querySelectorAll(`.sclegend[data-scale="${name}"]`)) {
      const m = lg.querySelector('.scmarks'), t = lg.querySelector('.scview');
      if (m) m.innerHTML = marksHtml(name, mm); if (t) t.textContent = viewText(mm);
    }
  }
  

  function minMax(values) {
    let mn = Infinity, mx = -Infinity;
    for (const v of values || []) if (num(v)) { if (v < mn) mn = v; if (v > mx) mx = v; }
    return mn <= mx ? { min: mn, max: mx } : { min: null, max: null };
  }
  const api = { SCALES: DEF, rgb, colour, range, steps, gradient, ticks, legend, setMarks, minMax, hex, toHex };
  if (typeof window !== 'undefined') window.AIWScales = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
