

(() => {
  'use strict';
  

  

  const FEEDS = ['status', 'knowledge', 'extremes_summary', 'rollup', 'warnings', 'map', 'radar', 'satellite', 'warning_rain', 'meteoalarm'];
  const LAZY = ['extremes', 'hotspots', 'gauges', 'coast'];
  

  const EU_FEEDS = [];
  const DATA_BASE = (document.querySelector('meta[name="aiw-data-base"]') || {}).content || 'data/';
  const S = { feeds: {}, layer: 'everyone', loadedAt: null, error: null, coasts: {}, nations: null, areaBy: {}, mapView: null, mapSel: null, mapMode: 'stations' };
  const MA_MAX_LAG_MIN = 10;
  const MA_DISCLAIMER = "Time delays between this website and the www.meteoalarm.org website are possible. For the most up-to-date awareness information as published by the participating National Meteorological and Hydrological Services, please refer to www.meteoalarm.org.";
  const APP_V = '0.48.17';

  

  

  

  

  

  

  const REGIONS = {
    ireland: { id: 'ireland', name: 'Ireland', enabled: true,
      

      

      map: { bbox: { west: -11.0, east: -5.0, south: 51.1, north: 55.5 }, title: 'Ireland now', coast: 'map/coast.json', zoom: 'counties',
        aria: 'Map of Ireland with the newest reading at each weather station', whole: 'Whole island', all: 'All Ireland' },
      charts: { centre: [53.4, -8.0], span_lat: 7.5 }, warnings_map: { centre: [53.45, -7.9], span_lat: 5.2 },
      warnings: { feeds: ['met_eireann_direct', 'meteoalarm_ireland', 'meteoalarm_united_kingdom:northern_ireland'],
        rule: 'Met Éireann for the Republic (its own CAP feed, as the county map reads it) and the Met Office for Northern Ireland only' },
      tabs: ['home', 'extremes', 'provinces', 'charts', 'warnings', 'about'] },
    ireland_uk: { id: 'ireland_uk', name: 'Ireland + UK', enabled: true,
      map: { bbox: { west: -11.0, east: 2.0, south: 49.5, north: 61.0 }, title: 'Ireland & UK now', coast: 'map/coast_ireland_uk.json', nations: 'map/nations_ireland_uk.json', areas: 'map/areas_ireland_uk.json', zoom: 'nations',
        aria: 'Map of Ireland and the United Kingdom with the newest reading at each weather station', whole: 'Whole map', all: 'Ireland & UK' },
      charts: { centre: [54.6, -4.2], span_lat: 13.0 }, warnings_map: { centre: [55.0, -4.0], span_lat: 11.8 },
      warnings: { feeds: ['met_eireann_direct', 'meteoalarm_ireland', 'meteoalarm_united_kingdom'],
        rule: 'both feeds in full: Met Éireann for the Republic, the Met Office and the Environment Agency for the UK; Northern Ireland from the Met Office only' },
      tabs: ['home', 'extremes', 'provinces', 'charts', 'warnings', 'about'] },
    

    

    europe: { id: 'europe', name: 'Europe', enabled: false, reason: 'Europe: coming later',
      map: { bbox: { west: -25.0, east: 45.0, south: 34.0, north: 72.0 }, title: 'Europe now', coast: 'map/off_5.json', countries: 'map/off_6.json', zoom: 'countries',
        aria: 'Map of Europe: the 47 countries the app covers, by region', whole: 'Whole of Europe', all: 'Europe' },
      charts: { centre: [52.0, 10.0], span_lat: 40.0, domain: 'europe' }, warnings_map: { centre: [51.0, 12.0], span_lat: 40.0 },
      warnings: { feeds: ['off_1'], rule: 'MeteoAlarm for every country the app covers, each warning as its national weather service issued it' },
      tabs: ['home', 'extremes', 'provinces', 'charts', 'warnings', 'about'] },
  };
  S.region = 'ireland';
  try { const r = localStorage.getItem('aiw-region'); if (REGIONS[r] && REGIONS[r].enabled) S.region = r; } catch (e) {   }
  const region = () => REGIONS[S.region] || REGIONS.ireland;
  const coast = () => S.coasts[S.region] || null;                       

  const onIreland = () => S.region === 'ireland';
  const onEurope = () => S.region === 'europe';
  

  const regionCounties = () => (onEurope() ? S.euCountries || null : S.counties);
  try { const mm = localStorage.getItem('aiw-mapmode'); if (['iso', 'wind', 'radar', 'sat'].includes(mm)) S.mapMode = mm; } catch (e) {   }
  

  S.mapValue = 'temp';
  try { const mv = localStorage.getItem('aiw-mapvalue'); if (['rain', 'rain24', 'gust', 'since', 'pressure'].includes(mv)) S.mapValue = mv; } catch (e) {   }
  const VALUE_WORD = { temp: 'Temperatures °C', rain: 'Rain mm, last hour', rain24: 'Rain mm, last 24 h', gust: 'Gusts kt', since: 'Rain mm since the warning began', pressure: 'MSL pressure hPa' };
  const VALUE_COUNT = { temp: 'temperatures', rain: 'hourly rain totals', rain24: '24-hour rain totals', gust: 'gusts', since: 'totals since a rain warning began', pressure: 'pressures' };
  

  const valueModes = mode => mode === 'stations' || isPic(mode);
  S.satStream = 'ir'; S.picPlay = null;
  

  S.area = null; S.counties = null; S.hotSel = null;
  const areaKey = r => (r === 'ireland' ? 'aiw-area' : 'aiw-area-' + r);   

  const AREA_KINDS = ['county', 'province', 'nation', 'island', 'area', 'country', 'eu_region'];   

  try { const a = JSON.parse(localStorage.getItem(areaKey(S.region)) || 'null'); if (a && AREA_KINDS.includes(a.kind) && typeof a.slug === 'string') S.area = a; } catch (e) {   }
  const $app = document.getElementById('app');

  

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  

  

  const SC = window.AIWScales;
  const T2M_WORDS = 'The colour is a fixed scale in 2 °C bands, the same at every level and on the charts: purple and deep blue in hard frost, light sky blue just below 0 °C, pale aqua just above it, green from 4 to 10 °C, yellow-green to yellow from 12 to 18 °C, orange from 20 to 28 °C, red from 30 °C, deep red and maroon in extreme heat. No band is white (white would read as snow cover); the 0 °C isotherm is drawn bold instead.';
  const num = v => typeof v === 'number' && Number.isFinite(v);
  

  

  

  const isEnth = () => S.layer === 'enthusiast';
  

  

  const DUB_NUM = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Dublin', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' });
  const dublinOffsetMin = d => { const q = {}; DUB_NUM.formatToParts(d).forEach(x => { q[x.type] = x.value; });
    return Math.round((Date.UTC(+q.year, +q.month - 1, +q.day, +q.hour % 24, +q.minute) - Math.floor(d.getTime() / 60000) * 60000) / 60000); };
  function irishTime(iso, { day = false, date = false, utc = null } = {}) {
    if (!iso) return '';
    const d = new Date(iso); if (isNaN(d)) return esc(String(iso));
    const p = new Intl.DateTimeFormat('en-IE', { timeZone: 'Europe/Dublin', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
      ...(day ? { weekday: 'short' } : {}), ...(date ? { day: 'numeric', month: 'short' } : {}) }).formatToParts(d);
    const get = t => (p.find(x => x.type === t) || {}).value || '';
    const off = dublinOffsetMin(d), zone = off === 0 ? 'GMT' : off === 60 ? 'IST' : `UTC${off > 0 ? '+' : '-'}${Math.abs(off / 60)}`;
    const lead = [day ? get('weekday') : '', date ? `${get('day')} ${get('month')}` : ''].filter(Boolean).join(' ');
    const s = `${lead ? lead + ' ' : ''}${get('hour')}:${get('minute')} ${zone}`;
    return (utc === null ? isEnth() : utc) ? `${s} (${d.toISOString().slice(11, 16)} UTC)` : s;
  }
  const fmtT = iso => irishTime(iso, { day: true, date: true });
  

  

  const word = (everyone, enthusiast) => (isEnth() ? enthusiast : everyone);
  

  const plainZ = t => (isEnth() ? String(t || '') : String(t || '').replace(/\bUTC\b/g, 'GMT'));
  const KMH_PER_KT = 1.852;
  const speed = kt => !num(kt) ? '' : isEnth() ? `${Math.round(kt)} kt (${Math.round(kt * KMH_PER_KT)} km/h)` : `${Math.round(kt * KMH_PER_KT)} km/h (${Math.round(kt)} kt)`;
  const fmtDay = day => { if (!day) return ''; const d = new Date(day + 'T12:00:00Z'); return new Intl.DateTimeFormat('en-IE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(d); };
  const ago = iso => {
    if (!iso) return 'never'; const s = Math.round((Date.now() - new Date(iso)) / 1000);
    if (s < 90) return 'just now'; if (s < 3600) return `${Math.round(s / 60)} min ago`; if (s < 86400) return `${(s / 3600).toFixed(1)} h ago`;
    return `${Math.round(s / 86400)} d ago`;
  };
  const cap = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : '';
  const hz = s => ({ tidal: 'Tidal flooding', river: 'River flooding', surface_water: 'Surface water', coastal: 'Coastal storm', coastal_erosion: 'Coastal erosion', wind: 'Wind exposure', compound: 'Tide meets river', wildfire: 'Wildfire', flash_flood: 'Flash flood', wave_overtopping: 'Wave overtopping', falling_trees: 'Falling trees', snow_ice: 'Snow and ice' }[s] || cap(String(s).replace(/_/g, ' ')));
  

  

  

  const levelChip = l => l === 'unknown'
    ? `<span class="level unknown" title="Northern Ireland: the Met Office warnings are listed on the Warnings tab; they do not colour a county here.">no colour set</span>`
    : `<span class="level ${esc(l)}">${esc(l)}</span>`;
  const sign = v => (v > 0 ? '+' : '') + v;
  

  const CAMP_LABEL = 'CAMP, preliminary';
  

  

  

  

  const GB_NOT_YET = [
    { what: 'Gusts at the Met Office land stations in Great Britain', why: "no source qualifies yet. The Met Office open feed carries no gust column; the Great Britain airports' own METAR gusts are on the map and in Extremes (V0.38.0), labelled observed (METAR). Checked on 30 October 2026: NOAA's relay of the UK SYNOPs (public domain) carried a gust group in 2 of 147 UK reports across 60 files; OGIMET says the coded reports are each country's copyright (WMO Resolution 40); the Met Office Weather DataHub needs an account and its terms sit behind its login; NOAA's Integrated Surface Database is a research archive, not a real-time feed; the Channel Coastal Observatory's coastal met stations need a free API key", proposed: "the Channel Coastal Observatory's real-time API for its coastal met stations once its free key is added, or the Met Office Weather DataHub's land observations if an account is taken and its terms allow this use" },
    { what: 'River and tide gauges in Wales and Northern Ireland', why: "England's gauges and flood warnings are the Environment Agency's (V0.35.0) and Scotland's SEPA's (V0.38.1). Wales's are built (V0.40.1) from Natural Resources Wales's 'River level, Rainfall and Sea Data' and 'Live Flood Warnings and Alerts' APIs (Open Government Licence v3), which answer 401 'missing subscription key' without one: they switch on by themselves once its key is added. DfI Rivers monitors water levels at about 130 places in Northern Ireland but publishes no open feed: OpenDataNI holds no river level dataset, DfI's own pages carry none, and riverlevels.uk covers England, Scotland and Wales only (all read 30 October 2026)", proposed: "Wales: an NRW key (the reader is built and waiting); for Northern Ireland, an open feed if DfI Rivers publishes one" },
    { what: 'Trouble spots (flood and exposure records) in Great Britain', why: "England's river gauges are ranked against their own past year of daily highs from the Environment Agency's hydrology archive (V0.40.1, OGL), where the archive holds nine months and its datum agrees with the live stage; that is a gauge's own record, not a flood history. The county research files cover the island of Ireland. The Environment Agency's Historic Flood Warnings (every warning since 2006, AfA435) and Recorded Flood Outlines are published with the attribution 'All rights reserved' and no open licence shown on data.gov.uk (read 30 October 2026), so they are not used until the owner decides", proposed: "the Environment Agency's two flood-history datasets if the owner confirms their licence; SEPA's and NRW's gauges by their own stored history" },
    { what: 'Surge forecast and waves off Great Britain', why: "the measured tide level is in (the Environment Agency's tidal gauges, V0.35.1). The National Tidal and Sea Level Facility's surge pages say 'All rights reserved'; CEFAS WaveNet's open data (OGL) downloads only through a login; the Channel Coastal Observatory's API (waves, tides, their predictions and met stations) needs a free key and its domain: its reader is built (V0.40.1) and waits for its key, then stores each answer as given, drawing nothing until its property names are read; Copernicus Marine's North-West Shelf model needs a registration (all read 30 October 2026); the Marine Institute's surge forecast and buoys cover the Irish coast only", proposed: "the Channel Coastal Observatory's API once its free key is added (observed waves, and the surge as its gauges' observed tide less their predicted tide, on one datum); Copernicus Marine's North-West Shelf waves and surge need an account and its toolbox, which this service does not run" },
  ];
  const CAMP_STALE_MIN = 180; 

  const campChip = src => src === 'camp' ? ` <span class="chip camp" title="Met Éireann's one-minute climate-station data, not yet quality-controlled">CAMP</span>` : '';

  const LEVEL = {
    green: ['No weather warning in force', 'Met Éireann has no warning in force here right now.'],
    yellow: ['Status Yellow: be aware', 'A Met Éireann yellow warning is in force. Expect some disruption and check before you travel.'],
    orange: ['Status Orange: be prepared', 'A Met Éireann orange warning is in force. Dangerous conditions are expected.'],
    red: ['Status Red: take action', 'A Met Éireann red warning is in force. Extreme weather; follow official advice.'],
    unknown: ['Northern Ireland: see the Warnings tab', 'Met Office warnings for Northern Ireland are listed on the Warnings tab. They do not colour a county here, so no colour is shown rather than a false green.'],
  };
  const HAZARD = {
    tidal: 'The sea can come over the road or wall here when a high tide meets a storm surge: the sea pushed up by low pressure and strong wind.',
    river: 'The river here can rise over its banks after long or heavy rain, most of all when the ground is already wet.',
    surface_water: 'Rain can fall faster than the drains take it, so roads and low ground flood for a while.',
    coastal: 'Storm waves and surge reach the shore here.',
    coastal_erosion: 'Storm waves wear the shore away here, and the road behind it is at risk.',
    wind: 'The wind is stronger here than a forecast suggests because the land funnels or exposes it.',
    compound: 'Two things at once: a high tide holds the river back while heavy rain fills it.',
    wildfire: 'After a dry spell, strong wind can drive a gorse or forest fire across these hills.',
  };

  

  const ICON = {
    pressure: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2" class="ill"><circle cx="24" cy="26" r="16"/><path d="M24 26l7-9"/><path d="M12 30h3M33 30h3M24 12v3M15 17l2 2M33 17l-2 2"/><circle cx="24" cy="26" r="1.5" fill="currentColor"/></svg>',
    gust: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" class="ill"><path d="M6 20h22a5 5 0 1 0-5-5"/><path d="M6 28h30a5 5 0 1 1-5 5"/><path d="M6 36h14"/></svg>',
    rain: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" class="ill"><path d="M14 22a8 8 0 0 1 15.5-3A6 6 0 1 1 32 30H16a5 5 0 0 1-2-8z"/><path d="M18 35l-2 5M25 35l-2 5M32 35l-2 5"/></svg>',
    hot: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" class="ill"><path d="M20 8a4 4 0 0 1 8 0v20a7 7 0 1 1-8 0z"/><path d="M24 14v20"/><circle cx="24" cy="34" r="3" fill="currentColor"/><path d="M34 12h6M34 18h6M34 24h4"/></svg>',
    cold: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" class="ill"><path d="M20 8a4 4 0 0 1 8 0v20a7 7 0 1 1-8 0z"/><path d="M24 26v8"/><circle cx="24" cy="34" r="3" fill="currentColor"/><path d="M38 10v12M32 13l6 3 6-3M32 19l6-3 6 3"/></svg>',
    tidal: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 40h40"/><path d="M28 40V22h8v18"/><path d="M4 30c4-4 7-4 11 0s7 4 11 0"/><path d="M22 24c3-3 5-3 8 0"/><path d="M8 20c2-6 6-8 10-6"/></svg>',
    river: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 18c6 0 8 6 14 6s8-6 14-6 8 6 12 6"/><path d="M4 28c6 0 8 6 14 6s8-6 14-6 8 6 12 6"/><path d="M4 12l6-4 6 4M32 10l5-3 7 5"/></svg>',
    surface_water: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 36h36"/><path d="M12 36c0-4 4-6 12-6s12 2 12 6"/><path d="M14 12l-2 6M22 10l-2 6M30 12l-2 6M38 14l-2 6"/><path d="M10 26h28"/></svg>',
    coastal: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 34c4-4 8-4 12 0s8 4 12 0 8-4 12 0"/><path d="M14 26c2-8 8-12 16-10"/><path d="M28 16l6-6M30 24l4 2"/><path d="M4 42h40"/></svg>',
    coastal_erosion: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 16h18l4 8-6 4 4 10"/><path d="M22 38c4-4 7-4 11 0s7 4 11 0"/><path d="M4 42h40"/><path d="M8 12v4"/></svg>',
    wind: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M24 40V22"/><path d="M24 22c-8 2-14-4-12-12 8-2 14 4 12 12z"/><path d="M24 22c8 2 14-4 12-12-8-2-14 4-12 12z"/><path d="M4 30h8M4 36h12"/></svg>',
    compound: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 22c4 0 6 4 10 4s6-4 10-4"/><path d="M24 22l20 10"/><path d="M4 34c4 0 6 4 10 4s6-4 10-4 6 4 10 4 6-4 10-4"/><path d="M10 10l4-4 4 4M14 6v10"/></svg>',
    wildfire: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 42l14-16 8 8 8-12 10 20"/><path d="M26 12c0-4 4-6 4-10 4 4 6 8 4 12s-8 4-8-2z"/></svg>',
    gauge: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M14 6v36M10 12h8M10 20h8M10 28h8M10 36h8"/><path d="M24 30c4-3 7-3 11 0s7 3 9 0"/></svg>',
  };
  const ill = k => ICON[k] || ICON.coastal;

  

  async function load() {
    const out = {};
    

    const lazyHeld = LAZY.filter(f => S.feeds[f] !== undefined);
    await Promise.all(FEEDS.concat(S.region === 'europe' ? EU_FEEDS : [], lazyHeld).map(async f => {
      try { const r = await fetch(`${DATA_BASE}${f}.json`, { cache: 'no-store' }); out[f] = r.ok ? await r.json() : null; }
      catch (e) { out[f] = null; }
    }));
    S.feeds = out; S.loadedAt = new Date(); S.maRaw = out.meteoalarm; maApply();
    

    

    await ensureRegion(S.region);
    

    if (!S.counties) { try { const r = await fetch(`map/counties.json?v=${APP_V}`); S.counties = r.ok ? await r.json() : null; } catch (e) { S.counties = null; } }
  }
  async function ensureRegion(id) {
    const reg = REGIONS[id]; if (!reg || !reg.enabled || !reg.map) return;
    if (!S.coasts[id]) { try { const r = await fetch(`${reg.map.coast}?v=${APP_V}`); S.coasts[id] = r.ok ? await r.json() : null; } catch (e) { S.coasts[id] = null; } }
    if (reg.map.nations && !S.nations) { try { const r = await fetch(`${reg.map.nations}?v=${APP_V}`); S.nations = r.ok ? await r.json() : null; } catch (e) { S.nations = null; } }
    if (reg.map.areas && S.areas === undefined) { try { const r = await fetch(`${reg.map.areas}?v=${APP_V}`); S.areas = r.ok ? await r.json() : null; } catch (e) { S.areas = null; } }   

    if (reg.map.countries && !S.euCountries) { try { const r = await fetch(`${reg.map.countries}?v=${APP_V}`); S.euCountries = r.ok ? await r.json() : null; } catch (e) { S.euCountries = null; } }
    if (id === 'europe') await Promise.all(EU_FEEDS.filter(f => S.feeds[f] === undefined).map(async f => {
      try { const r = await fetch(`${DATA_BASE}${f}.json`, { cache: 'no-store' }); S.feeds[f] = r.ok ? await r.json() : null; } catch (e) { S.feeds[f] = null; }
    }));
  }
  

  const pending = {};
  function need(list) {
    return Promise.all(list.filter(f => S.feeds[f] === undefined).map(f => pending[f] || (pending[f] = fetch(`${DATA_BASE}${f}.json`, { cache: 'no-store' })
      .then(r => (r.ok ? r.json() : null)).catch(() => null).then(d => { S.feeds[f] = d; delete pending[f]; }))));
  }
  

  function pageNeeds(parts) {
    if (S.region === 'europe') return [];
    const p = parts[0];
    if (p === 'extremes') return ['extremes'];
    if (p === 'county') return ['hotspots', 'gauges'];
    if (p === 'hotspot') return ['hotspots'];
    if (p === 'nation' || p === 'area') return ['gauges'];
    if (p === 'about') return ['hotspots', 'coast'];
    return [];
  }
  

  function wantHotspots() {
    if (onEurope() || !(S.area || S.hotSel) || S.feeds.hotspots !== undefined) return;
    need(['hotspots']).then(() => {
      if (onEurope()) return;
      if (S.mapApi) S.mapApi.setHotspots(S.feeds.hotspots ? S.feeds.hotspots.hotspots : []);
      const l = document.getElementById('area-line'); if (l && S.area) l.innerHTML = areaLine();
      const p = document.getElementById('map-panel'); if (p && S.hotSel) p.innerHTML = hotspotPanel(S.hotSel);
    });
  }
  const K = () => S.feeds.knowledge;
  const county = slug => (K() ? K().counties.find(c => c.slug === slug) : null);
  const rollCounty = slug => S.feeds.rollup && S.feeds.rollup.counties.find(c => c.slug === slug);
  

  

  const RANK = { green: 0, yellow: 1, orange: 2, red: 3 };
  function warningLevels() {
    const r = S.feeds.rollup; if (!r) return {};
    const now = Date.now(), out = {};
    for (const c of r.counties) {
      if (!RANK[c.level]) continue;
      const top = (c.warnings || []).filter(w => w.level === c.level);
      out[c.slug] = { level: c.level, n: (c.warnings || []).length, later: top.length > 0 && top.every(w => w.onset && new Date(w.onset).getTime() > now) };
    }
    return out;
  }
  function warningKey() {
    const r = S.feeds.rollup, w = S.feeds.warnings; if (!r) return '';
    const lv = warningLevels();
    const counts = { red: 0, orange: 0, yellow: 0 }, later = Object.values(lv).filter(v => v.later).length;
    Object.values(lv).forEach(v => { counts[v.level]++; });
    const parts = ['red', 'orange', 'yellow'].filter(k => counts[k]).map(k => `<span><span class="sw ${k}"></span>${counts[k]} ${k}</span>`);
    const marine = w && w.met_eireann ? w.met_eireann.filter(x => x.marine) : [];
    const ni = r.counties.filter(c => c.level === 'unknown').length;
    return `<span><b>Warnings</b> (Met Éireann)</span>${parts.length ? parts.join('') : '<span>none in force for any county</span>'}${later ? `<span><span class="sw later"></span>${later} not started yet</span>` : ''}${marine.length ? `<span>· marine: ${esc(marine.map(x => x.event).join(', '))}</span>` : ''}${ni ? `<span class="muted">· ${ni} NI counties: Met Office warnings on the Warnings tab</span>` : ''}`;
  }
  function countyPanel(slug) {
    const c = rollCounty(slug); const k = county(slug); if (!c || !k) return '';
    const ws = (c.warnings || []).slice().sort((a, b) => (RANK[b.level] || 0) - (RANK[a.level] || 0));
    return `<div class="row between"><h3>${esc(k.name)}</h3>${levelChip(c.level)}</div>
      ${ws.length ? `<ul class="list">${ws.map(w => `<li><span><b>${esc(w.event)}</b> <span class="level ${esc(w.level)}">${esc(w.level)}</span><div class="sub">${w.onset ? fmtT(w.onset) : '?'} to ${w.expires ? fmtT(w.expires) : '?'}${w.onset && new Date(w.onset).getTime() > Date.now() ? ' · not started yet' : ''}</div><div class="tiny">${esc((w.description || '').slice(0, 360))}${(w.description || '').length > 360 ? '…' : ''}</div></span></li>`).join('')}</ul>` : `<p class="tiny">${esc(c.level_basis || '')}</p>`}
      <p class="tiny"><a href="#/county/${esc(slug)}">The county page</a></p>`;
  }
  function selectCounty(slug) {
    S.hotSel = null; S.mapSel = null; S.countySel = slug;
    if (S.mapApi) { S.mapApi.select(null); S.mapApi.selectHotspot(null); }
    const p = document.getElementById('map-panel'); if (p) p.innerHTML = countyPanel(slug);
  }

  

  const crumbs = parts => `<div class="crumbs">${parts.map((p, i) => p.href && i < parts.length - 1 ? `<a href="${p.href}">${esc(p.t)}</a> ›` : `<span>${esc(p.t)}</span>`).join(' ')}</div>`;

  

  function sourceNames() {
    return { met_eireann_latest: 'Met Éireann observations', opw: 'OPW gauges', met_office_aws: 'Met Office observations (Northern Ireland and Great Britain)', marine_institute: 'Marine Institute buoys', mi_coastal: 'Marine Institute coastal stations', met_eireann_warnings: 'Met Éireann CAP feed', camp: 'Met Éireann climate stations (CAMP)', radar_uk: 'Met Office radar', satellite: 'Meteosat', sea_forecast: 'Marine Institute tide and surge', wave_model: 'Open-Meteo waves', meteoalarm: 'MeteoAlarm feed (Met Office, Environment Agency, Met Éireann)',
      ea: 'Environment Agency gauges', sepa: 'SEPA gauges', nrw: 'Natural Resources Wales', cco: 'Channel Coastal Observatory', radar_opera: 'European radar (OPERA)', off_1: 'MeteoAlarm feed (Europe)', metar: 'Airport reports (METAR)', off_2: 'European rain gauges', off_3: 'European river gauges' };
  }

  function sourceStatus() {
    const st = S.feeds.status; if (!st) return '';
    const NAME = sourceNames();
    const items = dsItems(st, NAME);
    const probs = items.filter(i => i.s && i.s !== 'fresh' && i.s !== 'not configured').sort((a, b) => DS_ORDER.indexOf(a.s) - DS_ORDER.indexOf(b.s));
    if (!items.length) return `<div class="status-bar ds-line"><b>Data sources</b>: no source status received · updated ${ago(st.generated_at)}. ${DS_GAP}</div>`;
    

    

    if (!isEnth()) {
      if (!probs.length) return `<div class="status-bar ds-line"><b>Data sources</b>: no problems found · updated ${ago(st.generated_at)}</div>`;
      return `<div class="status-bar ds-line"><b>Data sources</b>: ${probs.map(i => `${esc(i.name)}: ${dsBadge(i)}${dsWhy(i)}`).join('; ')} · updated ${ago(st.generated_at)}. ${DS_GAP} <a href="#/about">Sources</a></div>`;
    }
    const wave = st.sources.wave_model && st.sources.open_meteo ? ` · ${st.sources.open_meteo.calls_today} of ${st.sources.open_meteo.daily_cap} calls today` : '';
    return `<div class="status-bar ds-line"><b>Data sources</b> · built ${ago(st.generated_at)}${probs.length ? `. ${DS_GAP}` : ''} ${items.map(i => `<span class="ds ds-${DS_CLASS[i.s] || 'unchecked'}">${esc(i.name)}: ${i.s ? dsBadge(i, true) : `read ${ago(i.v.last_success)}`}${i.k === 'wave_model' ? wave : ''}</span>`).join(' ')}</div>`;
  }

  

  

  const DS = { fresh: ['✓', 'Fresh'], partial: ['◐', 'Partly available'], late: ['◷', 'Late'], unavailable: ['✕', 'Unavailable'],
    'not configured': ['–', 'Not configured'], notfresh: ['◷', 'Late or partly available'] };
  const DS_CLASS = { fresh: 'fresh', partial: 'partial', late: 'late', notfresh: 'late', unavailable: 'unavailable', 'not configured': 'notconf' };
  const DS_ORDER = ['unavailable', 'late', 'notfresh', 'partial'];
  const DS_GAP = 'A late or missing source is not a sign of calm, dry or safe weather.';
  const dsAge = s => { if (s == null) return ''; const m = Math.round(s / 60); return m < 60 ? `${m} min` : m < 2880 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `${Math.round(m / 1440)} d`; };
  

  

  

  function dsOf(k, v, gen) {
    const lim = v.limit_s;
    

    const el = dsAgeNow(gen, 0) || 0;
    const comps = Object.fromEntries(Object.entries(v.components || {}).map(([ck, c]) => [ck, dsNow(c, lim, el)]));
    const conf = Object.values(comps).filter(c => c.state !== 'not configured');
    const out = { k, v, comps, bad: conf.filter(c => c.state !== 'fresh').length, conf: conf.length, checked: true };
    if (v.state && DS[v.state]) {
      const age = dsAgeNow(v.last_data, v.data_age_s, el);
      let s = v.state;
      

      

      

      if (conf.length && (s === 'fresh' || s === 'partial')) {
        const fresh = conf.filter(c => c.state === 'fresh').length;
        s = fresh === conf.length ? 'fresh' : conf.every(c => c.state === 'unavailable') ? 'unavailable' : fresh ? 'partial' : 'late';
      } else if (s === 'fresh' && !conf.length && lim && age != null && age > lim) s = 'late';
      return { ...out, s, last: v.last_data, age };
    }
    if (v.data_state) {
      const age = dsAgeNow(v.last_observation, v.data_age_min != null ? v.data_age_min * 60 : null, el);
      let s = v.data_state === 'lost' ? 'late' : DS[v.data_state] ? v.data_state : 'unavailable';
      if (s === 'fresh' && age != null && age > RADAR_EU_FRESH_S) s = 'late';
      return { ...out, s, last: v.last_observation, age };
    }
    if (v.key_state === 'waiting for key') return { ...out, s: 'not configured' };
    const readAge = dsAgeNow(v.last_success, null, el);
    if (!('limit_s' in v)) return v.last_success || v.last_attempt ? { ...out, s: null, checked: false, readAge } : null;
    if (!v.last_success) return { ...out, s: 'unavailable', checked: false };
    

    

    

    const ageNow = v.age_s != null ? v.age_s + el : null;
    if (v.stale || (lim && ((ageNow != null && ageNow > lim) || (readAge != null && readAge > lim)))) return { ...out, s: PUBLIC_MULTI.includes(k) ? 'notfresh' : 'late', checked: false, readAge };
    return { ...out, s: null, checked: false, readAge };
  }
  

  const dsAgeNow = (t, published, el) => { const ms = t ? Date.parse(t) : NaN; return Number.isFinite(ms) ? Math.max(0, Math.round((Date.now() - ms) / 1000)) : published != null ? published + (el || 0) : null; };
  const dsNow = (c, lim, el) => { const age = dsAgeNow(c.last_data, c.data_age_s, el); const l = c.limit_s || lim;
    return { ...c, data_age_s: age, state: c.state === 'fresh' && l && age != null && age > l ? 'late' : c.state }; };
  

  const RADAR_EU_FRESH_S = 40 * 60;
  

  const PUBLIC_MULTI = ['mi_coastal', 'satellite', 'off_2', 'off_3'];
  const dsItems = (st, NAME) => Object.entries(st.sources).filter(([k, v]) => v && typeof v === 'object').map(([k, v]) => {
    const i = dsOf(k, v, st.generated_at); return i && { ...i, name: NAME[k] || DS_NAME[k] || k }; }).filter(Boolean);
  const DS_NAME = { gb_baseline: 'Environment Agency gauges, the year baseline', nrw: 'Natural Resources Wales', met_eireann_yesterday: 'Met Éireann daily values (yesterday)' };
  const dsBadge = (i, withAge) => `<span class="ds-s ds-${DS_CLASS[i.s]}"><span class="ds-sym" aria-hidden="true">${DS[i.s][0]}</span> ${DS[i.s][1]}</span>${withAge && i.checked && i.age != null && i.s !== 'not configured' ? `, data ${dsAge(i.age)} old` : ''}`;
  

  const dsWhy = i => i.s === 'partial' && i.conf ? ` (${i.bad} of ${i.conf} parts not fresh)` : (i.s === 'late' || i.s === 'notfresh') && i.checked && i.age != null ? `, data ${dsAge(i.age)} old` : (i.s === 'late' || i.s === 'notfresh') && i.readAge != null ? `, last read ${dsAge(i.readAge)} ago` : '';
  

  

  function dataSourcesCard(st) {
    const NAME = sourceNames();
    const rows = dsItems(st, NAME).map(i => {
      const v = i.v;
      const data = !i.checked ? (v.last_success ? `data age not checked (read ${esc(ago(v.last_success))})` : 'nothing read yet')
        : i.s === 'not configured' ? '—' : i.last ? `${esc(fmtT(i.last))}, ${dsAge(i.age)} old` : v.state_rule && !('limit_s' in v) ? 'no time limit' : 'no valid data held';
      const att = v.last_attempt ? `${esc(fmtT(v.last_attempt))}${v.last_attempt_ok === false ? ', failed' : ', ok'} (read ${esc(ago(v.last_attempt))})` : (v.last_success ? `read ${esc(ago(v.last_success))}` : '—');
      const parts = Object.entries(i.comps).filter(([, c]) => c.state === 'late' || c.state === 'unavailable' || c.last_attempt_ok === false).map(([ck, c]) =>
        `<li>${esc(ck)}: ${dsBadge({ s: c.state })}${c.last_data ? `, last data ${esc(fmtT(c.last_data))}, ${dsAge(c.data_age_s)} old` : ', no valid data held'}${c.last_attempt_ok === false ? `, last attempt failed${c.last_attempt_note || c.note ? `: ${esc(c.last_attempt_note || c.note)}` : ''}` : ''}</li>`).join('');
      const nc = Object.entries(i.comps).filter(([, c]) => c.state === 'not configured').map(([ck]) => esc(ck));
      return `<tr><td class="ds-src">${esc(i.name)}</td><td data-label="State">${i.s ? dsBadge(i) : '<span class="ds-s ds-unchecked">not checked</span>'}</td><td class="tiny" data-label="Last valid data">${data}</td><td class="tiny" data-label="Last attempt">${att}</td><td class="tiny note" data-label="Note">${esc(v.last_attempt_note || v.latest_day_held || '')}${parts ? `<ul class="ds-parts">${parts}</ul>` : ''}${nc.length ? `<div>Not configured: ${nc.join(', ')}</div>` : ''}</td></tr>`;
    }).join('');
    return `<div class="card enth" id="data-sources"><h3>Data sources</h3><p class="tiny">${DS.fresh[0]} ${DS.fresh[1]}: the newest valid data within the source's limit. ${DS.partial[0]} ${DS.partial[1]}: some parts are not. ${DS.late[0]} ${DS.late[1]}: the newest valid data is past the limit. ${DS.unavailable[0]} ${DS.unavailable[1]}: no valid data held. ${DS['not configured'][0]} ${DS['not configured'][1]}: waiting for its key. A source without a state is checked only by the time of its last read, which says nothing about the data's own age; for such a source Late means the age the box measures, counted on to now, is past its limit; that age may be its last read's, not its data's. ${DS_GAP}</p><div class="scroll"><table class="feedstatus ds-table"><tr><th>Source</th><th>State</th><th>Last valid data</th><th>Last attempt</th><th>Note</th></tr>${rows}</table></div>`;
  }

  function tile(label, w, icon, unitText, href) {
    const inner = w && num(w.value)
      ? `${num(w.value_kmh) && !isEnth() ? `<div class="val">${esc(Math.round(w.value_kmh))}<small> km/h</small><small>(${esc(w.value)}${esc(unitText)})</small></div>`
        : `<div class="val">${esc(w.value)}<small>${esc(unitText)}</small>${num(w.value_kmh) ? `<small>(${esc(w.value_kmh)} km/h)</small>` : ''}</div>`}
         <div class="where">${esc(w.station_name)}, ${esc(w.county_name)}</div>
         ${w.source === 'camp' ? `<div class="tiny"><span class="chip camp" title="Met Éireann's one-minute climate-station data, not yet quality-controlled">${esc(CAMP_LABEL)}</span></div>` : ''}
         ${w.tied_with && w.tied_with.length ? `<div class="tiny">Tied with ${esc(w.tied_with.map(t => t.station_name).join(', '))}</div>` : ''}
         <div class="tiny">${esc(w.observed_at ? fmtT(w.observed_at) : plainZ(w.period || ''))}</div>
         <div class="enth basis">${esc(w.basis || '')}${w.flag ? ' · ' + esc(w.flag) : ''} · ${esc(w.source)}</div>`
      : `<div class="unavail">UNAVAILABLE</div><div class="tiny">${esc((w && w.reason) || 'no data')}</div>`;
    const t = `${ill(icon)}<div class="lab">${esc(label)}</div>${inner}`;
    return href ? `<a class="tile hero" href="${href}">${t}</a>` : `<div class="tile hero">${t}</div>`;
  }

  

  

  

  function niFeedLine(product) {
    const f = product && product.ni_feed;
    if (!f) return '';
    if (f.waiting) return `<p class="tiny ni-feed"><b>Northern Ireland:</b> waiting for the Met Office's first hour of today. Their data runs about two hours behind; the newest hour held is ${esc(f.newest_hour_text)} (${esc(f.stations_at_newest_hour)} station${f.stations_at_newest_hour === 1 ? '' : 's'}).</p>`;
    if (f.held_to_text && product.kind === 'today_so_far') return `<p class="tiny ni-feed">Northern Ireland readings run to ${esc(f.held_to_text)} (the Met Office runs about two hours behind).</p>`;
    if (!f.newest_hour_held) return `<p class="tiny ni-feed"><b>Northern Ireland:</b> ${esc(f.reason || 'no Met Office data held')}.</p>`;
    return '';
  }

  

  function campFeedLine(product) {
    const f = product && product.camp_feed;
    if (!f) return '';
    const held = f.newest_minute_held ? `held to ${fmtT(f.newest_minute_held)}` : 'none held yet';
    return `<p class="tiny camp-feed"><b>Met Éireann climate stations (CAMP):</b> ${esc(f.stations_listed)} stations, one-minute data, preliminary and not quality-controlled; ${esc(held)}. ${esc(f.lag)}.</p>`;
  }

  function extremesTiles(product) {
    if (!product || !product.island || !product.island.lowest_pressure) return '<div class="card muted">No extremes published yet.</div>';
    const i = product.island;
    return `<div class="grid wide">
      ${tile('Lowest pressure', i.lowest_pressure, 'pressure', ' hPa', '#/extremes')}
      ${tile('Highest gust', i.highest_gust, 'gust', ' kt', '#/extremes')}
      ${tile('Wettest', i.wettest, 'rain', ' mm', '#/extremes')}
      ${tile('Warmest', i.warmest, 'hot', ' °C', '#/extremes')}
      ${tile('Coldest', i.coldest, 'cold', ' °C', '#/extremes')}
      ${tile('Coldest grass', i.coldest_grass, 'cold', ' °C', '#/extremes')}
    </div>`;
  }

  

  

  const COMPASS16 = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  const compass = d => num(d) ? COMPASS16[Math.round(((d % 360) + 360) % 360 / 22.5) % 16] : '';
  const KT_KMH = 1.852;
  const SRC_SHORT = { met_eireann: 'Met Éireann', met_office_aws: 'Met Office', marine_institute: 'Buoy', mi_coastal: 'MI coastal', camp: 'CAMP', metar: 'METAR' };

  

  const shortDay = day => { if (!day) return ''; const d = new Date(day + 'T12:00:00Z'); return new Intl.DateTimeFormat('en-IE', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(d); };
  function extremesTable(ex) {
    if (!ex) return '<div class="card muted">No extremes published yet.</div>';
    const a = exProduct(ex.today_so_far) || {}, b = exProduct(ex.complete_day) || {};   

    const rows = [['Lowest pressure', 'lowest_pressure', ' hPa'], ['Highest gust', 'highest_gust', ' kt'], ['Wettest', 'wettest', ' mm'],
      ['Warmest', 'warmest', ' °C'], ['Coldest', 'coldest', ' °C'], ['Coldest grass', 'coldest_grass', ' °C']];
    

    

    const kmhOf = (w, unit) => (num(w.value_kmh) ? w.value_kmh : String(unit).trim() === 'kt' ? Math.round(w.value * KMH_PER_KT) : null);
    const pHint = (w, unit) => (isEnth() || String(unit).trim() !== 'hPa' ? '' : w.value >= 1020 ? ' <span class="tiny">high pressure, usually settled</span>' : w.value <= 1000 ? ' <span class="tiny">low pressure, often unsettled</span>' : '');
    const cell = (w, unit) => w && num(w.value)
      ? `${num(kmhOf(w, unit)) && !isEnth() ? `<b class="xv">${esc(Math.round(kmhOf(w, unit)))} km/h</b> <span class="tiny">${esc(w.value)}${esc(unit)}</span>` : `<b class="xv">${esc(w.value)}${esc(unit)}</b>${num(kmhOf(w, unit)) ? ` <span class="tiny">${esc(kmhOf(w, unit))} km/h</span>` : ''}${pHint(w, unit)}`}<div class="sub"><a href="#/" data-sel="${esc(w.station)}">${esc(w.station_name)}</a>${w.source === 'camp' ? ' <span class="chip camp">CAMP</span>' : ''}, ${esc(w.county_name || '')}</div>${w.tied_with && w.tied_with.length ? `<div class="tiny" title="${esc(w.tied_with.map(t => t.station_name).join(', '))}">${w.tied_with.length > 2 ? `tied with ${w.tied_with.length} others` : `tied with ${esc(w.tied_with.map(t => t.station_name).join(', '))}`}</div>` : ''}`
      : `<span class="na">UNAVAILABLE</span><div class="tiny">${esc((w && w.reason) || 'no data')}</div>`;
    return `<div class="card xt"><div class="scroll"><table>
        <tr><th></th><th>Today so far<div class="tiny">${esc(shortDay(a.day))}</div></th><th>Yesterday<div class="tiny">${esc(shortDay(b.day))}, complete</div></th></tr>
        ${rows.map(([lab, k, u]) => `<tr><th scope="row">${esc(lab)}</th><td>${cell(a.island && a.island[k], u)}</td><td>${cell(b.island && b.island[k], u)}</td></tr>`).join('')}
      </table></div>
      <p class="tiny">One day runs ${isEnth() ? 'midnight to midnight UTC' : 'midnight to midnight GMT'} (Irish time in winter; 01:00 to 01:00 Irish summer time). Today's values are from the hours held so far; ${onIreland() ? 'Northern Ireland runs' : 'Northern Ireland and Great Britain run'} about two hours behind and CAMP about an hour.${a.scope === 'gb' ? ' Great Britain stations only (Met Office).' : a.scope === 'all' ? ` Ireland and Great Britain together; gusts from Ireland${a.metar_gust_airports ? " and the Great Britain airports' METARs" : ' only'}.` : ''}${a.scope === 'gb' && a.metar_gust_airports ? " Gusts: the airports' METARs." : ''} <a href="#/extremes">Full tables →</a></p></div>`;
  }

  function stationPanel(s) {
    if (!s) return '<p class="tiny">Tap a station for its readings.</p>';
    const kmh = v => num(v) ? ` (${Math.round(v * KT_KMH)} km/h)` : '';
    const row = (lab, val, basis) => `<tr><th scope="row">${esc(lab)}</th><td>${val}${basis ? `<div class="tiny">${esc(basis)}</div>` : ''}</td></tr>`;
    const v = (x, u, d = 1) => num(x) ? `${esc(x.toFixed(d))}${esc(u)}` : '<span class="na">not reported</span>';
    const c = county(s.county);
    const wind = num(s.wind_kt)
      ? (Math.round(s.wind_kt) === 0 ? 'calm' : `${num(s.wind_dir_deg) ? `${esc(compass(s.wind_dir_deg))} (${esc(Math.round(s.wind_dir_deg))}°) ` : ''}${esc(speed(s.wind_kt))}`)
      : '<span class="na">not reported</span>';
    return `<div class="row between"><h3>${esc(s.name)}</h3><span class="chip${s.source === 'camp' ? ' camp' : ''}">${esc(SRC_SHORT[s.source] || s.source)}</span></div>
      <p class="tiny">${c ? `<a href="#/county/${esc(s.county)}">${esc(c.name)}</a> · ` : ''}${esc(fmtT(s.observed_at))} (${esc(ago(s.observed_at))})${s.stale ? ' <span class="chip stale">stale</span>' : ''}${num(s.elevation_m) ? ` · ${esc(s.elevation_m)} m` : ''}</p>
      <table class="kv">
        ${s.t_held ? row('Temperature', `<span class="chip stale">${s.t_held === 'rejected' ? 'rejected' : 'held for review'}</span>`, s.t_flag) : row('Temperature', v(s.t_c, ' °C'))}
        ${row('Dew point', v(s.td_c, ' °C'), s.td_basis)}
        ${num(s.rh_pct) ? row('Humidity', v(s.rh_pct, '%', 0)) : ''}
        ${s.source === 'camp' ? '' : row('Wind', wind, s.wind_basis)}
        ${num(s.gust_kt) ? row('Gust', `${esc(speed(s.gust_kt))}${s.gust_flag === 'ceiling' ? ' <span class="chip stale">at least: possible sensor ceiling</span>' : ''}`, s.gust_basis) : num(s.gust_under_kt) ? row('Gust', `under ${esc(s.gust_under_kt)} kt`, s.gust_basis) : ''}
        ${num(s.wind_max1_kt) ? row('Wind, 1-min peak', `${esc(speed(s.wind_max1_kt))}${s.wind_max1_at ? ` at ${esc(s.wind_max1_at.slice(11, 16))}Z` : ''}`, s.wind_max1_basis) : ''}
        ${s.source === 'metar' && !num(s.gust_kt) ? row('Gust', 'none reported', s.gust_basis) : ''}
        ${s.source === 'camp' ? '' : row('Pressure', v(s.msl_hpa, ' hPa'), s.msl_basis)}
        ${s.source === 'metar' && num(s.qnh_hpa) ? row('QNH', v(s.qnh_hpa, ' hPa', 0), 'the altimeter setting the airport reports, not MSL pressure') : ''}
        ${num(s.rain_mm) ? row('Rain', v(s.rain_mm, ' mm'), s.rain_period) : ''}
        ${num(s.rain_24h_mm) ? row('Rain, 24 h', `${v(s.rain_24h_mm, ' mm')}${s.rain_24h_complete ? '' : ` <span class="chip stale">${esc(s.rain_24h_hours)} of 24 h</span>`}`, s.rain_24h_basis) : (s.rain_24h_basis ? row('Rain, 24 h', '<span class="na">not held</span>', s.rain_24h_basis) : '')}
        ${num(s.rain_today_mm) ? row('Rain today', v(s.rain_today_mm, ' mm'), "the day total, from local midnight") : ''}
        ${s.rain_warning ? row('Rain since warning', num(s.rain_since_warning_mm) ? `${v(s.rain_since_warning_mm, ' mm')}${s.rain_since_warning_complete ? '' : ` <span class="chip stale">${esc(s.rain_since_warning_hours)} of ${esc(s.rain_since_warning_elapsed)} h</span>`} <span class="chip ${esc(s.rain_warning.level)}">${esc(s.rain_warning.event)}</span>` : `<span class="na">${esc(s.rain_warning.status === 'before_onset' ? 'starts ' + s.rain_warning.starts_local : 'not held')}</span> <span class="chip ${esc(s.rain_warning.level)}">${esc(s.rain_warning.event)}</span>`, s.rain_since_warning_basis) : ''}
        ${s.rain_warning && num(s.rain_since_warning_partial_mm) ? row('This hour so far', `${v(s.rain_since_warning_partial_mm, ' mm')} <span class="tiny">${esc(s.rain_since_warning_partial_minutes)} min</span>`, 'the hour still filling, not in the total since the warning') : ''}
        ${num(s.grass_c) ? row('Grass', v(s.grass_c, ' °C')) : ''}
        ${num(s.wave_m) ? row('Wave height', v(s.wave_m, ' m')) : ''}
        ${s.weather ? row('Weather', esc(s.weather), 'as Met Éireann reports it') : ''}
      </table>
      ${s.not_measured && s.not_measured.length ? `<p class="tiny">Not measured at this station: ${esc(s.not_measured.join(', '))}.</p>` : ''}
      ${s.label ? `<p class="tiny">${esc(s.label)}: ${s.source === 'metar' ? "the airport's own report (aviationweather.gov, public domain), not the Met Office station network" : "Met Éireann's one-minute data, not quality-controlled"}.</p>` : ''}
      <p class="tiny enth">Position: ${esc(s.position_basis || '')} · ${esc(s.lat)}, ${esc(s.lon)}</p>`;
  }

  

  

  

  function mapSummary() {
    const ex = S.feeds.extremes || S.feeds.extremes_summary;
    const i = ((exProduct(ex && ex.today_so_far) || {}).island) || {};
    const ok = w => w && num(w.value);
    const parts = [];
    if (ok(i.coldest) && ok(i.warmest)) parts.push(`${Math.round(i.coldest.value)} to ${Math.round(i.warmest.value)} °C`);
    if (ok(i.highest_gust)) parts.push(`strongest gust ${i.highest_gust.unit === 'kt' ? speed(i.highest_gust.value) : esc(i.highest_gust.value) + ' ' + esc(i.highest_gust.unit || '')} at ${esc(i.highest_gust.station_name || '')}`);
    if (ok(i.wettest)) parts.push(i.wettest.value >= 0.2 ? `wettest ${esc(i.wettest.value)} mm at ${esc(i.wettest.station_name || '')}` : 'no rain measured');
    const n = Object.keys(warningLevels()).length;
    const ni = (((S.feeds.meteoalarm || {}).counts) || {}).northern_ireland_met_office;
    const w = !S.feeds.rollup ? '' : n === 0 && !ni ? 'No weather warning in force.'
      : `${n ? `${n} count${n === 1 ? 'y' : 'ies'} under a Met Éireann warning` : 'No Met Éireann warning'}${num(ni) && ni ? `; ${ni} Met Office warning${ni === 1 ? '' : 's'} for Northern Ireland` : ''}.`;
    if (!parts.length && !w) return '';
    return `<p class="mapsummary">${parts.length ? `<b>Today so far:</b> ${parts.join(' · ')}. ` : ''}${w}</p>`;
  }

  function pageHome() {
    if (onEurope()) return pageEuropeHome();   

    const m = S.feeds.map;
    const reg = region().map;
    const mapCard = (m && coast() && window.AIWMap)
      ? `<div class="card mapcard">
          <div class="maphead row between"><h1>${esc(reg.title)}</h1><span class="tiny" id="map-count"></span></div>
          ${mapSummary()}
          <div class="mapmode" role="group" aria-label="Map layer">
            <button type="button" data-mode="stations" aria-pressed="${S.mapMode === 'stations'}">Stations</button>
            <button type="button" data-mode="iso" aria-pressed="${S.mapMode === 'iso'}"${isoReady(m, 'iso') ? '' : ` disabled title="${esc(isoWhyNot(m, 'iso'))}"`}>${word('Temperature lines', 'Isotherms')}</button>
            <button type="button" data-mode="wind" aria-pressed="${S.mapMode === 'wind'}"${isoReady(m, 'wind') ? '' : ` disabled title="${esc(isoWhyNot(m, 'wind'))}"`}>Wind</button>
            <button type="button" data-mode="radar" aria-pressed="${S.mapMode === 'radar'}"${picReady('radar') ? '' : ` disabled title="${esc(picWhyNot('radar'))}"`}>Radar</button>
            <button type="button" data-mode="sat" aria-pressed="${S.mapMode === 'sat'}"${picReady('sat') ? '' : ` disabled title="${esc(picWhyNot('sat'))}"`}>Satellite</button>
          </div>
          <div id="map-value" class="mapmode mapvalue" role="group" aria-label="Value at each station"${valueModes(S.mapMode) ? '' : ' hidden'}>
            <button type="button" data-value="temp" aria-pressed="${S.mapValue === 'temp'}">Temp</button>
            <button type="button" data-value="rain" aria-pressed="${S.mapValue === 'rain'}">Rain 1 h</button>
            <button type="button" data-value="rain24" aria-pressed="${S.mapValue === 'rain24'}">Rain 24 h</button>
            <button type="button" data-value="pressure" aria-pressed="${S.mapValue === 'pressure'}">Pressure</button>
            <button type="button" data-value="gust" aria-pressed="${S.mapValue === 'gust'}">Gusts</button>
            <button type="button" data-value="since" aria-pressed="${S.mapValue === 'since'}">Since warning</button>
          </div>
          <div id="flow-sel" class="mapmode flowsel" role="group" aria-label="Wind flow"${S.mapMode === 'wind' ? '' : ' hidden'}><span class="tiny">Wind flow:</span><button type="button" data-flow="on" aria-pressed="${flowOn()}">Model</button><button type="button" data-flow="off" aria-pressed="${!flowOn()}">Off</button></div>
          ${areaControl()}
          <div class="mapbox"><svg class="mesomap" role="img" aria-label="${esc(reg.aria)}"></svg>
            <div id="map-chip" class="mapchip tiny" aria-hidden="true" hidden></div>
            <div class="zoom"><button type="button" data-zoom="in" aria-label="Zoom in">+</button><button type="button" data-zoom="out" aria-label="Zoom out">−</button><button type="button" data-zoom="reset" aria-label="${esc(reg.whole)}">⤢</button></div></div>
          ${zoomChip(S.area ? (areaInfo() || {}).name : '', 'data-area-all', 'area-chip')}
          <div id="pic-bar" class="picbar"${isPic(S.mapMode) && picReady(S.mapMode) ? '' : ' hidden'}>${picBar(S.mapMode)}</div>
          <div id="flow-bar" class="picbar" hidden></div>
          <div id="map-notes" class="mapnotes tiny" aria-live="polite"${mapNotes().length ? '' : ' hidden'}>${mapNotesHtml()}</div>
          <div id="iso-key" class="isokey tiny"${keyShown(m, S.mapMode) ? '' : ' hidden'}>${isoKey(m, S.mapMode)}</div>
          <div class="mapkey tiny lay-only">
            <svg viewBox="0 0 280 64" class="keyplot keypic" role="img" aria-label="How to read a station on the map">
              <path d="M140,42L140,16M140,16l10,3M140,20l10,3" class="barb"/><circle cx="140" cy="42" r="4.5" class="dot"/>
              <text x="132" y="39" text-anchor="end" class="t">12</text><text x="132" y="55" text-anchor="end" class="td">9</text>
              <text x="148" y="39" class="p">1013</text><text x="148" y="55" class="rr">0.4</text>
              <text x="4" y="39" class="t">temperature °C →</text><text x="4" y="55" class="td">dew point °C →</text>
              <text x="276" y="39" text-anchor="end" class="p">← air pressure</text><text x="276" y="55" text-anchor="end" class="rr">← rain, mm</text>
              <text x="156" y="12">← the wind blows from here</text>
            </svg>
            <span>Each station shows its temperature; zoom in to see the rest of it. The line points to where the wind is coming from: the more feathers, the stronger the wind. A square is a buoy at sea.</span>
          </div>
          <div class="mapkey tiny enth">
            <svg viewBox="0 0 120 44" class="keyplot" aria-hidden="true"><path d="M60,22L60,0M60,0l10,3M60,4l10,3" class="barb"/><circle cx="60" cy="22" r="4.5" class="dot"/><text x="53" y="19" text-anchor="end" class="t">12</text><text x="53" y="34" text-anchor="end" class="td">9</text><text x="67" y="19" class="p">1013</text><text x="67" y="34" class="rr">0.4</text></svg>
            <span>${onIreland() ? 'Across the whole island' : 'Across the map'} each station shows its temperature, or the value chosen above it; zoom in for its full plot.${onIreland() ? '' : ' <b>UK stations:</b> the Met Office\u2019s one-minute open data aggregated here (temperature, dew point, humidity, pressure, rain, wind; no gust in the feed), observed at the stations; British Crown copyright 2024-2025, the Met Office, is licensed under CC BY-SA. The UK nations\u2019 outlines are the Office for National Statistics\u2019 (OGL v3), for reference only.'} <b class="t">Temperature</b> and <b class="td">dew point</b> °C on the left, <b class="p">pressure</b> hPa top right, <b class="rr">rain</b> mm bottom right; the barb points into the wind (a full feather 10 kt, a half 5). ■ a buoy (hollow, a Marine Institute coastal station), dashed a CAMP station. A dot is a station with no room to show: zoom in. Faded is past its source's freshness limit. Tap a station for all its readings. Relief from the Copernicus DEM.</span>
          </div>
          <div id="warn-key" class="wkey tiny">${warningKey()}</div>
          <p class="tiny" id="map-ages">${esc(mapAgeLine(m))}</p>
          <p class="tiny pub-cooley">Cooley Peninsula: <a href="https://cooleyweather.com" rel="noopener">cooleyweather.com</a></p>
          <div id="area-line" class="tiny arealine"${S.area ? '' : ' hidden'}>${areaLine()}</div>
          <div id="map-panel" class="map-panel">${S.hotSel ? hotspotPanel(S.hotSel) : stationPanel(S.mapSel && m.stations.find(s => s.id === S.mapSel))}</div>
        </div>`
      : `<div class="card muted">The station map has not been published yet.</div>`;
    return `${mapCard}
      <h2 style="margin:22px 0 8px">Extremes, today and yesterday</h2>
      ${exScopeControl()}
      ${extremesTable(S.feeds.extremes || S.feeds.extremes_summary)}
      ${islandSummary()}`;
  }

  

  

  

  const levelAll = () => (S.region === 'ireland' ? 'Ireland' : (region().map || {}).all || region().name);
  function zoomChip(name, attr, id) {
    return `<p class="zoomchip tiny"${id ? ` id="${id}"` : ''}${name ? '' : ' hidden'}>Zoomed to <b>${esc(name || '')}</b> · <button type="button" class="linkbtn" ${attr}>Show all ${esc(levelAll())}</button></p>`;
  }
  const areaInfo = () => ((regionCounties() || S.nations) && window.AIWMap ? window.AIWMap.areaOf(regionCounties(), S.area, S.nations, S.areas) : null);
  function areaControl() {
    const sel = (kind, slug) => (S.area && S.area.kind === kind && S.area.slug === slug ? ' selected' : '');
    if (region().map.zoom === 'nations') {
      

      const n = S.nations; if (!n) return '';
      const order = ['northern_ireland', 'scotland', 'england', 'wales'].filter(k => n.nations[k]);
      return `<div class="areabar row between wrap"><label class="tiny" for="area-sel">Zoom to</label>
      <select id="area-sel" data-area aria-label="Zoom to Ireland or a UK nation"><option value=""${S.area ? '' : ' selected'}>${esc(region().map.all)}</option>
      <option value="island:ireland"${sel('island', 'ireland')}>Ireland</option>
      ${order.map(k => `<option value="nation:${k}"${sel('nation', k)}>${esc(n.nations[k].name)}</option>`).join('')}
      ${areaGroups(sel)}</select>
      <span class="tiny" id="area-hots"></span></div>`;
    }
    if (region().map.zoom === 'countries') {
      

      const E = S.euCountries; if (!E) return '';
      return `<div class="areabar row between wrap"><label class="tiny" for="area-sel">Zoom to</label>
      <select id="area-sel" data-area aria-label="Zoom to a region or a country of Europe"><option value=""${S.area ? '' : ' selected'}>${esc(region().map.all)}</option>
      <optgroup label="Regions">${Object.entries(E.provinces).map(([k, r]) => `<option value="eu_region:${k}"${sel('eu_region', k)}>${esc(r.name)}</option>`).join('')}</optgroup>
      ${Object.entries(E.provinces).map(([k, r]) => `<optgroup label="${esc(r.name)}">${r.counties.map(c => `<option value="country:${c}"${sel('country', c)}>${esc(E.counties[c].name)}${E.counties[c].level ? ' (its own level)' : ''}</option>`).join('')}</optgroup>`).join('')}</select>
      <span class="tiny" id="area-hots"></span></div>`;
    }
    const c = S.counties; if (!c) return '';
    const provs = Object.entries(c.provinces).sort((a, b) => a[1].name.localeCompare(b[1].name));
    const ctys = Object.entries(c.counties).sort((a, b) => a[1].name.localeCompare(b[1].name));
    return `<div class="areabar row between wrap"><label class="tiny" for="area-sel">Zoom to</label>
      <select id="area-sel" data-area aria-label="Zoom to a county or a province"><option value=""${S.area ? '' : ' selected'}>All Ireland</option>
      <optgroup label="Provinces">${provs.map(([k, p]) => `<option value="province:${k}"${sel('province', k)}>${esc(p.name)}${p.complete ? '' : ' (outlines incomplete)'}</option>`).join('')}</optgroup>
      <optgroup label="Counties">${ctys.map(([k, x]) => `<option value="county:${k}"${sel('county', k)}${x.paths.length ? '' : ' disabled'}>${esc(x.name)}${x.paths.length ? '' : ' (no outline yet)'}</option>`).join('')}</optgroup></select>
      <span class="tiny" id="area-hots"></span></div>`;
  }
  

  

  

  function areaGroups(sel) {
    const A = S.areas; if (!A || !A.nations) return '';
    const opt = (slug, x) => `<option value="area:${slug}"${sel('area', slug)}>${esc(x.name)}</option>`;
    const sorted = o => Object.entries(o).sort((a, b) => a[1].name.localeCompare(b[1].name));
    let out = '';
    for (const nk of ['scotland', 'wales']) {
      const n = A.nations[nk]; if (!n) continue;
      out += `<optgroup label="${esc(n.name)}: ${esc(n.level.toLowerCase())}">${sorted(n.areas).map(([k, x]) => opt(k, x)).join('')}</optgroup>`;
    }
    const en = A.nations.england;
    if (en) {
      out += `<optgroup label="England: regions">${sorted(en.areas).map(([k, x]) => opt(k, x)).join('')}</optgroup>`;
      for (const [rk, r] of sorted(en.areas)) out += `<optgroup label="${esc(r.name)}: counties and unitary authorities">${sorted(r.areas || {}).map(([k, x]) => opt(k, x)).join('')}</optgroup>`;
    }
    return out;
  }
  

  

  

  const NOTE_OPEN = new Set();
  

  const GB_GUST_NOTE = { k: 'gb-gust', short: 'UK gusts: airports only (METAR); other UK stations have no open gust source',
    full: "A Great Britain airport shows its gust when its newest METAR carries a gust group (G), observed and in knots; an airport whose report has none shows no gust, never 0 (tap it: none reported). The Met Office's open one-minute feed has no gust field, so its land stations in Great Britain show none; no other open source qualifies yet (see Sources: Not yet available for Great Britain). Ireland's gusts are Met Éireann's, the buoys' and the CAMP stations' own." };
  function mapNotes() {
    const out = [];
    if (S.mapMode === 'wind' && FLOW.note) out.push(FLOW.note);
    if (onEurope()) {
      if (!S.feeds.off_0) out.push({ k: 'metar', short: 'The METAR feed has not been published yet.', full: '' });
      return out;
    }
    if (!onIreland() && S.mapMode === 'stations' && S.mapValue === 'gust') out.push(GB_GUST_NOTE);
    return out;
  }
  const mapNotesHtml = () => mapNotes().map(n => `<div class="mnote" data-note="${esc(n.k)}"><span class="mnote-t">${esc(n.short)}</span>${n.full
    ? ` <button type="button" class="mnote-i" data-note-i="${esc(n.k)}" aria-expanded="${NOTE_OPEN.has(n.k)}" aria-label="More about this note">ⓘ</button><div class="mnote-full"${NOTE_OPEN.has(n.k) ? '' : ' hidden'}>${esc(n.full)}</div>`
    : ''}</div>`).join('');
  function renderMapNotes() {
    const box = document.getElementById('map-notes'); if (!box) return;
    box.innerHTML = mapNotesHtml(); box.hidden = !box.innerHTML;
    box.onclick = e => {
      const b = e.target.closest('[data-note-i]'); if (!b) return;
      const k = b.dataset.noteI, open = !NOTE_OPEN.has(k);
      if (open) NOTE_OPEN.add(k); else NOTE_OPEN.delete(k);
      b.setAttribute('aria-expanded', String(open));
      const full = b.parentElement.querySelector('.mnote-full'); if (full) full.hidden = !open;
    };
  }
  

  function setMapChip(text) { const c = document.getElementById('map-chip'); if (!c) return; c.textContent = text || ''; c.hidden = !text; }

  function areaLine() {
    const a = areaInfo(); if (!a) return '';
    if (a.kind === 'nation') { const n = S.feeds.map && S.feeds.map.met_office_by_nation ? S.feeds.map.met_office_by_nation[a.slug] : null; return `<b>${esc(a.name)}</b>: ${num(n) ? `${n} Met Office station${n === 1 ? '' : 's'}, one-minute open data aggregated here (observed; no gusts in the feed)` : 'the Met Office stations'}; trouble spots are not added for the UK; the outline is the Office for National Statistics\u2019 (December 2024, ultra generalised, OGL v3), for reference only.`; }
    if (a.kind === 'country' || a.kind === 'eu_region') return euAreaLine(a);
    if (a.kind === 'island') return `<b>Ireland</b>: the island as the Ireland map shows it; zoom in for the station plots, or switch the region to Ireland for the county zoom.`;
    if (a.kind === 'area') return `<b>${esc(a.name)}</b>${a.parent ? `, ${esc(a.parent)}` : ''}: ${esc(a.level || 'an area')} (ONS December 2024 boundary, OGL v3). Zoom in for the station plots; no trouble spot is researched here yet (the Sources page says what is proposed).`;
    const hs = (S.feeds.hotspots ? S.feeds.hotspots.hotspots : []).filter(h => a.counties.includes(h.county));
    const placed = hs.filter(h => h.position), un = hs.filter(h => !h.position);
    const key = [...new Set(placed.map(h => h.hazard))].sort().map(h => `<span class="hzsw" style="background:${window.AIWMap.hazardColour(h)}"></span>${esc(hz(h))}`).join(' ');
    const name = a.kind === 'county' ? `County ${a.name}` : a.name;
    const unText = un.length ? ` <span class="muted">${un.length} not placed (no single place to pin without guessing): ${esc(un.slice(0, 6).map(h => h.name.split(':')[0]).join('; '))}${un.length > 6 ? '; …' : ''}.</span>` : '';
    const incomplete = a.kind === 'province' && !a.complete ? ' Some of its counties have no outline yet (Northern Ireland: OSNI\'s boundary service was unavailable when this release was built).' : '';
    return `<b>${esc(name)}</b>: ${placed.length ? `${placed.length} known trouble spot${placed.length > 1 ? 's' : ''} pinned, each at its named town or village, not the street.` : 'no trouble spot pinned.'}${unText}${incomplete} ${key ? `<span class="hzkey">${key}</span>` : ''} <a href="#/county/${a.kind === 'county' ? a.slug : ''}" ${a.kind === 'county' ? '' : 'hidden'}>County page</a>`;
  }
  

  const euCountry = code => (S.euCountries && S.euCountries.counties[code]) || null;
  

  

  const euCName = code => { const c = euCountry(code); if (c) return c.name;
    const x = Object.values((S.feeds.off_0 || {}).extra || {}).find(e => e.country === code); return x ? x.country_name : code; };
  const euRegionOf = code => { const c = euCountry(code); return c && S.euCountries.provinces[c.region] ? { id: c.region, ...S.euCountries.provinces[c.region] } : null; };
  

  

  function euTap(code) {
    const c = euCountry(code); if (!c) return;
    if (c.level && REGIONS[c.level] && REGIONS[c.level].enabled) { setRegion(c.level); return; }
    S.euWarnSel = code; S.mapSel = null;   

    if (!S.area) setArea({ kind: 'eu_region', slug: c.region });
    else setArea({ kind: 'country', slug: code });
    if (S.mapApi) S.mapApi.select(null);
    euRefreshText();
  }
  function euAreaLine(a) {
    if (a.kind === 'eu_region') return `<b>${esc(a.name)}</b>: ${a.counties.length} countries (${esc(a.counties.map(c => euCountry(c).name).join(', '))}). Tap a country to zoom to it; Ireland and the United Kingdom open their own levels. Outlines: Natural Earth (public domain).`;
    const r = euRegionOf(a.slug);
    return `<b>${esc(a.name)}</b>${r ? `, ${esc(r.name)}` : ''}: ${a.micro ? 'a small state, shown with the land round it so its place reads; ' : ''}the country's warnings are on the Warnings tab; every METAR station of the country is on the map (observed). Outline: Natural Earth (public domain).`;
  }
  

  

  function euWarningLevels() {
    euwPrune();
    const e = S.feeds.off_1; if (!e || !e.countries) return {};
    const out = {}, now = Date.now();
    for (const [code, c] of Object.entries(e.countries)) if (c.level && RANK[c.level]) out[code] = { level: c.level, n: c.in_force || 0, later: (c.alerts || []).length > 0 && c.alerts.every(a => a.onset && new Date(a.onset) > now) };
    return out;
  }
  function setArea(area, fit = true) {
    S.area = area; S.hotSel = null;
    if (!area) S.euWarnSel = null;
    try { if (area) localStorage.setItem(areaKey(S.region), JSON.stringify(area)); else localStorage.removeItem(areaKey(S.region)); } catch (e) {   }
    if (S.mapApi) S.mapApi.setArea(area, fit);
    wantHotspots();
    if (onEurope() && S.mapApi) {   

      S.mapApi.setPictures(picDoc('radar'), picDoc('sat'));
      if (S.mapMode === 'radar' && !euModeReady('radar')) { picPlayStop(); S.mapMode = 'stations'; S.mapApi.setMode('stations'); $app.querySelectorAll('[data-mode]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.mode === 'stations'))); }
      S.mapApi.setData(metarDoc()); euRefreshText();
    }
    const sel = document.getElementById('area-sel'); if (sel) sel.value = area ? `${area.kind}:${area.slug}` : '';
    const l = document.getElementById('area-line'); if (l) { l.innerHTML = areaLine(); l.hidden = !area; }
    const ch = document.getElementById('area-chip'); if (ch) { const nm = area ? (areaInfo() || {}).name : ''; ch.hidden = !nm; const b = ch.querySelector('b'); if (b) b.textContent = nm || ''; }
    const p = document.getElementById('map-panel'); if (p && S.feeds.map && !onEurope()) p.innerHTML = stationPanel(S.mapSel && S.feeds.map.stations.find(s => s.id === S.mapSel));
  }
  

  

  

  const m2 = v => (num(v) ? `${v.toFixed(2)} m` : '—');
  const m3 = v => (num(v) ? `${v >= 0 ? '+' : ''}${v.toFixed(2)} m` : '—');
  const dirTxt = (c, d) => (c ? `${esc(c)} (${Math.round(d)}°)` : '—');
  function seaHtml(sea, brief) {
    if (!sea) return '';
    if (!sea.point) return `<p class="tiny">Sea: ${esc(sea.reason)}.</p>`;
    const f = sea.forecast, w = sea.waves, b = sea.buoy;
    const hw = f && f.high_waters && f.high_waters[0];
    const rows = [];
    if (f) {
      rows.push(`<li><span>Now at ${esc(sea.point_name)}<div class="sub">tide ${m2(f.now.tide_m)} · surge ${m3(f.now.surge_m)} · ${fmtT(f.now.at)}</div></span><b>${m2(f.now.total_m)}</b></li>`);
      if (hw) rows.push(`<li><span>Next high water<div class="sub">tide ${m2(hw.tide_m)} · surge ${m3(hw.surge_m)} · ${fmtT(hw.at)}</div></span><b>${m2(hw.total_m)}</b></li>`);
      if (!brief && f.high_waters && f.high_waters.length > 1) f.high_waters.slice(1, 6).forEach(x => rows.push(`<li><span>${fmtT(x.at)}<div class="sub">tide ${m2(x.tide_m)} · surge ${m3(x.surge_m)}</div></span><b>${m2(x.total_m)}</b></li>`));
      if (f.peak_surge) rows.push(`<li><span>Highest surge in ${f.horizon_h} h<div class="sub">${fmtT(f.peak_surge.at)}</div></span><b>${m3(f.peak_surge.surge_m)}</b></li>`);
    } else rows.push(`<li><span>Tide and surge<div class="sub">${esc(sea.forecast_reason || 'not held')}</div></span><b>—</b></li>`);
    if (w) {
      const n = w.now;
      rows.push(`<li><span>Swell now (model)<div class="sub">from ${dirTxt(n.swell_from, n.swell_from_deg)} · period ${num(n.swell_s) ? n.swell_s + ' s' : '—'}</div></span><b>${m2(n.swell_m)}</b></li>`);
      rows.push(`<li><span>Wind sea now (model)<div class="sub">from ${dirTxt(n.wind_wave_from, n.wind_wave_from_deg)} · period ${num(n.wind_wave_s) ? n.wind_wave_s + ' s' : '—'}</div></span><b>${m2(n.wind_wave_m)}</b></li>`);
      if (!brief && w.peak_swell) rows.push(`<li><span>Biggest swell in ${w.horizon_h} h (model)<div class="sub">from ${dirTxt(w.peak_swell.swell_from, w.peak_swell.swell_from_deg)} · ${fmtT(w.peak_swell.at)}</div></span><b>${m2(w.peak_swell.swell_m)}</b></li>`);
    } else rows.push(`<li><span>Swell (model)<div class="sub">${esc(sea.waves_reason || 'not held')}</div></span><b>—</b></li>`);
    if (b) rows.push(`<li><span>Buoy ${esc(b.id)}, measured${b.stale ? ' <span class="chip">STALE</span>' : ''}<div class="sub">${esc(b.area || '')}, ${b.distance_km} km away · from ${dirTxt(b.wave_from, b.wave_from_deg)} · period ${num(b.wave_s) ? b.wave_s.toFixed(1) + ' s' : '—'} · max ${m2(b.hmax_m)} · ${fmtT(b.observed_at)}</div></span><b>${m2(b.wave_m)}</b></li>`);
    return `<h3>The sea at ${esc(sea.point_name)}</h3><ul class="list sea">${rows.join('')}</ul>
      <p class="tiny">${esc(sea.basis)}. Heights are above the point's own datum${brief ? '' : ` (${esc(sea.datum)})`}. ${esc(sea.overtopping_note)}${brief ? '' : ` Wave direction is where the waves come from; whether that is onshore here is not surveyed.`}</p>`;
  }
  function riverHtml(river, brief) {
    if (!river || !river.gauges || !river.gauges.length) return '';
    const items = river.gauges.map(g => {
      if (g.status) return `<li><span>${esc(g.name || g.station_ref)} <span class="sub">${esc(g.status)}</span></span></li>`;
      const c = g.change || {};
      const word = g.word ? cap(g.word) : '';
      return `<li><span><b>${esc(g.name)}</b> <span class="chip">${esc(g.kind)}</span>${g.stale ? ' <span class="chip">STALE</span>' : ''}<div class="sub">${word}${num(g.rate_m_per_h) ? ` ${m3(g.rate_m_per_h)}/h` : ''} · 1 h ${m3(c['1h_m'])} · 3 h ${m3(c['3h_m'])}${brief ? '' : ` · 6 h ${m3(c['6h_m'])} · 24 h ${m3(c['24h_m'])}`}${g.day && num(g.day.max_m) ? ` · today's range ${m2(g.day.min_m)} to ${m2(g.day.max_m)}` : ''}${g.day && g.day.latest_is_highest_held ? ' · the highest reading held' : ''}${num(g.age_min) ? ` · read ${g.age_min} min ago` : ''}${g.note ? ` · ${esc(g.note)}` : ''}</div></span><b>${m2(g.level_m)}</b></li>`;
    });
    const allTidal = river.gauges.every(g => g.kind === 'tidal');
    return `<h3>${allTidal ? 'At the tide gauge' : 'The river at the gauge'}</h3><ul class="list sea">${items.join('')}</ul><p class="tiny">OPW levels and their changes over 1, 3, 6 and 24 hours, metres on the staff gauge. A rise is a rise: the app makes no flood call, names no depth and no arrival time.</p>`;
  }
  

  function alertLines(h, brief) {
    const al = h.alert; if (!al) return '';
    const out = [];
    for (const w of (al.under_warning || [])) {
      out.push(`<div class="alertline ${esc(w.level)}">${levelChip(w.level)} <b>Under a Met Éireann ${esc(w.level)} ${esc(w.event)} warning</b> for ${esc(county(h.county) ? county(h.county).name : h.county)}, ${fmtT(w.onset)} to ${fmtT(w.expires)}${w.started ? '' : ' (not yet started)'}<div class="sub">The warning is county-wide; the match is this spot's record of ${esc(w.matches.map(hz).join(', ').toLowerCase())}. Not a flood forecast.</div></div>`);
    }
    for (const r of (al.record_levels || [])) {
      if (r.compared) {
        out.push(`<div class="alertline${r.reached ? ' rec' : ''}"><b>${r.reached ? 'Gauge at a recorded flood level' : 'Gauge below the recorded level'}:</b> ${esc(r.live.name)} ${r.live.value_m.toFixed(2)} m OD Malin${num(r.live.age_min) ? ` (read ${r.live.age_min} min ago${r.live.stale ? ', stale' : ''})` : ''}; recorded ${esc(r.date || 'undated')}: ${r.level_m} m OD Malin${num(r.margin_m) && !r.reached ? `, ${r.margin_m.toFixed(2)} m below it` : ''}.${brief ? '' : ` <span class="sub">${esc(r.reason)} Source: ${esc(r.source || '')}.</span>`}</div>`);
      } else if (!brief) {
        out.push(`<div class="alertline"><b>On record:</b> ${r.level_m} m ${esc(r.datum)}, ${esc(r.date || 'undated')} ("${esc(r.quote || '')}"). <span class="sub">${esc(r.reason)}</span></div>`);
      }
    }
    return out.join('');
  }
  function hotspotPanel(id) {
    const h = S.feeds.hotspots && S.feeds.hotspots.hotspots.find(x => x.id === id); if (!h) return '';
    const k = county(h.county); const ev = (h.events || []).slice().sort((a, b) => (b.date || '').localeCompare(a.date || ''))[0];
    return `<div class="row between"><h3><span class="hzsw" style="background:${window.AIWMap.hazardColour(h.hazard)}"></span>${esc(h.name)}</h3><span class="chip ev-${esc(h.evidence)}">${esc(h.evidence.replace('_', ' '))}</span></div>
      <p class="tiny">${esc(hz(h.hazard))}${k ? ` · ${esc(k.name)}` : ''}${h.events && h.events.length ? ` · ${h.events.length} recorded event${h.events.length > 1 ? 's' : ''}` : ''}</p>
      ${h.trigger ? `<p>${esc(h.trigger)}</p>` : ''}
      ${alertLines(h, true)}
      ${ev ? `<p class="tiny"><b>${esc(ev.date || 'undated')}:</b> ${esc(ev.impact)}</p>` : ''}
      ${seaHtml(h.sea, true)}${riverHtml(h.river, true)}
      <p class="tiny"><a href="#/hotspot/${esc(h.id)}">The full record</a></p>
      <p class="tiny enth">Pin: ${esc(h.position ? h.position.basis : '')}</p>`;
  }
  function selectHotspot(id) {
    S.hotSel = id; S.mapSel = null;
    if (S.mapApi) { S.mapApi.select(null); S.mapApi.selectHotspot(id); }
    const p = document.getElementById('map-panel'); if (p) p.innerHTML = hotspotPanel(id);
  }

  

  

  

  const layerOf = (m, mode) => {
    if (!m) return null;
    const src = onIreland() ? m : (m.regions && m.regions[S.region]) || null;
    return src ? (mode === 'iso' ? src.isotherms : mode === 'wind' ? src.isotachs : null) || null : null;
  };
  const isoReady = (m, mode = 'iso') => { const a = layerOf(m, mode); return !!(a && a.values && a.grid && window.AIWMap); };
  const isoWhyNot = (m, mode = 'iso') => { const a = layerOf(m, mode); if (!a && onEurope()) return mode === 'iso' ? EU_COMING.isotherms : EU_COMING.wind; return (a && a.reason) || (m && !onIreland() && !(m.regions && m.regions[S.region]) ? 'The feed has not published an analysis for this region yet.' : 'No analysis has been published yet.'); };
  

  const isPic = mode => mode === 'radar' || mode === 'sat';
  

  

  const picDoc = mode => {
    if (mode === 'radar' && onEurope()) return euRadarDoc();   

    const d = mode === 'radar' ? S.feeds.radar : mode === 'sat' ? S.feeds.satellite : null;
    if (!d) return null;
    if (onIreland()) return d;
    const r = d.regions && d.regions[S.region];
    return r ? { ...d, ...r } : null;
  };
  function picFramesOf(mode) {
    const d = picDoc(mode); if (!d) return [];
    if (mode === 'radar') return d.frames || [];
    const st = d.streams && d.streams[S.satStream]; return (st && st.frames) || [];
  }
  const picReady = mode => !!(window.AIWMap && picDoc(mode) && (mode === 'radar' ? (picDoc(mode).frames || []).length : Object.values(picDoc(mode).streams || {}).some(st => (st.frames || []).length)));
  const picWhyNot = mode => (onEurope() && mode === 'radar' ? euRadarWhy() : picDoc(mode) ? 'No frame has been fetched yet.' : onEurope() ? 'No satellite picture over the Europe frame has been published yet.' : onIreland() ? (mode === 'radar' ? 'The radar feed has not been published yet.' : 'The satellite feed has not been published yet.') : (mode === 'radar' ? 'No radar frame over the Ireland + UK box has been published yet.' : 'No satellite picture over the Ireland + UK box has been published yet.'));
  const modeReady = (m, mode) => (isPic(mode) ? picReady(mode) : isoReady(m, mode));
  const ageMin = iso => (iso ? Math.round((Date.now() - Date.parse(iso)) / 60000) : null);
  function picFrameAt(mode) {
    const fs = picFramesOf(mode); if (!fs.length) return null;
    const i = S.mapApi ? S.mapApi.picIndex(mode) : fs.length - 1;
    return fs[i >= 0 && i < fs.length ? i : fs.length - 1];
  }
  

  function picBar(mode) {
    if (!isPic(mode) || !picReady(mode)) return '';
    const fs = picFramesOf(mode), d = picDoc(mode), f = picFrameAt(mode), i = Math.max(0, fs.indexOf(f));
    const newest = fs[fs.length - 1], age = ageMin(newest.valid_at), stale = age != null && age > d.stale_min;
    const streams = mode === 'sat' ? `<span class="picstreams" role="group" aria-label="Satellite picture"><button type="button" data-stream="ir" aria-pressed="${S.satStream === 'ir'}">Infrared</button><button type="button" data-stream="vis_fog" aria-pressed="${S.satStream === 'vis_fog'}">Visible / night</button></span>` : '';
    return `<div class="row between wrap">
      <span><button type="button" class="picplay" data-pic-play aria-label="${S.picPlay ? 'Pause' : 'Play'}">${S.picPlay ? '❚❚' : '▶'}</button>
      <input type="range" class="picslider" data-pic-slider min="0" max="${fs.length - 1}" value="${i}" aria-label="Frame"></span>
      <span class="tiny" id="pic-time">${picTimeText(mode, f)}</span></div>
      ${streams}
      <p class="tiny${stale ? ' stale' : ''}" id="pic-age">${stale ? `STALE: the newest ${mode === 'radar' ? 'radar frame' : 'picture'} is ${age} min old (over ${d.stale_min}).` : `Newest ${mode === 'radar' ? 'frame' : 'picture'} ${timeHM(newest.valid_at)}, ${age} min ago. ${fs.length} frames over the last ${Math.round(d.loop_s / 3600)} hours${mode === 'radar' ? ', every 15 minutes' : ', every 10 minutes'}.`}</p>`;
  }
  function picTimeText(mode, f) {
    if (!f) return '';
    return `${timeHM(f.valid_at)}${mode === 'sat' ? ` · ${satShownText(f)}` : ''}`;
  }
  

  

  

  const SAT_SHOWN = { visible: 'Visible', night: 'Infrared (night)', blend: 'Day/night blend', infrared: 'Infrared', fog: 'Fog RGB (night)' };
  function satShownText(f) {
    const d = picDoc('sat') || {}, dn = d.day_night && typeof d.day_night === 'object' ? d.day_night : {}, deg = num(dn.sun_deg) ? dn.sun_deg : 5;
    const kind = f.shown || (f.product === 'vis' ? 'visible' : f.product === 'fog' ? 'fog' : 'infrared');
    const where = onEurope() ? 'over the whole frame' : "at the frame's centre";
    const geo = f.product === 'geo' ? ', EUMETSAT GeoColour' : '';
    if (kind === 'blend') return `Day/night blend (the sun above ${deg}° over part of the frame${geo}: visible by day, infrared at night)`;
    if (kind === 'visible') return `Visible (the sun above ${deg}° ${where}${geo})`;
    if (kind === 'night') return `Infrared (night: the sun at or below ${deg}° ${where}${geo})`;
    if (kind === 'fog') return `Fog RGB (night: the sun at or below ${deg}° ${where})`;
    return f.label || SAT_SHOWN[kind] || f.channel || '';
  }
  function picKey(mode) {
    const d = picDoc(mode); if (!d) return '';
    const gaps = mode === 'radar' ? (d.gaps || []) : ((d.streams && d.streams[S.satStream] && d.streams[S.satStream].gaps) || []);
    const gapText = gaps.length ? `<p class="enth">Missing: ${esc(gaps.map(g => `${g.stamp.slice(9, 11)}:${g.stamp.slice(11, 13)}Z (${g.reason})`).join('; '))}.</p>` : '';
    if (mode === 'radar') {
      const sw = (d.legend || []).map((b, k, arr) => `<span class="sw" style="background:${esc(b.colour)}${k === arr.length - 1 ? ';border:1px solid var(--line)' : ''}"></span><span>${esc(b.from_mm_h)}${k === arr.length - 1 ? '+' : ''}</span>`).join('');
      return `<div class="radarkey">${sw}<span class="sw" style="background:${esc(d.nodata_colour)};opacity:${esc(d.nodata_alpha)}"></span><span>no radar</span></div>
      <p><b>Rainfall radar</b>, mm/h: ${esc(d.what)}. ${esc(d.credit)}; ${esc(d.licence)} (<a href="${esc(d.licence_url)}" target="_blank" rel="noopener">deed</a>).</p>
      <p><b>A picture, not a measurement:</b> ${esc((d.caveats || []).slice(0, 3).join(' '))} ${onEurope() ? `${(d.radars || []).length} radars in the newest frame.` : `Radars in the newest frame: ${esc((d.radars || []).join(', '))}.`}</p>${onEurope() ? `<p class="eucover">${esc(euRadarCoverLine())}</p>` : ''}${gapText}`;
    }
    const pr = d.products || {};
    

    

    const fr = isPic(mode) && picReady(mode) ? picFrameAt(mode) : null;
    const p2 = fr && fr.product && pr[fr.product] ? [pr[fr.product]] : pr.geo ? [pr.geo] : [pr.vis, pr.fog].filter(Boolean);
    return `<p><b>${esc(d.satellite)}</b>, ${esc(d.source)}. ${S.satStream === 'ir' ? esc(pr.ir ? pr.ir.channel + ': ' + pr.ir.note : '') : esc(p2.map(x => x.channel + ': ' + x.note).join('; '))}. ${esc(d.credit)}, ${esc(d.licence)} (<a href="${esc(d.licence_url)}" target="_blank" rel="noopener">deed</a>).</p>
      <p><b>A picture, not a measurement:</b> ${esc((d.caveats || []).slice(0, 3).join(' '))}</p>${gapText}`;
  }
  function picPlayStop() { if (S.picPlay) { clearInterval(S.picPlay); S.picPlay = null; } }
  function picPlayToggle() {
    const mode = S.mapMode; if (!isPic(mode)) return;
    if (S.picPlay) { picPlayStop(); }
    else {
      S.picPlay = setInterval(() => {
        if (document.visibilityState === 'hidden' || !S.mapApi || !isPic(S.mapMode)) return;
        const fs = picFramesOf(S.mapMode); if (!fs.length) return;
        const i = S.mapApi.picIndex(S.mapMode), next = i >= fs.length - 1 ? 0 : i + 1;
        S.mapApi.setFrame(S.mapMode, next); picSync();
      }, 600);
    }
    const b = document.querySelector('[data-pic-play]'); if (b) { b.textContent = S.picPlay ? '❚❚' : '▶'; b.setAttribute('aria-label', S.picPlay ? 'Pause' : 'Play'); }
  }
  

  function picSync() {
    const mode = S.mapMode; if (!isPic(mode) || !S.mapApi) return;
    const fs = picFramesOf(mode), i = S.mapApi.picIndex(mode);
    const sl = document.querySelector('[data-pic-slider]'); if (sl) { sl.max = String(Math.max(0, fs.length - 1)); sl.value = String(Math.max(0, i)); }
    const t = document.getElementById('pic-time'); if (t) t.textContent = picTimeText(mode, fs[i] || fs[fs.length - 1]);
  }
  function bindPicBar() {
    const bar = document.getElementById('pic-bar'); if (!bar) return;
    bar.querySelectorAll('[data-pic-play]').forEach(b => b.addEventListener('click', picPlayToggle));
    bar.querySelectorAll('[data-pic-slider]').forEach(sl => sl.addEventListener('input', () => { picPlayStop(); const b = bar.querySelector('[data-pic-play]'); if (b) { b.textContent = '▶'; b.setAttribute('aria-label', 'Play'); } if (S.mapApi) { S.mapApi.setFrame(S.mapMode, Number(sl.value)); picSync(); } }));
    bar.querySelectorAll('[data-stream]').forEach(b => b.addEventListener('click', () => { S.satStream = b.dataset.stream; if (S.mapApi) S.mapApi.setStream(S.satStream); refreshMapText(); }));
  }
  const timeHM = t => irishTime(t);   

  

  const keyShown = (m, mode) => mode === 'stations' ? S.mapValue !== 'temp' : modeReady(m, mode);
  function valueKey(v) {
    const M = window.AIWMap;
    if (v === 'pressure') {
      return `${SC.legend('pressure', { title: 'Mean-sea-level pressure' })}
      <p><b>Mean-sea-level pressure</b>, hPa, at each station that reports one: deep blue is a low, grey about 1013, orange to red a high. Met \u00c9ireann's column is already reduced to sea level, and so is the Met Office's at the Northern Ireland stations that fill it; at the Great Britain stations the Met Office's MSL column is empty, so their value is reduced here from the station-level barometer with the station's published height (hypsometric, WMO CIMO) and says so on the plot; a station whose height is not known shows none. A buoy's is shown as the buoy gives it (its reduction unconfirmed), a CAMP station has no barometer. Measured at the station, nothing drawn between stations.</p>`;
    }
    if (v === 'rain') {
      return `${SC.legend('rain_1h')}
      <p><b>Rain in the last hour</b>, mm, at each station: grey is dry, then blue to violet as it gets heavier. Each source gives the hour its own way (Met Éireann's latest file, a Met Office station's one-minute totals summed, a gauge's PluvioAccNRT summed): tap a station and its panel names the period. A station with no rain figure shows as a dot. Measured at the station, nothing drawn between stations.</p>`;
    }
    if (v === 'since') {
      const wr = S.feeds.warning_rain, live = wr ? wr.warnings.filter(w => w.status === 'in_force') : [], soon = wr ? wr.warnings.filter(w => w.status === 'before_onset') : [];
      const state = !wr ? 'The rain-in-the-warning feed has not been published yet.' : live.length ? `${live.length} rain warning${live.length > 1 ? 's' : ''} in force: ${esc(live.map(w => `${w.event} (${w.area_desc})`).join('; '))}.` : soon.length ? `No rain warning has started yet: ${esc(soon.map(w => `${w.event} for ${w.area_desc} starts ${w.starts_local}`).join('; '))}. Until then every station is a dot.` : 'No Met Éireann rain warning is in force, so every station is a dot.';
      const uk = onIreland() ? '' : ukRainWarningNote();
      return `${SC.legend('rain_24h', { title: 'Rain since the warning began' })}
      ${uk}<p><b>Rain since the warning began</b>, mm, at each station in a county under a Met Éireann rain warning, on the 24-hour rain's colours: the sum of the hourly totals the app has stored from the warning's onset to the station's newest hour, <b>each source's own hour</b> (Met Éireann's hourly file, a Met Office station's or a CAMP gauge's hourly sum). A total with a <b>+</b> is missing hours, so it is at least that much; nothing is estimated. A station in a county with no rain warning, or under one that has not started, is a dot. Where two warnings cover a county the higher one is shown. ${state}</p>`;
    }
    if (v === 'rain24') {
      return `${SC.legend('rain_24h')}
      <p><b>Rain in the last 24 hours</b>, mm, to each station's newest reading: the sum of the hourly totals the app has stored for it, grey where dry, blue to violet as it gets heavier. A total with a <b>+</b> is missing some hours (the app did not read them), so it is at least that much; under ${M.RAIN24_MIN_H} of the 24 hours held the station shows as a dot. Tap a station: its panel gives the hours held and the basis. Measured at the station, never estimated; buoys carry no rain gauge.</p>`;
    }
    return `${SC.legend('wind10', { title: 'Gust' })}
      <p><b>Gust</b>, knots (10 kt is 19 km/h), at each station that reported one, in the wind map's colours: the deeper, the stronger. Met Éireann's file lists a gust only at 21 kt or more, so a Met Éireann station with an anemometer and no gust listed reads <b>&lt;21</b>. The Met Office open feed carries no gust: a <b>dashed</b> pill there is the hour's highest one-minute mean, not a gust. A <b>+</b> on a Marine Institute coastal buoy marks a reading at the value two buoys reported at once on 20 Oct 2026, possibly the sensor's ceiling, so at least that much. Measured at the station, nothing drawn between stations.</p>`;
  }
  

  

  const RAIN_WORDS = /rain|flood|precipitation/i;
  function ukRainWarnings() {
    const list = warningsForRegion() || [];
    const now = Date.now();
    return list.filter(a => a.issuer !== 'met_eireann' && a.level && RAIN_WORDS.test(`${a.event || ''} ${a.awareness_type || ''}`) && (!a.expires || Date.parse(a.expires) > now));
  }
  function ukRainWarningPolys() {
    const out = [];
    for (const a of ukRainWarnings()) for (const ar of a.areas || []) for (const p of ar.polygons || []) out.push({ level: a.level, pts: p, issuer: a.issuer, event: a.event, started: !a.onset || Date.parse(a.onset) <= Date.now() });
    return out;
  }
  function ukRainWarningNote() {
    const ws = ukRainWarnings();
    const named = ws.slice(0, 4).map(a => `${a.event} (${a.issuer === 'met_office' ? 'Met Office' : a.issuer === 'environment_agency' ? 'Environment Agency' : a.issuer}, ${a.level})`).join('; ');
    return `<p><b>United Kingdom:</b> ${ws.length ? `${ws.length} rain or flood warning${ws.length > 1 ? 's' : ''} in force, each drawn from its own MeteoAlarm polygon in the Met Office\u2019s colours: ${esc(named)}${ws.length > 4 ? '; \u2026' : ''}.` : 'no rain or flood warning in force in the UK (MeteoAlarm).'} <b>UK stations carry no total here:</b> the value follows Met \u00c9ireann\u2019s warnings, so a UK station is a dot; the totals are the Irish stations\u2019.</p>`;
  }
  

  function mapRangeTo(info) {
    S.mapRange = info && info.range ? info.range : null;
    const name = info && info.mode === 'wind' ? 'wind10' : 't2m';
    SC.setMarks(document.getElementById('iso-key'), name, S.mapRange || {});
  }
  function isoKey(m, mode = 'iso') {
    if (mode === 'stations') return S.mapValue === 'temp' ? '' : valueKey(S.mapValue);
    if (isPic(mode)) return (picReady(mode) ? picKey(mode) : '') + (S.mapValue === 'temp' ? '' : valueKey(S.mapValue));
    if (!isoReady(m, mode)) return '';
    const a = layerOf(m, mode), M = window.AIWMap;
    const fit = `At the stations the analysis is within ${esc(a.fit_rms_c)} ${esc(a.unit || '°C')} on average (RMS), ${esc(a.fit_max_c)} at worst.`;
    const notUsed = a.not_used && a.not_used.length ? `<p class="enth">No reading within ${esc(a.window_min)} minutes, so not used: ${esc(a.not_used.join(', '))}.</p>` : '';
    

    const cutoff = num(a.reach_cutoff_km) ? ` Nothing is drawn farther than ${esc(a.reach_km)} km from a station used.` : '';
    

    const heldOut = a.held_out && a.held_out.length ? `<p class="enth">Held for review, so not used: ${esc(a.held_out.join('; '))}.</p>` : '';
    const leftOut = a.left_out_high && a.left_out_high.length ? `<p class="enth">Left out of the analysis, above ${esc(a.left_out_above_m)} m (a summit reading is no low-ground temperature; their readings still plot on the Stations layer): ${esc(a.left_out_high.join(', '))}.</p>` : '';
    if (mode === 'wind') {
      return `${SC.legend('wind10', { title: 'Mean wind (analysis)', ...(S.mapRange || SC.minMax(a.values)) })}
      <p><b>Wind for ${esc(timeHM(a.valid_at))}</b>, knots (10 kt is 19 km/h). Lines every ${M.WIND_STEP} kt through the mean wind, from ${esc(a.stations_used)} of ${esc(a.stations_on_map)} stations' readings within ${esc(a.window_min)} minutes of it. Each station shows its mean and, where it reported one, its gust (G), in the same colours: the deeper, the stronger. ${modelFlowShown() ? 'With <b>Wind flow: Model</b> on, the moving trails are the model\u2019s wind, over land and sea (below), not this analysis.' : 'The arrows drift with the analysed wind at its analysed speed, so they race where it blows hardest, in the tight gradient round a low or ahead of a front, and barely move in a calm; they pause while the page is hidden.'}</p>
      <p><b>An analysis, not a measurement:</b> the shading${modelFlowShown() ? ' and the lines' : ' and the arrows'} are drawn between stations by a Barnes analysis of the mean wind (the direction from the stations' east and north components, analysed the same way). Wind depends on exposure, so coasts and hills blow harder than shown and sheltered spots less. Gusts are not analysed: in Great Britain only the airports report one (METAR), and Met Éireann lists a gust only some hours. ${fit}${cutoff}${a.flow_fit_rms_kt != null ? ` The arrows' direction field misses the stations' own wind vectors by ${esc(a.flow_fit_rms_kt)} kt on average (RMS), ${esc(a.flow_fit_max_kt)} at worst, from ${esc(a.direction_stations)} stations with a direction.` : ''} County warnings are not shaded on this layer: the Stations layer carries them.</p>${notUsed}${heldOut}${leftOut}${flowKey()}`;
    }
    const cold = M.COLD_BELOW_C;
    return `${SC.legend('t2m', { title: '2 m temperature (analysis)', ...(S.mapRange || SC.minMax(a.values)) })}
      <p><b>Isotherms for ${esc(timeHM(a.valid_at))}</b>, every ${M.ISO_STEP} °C, from ${esc(a.stations_used)} of ${esc(a.stations_on_map)} stations' readings within ${esc(a.window_min)} minutes of it. ${T2M_WORDS} The ${cold} °C line is bold: below it ground frost becomes possible on a clear calm night.</p>
      <p><b>An analysis, not a measurement:</b> drawn between stations by a Barnes analysis. No allowance for height, so hills are colder than shown and frost hollows may be colder still. ${fit}${cutoff} The stations are dots here, so the lines read clear; the Stations layer shows each one's reading, and a tap gives it. County warnings are not shaded on this layer: the Stations layer carries them.</p>${notUsed}${heldOut}${leftOut}`;
  }
  function setMapMode(mode) {
    const m = S.feeds.map;
    if (mode !== 'stations' && !modeReady(m, mode)) return;
    if (mode !== S.mapMode) picPlayStop();
    S.mapMode = mode;
    try { localStorage.setItem('aiw-mapmode', mode); } catch (e) {   }
    $app.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
    refreshMapText();
    if (S.mapApi) S.mapApi.setMode(mode);
  }
  function setMapValue(v) {
    if (!['temp', 'rain', 'rain24', 'gust', 'since', 'pressure'].includes(v)) return;
    S.mapValue = v;
    try { localStorage.setItem('aiw-mapvalue', v); } catch (e) {   }
    $app.querySelectorAll('[data-value]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.value === v)));
    refreshMapText();
    if (S.mapApi) S.mapApi.setValue(v);
  }
  function refreshMapText() {
    const m = S.feeds.map, mode = S.mapMode;
    const k = document.getElementById('iso-key'); if (k) { k.innerHTML = isoKey(m, mode); k.hidden = !keyShown(m, mode); }
    const vb = document.getElementById('map-value'); if (vb) vb.hidden = !valueModes(mode);
    const pb = document.getElementById('pic-bar'); if (pb) { pb.innerHTML = picBar(mode); pb.hidden = !isPic(mode) || !picReady(mode); bindPicBar(); }
    refreshFlow();
    renderMapNotes();
    const a = document.getElementById('map-ages'); if (a) a.textContent = mapAgeLine(m);
    $app.querySelectorAll('[data-mode]').forEach(b => { if (b.dataset.mode !== 'stations') b.disabled = !modeReady(m, b.dataset.mode); });
    if (S.mapSel) { const p = document.getElementById('map-panel'); if (p && m) p.innerHTML = stationPanel(m.stations.find(s => s.id === S.mapSel)); }
  }

  

  

  

  

  function mapDocForRegion(m) {
    if (!m || !m.stations) return m;
    const d = Object.assign({}, m, { stations: m.stations.filter(s => !s.regions || s.regions.includes(S.region)) });
    if (!onIreland()) { d.isotherms = layerOf(m, 'iso'); d.isotachs = layerOf(m, 'wind'); }
    return d;
  }

  function mapAgeLine(m) {
    if (!m || !m.stations) return '';
    const c = (m.counts_by_region && m.counts_by_region[S.region]) || m.counts || {};   

    const parts = [['met_eireann', 'Met Éireann'], ['met_office_aws', 'Met Office'], ['marine_institute', 'buoys'], ['mi_coastal', 'MI coastal'], ['camp', 'CAMP'], ['metar', 'GB airports (METAR)']]
      .filter(([k]) => c[k]).map(([k, n]) => `${c[k]} ${n}`);
    const ages = m.age_range_min;
    if (isPic(S.mapMode) && picReady(S.mapMode)) { const f = picFrameAt(S.mapMode); return `${S.mapMode === 'radar' ? 'Radar frame' : 'Picture'} for ${timeHM(f.valid_at)} under the stations' newest ${VALUE_COUNT[S.mapValue]}${ages ? ` (${ages[0]} to ${ages[1]} minutes old)` : ''}. Tap a station for its readings.`; }
    if (S.mapMode !== 'stations' && isoReady(m, S.mapMode)) { const a = layerOf(m, S.mapMode); return `${a.stations_used} stations' readings at ${timeHM(a.valid_at)}. Tap a station for its newest readings.`; }
    return `${(m.stations || []).filter(s => !s.regions || s.regions.includes(S.region)).length} stations (${parts.join(', ')}). Each shows its own newest reading${ages ? `, ${ages[0]} to ${ages[1]} minutes old` : ''}; nothing is drawn between stations.${(m.no_recent_reading || []).length ? ` No reading in the last day: ${m.no_recent_reading.length}.` : ''}`;
  }

  function mountHome() {
    if (onEurope()) return mountEuropeHome();
    const root = $app.querySelector('.mapbox'); if (!root) return;
    const m = S.feeds.map;
    if (S.mapMode !== 'stations' && !modeReady(m, S.mapMode)) S.mapMode = 'stations';
    S.mapApi = window.AIWMap.mount(root, mapDocForRegion(m), coast(), {
      layer: S.layer, selected: S.mapSel, view: S.mapView || (S.mapView = { k: 1, tx: 0, ty: 0 }),
      mode: S.mapMode, value: S.mapValue, iso: layerOf(m, 'iso'), wind: layerOf(m, 'wind'), relief: onEurope() ? null : `map/shade.png?v=${APP_V}`,
      

      

      subBox: onIreland() || onEurope() ? null : REGIONS.ireland.map.bbox, nations: onIreland() || onEurope() ? null : S.nations, areas: onIreland() || onEurope() ? null : S.areas, warnPolys: onIreland() || onEurope() ? [] : ukRainWarningPolys(),
      radar: picDoc('radar'), satellite: picDoc('sat'), satStream: S.satStream,
      counties: regionCounties(), hotspots: onEurope() ? [] : (S.feeds.hotspots ? S.feeds.hotspots.hotspots : []), area: S.area, selectedHotspot: S.hotSel,
      levels: onEurope() ? euShadeLevels() : warningLevels(), onCounty: slug => (onEurope() ? euTap(slug) : selectCounty(slug)),
      tapAll: onEurope(),
      onSelect: id => selectStation(id), onHotspot: id => selectHotspot(id), onAreaReset: () => setArea(null),
      onDraw: info => { mapRangeTo(info); const ah = document.getElementById('area-hots'); if (ah) ah.textContent = info.area ? `${info.hotspots} trouble spot${info.hotspots === 1 ? '' : 's'} pinned` : ''; const e = document.getElementById('map-count'); if (e) e.textContent = info.mode === 'iso' ? `Isotherms °C, ${timeHM((layerOf(S.feeds.map, 'iso') || {}).valid_at)} · an analysis` : info.mode === 'wind' ? `Wind kt, ${timeHM((layerOf(S.feeds.map, 'wind') || {}).valid_at)} · an analysis${info.model && FLOW.run ? ` · flow: model ${timeHM(flowLabel(FLOW.run, FLOW.step).valid)}` : ''}` : isPic(S.mapMode) && picFrameAt(S.mapMode) ? `${S.mapMode === 'radar' ? 'Radar' : 'Satellite'} ${timeHM(picFrameAt(S.mapMode).valid_at)} · a picture` : info.plotMode ? `${info.placed} station plots${info.badges ? `, ${info.badges} ${VALUE_COUNT[info.value || 'temp']}` : ''}` : `${VALUE_WORD[info.value || 'temp']} · zoom in for station plots`; },
    });
    window.__aiwMap = S.mapApi;  

    bindPicBar();
    const asel = document.getElementById('area-sel');
    if (asel) asel.addEventListener('change', () => { const v = asel.value; setArea(v ? { kind: v.split(':')[0], slug: v.split(':')[1] } : null); });
    $app.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => setMapMode(b.dataset.mode)));
    $app.querySelectorAll('[data-value]').forEach(b => b.addEventListener('click', () => setMapValue(b.dataset.value)));
    $app.querySelectorAll('[data-flow]').forEach(b => b.addEventListener('click', () => setFlow(b.dataset.flow)));
    refreshFlow();
    $app.querySelectorAll('[data-sel]').forEach(a => a.addEventListener('click', ev => {
      const id = a.getAttribute('data-sel'); if (!m.stations.some(s => s.id === id)) return;
      ev.preventDefault(); selectStation(id); S.mapApi.centre(id); root.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }));
    wantHotspots();
    

    if (S.feeds.extremes_summary === null && S.feeds.extremes === undefined) need(['extremes']).then(() => { if ((location.hash || '#/') === '#/' && $app.querySelector('.mapbox')) route(true); });
  }
  function selectStation(id) {
    S.mapSel = id; S.hotSel = null; if (S.mapApi) { S.mapApi.selectHotspot(null); S.mapApi.select(id); }
    const p = document.getElementById('map-panel'); if (p) p.innerHTML = stationPanel(S.feeds.map.stations.find(s => s.id === id));
  }

  

  

  function changesCard(w) {
    if (!w || !w.changes) return '';
    const ch = w.changes, pu = w.push || {};
    const rows = (ch.rows || []).slice(0, 20);
    const pushLine = 'Warning alerts to phones are not offered on this site yet.';
    return `<div class="card enth"><h3>County warning changes, last 72 h</h3>
      ${rows.length ? `<ul class="list">${rows.map(r => r.record ? `<li><span><span class="chip">${r.kind === 'record_reached' ? 'gauge at recorded level' : 'gauge back below'}</span> <b>${esc(r.record.name)}</b> <span class="sub">${esc(r.county_name)}</span><div class="sub">${fmtT(r.at)} · ${esc(r.record.gauge)} ${r.record.live_m} m OD Malin; recorded ${esc(r.record.date || 'undated')}: ${r.record.level_m} m</div></span></li>` : `<li><span>${levelChip(r.to)} <b>${esc(r.county_name)}</b> <span class="sub">${esc(r.kind)} from ${esc(r.from)}</span><div class="sub">${fmtT(r.at)}${r.warnings && r.warnings.length ? ` · ${esc(r.warnings.map(x => x.event).join(', '))}` : ''}${r.hotspots && r.hotspots.length ? ` · spots under it: ${esc(r.hotspots.map(x => x.name).join(', '))}` : ''}</div></span></li>`).join('')}</ul>` : `<p class="tiny">No county's level has changed since ${ch.tracked_since ? fmtT(ch.tracked_since) : 'tracking began'}.</p>`}
      <p class="tiny">${pushLine}</p></div>`;
  }
  

  

  

  

  

  

  

  const PUSH_LS = 'aiw-push';
  function pushPrefs() {
    try { const p = JSON.parse(localStorage.getItem(PUSH_LS) || 'null'); if (p && Array.isArray(p.counties) && p.min_level) return p; } catch (e) {   }
    return { counties: [], min_level: 'yellow', on: false };
  }
  function savePushPrefs(p) {
    try { localStorage.setItem(PUSH_LS, JSON.stringify(p)); } catch (e) {   }
    if (window.caches) caches.open('aiw-push').then(c => c.put('./push-selection', new Response(JSON.stringify(p), { headers: { 'Content-Type': 'application/json' } }))).catch(() => {});
  }
  const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  function pushSupport() {
    if (location.protocol !== 'https:') return { ok: false, why: 'warning alerts work when the app is opened from its secure (https) address and added to the Home Screen' };
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
      if (isIOS() && !isStandalone()) return { ok: false, why: 'on an iPhone, push works only once the app is on the Home Screen: Share, then Add to Home Screen, then open it from there' };
      return { ok: false, why: 'this browser has no Web Push' };
    }
    if (Notification.permission === 'denied') return { ok: false, why: 'notifications are blocked for this site in the phone\'s settings' };
    return { ok: true, why: '' };
  }
  function pushCard(w) { return "<div class=\"card\"><h3>Warning alerts on this phone</h3><p class=\"tiny\">Not offered on this site yet: the warnings in force are on the Warnings tab.</p></div>"; }
  async function pushTurnOn(w) { return; }
  async function pushTurnOff(w) { return; }
  function mountPush() { return; }
  

  

  

  

  const mm = (x, d = 1) => num(x) ? `${esc(x.toFixed(d))} mm` : '<span class="na">not held</span>';
  

  

  const partialNote = g => g.partial && num(g.partial.mm) ? `<div class="tiny sofar">this hour so far ${esc(g.partial.mm.toFixed(1))} mm (${esc(g.partial.minutes)} min)</div>` : '';
  const sinceCell = g => !g.since ? `<span class="na">—</span>${partialNote(g)}`
    : num(g.since.mm) ? `<b>${esc(g.since.mm.toFixed(1))}${g.since.complete ? '' : '+'}</b> mm <span class="tiny">${`${esc(g.since.hours_held)}/${esc(g.since.hours_elapsed)} h`}</span>${partialNote(g)}`
    : `<span class="na">not yet</span>${partialNote(g)}`;
  const gaugeRowRain = (g, withCounty) => `<tr><td><b>${esc(g.name)}</b>${g.source === 'camp' ? campChip('camp') : ''}${g.stale ? ' <span class="chip stale">stale</span>' : ''}<div class="tiny">${withCounty && g.county ? `${esc((county(g.county) || {}).name || g.county)} · ` : withCounty && g.area_name ? `${esc(g.area_name)} · ` : ''}read ${esc(ago(g.observed_at))}</div></td>
      <td class="num">${sinceCell(g)}</td><td class="num">${num(g.h1_mm) ? esc(g.h1_mm.toFixed(1)) : '—'}</td><td class="num">${g.h3 && num(g.h3.mm) ? esc(g.h3.mm.toFixed(1)) + (g.h3.complete ? '' : '+') : '—'}</td><td class="num">${g.h24 && num(g.h24.mm) ? esc(g.h24.mm.toFixed(1)) + (g.h24.complete ? '' : '+') : '—'}</td></tr>`;
  function rainTable(gauges, withCounty, limit) {
    const rows = limit ? gauges.slice(0, limit) : gauges;
    return `<table class="raintab"><tr><th>Gauge</th><th class="num">Since onset</th><th class="num">1 h</th><th class="num">3 h</th><th class="num">24 h</th></tr>${rows.map(g => gaugeRowRain(g, withCounty)).join('')}</table>${limit && gauges.length > limit ? `<p class="tiny">${gauges.length - limit} more on the county pages.</p>` : ''}`;
  }
  function warningRainCard(w, slug) {
    const gauges = slug === '__area__' ? w.gauges : slug ? w.gauges.filter(g => g.county === slug) : w.gauges;   

    const when = w.status === 'before_onset' ? `starts ${esc(w.starts_local)}, to ${esc(w.ends_local)}` : w.status === 'ended' ? `ended ${esc(w.ends_local)}` : `since ${esc(w.starts_local)}, to ${esc(w.ends_local)}`;
    const head = `<div class="row between"><h3>${levelChip(w.level)} ${esc(w.event)} · ${esc(w.area_desc)}</h3><span class="tiny">${when}</span></div>`;
    if (!gauges.length) return `<div class="card">${head}<p class="tiny">${w.jurisdiction === 'GB' ? (w.area_basis && w.area_basis.includes('no polygon') ? esc(w.area_basis) : 'No station with stored hourly totals lies inside the warning\u2019s polygon.') : `No rain gauge with stored hourly totals in ${slug ? 'this county' : 'the counties it covers'}.`}</p></div>`;
    const cur = gauges.filter(g => !g.stale).length;
    const wettest = Object.values(w.wettest_by_county || {}).sort((a, b) => b.mm - a.mm);
    const line = w.status === 'before_onset' ? `The warning has not started: the last 24 hours at each gauge until it does.` : `${gauges.length} gauge${gauges.length > 1 ? 's' : ''}, ${cur} current${w.counts.with_rain_since_onset && !slug && wettest.length ? `; wettest so far ${esc(wettest[0].name)}` : ''}${w.jurisdiction === 'GB' && (w.areas || []).length && !slug ? `; in ${esc(w.areas.slice(0, 6).join(', '))}${w.areas.length > 6 ? ` and ${w.areas.length - 6} more areas` : ''}` : ''}.`;
    return `<div class="card">${head}<p class="tiny">${line}</p>${rainTable(gauges, !slug && w.jurisdiction !== 'GB', slug ? 0 : 10)}${w.jurisdiction === 'GB' ? `<p class="tiny">Met Office warning, the stations inside its polygon (${esc(w.level_raw || w.level)}).</p>` : ''}</div>`;
  }
  function rainInWarnings() {
    const wr = S.feeds.warning_rain;
    

    if (!wr || (!wr.warnings.length && !(wr.final && wr.final.length))) return '';
    return `<h2 style="margin:18px 0 8px">Rain in the warnings</h2>
      ${wr.warnings.map(w => warningRainCard(w, null)).join('')}
      ${wr.warnings.length ? '' : '<p class="muted">No rain warning is in force now.</p>'}
      <p class="tiny">Rain since each warning began, from the hourly totals the app has stored, each source's own hour: Met Éireann's hourly file, a Met Office station's one-minute totals summed, a CAMP gauge's hour (preliminary, not quality-controlled). A <b>+</b> means hours are missing and the total is at least that much; nothing is estimated. A CAMP or Met Office hour counts only when whole (50 of its minutes or more); the hour still filling is shown apart as this hour so far and is not in the total. ${esc(wr.no_opw_rain)}. No threshold is compared: the warnings are impact-based.</p>
      ${wr.final && wr.final.length ? `<div class="card enth"><h3>Rain over the warnings that have ended, last 7 days</h3>${wr.final.map(f => `<p><b>${levelChip(f.level)} ${esc(f.event)} · ${esc(f.area_desc)}</b> <span class="tiny">${fmtT(f.onset)} to ${fmtT(f.expires)}</span>${f.jurisdiction === 'GB' ? ` <span class="chip">Met Office · ${esc((f.areas || []).join(', ') || 'Great Britain')}</span>` : ''}${f.pending ? `<div class="tiny">${esc(f.pending)}</div>` : `<div class="tiny">${f.gauges.slice(0, 8).map(g => `<span title="${esc(g.basis)}">${esc(g.name)}${g.area_name ? ` (${esc(g.area_name)})` : ''} ${num(g.total_mm) ? esc(g.total_mm.toFixed(1)) + (g.complete ? '' : '+') : '—'}${/suspect/.test(g.basis || '') ? ' ⚑' : ''}</span>`).join(' · ')}${f.gauges.length > 8 ? ` · and ${f.gauges.length - 8} more` : ''} mm, ${esc(String(f.gauges[0] ? f.gauges[0].hours_expected : 0))} h window${f.gauges.some(g => /suspect/.test(g.basis || '')) ? ' · ⚑ an hour of 50 mm or more left out as suspect until reviewed' : ''}</div>`}</p>`).join('')}</div>` : ''}`;
  }
  function countyRainCards(slug) {
    const wr = S.feeds.warning_rain;
    if (!wr) return '';
    const mine = wr.warnings.filter(w => w.counties.some(c => c.slug === slug));
    if (!mine.length) return '';
    return `<h2 style="margin:18px 0 8px">Rain in the warning</h2>${mine.map(w => warningRainCard(w, slug)).join('')}<p class="tiny">Each gauge's rain since the warning began, each source's own hour; a + means hours are missing. A CAMP or Met Office hour counts only when whole (50 of its minutes or more); the hour still filling is shown apart. ${esc(wr.no_opw_rain)}.</p>`;
  }

  

  

  function ukNationBanner() {
    const uk = ukBlock(); if (onIreland() || !uk) return '';
    if (!uk.nations || !Object.keys(uk.nations).length) return `<div class="card muted">${esc(uk.reason || 'No UK area is published yet.')}</div>`;
    const ns = Object.values(uk.nations);
    const worst = ns.reduce((m, n) => (RANK[n.level] || 0) > (RANK[m.level] || 0) ? n : m, ns[0]);
    const [t] = LEVEL[worst.level] || LEVEL.unknown;
    return `<div class="card banner ${esc(worst.level)}"><div class="row between"><h2>${esc(t.replace('Met Éireann', 'Met Office'))}: the UK nations</h2>${levelChip(worst.level)}</div>
      <p>${ns.map(n => `<a href="#/nation/${esc(n.slug)}">${esc(n.name)}</a> ${levelChip(n.level)}${n.warnings_in_force ? ` <span class="tiny">${esc(n.warnings_in_force)} warning${n.warnings_in_force === 1 ? '' : 's'}, ${esc(ukLeaves(n).filter(a => a.level !== 'green').length)} of ${esc(n.area_count)} areas</span>` : ''}${n.ea_floods_in_force ? ` <span class="tiny">· ${esc(n.ea_floods_in_force)} ${n.slug === 'scotland' ? 'SEPA' : 'Environment Agency'} flood warning${n.ea_floods_in_force === 1 ? '' : 's'}</span>` : ''}`).join(' · ')}</p>
      <div class="enth basis">${esc(uk.level_rule || '')}</div></div>`;
  }
  function ukNationTiles() {
    const uk = ukBlock(); if (onIreland() || !uk || !uk.nations) return '';
    return Object.values(uk.nations).map(n => `<a class="tile" href="#/nation/${esc(n.slug)}">
          <div class="lab">${esc(n.name)}</div>${levelChip(n.level)}
          <div class="tiny">${esc(n.area_count)} ${esc((n.level_name || 'areas').toLowerCase())} · ${esc(n.station_count)} Met Office station${n.station_count === 1 ? '' : 's'}${n.gauge_count ? ` · ${esc(n.gauge_count)} gauges` : ''}</div></a>`).join('');
  }
  

  const EU_COMING = {
    stations: 'Stations: METAR from aviationweather.gov, observed: one a country at this view (the capital’s main airport) and anchor stations for big countries and islands, the capitals and main airports in a region, every report in a country.',
    isotherms: 'Isotherms at Europe are drawn from ECMWF 2 m temperature (model), with the METAR temperatures on top. Station isotherms are not drawn over Europe: so few stations over the Alps and the Nordic fells make false bullseyes.',
    wind: 'The Europe wind flow is the ECMWF 10 m wind (model), with the METAR winds on top (observed).',
    radar: 'Zoom to a region for radar: the Europe-wide view draws none; each region and country view draws EUMETNET OPERA’s rain-rate composite (CC BY 4.0), and a country no radar reaches says so.',
    rain: 'Rain at Europe is the national weather services’ own rain gauges, where a country publishes them openly (METAR carries no rain amounts).',
    rivers: 'Rivers at Europe are the national services’ own river gauges where a country publishes them openly: choose Rivers for every gauge in a country, one a cell in a region, and each country’s summary over Europe.',
    extremes: 'Extremes: Europe today, the highest and lowest temperature, the strongest gust and the lowest QNH since midnight GMT from METAR (observed), by Europe, region or country.',
  };
  const EU_DIFFERENCES = [
    ['Charts', 'two more at Europe, the 10 m wind and the 250 hPa jet, on the Europe domain only (the Ireland domain carries the two charts it always had)'],
    ['Isotherms', 'drawn from the ECMWF model at Europe, region and country levels, not from stations (station isotherms make false Alpine and Nordic bullseyes)'],
    ['Rain 1 h, 24 h, since a warning', 'from the national services’ open rain gauges where a country publishes them (each country without one says why, and Ireland and the UK keep theirs at their own levels); since a warning counts from the onset of the MeteoAlarm rain warning in force in the station’s country'],
    ['Pressure', 'QNH from each METAR in place of the stations\u2019 MSL pressure: the airports report QNH, the altimeter setting, which is not MSL'],
    ['Extremes', 'Europe today only, filtered by Europe, region or country: the stations\u2019 complete day (yesterday) and the Ireland + UK station filter are the Ireland levels\u2019; the wettest hour and day come from the national services\u2019 rain gauges'],
    ['Radar', 'zoom to a region for radar: the Europe-wide view draws none (by design); each region and country view draws EUMETNET OPERA’s rain-rate composite, its coverage edge drawn, and a country no radar reaches says “no open radar for it yet”'],
    ['Rivers', 'the national services’ own river gauges where a country publishes them openly (each country without one says why), coloured by the service’s published thresholds where it gives them, else its own class word, else the gauge’s percentile once 30 days are stored; the national flood services’ own warnings (Vigicrues, IMGW) on the Warnings tab and the map. Ireland and Ireland + UK have no Rivers map value: their gauges (OPW in the Republic, the Environment Agency in England, SEPA in Scotland; Wales once its key is saved; Northern Ireland has no open feed) are on each county and area page, by level class, where a reader looks for their own river'],
    ['Trouble spots', 'coming: only where a gauge’s own history is long enough'],
  ];
  

  

  

  

  

  

  const EU_VALUES = [['temp', 'Temp'], ['wind', 'Wind'], ['gust', 'Gusts'], ['qnh', 'Pressure (QNH)']];   

  const EU_RAIN_VALUES = [['rain', 'Rain 1 h'], ['rain24', 'Rain 24 h'], ['since', 'Since warning']];
  const EU_RIVER_VALUES = [['river', 'Rivers']];   

  const EU_VALUE_WORD = { temp: 'Temperatures °C', wind: 'Mean wind kt', gust: 'Gusts kt', qnh: 'QNH hPa', rain: 'Rain 1 h mm', rain24: 'Rain 24 h mm', since: 'Rain since the warning mm', river: 'River levels' };
  const EU = { iso: null, isoWhy: 'reading the chart index…', run: null, step: null, valid: null, seq: 0 };
  

  

  const EU_ALL_VALUES = EU_VALUES.concat(EU_RAIN_VALUES, EU_RIVER_VALUES);
  try { const v = localStorage.getItem('aiw-eu-mapvalue'); if (EU_ALL_VALUES.some(([k]) => k === v)) S.euValue = v; } catch (e) {   }
  

  const euValue = () => (EU_VALUES.some(([k]) => k === S.euValue) || (S.feeds.off_2 && EU_RAIN_VALUES.some(([k]) => k === S.euValue)) || (S.feeds.off_3 && S.euValue === 'river') ? S.euValue : 'temp');
  const euRainOn = () => EU_RAIN_VALUES.some(([k]) => k === euValue()) && S.mapMode !== 'wind' && S.mapMode !== 'iso';
  const euRiverOn = () => euValue() === 'river' && S.mapMode !== 'wind' && S.mapMode !== 'iso';   

  const euKind = () => (euRainOn() ? 'rain' : euRiverOn() ? 'river' : 'metar');
  

  const euPlotValue = () => (S.mapMode === 'wind' ? 'wind' : euValue());
  

  

  

  

  const EU_WSHADE_LS = 'aiw-eu-wshade';
  try { S.euWShade = localStorage.getItem(EU_WSHADE_LS) !== 'off'; } catch (e) { S.euWShade = true; }
  const euShadeLevels = () => (S.euWShade === false ? {} : euWarningLevels());
  function euWarningKey() {
    const e = S.feeds.off_1;
    const toggle = `<label class="wshade"><input type="checkbox" data-wshade${S.euWShade === false ? '' : ' checked'}> Show warnings shading</label>`;
    if (!e) return `<p>Warnings: MeteoAlarm has not been read yet.</p>${toggle}`;
    const lv = euWarningLevels(), counts = { red: 0, orange: 0, yellow: 0 }; let later = 0;
    Object.values(lv).forEach(v => { counts[v.level]++; if (v.later) later++; });
    const nf = e.totals ? e.totals.countries_no_feed : 0;
    const any = counts.red + counts.orange + counts.yellow > 0;
    if (S.euWShade === false) return `<p><b>Warnings shading is off.</b> ${any ? `${counts.red + counts.orange + counts.yellow} countries have a MeteoAlarm warning in force; the Warnings tab lists them.` : 'No MeteoAlarm warning is in force in any country read.'}</p>${toggle}`;
    if (!any) return `<p><b>Warnings</b> (MeteoAlarm): none in force in any country read${nf ? `; ${nf} countries have no MeteoAlarm feed` : ''}.</p>${toggle}`;
    const sw = k => `<span class="sw ${k}"></span>${k}${counts[k] ? ` (${counts[k]})` : ''}`;
    return `<p class="wkeyline" data-eu-wkey><b>Warnings (MeteoAlarm):</b> ${sw('yellow')} / ${sw('orange')} / ${sw('red')} = the highest level in force in the country (warnings issued for today or tomorrow, begun or not).</p>
      <p class="wkeyline"><span class="sw later"></span><b>Hatched</b> = warnings issued, but none of the country's has begun yet${later ? ` (${later} countr${later === 1 ? 'y' : 'ies'} now)` : ''}. Tap a shaded country for its warnings${nf ? `; ${nf} countries have no MeteoAlarm feed and are never shaded` : ''}.</p>${toggle}`;
  }
  

  function euCountryWarnPanel(code) {
    const me = S.feeds.off_1, c = me && me.countries ? me.countries[code] : null, n = euCountry(code);
    const name = n ? n.name : code;
    if (!c) return `<h3>${esc(name)}</h3><p class="tiny">MeteoAlarm has not been read yet.</p>`;
    if (c.status !== 'ok') return `<h3>${esc(name)}</h3><p class="tiny">${esc(c.status === 'no_feed' ? c.reason : `The MeteoAlarm document has not been read: ${c.reason || 'no feed yet'}`)}.</p>`;
    euwPrune();
    const now = Date.now(), al = c.alerts || [];
    if (!al.length) return `<h3>${esc(name)} <span class="chip">no warning in force</span></h3><p class="tiny">MeteoAlarm, read ${esc(ago(c.read_at))}.</p>`;
    const sorted = al.slice().sort((x, y) => (RANK[y.level] || 0) - (RANK[x.level] || 0) || String(x.onset || '').localeCompare(String(y.onset || '')));
    const item = a => `<li class="warnitem"><span><span class="level" style="color:#14202b;background:${MA_COLOUR[a.level] || 'var(--unknown-bg)'}">${esc(cap(a.level || 'level not given'))}</span> · ${euwHazard(a)}${a.event ? ` <span class="ev">· ${esc(a.event)}</span>` : ''}${a.onset && new Date(a.onset) > now ? ' <span class="chip">begins later</span>' : ''}
      <div class="sub">${esc((a.areas || []).map(x => x.name).filter(Boolean).join('; ') || 'areas not named')}</div>${euwLang(a)}
      <div class="sub">${a.onset ? fmtT(a.onset) : '—'} to ${a.expires ? fmtT(a.expires) : 'until further notice'}${a.issuer ? ` · ${esc(a.issuer)}` : ''}</div></span></li>`;
    const MAX = 8;
    return `<div data-eu-cwarn="${esc(code)}"><div class="row between"><h3>${esc(name)}</h3>${c.level ? levelChip(c.level) : ''}</div>
      <p class="tiny">${c.in_force} MeteoAlarm warning${c.in_force === 1 ? '' : 's'} in force (${['red', 'orange', 'yellow'].filter(l => c.by_level && c.by_level[l]).map(l => `${c.by_level[l]} ${l}`).join(', ')}), each as ${esc(c.issuers && c.issuers.length ? c.issuers.join(', ') : 'its national service')} issued it; read ${esc(ago(c.read_at))}.${euwEnded(c)}</p>${EUW_HZ_NOTE}
      <ul class="list warnlist">${sorted.slice(0, MAX).map(item).join('')}</ul>
      ${sorted.length > MAX ? `<p class="tiny">${sorted.length - MAX} more: <button type="button" class="linkbtn" data-euw-open="${esc(code)}">all of ${esc(name)} on the Warnings tab</button></p>` : `<p class="tiny"><button type="button" class="linkbtn" data-euw-open="${esc(code)}">${esc(name)} on the Warnings tab</button></p>`}</div>`;
  }
  

  function euRainNote() {
    if (euValue() === 'river') return S.feeds.off_3 ? `Rivers: the national services’ own river gauges, observed, each on its own datum. ${esc(riverCoverage())}`
      : 'Rivers: the national services’ river gauges; the rivers feed has not been published yet.';
    if (!S.feeds.off_2) return 'Rain: the national services’ rain gauges; the rain feed has not been published yet (METAR carries no rain amounts).';
    return `Rain: the national weather services’ own gauges, observed (METAR carries no rain amounts). ${esc(euRainCoverage())}`;
  }
  function metarView() {
    const f = S.feeds.off_0; if (!f || !f.stations) return [];
    const a = S.area;
    

    

    const anc = s => !a && s.anchor && s.tier !== 'capital';
    

    

    

    const order = new Map((f.anchors || []).map((x, i) => [x.drawn || x.icao, i]));
    const ancRank = s => 1 + ((order.has(s.id) ? order.get(s.id) : (f.anchors || []).length) + 1) / 1000;
    return f.stations.filter(s => !s.no_report && num(s.lat) && num(s.lon) && Math.abs(s.lat) <= 90 && Math.abs(s.lon) <= 180 && (!a ? (s.tier === 'capital' || !!s.anchor) : a.kind === 'eu_region' ? (s.region === a.slug && s.tier !== 'all') : a.kind === 'country' ? s.country === a.slug : true))
      .map(s => Object.assign({}, s, { rank: s.tier === 'capital' ? 0 : anc(s) ? ancRank(s) : s.tier === 'main' ? 1 : 2, hideOnClash: anc(s) }));
  }
  

  

  function rainView() {
    const f = S.feeds.off_2; if (!f || !f.stations) return [];
    const a = S.area;
    return f.stations.filter(s => (!a ? s.tier === 'capital' : a.kind === 'eu_region' ? (s.region === a.slug && s.tier !== 'all') : a.kind === 'country' ? s.country === a.slug : true))
      .map(s => Object.assign({}, s, { rank: s.tier === 'capital' ? 0 : s.tier === 'main' ? 1 : 2 }));
  }
  function euRainCoverage() {
    const f = S.feeds.off_2, E = S.euCountries; if (!f) return '';
    const nm = c => (E && E.counties[c] ? E.counties[c].name : c);
    const have = (f.coverage && f.coverage.countries) || [];
    const g = (f.stations || []).length;
    return `Rain from ${have.length} of ${(f.coverage && f.coverage.of) || 47} countries, ${g} gauge${g === 1 ? '' : 's'}${have.length ? ` (${have.map(nm).join(', ')})` : ''}.`;
  }
  function euRainGap() {
    const f = S.feeds.off_2, a = S.area; if (!f || !a || a.kind !== 'country') return '';
    const why = (f.no_source || {})[a.slug] || (f.waiting || {})[a.slug]; if (!why) return '';
    const c = euCountry(a.slug);
    return `<p class="rainnote"><b>${esc(c ? c.name : a.slug)}: ${esc(why)}.</b></p>`;
  }
  function metarDoc() {
    if (euRiverOn()) { const st = riverView(), ages = st.map(s => s.age_min).filter(num); return { stations: st, isotherms: EU.iso, isotachs: null, age_range_min: ages.length ? [Math.min(...ages), Math.max(...ages)] : null }; }
    if (euRainOn()) { const st = rainView(), ages = st.map(s => s.age_min).filter(num); return { stations: st, isotherms: EU.iso, isotachs: null, age_range_min: ages.length ? [Math.min(...ages), Math.max(...ages)] : null }; }
    const st = metarView(), ages = st.map(s => s.age_min).filter(num);
    return { stations: st, isotherms: EU.iso, isotachs: null, age_range_min: ages.length ? [Math.min(...ages), Math.max(...ages)] : null };
  }
  const euTierLine = () => { const a = S.area; if (euRiverOn()) return !a ? 'one summary a country' : a.kind === 'eu_region' ? 'one gauge a 0.75° cell, the one in the highest class' : a.kind === 'country' ? 'every gauge of the country' : '';
    if (euRainOn()) return !a ? 'one gauge a country, the nearest its capital’s airport' : a.kind === 'eu_region' ? 'the capital-area gauge and one a 1° cell of the region' : a.kind === 'country' ? 'every gauge of the country' : '';
    return !a ? 'one station a country, the capital’s main airport, and the anchor stations for big countries and islands' : a.kind === 'eu_region' ? 'the capitals and the main airports of the region' : a.kind === 'country' ? 'every METAR station of the country' : ''; };
  function euModeReady(mode) {
    if (mode === 'stations') return true;
    if (mode === 'iso') return !!EU.iso;
    if (mode === 'wind') return !!(FLOW.doc && FLOW.run && FLOW.eu);
    if (mode === 'radar') return !!S.area && picReady('radar');
    return picReady(mode);
  }
  

  

  const euRadarRegion = () => { const a = S.area; if (!a) return null; if (a.kind === 'eu_region') return a.slug; if (a.kind === 'country') { const c = euCountry(a.slug); return c ? c.region : null; } return null; };
  function euRadarDoc() {
    const d = S.feeds.off_4, slug = euRadarRegion();
    if (!d || !slug || !d.regions || !d.regions[slug]) return null;
    const r = d.regions[slug];
    return { ...d, frames: r.frames || [], picture: r.picture, rect: r.picture && r.picture.rect_units, region_name: r.name, region_countries: r.countries || [] };
  }
  

  

  const EU_RADAR_UNAVAILABLE = 'Radar unavailable — rainfall conditions unknown.';
  function euRadarWhy() {
    if (!S.area) return EU_COMING.radar;
    const d = S.feeds.off_4, last = d && ((d.health || {}).last_observation || d.last_observation);
    return `${EU_RADAR_UNAVAILABLE} ${last ? `Last valid observation ${irishTime(last, { date: true })}.` : 'No valid radar observation is on record.'}`;
  }
  

  function euRadarCover(code) {
    const d = S.feeds.off_4; if (!d || !d.cover || !d.cover.pct) return '';
    const p = d.cover.pct[code], n = (euCountry(code) || {}).name || code;
    if (!num(p)) return '';
    if (p < (d.cover.no_radar_pct || 2)) return `No open radar for ${n} yet: no radar in the EUMETNET OPERA composite reaches it, and no national service with open radar has been found.`;
    if (p < 99.5) return `Radar covers about ${Math.round(p)} % of ${n} in the newest frame; the grey beyond the drawn edge is no radar, never dry.`;
    return `Radar covers ${n} in the newest frame.`;
  }
  function euRadarCoverLine() {
    const d = euRadarDoc(); if (!d || !S.area) return '';
    if (S.area.kind === 'country') return euRadarCover(S.area.slug);
    const pct = (S.feeds.off_4.cover || {}).pct || {}, floor = S.feeds.off_4.cover.no_radar_pct || 2;
    const none = d.region_countries.filter(c => num(pct[c]) && pct[c] < floor).map(c => (euCountry(c) || {}).name || c);
    const part = d.region_countries.filter(c => num(pct[c]) && pct[c] >= floor && pct[c] < 99.5).map(c => `${(euCountry(c) || {}).name || c} about ${Math.round(pct[c])} %`);
    return `${none.length ? `No open radar yet for ${none.join(', ')}. ` : ''}${part.length ? `Partly covered: ${part.join(', ')}. ` : ''}${!none.length && !part.length ? 'Radar covers every country of the region in the newest frame.' : ''}`;
  }
  const euModeWhy = mode => mode === 'iso' ? `Isotherms: ${EU.isoWhy}` : mode === 'wind' ? `Wind flow: ${FLOW.why || 'reading the model wind…'}` : mode === 'radar' ? euRadarWhy() : picWhyNot(mode);
  function euAgeLine() {
    const f = S.feeds.off_0; if (!f) return 'The METAR feed has not been published yet; the engine reads aviationweather.gov’s cache file every 10 minutes.';
    const st = metarView(), ages = st.map(s => s.age_min).filter(num);
    if (S.mapMode === 'iso' && EU.iso) return `Isotherms: ECMWF 2 m temperature (model), valid ${timeHM(EU.valid)} (T+${EU.step} of the ${runLabel(EU.run.run_time)} run), under ${st.length} METAR stations (observed).`;
    if (euRiverOn()) { const rs = riverView();
      return !S.area ? `${rs.length} countr${rs.length === 1 ? 'y' : 'ies'} with river gauges, one summary each (the number is its gauges in a high class). ${riverCoverage()} Tap a country.` : riverLoading() ? `Reading the river gauges… ${riverCoverage()}` : `${rs.length} river gauge${rs.length === 1 ? '' : 's'} (${euTierLine()}); observed (the national services). ${riverCoverage()} Tap a gauge.`; }
    if (euRainOn()) { const rs = rainView(), ra = rs.map(s => s.age_min).filter(num);
      return `${rs.length} rain gauge${rs.length === 1 ? '' : 's'} (${euTierLine()}). Each shows its newest complete hour${ra.length ? `, ${Math.min(...ra)} to ${Math.max(...ra)} minutes old` : ''}; observed (the national weather services). ${euRainCoverage()} Tap a gauge.`; }
    if (isPic(S.mapMode) && picReady(S.mapMode)) { const fr = picFrameAt(S.mapMode); return `Picture for ${timeHM(fr.valid_at)} under ${st.length} METAR stations' newest reports.`; }
    return `${st.length} METAR stations (${euTierLine()}). Each shows its own newest report${ages.length ? `, ${Math.min(...ages)} to ${Math.max(...ages)} minutes old` : ''}; observed (METAR). Tap a station for its report.`;
  }
  function euValueKey(v) {
    const M = window.AIWMap;
    if (v === 'river') return riverKey();
    if (EU_RAIN_VALUES.some(([k]) => k === v)) {
      const f = S.feeds.off_2;
      if (!f) return '<p>The rain feed has not been published yet.</p>';
      const w = f.warnings || {}, wn = Object.keys(w), E = S.euCountries, nm = c => (E && E.counties[c] ? E.counties[c].name : c);
      const what = v === 'rain' ? `<b>Rain in the hour</b>, mm, at each gauge: the hour ending at its newest whole hour, as the service gives it (a ten-minute service’s hour only when all six of its ten minutes are held).`
        : v === 'rain24' ? `<b>Rain in the last 24 hours</b>, mm, to each gauge’s newest hour: the sum of 24 hours, shown only when all 24 are held; a gauge missing an hour is a dot, never a partial total.`
        : `<b>Rain since the warning began</b>, mm: from the onset of the earliest MeteoAlarm rain warning in force in the gauge’s country (MeteoAlarm’s areas are not drawn here, so every gauge of that country counts from that onset); a <b>+</b> means hours are missing, so at least that much. ${wn.length ? `Rain warnings in force: ${wn.map(c => `${esc(nm(c))} (${esc(w[c].level)}, from ${esc(fmtT(w[c].onset))})`).join('; ')}.` : 'No MeteoAlarm rain warning is in force in a country with gauges, so every gauge is a dot.'}`;
      return `${SC.legend(v === 'rain' ? 'rain_1h' : 'rain_24h', v === 'since' ? { title: 'Rain since the warning began' } : {})}
        <p>${what} An hour at or over 50 mm is shown flagged and is not ranked until reviewed. Observed: each country’s own weather service (${esc((f.sources || []).map(x => x.attribution || x.service).join('; '))}).</p>
        <p>${esc(euRainCoverage())} ${esc(Object.keys(f.no_source || {}).length)} countries have none yet${Object.keys(f.waiting || {}).length ? `; ${esc(Object.keys(f.waiting).map(nm).join(', '))} ${Object.keys(f.waiting).length === 1 ? 'is' : 'are'} waiting (for a key, or for a first complete hour)` : ''}; a country’s view says why.</p>${euRainGap()}`;
    }
    if (v === 'qnh') {
      return `${SC.legend('pressure', { title: 'QNH' })}<p><b>QNH</b>, hPa, from each METAR: the altimeter setting, the pressure reduced to sea level by the ICAO standard atmosphere, from the report’s own Q group. It is labelled QNH, not MSL: at a high or a cold airfield the two differ.</p>`;
    }
    if (v === 'wind' || v === 'gust') {
      return `${SC.legend('wind10', { title: v === 'gust' ? 'Gusts' : 'Mean wind' })}<p><b>${v === 'gust' ? 'Gusts' : 'Mean wind'}</b>, knots (10 kt is 19 km/h), from each METAR${v === 'gust' ? '; a METAR names a gust only when it is 10 kt or more above the mean, so most stations show none' : ''}. Observed.</p>`;
    }
    return '';
  }
  function euIsoKey() {
    if (S.mapMode === 'iso' && EU.iso) {
      const M = window.AIWMap;
      return `${SC.legend('t2m', { title: '2 m temperature (ECMWF model)', ...(S.mapRange || SC.minMax(EU.iso.values)) })}<p><b>Isotherms: ECMWF 2 m temperature (model)</b>, every ${M.ISO_STEP} °C, valid ${esc(timeHM(EU.valid))} (T+${esc(EU.step)} of the ${esc(runLabel(EU.run.run_time))} run), at 0.25° (about 17 by 28 km). ${T2M_WORDS} <b>The model, not a measurement</b>; the METAR temperatures on top are observed. Isotherms are ${esc(EU_DIFFERENCES.find(d => d[0] === 'Isotherms')[1])}.</p>`;
    }
    if (S.mapMode === 'wind') return euFlowKey();
    if (isPic(S.mapMode)) return (picReady(S.mapMode) ? picKey(S.mapMode) : '') + euValueKey(euValue());
    return euValueKey(euValue());
  }
  function euFlowKey() {
    if (!flowOn()) return `<p class="flowkey"><b>Wind flow</b> is off: the METAR barbs show the observed wind at each airport. Turn on <b>Model</b> for the ECMWF model's 10 m wind over land and sea.</p>`;
    if (!FLOW.doc || !FLOW.run || !FLOW.eu) return `<p class="flowkey"><b>Wind flow:</b> ${esc(FLOW.why || 'reading the model wind…')}</p>`;
    const L = flowLabel(FLOW.run, FLOW.step);
    return `<p class="flowkey"><b>${esc(L.text)}</b> (T+${esc(FLOW.step)} of the ${esc(runLabel(FLOW.run.run_time))} run). <b>The moving trails are the model, not a measurement:</b> ECMWF's IFS at 0.25° on the Europe domain (30 to 72 N, 30 W to 45 E), its wind 10 m above the ground, over land and sea alike. <b>The METAR barbs on top are observed</b> (aviationweather.gov). No station analysis is shaded at Europe. ${CH.index ? `${esc(CH.index.attribution || '')}` : ''}</p>`;
  }
  function metarPanel(s) {
    if (!s) return '<p class="tiny">Tap a station for its report.</p>';
    const kmh = v => num(v) ? ` (${Math.round(v * KT_KMH)} km/h)` : '';
    const row = (lab, val) => `<tr><th scope="row">${esc(lab)}</th><td>${val}</td></tr>`;
    const v = (x, u, d = 0) => num(x) ? `${esc(x.toFixed(d))}${esc(u)}` : '<span class="na">not in the report</span>';
    const c = euCountry(s.country);
    const wind = num(s.wind_kt) ? (s.wind_kt < 0.5 ? 'calm' : `${num(s.wind_dir_deg) ? `${Math.round(s.wind_dir_deg)}° ` : 'variable, '}${speed(s.wind_kt)}`) : '<span class="na">not in the report</span>';
    return `<h3>${esc(s.name)} <span class="tiny">${esc(s.id)}</span></h3><p class="tiny">${esc(euCName(s.country))}${((S.feeds.off_0 || {}).extra || {})[s.id] ? ' (its one station, outside the 47 countries)' : ''} · ${esc(s.tier === 'capital' ? 'the capital’s station on the Europe view' : s.anchor ? `an anchor station on the Europe view (${s.anchor.reason})${s.anchor.for ? `, standing in for ${s.anchor.for_name} (${s.anchor.for}), which has not reported` : ''}` : s.tier === 'main' ? 'a main airport' : 'an airport')}${num(s.elev_m) ? ` · ${esc(s.elev_m)} m` : ''} · <b>observed (METAR)</b></p>
      <table class="kv">${row('Report', `${esc(fmtT(s.observed_at))} (${esc(ago(s.observed_at))})${s.stale ? ' <span class="chip stale">old</span>' : ''}`)}${row('Temperature', v(s.t_c, ' °C'))}${row('Dew point', v(s.td_c, ' °C'))}${row('Wind', wind)}${row('Gust', num(s.gust_kt) ? speed(s.gust_kt) : '<span class="na">none reported</span>')}${row(word('Air pressure (QNH, the airport setting)', 'QNH'), num(s.qnh_hpa) ? `${esc(Math.round(s.qnh_hpa))} hPa <span class="tiny">(${esc(s.qnh_basis || 'Q group')}; QNH, not MSL)</span>` : '<span class="na">not in the report</span>')}</table>
      <p class="tiny">${esc((S.feeds.off_0 || {}).attribution || 'METAR from aviationweather.gov')}. Rainfall: ${esc(EU_COMING.rain)} Choose a Rain value to see them.</p>`;
  }
  

  function rainPanel(s) {
    if (!s) return '<p class="tiny">Tap a gauge for its rain.</p>';
    const f = S.feeds.off_2 || {}, src = (f.sources || []).find(x => x.key === s.source) || {}, c = euCountry(s.country);
    const row = (lab, val) => `<tr><th scope="row">${esc(lab)}</th><td>${val}</td></tr>`;
    const mm = (x, extra = '') => num(x) ? `${esc(x.toFixed(1))} mm${extra}` : '<span class="na">not held</span>';
    const sus = (s.suspect_hours || []).length ? ` <span class="chip stale">over 50 mm in an hour: flagged, not ranked until reviewed (${esc(s.suspect_hours.map(fmtT).join(', '))})</span>` : '';
    return `<h3>${esc(s.name)}</h3><p class="tiny">${esc(c ? c.name : s.country)} · ${esc(s.service || src.service || '')}${num(s.height_m) ? ` · ${esc(Math.round(s.height_m))} m` : ''} · <b>observed (rain gauge)</b></p>
      <table class="kv">${row('Newest hour', `to ${esc(fmtT(s.rain_end))} (${esc(ago(s.rain_end))})`)}${row('Rain in the hour', mm(s.rain_mm) + sus)}${row('Last 24 hours', num(s.rain_24h_mm) ? mm(s.rain_24h_mm, ' (all 24 hours held)') : '<span class="na">not all 24 hours held, so no total</span>')}${row('Today so far', num(s.today_mm) ? `${mm(s.today_mm)} <span class="tiny">(${esc(s.today_hours)} hour${s.today_hours === 1 ? '' : 's'} since midnight UTC${s.today_complete ? ', every hour held' : ', some hours missing'})</span>` : '<span class="na">no hour today yet</span>')}${row('Wettest hour today', num(s.today_max_1h_mm) ? `${mm(s.today_max_1h_mm)} <span class="tiny">to ${esc(fmtT(s.today_max_1h_end))}</span>` : '<span class="na">none</span>')}${s.warning_onset ? row('Since the warning', `${num(s.rain_since_warning_mm) ? mm(s.rain_since_warning_mm, s.rain_since_warning_complete ? '' : '+') : '<span class="na">no hour since</span>'} <span class="tiny">(the ${esc(s.warning_level || '')} MeteoAlarm rain warning from ${esc(fmtT(s.warning_onset))})</span>`) : ''}</table>
      <p class="tiny">The service’s own ${esc(src.period_min === 10 ? 'ten-minute totals, six to an hour' : 'hourly totals')}; ${esc(src.licence || '')}${src.attribution ? `, ${esc(src.attribution)}` : ''}.</p>`;
  }

  

  

  

  

  

  const RIVER_GREY = '#9aa3ab';
  function riverCol(cls) {
    if (!cls) return RIVER_GREY;
    if (cls[0] === 'official') return SC.colour('river_official', cls[1]);
    if (cls[0] === 'state' || cls[0] === 'pct') return SC.SCALES.river_pct.colours[cls[1]] || RIVER_GREY;
    return RIVER_GREY;
  }
  function riverClassText(g) {
    const c = g.cls || [];
    if (c[0] === 'review') return 'a change of over 3 m within an hour: flagged for review, not coloured or ranked';
    if (c[0] === 'official') { const th = (g.thresholds || []).slice().sort((a, b) => a[1] - b[1]);
      return c[1] === 0 ? `below the first published threshold (${esc(th[0] ? th[0][0] : '')})` : `at or above ${esc(th[c[1] - 1] ? th[c[1] - 1][0] : 'threshold ' + c[1])}`; }
    if (c[0] === 'state') return `${esc(g.state)}: the service’s own word for this gauge`;
    if (c[0] === 'pct') return `${SC.SCALES.river_pct.labels[c[1]]} against its own ${esc(g.days_held || 0)} stored days`;
    return `building baseline: ${esc(c[1] || 0)} of 30 days stored, so no percentile yet`;
  }
  const riverName = cc => ((euCountry(cc) || {}).name || cc);
  const riverCls = g => (g.cls ? g.cls[0] : 'none');
  

  

  function riverNeed() {
    const f = S.feeds.off_3, a = S.area; if (!f || !a) return [];
    return Object.keys(f.countries || {}).filter(cc => a.kind === 'country' ? cc === a.slug : a.kind === 'eu_region' ? (euCountry(cc) || {}).region === a.slug : true);
  }
  function riverGaugesLoad(ccs) {
    const todo = ccs.filter(cc => S.riverGauges[cc] === undefined); if (!todo.length) return;
    todo.forEach(cc => { S.riverGauges[cc] = null; });
    Promise.all(todo.map(cc => fetch(`${DATA_BASE}off_10_${cc.toLowerCase()}.json`, { cache: 'no-store' }).then(r => (r.ok ? r.json() : null)).catch(() => null)
      .then(d => { S.riverGauges[cc] = d && d.gauges ? d.gauges : []; }))).then(() => { if (euRiverOn()) route(true); });
  }
  const riverLoading = () => riverNeed().some(cc => !Array.isArray(S.riverGauges[cc]));
  function riverView() {
    const f = S.feeds.off_3; if (!f || !f.countries) return [];
    const a = S.area;
    if (!a) return Object.entries(f.countries || {}).filter(([, c]) => c.at).map(([cc, c]) =>
      ({ id: 'rivc_' + cc, name: riverName(cc), country: cc, lat: c.at[0], lon: c.at[1], tier: 'capital', rank: 0, stale: !!c.stale, river_txt: c.stale ? '–' : String(c.high || 0), river_col: c.worst_cls && !c.stale ? riverCol(c.worst_cls) : RIVER_GREY, river_cls: 'summary' }));
    const need = riverNeed(); riverGaugesLoad(need);
    const gauges = [].concat(...need.map(cc => (Array.isArray(S.riverGauges[cc]) ? S.riverGauges[cc] : [])));
    const pick = g => a.kind === 'eu_region' ? (g.region_pick && (euCountry(g.cc) || {}).region === a.slug) : a.kind === 'country' ? g.cc === a.slug : true;
    return gauges.filter(pick).map(g => Object.assign({}, g, { country: g.cc, stale: !g.current, rank: g.region_pick ? 1 : 2,
      river_txt: num(g.level_m) ? (Math.abs(g.level_m) >= 100 ? g.level_m.toFixed(0) : g.level_m.toFixed(2)) : '', river_col: g.current ? riverCol(g.cls) : RIVER_GREY, river_cls: riverCls(g) }));
  }
  function riverCoverage() {
    const f = S.feeds.off_3; if (!f) return '';
    const cv = f.coverage || {};
    const st = (cv.stale_countries || []).map(cc => `${riverName(cc)} (last good read ${((f.countries || {})[cc] || {}).last_ok ? ago(f.countries[cc].last_ok) : 'none'})`);
    return `Rivers from ${(cv.countries || []).length} of ${cv.of || 47} countries, ${cv.gauges || 0} gauges (${(cv.countries || []).map(riverName).join(', ')}).${st.length ? ` Not current now, shown with their last good read: ${st.join(', ')}.` : ''}`;
  }
  function riverLines() {
    const f = S.feeds.off_3, w = f && f.warnings && f.warnings.FR;
    return w && w.stretches ? w.stretches : [];
  }
  function riverGap() {
    const f = S.feeds.off_3, a = S.area; if (!f || !a || a.kind !== 'country') return '';
    const why = (f.no_source || {})[a.slug]; if (!why) return '';
    return `<p class="rainnote"><b>No open river data for ${esc(riverName(a.slug))} yet: ${esc(why)}.</b></p>`;
  }
  function riverKey() {
    const f = S.feeds.off_3; if (!f) return '<p>The rivers feed has not been published yet.</p>';
    const P = SC.SCALES.river_pct, O = SC.SCALES.river_official;
    const sw = (c, t) => `<span><i style="background:${c}"></i>${esc(t)}</span>`;
    const vg = (f.warnings && f.warnings.FR) || {}, pl = (f.warnings && f.warnings.PL) || {};
    const vgc = vg.counts || {}, floods = (pl.items || []).filter(x => x.level && x.level !== '-1');
    return `<p><b>River levels</b>, as each national service publishes them, observed. A gauge’s colour, in this order:</p>
      <p class="tiny"><b>The service’s published thresholds</b> (Poland’s warning and alarm levels, Czechia’s flood activity degrees):</p><div class="rivlegend tiny">${O.colours.map((c, i) => sw(c, O.labels[i])).join('')}</div>
      <p class="tiny"><b>Else the service’s own word</b> (Germany against the gauge’s mean low and mean high water; the Netherlands’ Waterinfo label), <b>else the gauge’s percentile</b> among its own stored daily means once 30 days are held:</p><div class="rivlegend tiny">${P.colours.map((c, i) => sw(c, P.labels[i])).join('')}${sw(RIVER_GREY, 'building baseline, or no current reading')}</div>
      <p class="tiny">The number on a gauge is its level in metres on its own datum (gauges are not comparable with each other); over Europe, the number on a country is its gauges in a high class. No flood arrival time, depth or threshold the service has not published is given. ${esc(riverCoverage())} ${esc(Object.keys(f.no_source || {}).length)} countries have none yet; a country’s view says why.</p>
      <p class="tiny"><b>National flood warnings:</b> Vigicrues (France) ${vg.read_at ? `${esc(vgc.red || 0)} red, ${esc(vgc.orange || 0)} orange, ${esc(vgc.yellow || 0)} yellow stretches, ${esc(vgc.green || 0)} green (read ${esc(ago(vg.read_at))}); the yellow and higher stretches are drawn on the map in Vigicrues’ colours` : 'not read yet'}. IMGW (Poland) ${pl.read_at ? `${esc(floods.length)} flood warning${floods.length === 1 ? '' : 's'} in force${(pl.items || []).length > floods.length ? `, ${esc((pl.items || []).length - floods.length)} hydrological drought warning${(pl.items || []).length - floods.length === 1 ? '' : 's'}` : ''}` : 'not read yet'}. Both on the Warnings tab.</p>${riverGap()}`;
  }
  function riverPanel(g) {
    if (!g) return '<p class="tiny">Tap a gauge for its level and its last 48 hours.</p>';
    const f = S.feeds.off_3 || {}, src = (f.countries || {})[g.cc] || {};
    const row = (lab, val) => `<tr><th scope="row">${esc(lab)}</th><td>${val}</td></tr>`;
    const flow = g.quantity === 'flow', unit = g.unit || 'm';   

    const m = v => num(v) ? `${esc(v.toFixed(2))} ${esc(unit)}` : '<span class="na">not given</span>';
    const day = g.daily && g.at ? ` <span class="chip">daily ${flow ? 'mean' : 'value'}, ${esc(new Date(g.at).toLocaleDateString('en-IE', { day: 'numeric', month: 'short', timeZone: 'UTC' }))}</span>` : '';
    const tr = g.trend ? `${esc(g.trend)}${num(g.delta_3h_m) ? ` (${g.delta_3h_m > 0 ? '+' : ''}${esc(g.delta_3h_m.toFixed(2))} m in 3 h)` : ''}` : '<span class="na">not enough readings yet</span>';
    return `<h3>${esc(g.name)}${g.river ? ` <span class="tiny">${esc(g.river)}</span>` : ''}</h3><p class="tiny">${esc(riverName(g.cc))} · ${esc(src.service || '')} · <b>observed (river gauge)</b></p>
      <table class="kv">${row(flow ? 'Flow' : 'Level', `${m(g.level_m)}${day} <span class="tiny">${flow ? 'daily mean discharge, as the service publishes it' : g.daily ? 'the day’s value on the gauge’s own datum, not a current reading' : 'on the gauge’s own datum'}</span>`)}${row('Reading', g.at ? `${esc(fmtT(g.at))} (${esc(ago(g.at))})${g.current ? '' : ' <span class="chip stale">not current</span>'}` : '<span class="na">none stored yet</span>')}${riverStaleRow(src, row)}${row('3-hour change', tr)}${row('Class', `<span class="swatch" style="background:${riverCol(g.cls)}"></span> ${riverClassText(g)}`)}${(g.thresholds || []).length ? row('Published thresholds', g.thresholds.map(t => `${esc(t[0])} ${esc(Number(t[1]).toFixed(2))} m`).join('; ')) : ''}${num(g.pct) ? row('Percentile', `${esc(g.pct)} (of its own ${esc(g.days_held)} stored days)`) : ''}</table>
      <div id="river-hydro" class="tiny">reading the last 48 hours…</div>
      <p class="tiny">${esc(src.licence || '')}${src.attribution ? `, ${esc(src.attribution)}` : ''}.</p>`;
  }
  

  

  function riverStaleRow(src, row) {
    if (!src || !src.stale) return '';
    return row('Service', `<span class="chip stale">unavailable</span> the last read did not complete; last good read ${src.last_ok ? `${esc(fmtT(src.last_ok))} (${esc(ago(src.last_ok))})` : 'none held'}`);
  }
  function riverCountryPanel(cc) {
    const f = S.feeds.off_3 || {}, c = (f.countries || {})[cc]; if (!c) return '<p class="tiny">No river data for this country.</p>';
    const o = c.official || {};
    return `<h3>${esc(riverName(cc))}: rivers</h3>${c.stale ? `<p class="rainnote"><b>Unavailable now: the last read of ${esc(c.service)} did not complete (${esc(c.stale_why || '')}).</b> Last good read ${c.last_ok ? `${esc(fmtT(c.last_ok))} (${esc(ago(c.last_ok))})` : 'none held'}. Each gauge shows its own reading time; none is shown as current.</p>` : ''}<p class="tiny">${esc(c.service)} · ${esc(c.gauges)} gauges, ${esc(c.current)} reporting now · ${esc(c.with_thresholds)} with published thresholds · ${esc(c.with_baseline)} with a 30-day baseline</p>
      <p>${esc(c.high)} gauge${c.high === 1 ? '' : 's'} in a high class${c.with_thresholds ? ` (${esc(o['1'] || 0)} at or above the first published threshold, ${esc(o['2'] || 0)} the second, ${esc(o['3'] || 0)} the third)` : ''}. Tap the country on the map, or choose it in the area list, for every gauge.</p>
      <p class="tiny">${esc(c.licence)}, ${esc(c.attribution)}.</p>`;
  }
  

  S.riverSeries = S.riverSeries || {};
  S.riverGauges = S.riverGauges || {};   

  async function riverHydroLoad(id) {
    const g = riverView().find(s => s.id === id); if (!g || !g.cc) return;
    const cc = g.cc.toLowerCase();
    if (S.riverSeries[cc] === undefined) { try { const r = await fetch(`${DATA_BASE}off_11_${cc}.json`, { cache: 'no-store' }); S.riverSeries[cc] = r.ok ? await r.json() : null; } catch (e) { S.riverSeries[cc] = null; } }
    const el = document.getElementById('river-hydro'); if (!el || S.mapSel !== id) return;
    const d = S.riverSeries[cc], v = d && d.series ? d.series[id] : null;
    if (!v || v.filter(num).length < 2) { el.textContent = 'Fewer than two hourly levels stored in the last 48 hours, so no hydrograph yet.'; return; }
    const ths = (g.thresholds || []).map(t => t[1]).filter(num);
    const vals = v.filter(num), lo = Math.min(...vals, ...ths.filter(t => t <= Math.max(...vals) + 0.5)), hi = Math.max(...vals, ...ths.filter(t => t >= Math.min(...vals) - 0.5));
    const pad = (hi - lo) * 0.1 || 0.05, y0 = lo - pad, y1 = hi + pad, W = 300, H = 90;
    const X = i => (i / (v.length - 1)) * W, Y = x => H - ((x - y0) / (y1 - y0)) * H;
    const runs = []; let cur = [];
    v.forEach((x, i) => { if (num(x)) cur.push(`${X(i).toFixed(1)},${Y(x).toFixed(1)}`); else if (cur.length) { runs.push(cur); cur = []; } }); if (cur.length) runs.push(cur);
    const thl = (g.thresholds || []).filter(t => num(t[1]) && t[1] >= y0 && t[1] <= y1).map((t, i) => `<line class="th" x1="0" x2="${W}" y1="${Y(t[1]).toFixed(1)}" y2="${Y(t[1]).toFixed(1)}" stroke="${SC.SCALES.river_official.colours[i + 1] || '#d62828'}"/>`).join('');
    el.innerHTML = `<svg class="hydro" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="The last 48 hours of levels">${thl}${runs.map(r => `<polyline points="${r.join(' ')}"/>`).join('')}</svg>
      <span>The last 48 hours, hourly (the reading nearest each whole hour, a gap where none): ${esc(Math.min(...vals).toFixed(2))} to ${esc(Math.max(...vals).toFixed(2))} m${thl ? '; the dashed lines are the published thresholds' : ''}. ${esc(fmtT(d.hours[0]))} to ${esc(fmtT(d.hours[d.hours.length - 1]))}.</span>`;
  }
  const euPanel = id => (String(id || '').startsWith('rivc_') ? riverCountryPanel(String(id).slice(5)) : euRiverOn() ? riverPanel(riverView().find(s => s.id === id)) : String(id || '').startsWith('rain_eu_') ? rainPanel(rainView().find(s => s.id === id)) : metarPanel(metarView().find(s => s.id === id)));
  function pageEuropeHome() {
    const reg = region().map;
    if (!coast() || !window.AIWMap) return `<div class="card muted">The Europe map has not loaded.</div>${europeSummary()}`;
    const val = euValue();
    return `<div class="card mapcard">
      <div class="maphead row between"><h1>${esc(reg.title)}</h1><span class="tiny" id="map-count">${esc(EU_VALUE_WORD[val])} · observed (METAR)</span></div>
      <div class="mapmode" role="group" aria-label="Map layer">
        <button type="button" data-mode="stations" aria-pressed="${S.mapMode === 'stations'}">Stations</button>
        ${[['iso', word('Temperature lines', 'Isotherms')], ['wind', 'Wind'], ['radar', 'Radar'], ['sat', 'Satellite']].map(([k, n]) => `<button type="button" data-mode="${k}" aria-pressed="${S.mapMode === k}"${euModeReady(k) ? '' : ` disabled title="${esc(euModeWhy(k))}"`}>${n}</button>`).join('')}
      </div>
      ${euModeReady('radar') ? '' : `<p class="tiny modewhy">Radar: ${esc(euModeWhy('radar'))}</p>`}
      <div id="map-value" class="mapmode mapvalue" role="group" aria-label="Value at each station"${valueModes(S.mapMode) ? '' : ' hidden'}>
        ${EU_VALUES.map(([k, n]) => `<button type="button" data-value="${k}" aria-pressed="${val === k}">${esc(k === 'qnh' ? word('Air pressure', n) : n)}</button>`).join('')}
        ${EU_RAIN_VALUES.map(([k, n]) => `<button type="button" data-value="${k}" aria-pressed="${val === k}"${S.feeds.off_2 ? '' : ' disabled title="The rain feed has not been published yet."'}>${esc(n)}</button>`).join('')}
        ${EU_RIVER_VALUES.map(([k, n]) => `<button type="button" data-value="${k}" aria-pressed="${val === k}"${S.feeds.off_3 ? '' : ' disabled title="The rivers feed has not been published yet."'}>${esc(n)}</button>`).join('')}
      </div>
      <p class="tiny eurain"${valueModes(S.mapMode) ? '' : ' hidden'}>${euRainNote()}</p>
      <div id="flow-sel" class="mapmode flowsel" role="group" aria-label="Wind flow"${S.mapMode === 'wind' ? '' : ' hidden'}><span class="tiny">Wind flow:</span><button type="button" data-flow="on" aria-pressed="${flowOn()}">Model</button><button type="button" data-flow="off" aria-pressed="${!flowOn()}">Off</button></div>
      ${areaControl()}
      <div class="mapbox"><svg class="mesomap" role="img" aria-label="${esc(reg.aria)}"></svg>
        <div id="map-chip" class="mapchip tiny" aria-hidden="true" hidden></div>
        <div class="zoom"><button type="button" data-zoom="in" aria-label="Zoom in">+</button><button type="button" data-zoom="out" aria-label="Zoom out">−</button><button type="button" data-zoom="reset" aria-label="${esc(reg.whole)}">⤢</button></div></div>
          ${zoomChip(S.area ? (areaInfo() || {}).name : '', 'data-area-all', 'area-chip')}
      <div id="pic-bar" class="picbar"${isPic(S.mapMode) && picReady(S.mapMode) ? '' : ' hidden'}>${picBar(S.mapMode)}</div>
      <div id="flow-bar" class="picbar" hidden></div>
      <div id="map-notes" class="mapnotes tiny" aria-live="polite"${mapNotes().length ? '' : ' hidden'}>${mapNotesHtml()}</div>
      <div id="iso-key" class="isokey tiny">${euIsoKey()}</div>
      <div id="warn-key" class="wkey tiny">${euWarningKey()}</div>
      <p class="tiny" id="map-ages">${esc(euAgeLine())}</p>
      <div id="area-line" class="tiny arealine"${S.area ? '' : ' hidden'}>${areaLine()}</div>
      <div id="map-panel" class="map-panel">${!S.mapSel && S.euWarnSel ? euCountryWarnPanel(S.euWarnSel) : metarPanel(S.mapSel && metarView().find(s => s.id === S.mapSel))}</div>
    </div>${europeSummary()}`;
  }
  

  function euModeButtons() {
    $app.querySelectorAll('[data-mode]').forEach(b => { if (b.dataset.mode !== 'stations') { b.disabled = !euModeReady(b.dataset.mode); b.title = b.disabled ? euModeWhy(b.dataset.mode) : ''; } });
  }
  

  function bindEuWarn() {
    const cb = $app.querySelector('[data-wshade]');
    if (cb && !cb.dataset.bound) { cb.dataset.bound = '1'; cb.addEventListener('change', () => {
      S.euWShade = cb.checked; try { localStorage.setItem(EU_WSHADE_LS, cb.checked ? 'on' : 'off'); } catch (e) {   }
      if (S.mapApi) S.mapApi.setLevels(euShadeLevels());
      const wk = document.getElementById('warn-key'); if (wk) { wk.innerHTML = euWarningKey(); bindEuWarn(); }
    }); }
    $app.querySelectorAll('[data-euw-open]').forEach(b => { if (b.dataset.bound) return; b.dataset.bound = '1'; b.addEventListener('click', () => {
      const code = b.dataset.euwOpen, n = euCountry(code);
      try { localStorage.setItem(EUW_LS, JSON.stringify({ region: n ? n.region : 'all', country: code })); } catch (e) {   }
      location.hash = '#/warnings';
    }); });
  }
  function euRefreshText() {
    const k = document.getElementById('iso-key'); if (k) k.innerHTML = euIsoKey();
    const vb = document.getElementById('map-value'); if (vb) vb.hidden = !valueModes(S.mapMode);
    const er = $app.querySelector('.eurain'); if (er) er.hidden = !valueModes(S.mapMode);
    const pb = document.getElementById('pic-bar'); if (pb) { pb.innerHTML = picBar(S.mapMode); pb.hidden = !isPic(S.mapMode) || !picReady(S.mapMode); bindPicBar(); }
    const a = document.getElementById('map-ages'); if (a) a.textContent = euAgeLine();
    const fs = document.getElementById('flow-sel'); if (fs) fs.hidden = S.mapMode !== 'wind';
    renderMapNotes();
    euModeButtons();
    const p = document.getElementById('map-panel'); if (p) p.innerHTML = S.mapSel ? euPanel(S.mapSel) : S.euWarnSel ? euCountryWarnPanel(S.euWarnSel) : euRiverOn() ? riverPanel(null) : euRainOn() ? rainPanel(null) : metarPanel(null);
    if (S.mapSel && euRiverOn()) riverHydroLoad(S.mapSel);
    const wk = document.getElementById('warn-key'); if (wk) wk.innerHTML = euWarningKey();
    bindEuWarn();
    const rn = $app.querySelector('.eurain'); if (rn) rn.innerHTML = euRainNote();
    const mc = document.getElementById('map-count'); if (mc) mc.textContent = euCountText();
  }
  

  function plainEu(t) {
    if (isEnth()) return t;
    return String(t).replace(/METAR stations/g, 'airport stations').replace(/\(METAR\)/g, '(airport reports)').replace(/from each METAR/g, 'from each airport report')
      .replace(/The METAR feed/g, 'The airport-report feed').replace(/METAR carries/g, 'airport reports carry').replace(/METAR observed/g, 'airports observed')
      .replace(/\bMETAR\b/g, 'airport reports').replace(/\bQNH\b/g, 'air pressure').replace(/\bIsotherms\b/g, 'Temperature lines');
  }
  const euCountText = () => plainEu(euCountRaw());
  const euCountRaw = () => S.mapMode === 'iso' && EU.iso ? `${word('Temperature lines', 'Isotherms')} °C, ${timeHM(EU.valid)} · ${word('model', 'ECMWF model')}` : S.mapMode === 'wind' ? `Wind kt · ${modelFlowShown() && FLOW.eu ? `model flow ${timeHM(flowLabel(FLOW.run, FLOW.step).valid)}` : 'model flow'}, METAR observed` : isPic(S.mapMode) && picFrameAt(S.mapMode) ? `${S.mapMode === 'radar' ? 'Radar, EUMETNET OPERA' : 'Satellite'} ${timeHM(picFrameAt(S.mapMode).valid_at)} · a picture` : `${EU_VALUE_WORD[euValue()]} · observed (${euRiverOn() ? 'national river gauges' : euRainOn() ? 'national rain gauges' : 'METAR'})`;
  

  async function euModelIso() {
    const seq = ++EU.seq;
    const idx = CH.index && Date.now() - CH.indexAt < 10 * 60 * 1000 ? CH.index : await chartIndex();
    if (seq !== EU.seq) return;
    const run = idx && idx.runs ? idx.runs.find(r => (r.off_8s || []).length) : null;
    if (!run) { EU.iso = null; EU.isoWhy = 'the chart engine has not published the Europe model grids yet.'; return; }
    const now = Date.now(), t0 = new Date(run.run_time).getTime();
    const step = run.off_8s.reduce((a, b) => (Math.abs(t0 + b * 36e5 - now) < Math.abs(t0 + a * 36e5 - now) ? b : a), run.off_8s[0]);
    const doc = await chartStep(run.run, step, true);
    if (seq !== EU.seq) return;
    if (!doc) { EU.iso = null; EU.isoWhy = `the model step T+${step} could not be read.`; return; }
    EU.iso = window.AIWMap.modelIsoLayer(coast(), doc); EU.run = run; EU.step = step; EU.valid = doc.valid_at;
    if (!EU.iso) EU.isoWhy = 'the model step has no 2 m temperature.';
  }
  function mountEuropeHome() {
    const root = $app.querySelector('.mapbox'); if (!root) return;
    

    

    const want = S.mapMode;
    if (!euModeReady(S.mapMode)) S.mapMode = 'stations';
    S.mapApi = window.AIWMap.mount(root, metarDoc(), coast(), {
      layer: S.layer, selected: S.mapSel, view: S.mapView || (S.mapView = { k: 1, tx: 0, ty: 0 }), mode: S.mapMode, value: euPlotValue(),
      iso: EU.iso, wind: null, relief: null, subBox: null, nations: null, areas: null, warnPolys: [],
      radar: picDoc('radar'), satellite: picDoc('sat'), satStream: S.satStream, counties: regionCounties(), hotspots: [], area: S.area,
      levels: euShadeLevels(), onCounty: slug => euTap(slug), tapAll: true, riverLines: riverLines(), exactLabels: true,   

      onSelect: id => { S.mapSel = id; S.euWarnSel = null; if (S.mapApi) S.mapApi.select(id); const p = document.getElementById('map-panel'); if (p) p.innerHTML = euPanel(id); if (euRiverOn()) riverHydroLoad(id); },
      onHotspot: () => {}, onAreaReset: () => setArea(null),
      onDraw: info => { mapRangeTo(info); const e = document.getElementById('map-count'); if (e) e.textContent = euCountText(); },
    });
    window.__aiwMap = S.mapApi;
    bindPicBar(); bindEuWarn();
    const asel = document.getElementById('area-sel');
    if (asel) asel.addEventListener('change', () => { const v = asel.value; setArea(v ? { kind: v.split(':')[0], slug: v.split(':')[1] } : null); });
    const setMode = (mode, save = true) => {
      if (!euModeReady(mode)) return;
      if (mode !== S.mapMode) picPlayStop();
      const wasRain = euKind();
      S.mapMode = mode; if (save) { try { localStorage.setItem('aiw-mapmode', mode); } catch (e) {   } }
      $app.querySelectorAll('[data-mode]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.mode === mode)));
      if (wasRain !== euKind()) { S.mapSel = null; S.mapApi.setData(metarDoc()); }   

      S.mapApi.setValue(euPlotValue()); S.mapApi.setMode(mode); euRefreshText(); refreshFlow();
    };
    const restore = () => { if (root.isConnected && S.mapMode === 'stations' && want !== 'stations' && euModeReady(want)) setMode(want, false); };
    $app.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => setMode(b.dataset.mode)));
    $app.querySelectorAll('[data-value]').forEach(b => b.addEventListener('click', () => {
      const v = b.dataset.value; if (!EU_ALL_VALUES.some(([k]) => k === v)) return;
      const wasRain = euKind();
      S.euValue = v; try { localStorage.setItem('aiw-eu-mapvalue', v); } catch (e) {   }
      $app.querySelectorAll('[data-value]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.value === v)));
      if (wasRain !== euKind()) { S.mapSel = null; S.mapApi.setData(metarDoc()); }
      S.mapApi.setValue(euPlotValue()); euRefreshText();
    }));
    $app.querySelectorAll('[data-flow]').forEach(b => b.addEventListener('click', () => setFlow(b.dataset.flow)));
    

    euModelIso().then(() => { if (!S.mapApi || !root.isConnected) return; S.mapApi.setData(metarDoc()); euRefreshText(); restore(); });
    refreshFlow().then(() => { if (root.isConnected) { euRefreshText(); restore(); } });
  }

  function europeSummary() {
    const E = S.euCountries;
    const lv = euWarningLevels();
    const regionTile = ([k, r]) => { const top = r.counties.map(c => (lv[c] || {}).level).filter(Boolean).sort((a, b) => RANK[b] - RANK[a])[0];
      return `<a class="tile" href="#/map/eu_region/${k}"><div class="lab">${esc(r.name)}</div>${top ? levelChip(top) : `<span class="tiny">${S.feeds.off_1 ? 'no warning in force' : 'not read'}</span>`}<div class="tiny">${r.counties.length} countries</div></a>`; };
    return `<h2 style="margin:22px 0 8px">Europe's regions</h2>
      ${E ? `<div class="grid">${Object.entries(E.provinces).map(regionTile).join('')}</div>` : '<p class="muted">The Europe outlines have not loaded.</p>'}
      <div class="card lay-only"><h3>At this level</h3><ul class="list">
        <li><span><b>Map</b>: 47 countries in six regions; tap a region, then a country. Ireland and the United Kingdom open their own, more detailed levels.</span></li>
        <li><span><b>Stations</b>: airport weather reports, one for each country here and more as you zoom in.</span></li>
        <li><span><b>Temperature lines and wind</b>: drawn by the ECMWF weather model, with the airports' own readings on top.</span></li>
        <li><span><b>Charts</b>: the model's pictures of pressure, rain-bearing air, wind and the jet stream.</span></li>
        <li><span><b>Warnings</b>: each country's own national weather service, through MeteoAlarm.</span></li>
        <li><span><b>Rain and rivers</b>: national services' gauges where they publish them openly.</span></li></ul>
        <p class="tiny">Switch to Enthusiast for the sources, projections and methods.</p></div>
      <div class="card enth"><h3>At this level</h3><ul class="list">
        <li><span><b>Map</b>: the 47 countries in six regions (Natural Earth outlines, Lambert azimuthal equal-area); tap a region, then a country; Ireland and the United Kingdom open their own levels.</span></li>
        <li><span><b>Charts</b>: ECMWF IFS on the Europe domain (30 to 72 N, 30 W to 45 E): surface and 850 hPa, 500 hPa and thickness, 10 m wind, the 250 hPa jet.</span></li>
        <li><span><b>Warnings</b>: MeteoAlarm for every covered country, each from its national service.</span></li>
        <li><span><b>Satellite</b>: Meteosat over the Europe frame (EUMETSAT).</span></li>
        <li><span>${esc(EU_COMING.stations)}</span></li>
        <li><span><b>Isotherms and wind flow</b>: the ECMWF model (2 m temperature, 10 m wind) at every Europe level, the METAR readings on top.</span></li>
        <li><span>${esc(EU_COMING.extremes)}</span></li></ul>
        <p class="tiny"><b>Different here, on purpose:</b> ${EU_DIFFERENCES.map(([w, why]) => `${esc(w)}: ${esc(why)}`).join(' · ')}.</p></div>`;
  }
  function islandSummary() {
    const r = S.feeds.rollup, ex = S.feeds.extremes, w = S.feeds.warnings;
    if (!r) return `<div class="err">The island feed has not been published yet. Run the ingest once, then reload.</div>${sourceStatus()}`;
    const isl = r.island; let [t, body] = LEVEL[isl.level] || LEVEL.unknown;
    const unk = isl.counties_unknown;
    

    

    const niN = ((S.feeds.meteoalarm || {}).counts || {}).northern_ireland_met_office;
    const niLine = num(niN) ? (niN ? `Northern Ireland: ${niN} Met Office warning${niN > 1 ? 's' : ''} in force (see the Warnings tab).` : 'Northern Ireland: no Met Office warning in force.') : 'Northern Ireland: the Met Office warnings are on the Warnings tab.';
    const quiet = isl.level === 'unknown' && unk === 6 && isl.warnings_in_force === 0;
    if (quiet) { t = niN === 0 ? 'No weather warning in force' : 'No Met Éireann warning in force'; }
    const bannerLevel = quiet && niN === 0 ? 'green' : isl.level;
    const bodyText = quiet ? `No Met Éireann warning is in force for any county in the Republic. ${niLine}` : body;
    const byLevel = ['red', 'orange', 'yellow'].flatMap(l => (isl.counties_by_level[l] || []).map(n => `${n} (${l})`));
    return `
      <h2 style="margin:22px 0 8px">Warnings</h2>
      <div class="card banner ${esc(bannerLevel)}">
        <div class="row between"><h2>${esc(t)}</h2>${levelChip(bannerLevel)}</div>
        <p>${esc(bodyText)}</p>
        ${byLevel.length ? `<p><b>Counties under warning:</b> ${esc(byLevel.join(', '))}</p>` : ''}
        ${isl.marine_warnings_in_force ? `<p class="muted">${isl.marine_warnings_in_force} marine warning${isl.marine_warnings_in_force > 1 ? 's' : ''} in force at sea (see Sources).</p>` : ''}
        <div class="enth basis">${esc(r.level_rule)} Generated ${fmtT(r.generated_at)}.</div>
      </div>
      ${ukNationBanner()}
      ${rainInWarnings()}
      <h2 style="margin:18px 0 8px">${onIreland() ? 'Provinces' : 'Provinces and nations'}</h2>
      <div class="grid">${r.provinces.map(p => `<a class="tile" href="#/province/${p.slug}">
          <div class="lab">${esc(p.name)}</div>${levelChip(p.level)}
          <div class="tiny">${p.counties.length} counties · ${p.counties_evidenced} with hotspot research${p.counties_unknown ? ` · ${p.counties_unknown} in Northern Ireland (Met Office warnings on the Warnings tab)` : ''}</div></a>`).join('')}${ukNationTiles()}</div>
      ${changesCard(w)}
      ${pushCard(w)}
      ${(w && w.met_eireann && w.met_eireann.length) ? `<div class="card enth"><h3>Warnings in force (Met Éireann)</h3><ul class="list">${w.met_eireann.map(x => `<li><span>${levelChip(x.level)} <b>${esc(x.event)}</b><div class="sub">${esc(x.area_desc)} · ${fmtT(x.onset)} to ${fmtT(x.expires)}</div><div class="sub">${esc(x.description)}</div></span></li>`).join('')}</ul></div>` : ''}
      ${sourceStatus()}`;
  }

  

  

  const EX_SCOPES = [['ireland', 'Ireland'], ['gb', 'GB'], ['all', 'All']];
  try { const sc = localStorage.getItem('aiw-exscope'); if (['ireland', 'gb', 'all'].includes(sc)) S.exScope = sc; } catch (e) {   }
  

  const exScope = () => (onIreland() ? 'ireland' : (S.exScope || 'all'));
  function exProduct(day) {
    if (!day) return day;
    const sc = exScope();
    if (sc === 'ireland' || !day.scopes || !day.scopes[sc]) return day;
    return Object.assign({ day: day.day, kind: day.kind, day_definition: day.day_definition, scope: sc, notes: (day.notes || []).concat(day.scopes.note ? [day.scopes.note] : []) }, day.scopes[sc]);
  }
  function exScopeControl() {
    if (onIreland() || onEurope()) return '';
    return `<div class="tabs exscope" role="group" aria-label="Which stations"><span class="tiny">Stations:</span>${EX_SCOPES.map(([k, lab]) => `<button type="button" data-exscope="${k}" aria-pressed="${exScope() === k}">${lab}</button>`).join('')}</div>`;
  }

  

  

  

  

  const EUX_LS = 'aiw-eux';
  const EUX_CARDS = [
    { key: 'tmax', lab: 'Highest temperature', unit: '°C', col: 0, hi: true, d: 1, sym: '▲', short: 'Warmest' },
    { key: 'tmin', lab: 'Lowest temperature', unit: '°C', col: 2, hi: false, d: 1, sym: '▼', short: 'Coldest' },
    { key: 'gust', lab: 'Strongest gust', unit: 'kt', col: 4, hi: true, d: 0, sym: '≋', short: 'Strongest gust' },
    { key: 'qnh', lab: 'Lowest pressure (QNH)', unit: 'hPa', col: 6, hi: false, d: 0, sym: '◎', short: 'Lowest QNH' },
  ];
  const EUX_RANK_N = 10;
  

  const euxExtraLine = () => { const x = Object.entries((S.feeds.off_0 || {}).extra || {});
    return x.length ? ` and ${x.map(([i, e]) => `${e.country_name}'s one station, ${i}`).join(', ')}` : ''; };
  function euxState() {
    let st = { region: 'all', country: '' };
    try { st = Object.assign(st, JSON.parse(localStorage.getItem(EUX_LS) || '{}')); } catch (e) {   }
    const E = S.euCountries;
    if (st.region !== 'all' && !(E && E.provinces[st.region])) st.region = 'all';
    if (st.country && !(E && E.counties[st.country] && (st.region === 'all' || E.counties[st.country].region === st.region))) st.country = '';
    return st;
  }
  function setEux(patch) {
    const st = Object.assign(euxState(), patch);
    try { localStorage.setItem(EUX_LS, JSON.stringify(st)); } catch (e) {   }
    route(true);
  }
  

  function euxRows(st) {
    const t = S.feeds.off_0 && S.feeds.off_0.today; if (!t || !t.rows) return [];
    return t.rows.filter(r => (st.country ? r[2] === st.country : st.region === 'all' || r[3] === st.region));
  }
  

  

  const EUX_COL = { 0: 'tmax_c', 2: 'tmin_c', 4: 'gust_kt', 6: 'qnh_hpa' };
  const euxHeld = (r, c) => { const h = ((S.feeds.off_0 || {}).today || {}).held || {}; return !!(h[r[0]] && h[r[0]][EUX_COL[c.col]]); };
  function euxRank(rows, c) {
    const v = r => r[6 + c.col], at = r => r[7 + c.col];
    return rows.filter(r => num(v(r)) && !euxHeld(r, c)).sort((a, b) => (c.hi ? v(b) - v(a) : v(a) - v(b)) || String(at(a)).localeCompare(String(at(b))));
  }
  

  

  

  

  

  const euxVal = (c, x) => `${c.d ? x.toFixed(c.d) : Math.round(x)} ${c.unit}`.replace(/^-/, '−');
  const euxPosOk = (lat, lon) => num(lat) && num(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;
  const euxShort = n => String(n || '').split('/')[0].replace(/\s+(Arpt|Intl|Airport|Apt)\.?$/i, '').trim() || String(n || '');
  const EUX_ARROWS = ['→', '↗', '↑', '↖', '←', '↙', '↓', '↘'];
  const EUX_FS = 27;   

  function euxPlan(leaders, vb, C, M, E) {
    const [vx, vy, vw, vh] = vb, r = vw / 48, merge = 2.2 * r, cx = vx + vw / 2, cy = vy + vh / 2;
    const groups = [], unplaced = [];
    leaders.forEach(([c, row]) => {
      if (!row) return;
      const lat = row[4], lon = row[5];
      if (!euxPosOk(lat, lon)) { unplaced.push({ c, row }); return; }
      let [x, y] = M.project(C, lon, lat), edge = null;
      const text = `${c.sym} ${c.short} ${euxVal(c, row[6 + c.col])}`;
      let line = text;
      if (!(x >= vx && x <= vx + vw && y >= vy && y <= vy + vh)) {
        const dx = x - cx, dy = y - cy, m = r * 1.2;
        const t = Math.min(dx ? (vw / 2 - m) / Math.abs(dx) : Infinity, dy ? (vh / 2 - m) / Math.abs(dy) : Infinity);
        x = cx + dx * t; y = cy + dy * t;
        const a = Math.atan2(-dy, dx), oct = ((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8;
        edge = { ux: dx / Math.hypot(dx, dy), uy: dy / Math.hypot(dx, dy), arrow: EUX_ARROWS[oct] };
        line = `${text} · ${euxShort(row[1])}, ${euCName(row[2])} ${edge.arrow}`;
      }
      const g = groups.find(o => Math.hypot(o.x - x, o.y - y) < merge);
      const item = { key: c.key, line, icao: row[0], edge: !!edge };
      if (g) g.items.push(item); else groups.push({ x, y, edge, items: [item] });
    });
    

    const fs = vw / EUX_FS, lh = fs * 1.3, pad = fs * 0.35, boxes = [];
    const inside = b => b[0] >= vx + 1 && b[1] >= vy + 1 && b[0] + b[2] <= vx + vw - 1 && b[1] + b[3] <= vy + vh - 1;
    const clash = b => boxes.some(o => !(b[0] + b[2] < o[0] || b[0] > o[0] + o[2] || b[1] + b[3] < o[1] || b[1] > o[1] + o[3]));
    groups.forEach(g => {
      const w = Math.max(...g.items.map(i => [...i.line].length)) * fs * 0.57 + 2 * pad, h = g.items.length * lh + pad;
      const off = r * 0.75, cand = [[g.x + off, g.y - h / 2], [g.x - off - w, g.y - h / 2], [g.x - w / 2, g.y - off - h], [g.x - w / 2, g.y + off]];
      if (g.edge) cand.sort((p, q) => ((q[0] + w / 2 - g.x) * -g.edge.ux + (q[1] + h / 2 - g.y) * -g.edge.uy) - ((p[0] + w / 2 - g.x) * -g.edge.ux + (p[1] + h / 2 - g.y) * -g.edge.uy));
      const clamp = ([bx, by]) => [Math.min(Math.max(bx, vx + 2), vx + vw - w - 2), Math.min(Math.max(by, vy + 2), vy + vh - h - 2), w, h];
      let box = cand.map(p => [p[0], p[1], w, h]).find(b => inside(b) && !clash(b));
      if (!box) { box = clamp(cand[0]); for (let k = 1; k < 12 && clash(box); k++) box = clamp([box[0], cand[0][1] + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (h + pad)]); }
      boxes.push(box); g.box = box;
    });
    return { groups, unplaced, r, fs, lh, pad };
  }
  function euxMap(st, leaders) {
    const E = S.euCountries, C = S.coasts.europe, M = window.AIWMap; if (!E || !C || !M) return '';
    const pick = st.country ? E.counties[st.country] : st.region !== 'all' ? E.provinces[st.region] : null;
    let vb = [0, 0, C.width, C.height];
    if (pick && pick.bbox) { const [x0, y0, x1, y1] = pick.bbox; const pad = Math.max(12, (x1 - x0) * 0.12, (y1 - y0) * 0.12); vb = [x0 - pad, y0 - pad, x1 - x0 + 2 * pad, y1 - y0 + 2 * pad]; }
    const inSel = code => (st.country ? code === st.country : st.region === 'all' || E.counties[code].region === st.region);
    const sw = Math.max(0.25, vb[2] / 900);
    const P = euxPlan(leaders, vb, C, M, E), f1 = v => v.toFixed(1);
    const marks = P.groups.map(g => {
      const keys = g.items.map(i => i.key), [bx, by, bw, bh] = g.box;
      const dot = g.edge
        ? (() => { const { ux, uy } = g.edge, a = P.r * 1.2, b = P.r * 0.6, tx = g.x + ux * a * 0.5, ty = g.y + uy * a * 0.5;
          return `<path class="euxarrow" d="M${f1(tx + ux * a)},${f1(ty + uy * a)}L${f1(tx - uy * b)},${f1(ty + ux * b)}L${f1(tx + uy * b)},${f1(ty - ux * b)}Z"/>`; })()
        : `<circle class="euxdot" cx="${f1(g.x)}" cy="${f1(g.y)}" r="${f1(P.r * 0.32)}"/>`;
      const lines = g.items.map((i, k) => `<text x="${f1(bx + P.pad)}" y="${f1(by + P.pad / 2 + P.lh * (k + 0.78))}" style="font-size:${f1(P.fs)}px">${esc(i.line)}</text>`).join('');
      const lead = `<line class="euxlead" x1="${f1(g.x)}" y1="${f1(g.y)}" x2="${f1(Math.min(Math.max(g.x, bx), bx + bw))}" y2="${f1(Math.min(Math.max(g.y, by), by + bh))}" style="stroke-width:${f1(sw)}"/>`;
      return `<g class="euxmark${g.edge ? ' edge' : ''}" data-eux-mark="${keys.join(' ')}" data-eux-go="${keys[0]}" role="button" tabindex="0" aria-label="${esc(g.items.map(i => i.line).join('; '))}: show in the ranking below">${lead}<rect class="euxlab" x="${f1(bx)}" y="${f1(by)}" width="${f1(bw)}" height="${f1(bh)}" rx="${f1(P.fs * 0.3)}" style="stroke-width:${f1(sw)}"/>${dot}${lines}</g>`;
    }).join('');
    return { svg: `<svg class="euwmap euxmap" viewBox="${vb.map(v => v.toFixed(1)).join(' ')}" role="img" aria-label="Map of the selection, with the day's four extremes marked">
      <rect x="${vb[0]}" y="${vb[1]}" width="${vb[2]}" height="${vb[3]}" class="euwsea"/>
      ${C.land.map(d => `<path d="${d}" class="euwland"/>`).join('')}
      ${Object.entries(E.counties).map(([code, c]) => c.paths.map(d => `<path d="${d}" data-eux-c="${code}" class="euxc${inSel(code) ? ' sel' : ''}" style="stroke-width:${(inSel(code) && st.country ? 3 : 1) * sw}"><title>${esc(c.name)}</title></path>`).join('')).join('')}
      ${marks}</svg>`, plan: P };
  }
  

  function euxCaption(P, E) {
    if (!P) return 'The selection is drawn bold.';
    const out = ['The selection is drawn bold. Each marker names a leader and its value; tap one for its ranking below.'];
    if (P.groups.some(g => g.edge)) out.push('A leader outside the map is marked on its edge, the arrow pointing its way.');
    P.unplaced.forEach(({ c, row }) => out.push(`${c.short} ${euxVal(c, row[6 + c.col])} at ${row[1]} (${euCName(row[2])}) is not drawn: the stations file gives no position for it.`));
    return out.join(' ');
  }
  

  

  

  const EUX_RAIN = [
    { key: 'rain1h', lab: 'Wettest hour', unit: 'mm', v: r => r.today_max_1h_mm, at: r => r.today_max_1h_end, ok: r => num(r.today_max_1h_mm) },
    { key: 'rainday', lab: 'Most rain today', unit: 'mm', v: r => r.today_mm, at: r => r.rain_end, ok: r => num(r.today_mm) && r.today_complete },
  ];
  function euxRain(st) {
    const f = S.feeds.off_2; if (!f || !f.stations) return { rows: [], f };
    return { f, rows: f.stations.filter(r => (st.country ? r.country === st.country : st.region === 'all' || r.region === st.region)) };
  }
  function euxRainCards(st, selName) {
    const E = S.euCountries, { rows, f } = euxRain(st);
    if (!f) return `<div class="card"><h3>Rainfall</h3><p class="tiny">The rain feed has not been published yet. ${esc(EU_COMING.rain)}</p></div>`;
    const sus = rows.filter(r => (r.suspect_hours || []).length);
    const clean = rows.filter(r => !(r.suspect_hours || []).length);
    const cc = new Set(rows.map(r => r.country)), selCodes = Object.keys(E.counties).filter(c => (st.country ? c === st.country : st.region === 'all' || E.counties[c].region === st.region));
    const gaps = selCodes.filter(c => !cc.has(c) && (f.no_source || {})[c]);
    const waits = selCodes.filter(c => !cc.has(c) && (f.waiting || {})[c]);
    const rk = c => clean.filter(c.ok).sort((a, b) => c.v(b) - c.v(a) || String(c.at(a)).localeCompare(String(c.at(b))));
    const nm = c => (E.counties[c] || {}).name || c;
    const tile = c => { const r = rk(c)[0];
      return `<div class="tile euxtile" data-eux-tile="${c.key}"><div class="lab">${esc(c.lab)}</div>${r ? `<div class="val">${esc(c.v(r).toFixed(1))} mm</div><div class="tiny">${esc(r.name)} <span class="tiny">${esc(nm(r.country))}</span><br>${c.key === 'rain1h' ? `the hour to ${esc(fmtT(c.at(r)))}` : `${esc(r.today_hours)} hours to ${esc(fmtT(r.rain_end))}`}</div>` : `<div class="na">no value</div><div class="tiny">${rows.length ? 'No gauge in the selection with ' + (c.key === 'rainday' ? 'every hour today held.' : 'an hour today.') : 'No rain gauge in the selection yet.'}</div>`}</div>`; };
    const table = c => { const r = rk(c); return `<div class="card"><h3>${esc(c.lab)} today</h3>${r.length ? `<div class="scroll"><table><tr><th>#</th><th>Gauge</th><th>Country</th><th class="num">mm</th><th>${c.key === 'rain1h' ? 'Hour to' : 'Hours'}</th></tr>
      ${r.slice(0, EUX_RANK_N).map((x, i) => `<tr${i === 0 ? ' class="lead"' : ''}><td>${i + 1}</td><td>${esc(x.name)}</td><td>${esc(nm(x.country))}</td><td class="num">${esc(c.v(x).toFixed(1))}</td><td class="tiny">${c.key === 'rain1h' ? esc(fmtT(c.at(x))) : esc(x.today_hours)}</td></tr>`).join('')}</table></div>${r.length > EUX_RANK_N ? `<p class="tiny">${r.length} gauges with a value; the first ${EUX_RANK_N} shown.</p>` : ''}` : '<p class="na">No eligible values.</p>'}</div>`; };
    return `<div class="card euxrain"><div class="row between"><h2>Rain today</h2><span class="tiny">observed (national rain gauges)</span></div>
      <p class="tiny">The wettest hour and the most rain since midnight ${isEnth() ? 'UTC' : 'GMT'} ${st.country || st.region !== 'all' ? `in ${esc(selName)}` : 'across Europe'}, from the national weather services’ own gauges; the day’s total only where every hour today is held. ${esc(euRainCoverage())}${st.country || st.region !== 'all' ? ` In the selection: rain from ${cc.size} of ${selCodes.length} countr${selCodes.length === 1 ? 'y' : 'ies'}.` : ''}${sus.length ? ` ${sus.length} gauge${sus.length === 1 ? '' : 's'} with an hour of 50 mm or more ${sus.length === 1 ? 'is' : 'are'} flagged and not ranked until reviewed.` : ''}</p>
      ${waits.length ? `<p class="tiny"><b>Waiting:</b> ${waits.map(c => `${esc(nm(c))} (${esc(f.waiting[c])})`).join('; ')}.</p>` : ''}
      ${gaps.length ? `<p class="tiny"><b>No open rainfall source yet:</b> ${gaps.map(c => `${esc(nm(c))} (${esc(f.no_source[c].replace(/^no open rainfall source yet: /, ''))})`).join('; ')}.</p>` : ''}
      <div class="grid euxgrid">${EUX_RAIN.map(tile).join('')}</div></div>${EUX_RAIN.map(table).join('')}`;
  }
  function pageEuExtremes() {
    const E = S.euCountries, f = S.feeds.off_0, t = f && f.today, st = euxState();
    const crumb = crumbs([{ t: 'Map', href: '#/' }, { t: 'Extremes' }]);
    if (!E) return `${crumb}<div class="err">The Europe outlines have not loaded.</div>`;
    const regs = Object.entries(E.provinces);
    const codes = Object.keys(E.counties).filter(c => st.region === 'all' || E.counties[c].region === st.region).sort((a, b) => E.counties[a].name.localeCompare(E.counties[b].name));
    const selName = st.country ? E.counties[st.country].name : st.region !== 'all' ? `the ${E.provinces[st.region].name} region` : 'Europe';
    const rows = euxRows(st);
    const ranked = EUX_CARDS.map(c => [c, euxRank(rows, c)]);
    const leaders = ranked.map(([c, rk]) => [c, rk[0] || null]);
    const emap = t ? euxMap(st, leaders) : null;
    const val = (c, x) => `${esc(c.d ? x.toFixed(c.d) : Math.round(x))} ${esc(c.unit)}`;
    const who = r => `${esc(r[1])} <span class="tiny">${esc(r[0])} · ${esc(euCName(r[2]))}</span>`;
    const tile = ([c, rk], i) => { const r = rk[0];
      const ties = r ? rk.filter(x => x[6 + c.col] === r[6 + c.col]).length - 1 : 0;
      return `<div class="tile euxtile" data-eux-tile="${c.key}"><div class="lab"><span class="euxn" aria-hidden="true">${c.sym}</span> ${esc(c.lab)}</div>${r ? `<div class="val">${val(c, r[6 + c.col])}</div><div class="tiny">${who(r)}<br>${esc(fmtT(r[7 + c.col]))}${ties > 0 ? ` · ${ties} more at the same value` : ''}</div>` : `<div class="na">${c.key === 'gust' ? 'no gust reported' : 'no value'}</div><div class="tiny">${c.key === 'gust' ? 'A METAR names a gust only when it is 10 kt or more over the mean.' : 'No station in the selection with enough reports today.'}</div>`}</div>`; };
    const rank = ([c, rk]) => `<div class="card" id="eux-rank-${c.key}"><h3><span class="euxn" aria-hidden="true">${c.sym}</span> ${esc(c.lab)}</h3>${rk.length ? `<div class="scroll"><table><tr><th>#</th><th>Station</th><th>Country</th><th class="num">${esc(c.unit)}</th><th>When</th></tr>
      ${rk.slice(0, EUX_RANK_N).map((r, i) => `<tr${i === 0 ? ` class="lead" id="eux-row-${c.key}"` : ''}><td>${i + 1}</td><td>${esc(r[1])} <span class="tiny">${esc(r[0])}</span></td><td>${esc(euCName(r[2]))}</td><td class="num">${esc(c.d ? r[6 + c.col].toFixed(c.d) : Math.round(r[6 + c.col]))}</td><td class="tiny">${esc(fmtT(r[7 + c.col]))}</td></tr>`).join('')}</table></div>${rk.length > EUX_RANK_N ? `<p class="tiny">${rk.length} stations with a value; the first ${EUX_RANK_N} shown.</p>` : ''}` : `<p class="na">${c.key === 'gust' ? 'No gust reported in the selection today (a METAR names a gust only when it is 10 kt or more over the mean).' : 'No eligible values.'}</p>`}</div>`;
    return `${crumb}
      <div class="card euxcard"><div class="row between"><h1>Europe today</h1><span class="tiny">observed (METAR)</span></div>
      <p class="muted">The highest and lowest temperature, the strongest gust and the lowest QNH ${st.country || st.region !== 'all' ? `in ${esc(selName)}` : `across the 47 countries${euxExtraLine()}`} since midnight ${isEnth() ? 'UTC' : 'GMT'}${t ? ` on ${esc(fmtDay(t.day))}` : ''}, from the airports' own METAR reports. <b>Every value is observed (METAR)</b>; nothing here is a model value.</p>
      <div class="mapmode euwregs" role="group" aria-label="Region"><button type="button" data-eux-region="all" aria-pressed="${st.region === 'all'}">All Europe</button>${regs.map(([k, r]) => `<button type="button" data-eux-region="${k}" aria-pressed="${st.region === k}">${esc(r.name.replace(' Europe', '').replace(' incl. Balkans', ''))}</button>`).join('')}</div>
      <div class="row wrap"><label class="tiny">Country <select data-eux-country-sel aria-label="Country"><option value="">${st.region === 'all' ? 'every country' : 'every country in the region'}</option>${codes.map(c => `<option value="${c}"${st.country === c ? ' selected' : ''}>${esc(E.counties[c].name)}</option>`).join('')}</select></label>${st.country ? ` <button type="button" class="linkbtn" data-eux-country="">clear</button>` : ''}</div>
      ${t ? `<div class="mapbox warnbox">${(emap || {}).svg || ''}</div><p class="tiny euxcap">${esc(euxCaption((emap || {}).plan, E))} ${rows.length} station${rows.length === 1 ? '' : 's'} in ${esc(selName)} with at least ${esc(t.min_reports)} report${t.min_reports === 1 ? '' : 's'} today.</p>` : ''}</div>
      ${t ? `<div class="grid euxgrid">${ranked.map(tile).join('')}</div>` : `<div class="card muted">The METAR feed has not been published yet; the engine reads aviationweather.gov's cache file every 10 minutes.</div>`}
      ${euxRainCards(st, selName)}
      ${t ? ranked.map(rank).join('') : ''}
      ${t && t.held && Object.keys(t.held).length ? `<div class="card plain"><p class="tiny"><b>Held for review</b> (far outside their neighbours; not ranked until confirmed): ${Object.entries(t.held).map(([icao, cols]) => { const row = (t.rows || []).find(r => r[0] === icao); return `${esc(row ? row[1] : icao)} (${esc(icao)}): ${esc(Object.values(cols).join('; '))}`; }).join(' · ')}</p></div>` : ''}
      <div class="card"><p class="tiny">${esc(plainZ((t && t.rule) || ''))} ${esc((f && f.attribution) || '')}.</p>
        <p><button type="button" class="linkbtn" data-eu-level="ireland">Ireland's extremes</button> · <button type="button" class="linkbtn" data-eu-level="ireland_uk">Ireland + UK's extremes</button></p></div>`;
  }
  function mountEuExtremes() {
    const root = document.querySelector('.euxcard'); if (!root) return;
    root.querySelectorAll('[data-eux-region]').forEach(b => b.addEventListener('click', () => setEux({ region: b.dataset.euxRegion, country: '' })));
    const sel = root.querySelector('[data-eux-country-sel]'); if (sel) sel.addEventListener('change', () => setEux({ country: sel.value }));
    root.querySelectorAll('[data-eux-country]').forEach(b => b.addEventListener('click', () => setEux({ country: b.dataset.euxCountry })));
    root.querySelectorAll('[data-eux-c]').forEach(p => p.addEventListener('click', () => { const c = p.dataset.euxC; const n = S.euCountries.counties[c]; setEux({ region: n.region, country: c }); }));
    

    const go = m => { const k = m.dataset.euxGo, el = document.getElementById('eux-row-' + k) || document.getElementById('eux-rank-' + k); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' }); };
    root.querySelectorAll('[data-eux-go]').forEach(m => {
      m.addEventListener('click', e => { e.stopPropagation(); go(m); });
      m.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(m); } });
    });
  }
  

  

  function rain0909Card(r) {
    const w = r.wettest || {}, rows = r.ranking || [];
    return `<div class="card enth"><h3>Rainfall, Met Éireann's day (09:00 to 09:00 UTC)</h3>
      <p class="tiny">${esc(r.definition)}: ${esc(r.period)}. A station counts with all 24 hours held (${esc(r.stations_full)} did). The tiles above use midnight to midnight.</p>
      ${num(w.value) ? `<p><b>Wettest: ${esc(w.value)} mm</b> at ${esc(w.station_name)}${campChip(w.source)}, ${esc(w.county_name || '')}</p>` : `<p class="tiny">${esc(w.reason || 'no station has all 24 hours')}</p>`}
      ${rows.length ? `<div class="scroll"><table><tr><th>#</th><th>Station</th><th>County</th><th class="num">mm</th></tr>${rows.map((x, i) => `<tr><td>${i + 1}</td><td>${esc(x.station_name)}${campChip(x.source)}</td><td>${esc(x.county_name || '')}</td><td class="num">${esc(x.value)}</td></tr>`).join('')}</table></div>` : ''}</div>`;
  }
  function pageExtremes(tab) {
    if (onEurope()) return pageEuExtremes();   

    const ex = S.feeds.extremes; if (!ex) return '<div class="err">No extremes feed yet.</div>';
    tab = tab || 'complete';
    const p = exProduct(tab === 'complete' ? ex.complete_day : ex.today_so_far);
    const title = tab === 'complete' ? `Yesterday, ${fmtDay(p.day)}` : `Today so far, ${fmtDay(p.day)}`;
    const rank = (key, unit, lab) => {
      const rows = (p.rankings && p.rankings[key]) || [];
      return `<div class="card enth"><h3>${esc(lab)}</h3>${rows.length ? `<div class="scroll"><table><tr><th>#</th><th>Station</th><th>County</th><th class="num">${esc(unit)}</th><th>When / period</th></tr>
        ${rows.map((r, i) => `<tr><td>${i + 1}</td><td>${esc(r.station_name)}${campChip(r.source)}</td><td>${esc(r.county_name)} <span class="tiny">${esc(r.jurisdiction)}</span></td><td class="num">${esc(r.value)}</td><td class="tiny">${esc(r.observed_at ? fmtT(r.observed_at) : r.period)}</td></tr>`).join('')}</table></div>` : '<p class="na">No eligible values.</p>'}</div>`;
    };
    const st = p.stations || [];
    const cell = (v, flag) => num(v) ? esc(v) : `<span class="na" title="${esc(flag || '')}">—</span>`;
    return `
      ${crumbs([{ t: 'Map', href: '#/' }, { t: 'Daily extremes' }])}
      <h1>Daily extremes</h1>
      <p class="muted">The lowest pressure, the highest gust, the wettest, warmest and coldest station ${p.scope === 'gb' ? 'across the Met Office network in Great Britain' : p.scope === 'all' ? 'across Ireland and Great Britain' : onIreland() ? 'across all 32 counties' : 'across the island of Ireland, all 32 counties'}, on one day: ${esc(plainZ(p.day_definition || 'midnight to midnight UTC'))}. <b>Every value is observed at a station</b>; nothing here is a model value.</p>
      <div class="tabs" role="tablist"><button role="tab" aria-selected="${tab === 'complete'}" data-tab="complete">Yesterday (complete)</button><button role="tab" aria-selected="${tab === 'today'}" data-tab="today">Today so far</button></div>
      ${exScopeControl()}
      ${p.gust_note ? `<p class="tiny gust-note"><b>Gusts:</b> ${esc(p.gust_note)}.</p>` : ''}
      <h2 style="margin:14px 0 8px">${esc(title)}</h2>
      ${p.reason ? `<div class="card muted">${esc(p.reason)}</div>` : extremesTiles(p)}
      ${niFeedLine(p)}
      ${campFeedLine(p)}
      <div class="card lay-only"><p><b>What these mean.</b> Air pressure is the weight of the air above us; the lowest pressure is where a storm's centre is nearest, when there is one; on a settled, high-pressure day it is just the lowest reading. A gust is the strongest few seconds of wind. The wettest, warmest and coldest are the day's totals and extremes at each official station. The coldest grass is the lowest temperature just above the grass, where frost forms first.</p>
        ${p.counties_with_camp_station_only && p.counties_with_camp_station_only.length ? `<p class="tiny">Counties whose only station here is a Met Éireann climate station (CAMP, preliminary data, no wind or pressure): ${esc(p.counties_with_camp_station_only.join(', '))}.</p>` : ''}
        ${p.counties_without_any_station && p.counties_without_any_station.length ? `<p class="tiny">Counties with no station in these feeds, so they can never appear here: ${esc(p.counties_without_any_station.join(', '))}.</p>` : (p.counties_without_official_station && p.counties_without_official_station.length && !p.counties_with_camp_station_only ? `<p class="tiny">Counties with no official hourly station, so they can never appear here: ${esc(p.counties_without_official_station.join(', '))}.</p>` : '')}</div>
      ${rank('lowest_pressure', 'hPa', 'Lowest MSL pressure')}
      ${rank('highest_gust', 'kt', 'Highest gust')}
      ${rank('wettest', 'mm', 'Rainfall')}
      ${tab === 'complete' && p.rain_0909 ? rain0909Card(p.rain_0909) : ''}
      ${rank('warmest', '°C', 'Maximum temperature')}
      ${rank('coldest', '°C', 'Minimum temperature')}
      ${rank('coldest_grass', '°C', 'Grass minimum temperature')}
      <div class="card enth"><h3>Every station</h3><div class="scroll"><table>
        <tr><th>Station</th><th>County</th><th class="num">Rain mm</th><th class="num">Max °C</th><th class="num">Min °C</th><th class="num">Grass min °C</th><th class="num">Gust kt</th><th class="num">Min MSL hPa</th><th>Coverage</th></tr>
        ${st.map(s => `<tr${s.eligible === false ? ' class="na"' : ''}><td>${esc(s.station_name)}${campChip(s.source)}</td><td>${esc(s.county_name)} <span class="tiny">${esc(s.jurisdiction)}</span></td>
          <td class="num">${s.rain_mm_eligible === false && num(s.rain_mm) ? `<span class="na" title="${esc(s.rain_mm_eligible_reason || '')}">${esc(s.rain_mm)}*</span>` : cell(s.rain_mm, s.rain_mm_flag)}${s.rain_mm_flag === 'trace' ? '<span class="tiny"> tr</span>' : ''}</td><td class="num">${cell(s.tmax_c)}</td><td class="num">${cell(s.tmin_c)}</td><td class="num">${cell(s.grass_min_c, s.grass_min_c_flag)}</td>
          <td class="num">${cell(s.gust_kt, s.gust_kt_flag)}</td><td class="num">${s.msl_hpa_eligible === false && num(s.msl_hpa) ? `<span class="na" title="${esc(s.msl_hpa_eligible_reason || '')}">${esc(s.msl_hpa)}*</span>` : cell(s.msl_hpa, s.msl_hpa_flag)}</td><td class="tiny">${esc(s.period)}${s.eligible === false ? ` · ${esc(s.eligible_reason)}` : ''}</td></tr>`).join('')}
      </table></div>
      <p class="tiny">A dash is a value the feed did not list (hover for why); it is never a zero.${p.kind === 'complete_day' && st.some(s => s.msl_hpa_eligible === false) ? ' A pressure marked * is from fewer than 24 hourly readings, so it cannot be the day\'s lowest (hover for the missing hours).' : ''}${st.some(s => s.rain_mm_eligible === false) ? ' A rainfall marked * is from fewer than 24 full hours of the gauge, so it cannot be the day\'s wettest.' : ''} A station marked CAMP is a Met Éireann climate station: one-minute data, preliminary and not quality-controlled.</p>
      ${p.counties_waiting_for_feed && p.counties_waiting_for_feed.counties.length ? `<p class="tiny">Not in yet, ${esc(p.counties_waiting_for_feed.reason)}: ${esc(p.counties_waiting_for_feed.counties.join(', '))}.</p>` : ''}
      ${p.counties_with_station_but_no_data && p.counties_with_station_but_no_data.length ? `<p class="tiny">Stations configured but no data held for this day: ${esc(p.counties_with_station_but_no_data.join(', '))}.</p>` : ''}
      </div>
      <div class="card enth"><h3>Offshore buoys (shown beside, not ranked)</h3><div class="scroll"><table><tr><th>Buoy</th><th>Area</th><th class="num">Pressure hPa</th><th class="num">Gust kt</th><th>When</th></tr>
        ${(p.buoys || []).map(b => `<tr><td>${esc(b.station)}</td><td class="tiny">${esc(b.area)}</td><td class="num">${cell(b.pressure_hpa)}</td><td class="num">${cell(b.gust_kt)}</td><td class="tiny">${esc(fmtT(b.pressure_at || b.gust_at))}</td></tr>`).join('')}
      </table></div><p class="tiny">Buoy pressure reduction to sea level is unconfirmed, so buoys are not ranked with the land stations.</p></div>
      ${qcReviewCard()}
      <div class="card enth"><h3>Notes</h3><ul>${(p.notes || []).map(n => `<li class="tiny">${esc(n)}</li>`).join('')}</ul></div>
      ${sourceStatus()}`;
  }

  

  

  

  const ukBlock = () => maUkBlock((S.feeds.rollup && S.feeds.rollup.uk) || null);
  const ukLeaves = n => (n.slug === 'england' ? n.areas.flatMap(r => r.areas || []) : n.areas);
  function ukNationCards() {
    const uk = ukBlock();
    if (!uk) return '<div class="card muted">The UK areas are not in the feed yet.</div>';
    if (!uk.nations || !Object.keys(uk.nations).length) return `<div class="card muted">${esc(uk.reason || 'No UK area is published yet.')}</div>`;
    return Object.values(uk.nations).map(n => `<div class="card"><div class="row between"><h2><a href="#/nation/${esc(n.slug)}">${esc(n.name)}</a> <a class="tiny" href="#/map/nation/${esc(n.slug)}">map</a></h2>${levelChip(n.level)}</div>
      <p class="tiny">${esc(n.level_name)}: ${esc(n.area_count)} areas, ${esc(n.station_count)} Met Office station${n.station_count === 1 ? '' : 's'}${n.warnings_in_force ? `, ${esc(n.warnings_in_force)} warning${n.warnings_in_force === 1 ? '' : 's'} in force` : ', no warning polygon in force over them'}.</p>
      <ul class="list">${(n.slug === 'england' ? n.areas : n.areas.slice(0, 8)).map(a => `<li><a href="#/area/${esc(a.slug)}">${esc(a.name)}${a.areas ? ` <span class="sub">${a.areas.length} counties and unitary authorities</span>` : ''}</a> ${levelChip(a.level)}</li>`).join('')}${n.slug !== 'england' && n.areas.length > 8 ? `<li><a href="#/nation/${esc(n.slug)}">all ${n.areas.length} ${esc(n.level_name.toLowerCase())}</a></li>` : ''}</ul></div>`).join('');
  }
  function pageNation(slug) {
    const uk = ukBlock(); const n = uk && uk.nations && uk.nations[slug];
    if (!n) return '<div class="err">Unknown nation.</div>';
    const leaves = ukLeaves(n);
    const [t, body] = LEVEL[n.level] || LEVEL.unknown;
    const list = n.slug === 'england'
      ? n.areas.map(r => `<div class="card"><div class="row between"><h3><a href="#/area/${esc(r.slug)}">${esc(r.name)}</a></h3>${levelChip(r.level)}</div><ul class="list">${(r.areas || []).map(a => `<li><a href="#/area/${esc(a.slug)}">${esc(a.name)}<div class="sub">${a.official_stations.length ? `${a.official_stations.length} Met Office station${a.official_stations.length === 1 ? '' : 's'}` : 'no Met Office station inside'}</div></a> ${levelChip(a.level)}</li>`).join('')}</ul></div>`).join('')
      : `<div class="card"><h3>${esc(n.level_name)}</h3><ul class="list">${n.areas.map(a => `<li><a href="#/area/${esc(a.slug)}">${esc(a.name)}<div class="sub">${a.official_stations.length ? `${a.official_stations.length} Met Office station${a.official_stations.length === 1 ? '' : 's'}` : 'no Met Office station inside'}</div></a> ${levelChip(a.level)}</li>`).join('')}</ul></div>`;
    return `${crumbs([{ t: 'Map', href: '#/' }, { t: 'Provinces', href: '#/provinces' }, { t: n.name }])}
      <h1>${esc(n.name)}</h1>
      <div class="card banner ${esc(n.level)}"><div class="row between"><h2>${esc(t.replace('Met Éireann', 'Met Office'))}</h2>${levelChip(n.level)}</div>
        <p>${esc(n.level === 'green' ? 'No Met Office or Environment Agency warning polygon in force covers any of its areas.' : `${leaves.filter(a => a.level === n.level).length} of ${leaves.length} areas are at ${n.level}: ${leaves.filter(a => a.level === n.level).map(a => a.name).slice(0, 6).join(', ')}${leaves.filter(a => a.level === n.level).length > 6 ? ' and more' : ''}.`)}</p>
        <div class="enth basis">${esc(uk.level_rule)}</div></div>
      ${list}
      <p class="tiny">${esc(uk.attribution || '')}</p>
      ${sourceStatus()}`;
  }
  function ukAreaBySlug(slug) {
    const uk = ukBlock(); if (!uk || !uk.nations) return null;
    for (const n of Object.values(uk.nations)) {
      for (const a of n.areas) { if (a.slug === slug) return { a, n }; for (const c of a.areas || []) if (c.slug === slug) return { a: c, n, r: a }; }
    }
    return null;
  }
  

  

  const areaFromFlood = a => /(Environment Agency|SEPA) flood (warning|alert)/.test(a.level_basis || '') && !(a.warnings || []).some(w => w.level === a.level);
  function areaBannerTitle(a, t) {
    if (!areaFromFlood(a)) return t.replace('Met Éireann', 'Met Office');
    if (/SEPA/.test(a.level_basis || '')) return a.level === 'red' ? 'SEPA: Severe Flood Warning' : a.level === 'orange' ? 'SEPA: Flood Warning' : 'SEPA: Flood Alert';
    return a.level === 'red' ? 'Environment Agency: Severe Flood Warning' : a.level === 'orange' ? 'Environment Agency: Flood Warning' : 'Environment Agency: Flood Alert';
  }
  function areaBannerBody(a, body) {
    if (!areaFromFlood(a)) return body.replace('Met Éireann', 'Met Office');
    const n = (a.ea_floods || []).length;
    return `${n} Environment Agency flood item${n === 1 ? '' : 's'} in force name${n === 1 ? 's' : ''} this area (listed below). ${(a.warnings || []).length ? 'A Met Office warning is in force here too.' : 'No Met Office weather warning covers it.'} Check the Environment Agency's flood warnings before you travel.`;
  }
  function pageArea(slug) {
    const hit = ukAreaBySlug(slug); if (!hit) return '<div class="err">Unknown area.</div>';
    const { a, n, r } = hit; const uk = ukBlock();
    const [t, body] = LEVEL[a.level] || LEVEL.unknown;
    const m = S.feeds.map; const st = m ? (a.station_ids || []).map(id => (m.stations || []).find(s => s.id === id)).filter(Boolean) : [];
    const v = (x, u) => num(x) ? `${esc(x)}${u}` : '<span class="na">UNAVAILABLE</span>';
    const stRows = st.map(s => `<li><span><b>${esc(s.name)}</b><div class="sub">${v(s.t_c, ' °C')}${num(s.msl_hpa) ? ` · ${v(s.msl_hpa, ' hPa')}${s.msl_reduced ? ' <span class="tiny">reduced here</span>' : ''}` : ''}${num(s.wind_kt) ? ` · wind ${v(s.wind_kt, ' kt')}` : ''}${num(s.rain_mm) ? ` · rain ${v(s.rain_mm, ' mm')} in the hour` : ''}${s.observed_at ? ` · ${esc(fmtT(s.observed_at))} (${esc(ago(s.observed_at))})` : ''}</div></span></li>`).join('');
    const crumbList = [{ t: 'Map', href: '#/' }, { t: 'Provinces', href: '#/provinces' }, { t: n.name, href: `#/nation/${n.slug}` }];
    if (r) crumbList.push({ t: r.name, href: `#/area/${r.slug}` });
    crumbList.push({ t: a.name });
    return `${crumbs(crumbList)}
      <h1>${esc(a.name)}</h1>
      <p class="muted">${esc(a.level_name)}, ${esc(n.name)}${r ? `, ${esc(r.name)}` : ''} · <a href="#/map/area/${esc(a.slug)}">Zoom the map to it</a></p>
      <div class="card banner ${esc(a.level)}"><div class="row between"><h2>${esc(areaBannerTitle(a, t))}</h2>${levelChip(a.level)}</div><p>${esc(a.level === 'green' ? 'No Met Office or Environment Agency warning polygon in force covers this area' + ((a.ea_floods || []).length ? '' : ', and no Environment Agency flood warning names it') + '.' : areaBannerBody(a, body))}</p>
        ${a.warnings.map(w => `<p><b>${esc(w.event)}</b> (${esc(w.issuer === 'met_office' ? 'Met Office' : w.issuer === 'environment_agency' ? 'Environment Agency' : w.issuer)}, ${esc(w.level_raw || w.level)}) <span class="tiny">${w.onset ? fmtT(w.onset) : ''}${w.expires ? ` to ${fmtT(w.expires)}` : ''}</span><br><span class="tiny">${esc(w.area_desc)}</span></p>`).join('')}
        <div class="enth basis">${esc(a.level_basis)}</div></div>
      ${a.areas ? `<div class="card"><h3>Counties and unitary authorities</h3><ul class="list">${a.areas.map(c => `<li><a href="#/area/${esc(c.slug)}">${esc(c.name)}</a> ${levelChip(c.level)}</li>`).join('')}</ul></div>` : ''}
      <div class="card"><h3>Official weather stations</h3>${a.official_stations.length ? `<ul class="list">${stRows || a.official_stations.map(x => `<li>${esc(x)}</li>`).join('')}</ul><p class="tiny">Met Office one-minute open data, aggregated here; these stations' readings appear on the Daily Extremes page under GB.</p>` : '<p class="tiny">No Met Office station lies inside this area\'s boundary.</p>'}</div>
      ${areaRainCards(a)}
      ${areaGaugesCard(a, n)}
      ${areaFloodsCard(a, uk)}
      ${areaTroubleCard(a, n)}
      <p class="tiny">${esc(uk.attribution || '')}</p>
      ${sourceStatus()}`;
  }

  

  

  

  function areaRainCards(a) {
    const wr = S.feeds.warning_rain; if (!wr) return '';
    const leaves = a.areas ? a.areas.map(c => c.slug) : [a.slug];
    const mine = wr.warnings.filter(w => w.jurisdiction === 'GB' && w.gauges.some(g => leaves.includes(g.area)));
    if (!mine.length) return '';
    const card = w => { const gs = w.gauges.filter(g => leaves.includes(g.area)); const sub = Object.assign({}, w, { gauges: gs, counts: Object.assign({}, w.counts, { gauges: gs.length, current: gs.filter(g => !g.stale).length }) }); return warningRainCard(sub, '__area__'); };
    return `<h2 style="margin:18px 0 8px">Rain in the warning</h2>${mine.map(card).join('')}<p class="tiny">${esc(wr.gb_rule || '')}. Each station's rain since the warning began, the Met Office's one-minute totals summed by the hour; a + means hours are missing. The hour still filling is shown apart.</p>`;
  }
  

  

  function loadGbGauges() {
    if (S.gbGauges !== undefined) return;
    S.gbGauges = null;
    fetch(`${DATA_BASE}gauges_gb.json`, { cache: 'no-store' }).then(r => (r.ok ? r.json() : null)).catch(() => null)
      .then(d => { S.gbGauges = d || { gauges: [], reason: 'the Great Britain gauges feed could not be read' }; if (/^#\/area\//.test(location.hash)) route(true); });
  }
  const gbRow = g => `<li><span>${ICON.gauge.replace('<svg', '<svg style="width:22px;height:22px;vertical-align:-5px;margin-right:6px"')}<b>${esc(g.name)}</b> <span class="chip">${esc(g.kind || 'river')}${g.river ? ' · ' + esc(g.river) : ''}${g.town ? ' · ' + esc(g.town) : ''}</span>
      <div class="sub">${num(g.level_m) ? `${g.level_m.toFixed(2)} m on the ${esc(g.label || 'stage')}` : 'UNAVAILABLE'}${g.trend && g.trend.word ? ` · ${esc(g.trend.word)}${num(g.trend.delta_m) ? ` (${sign(g.trend.delta_m.toFixed(2))} m in 3 h)` : ''}` : (num(g.level_m) ? ' · trend not yet measurable' : '')}${num(g.age_min) ? ` · read ${g.age_min} min ago` : ''}${g.stale && num(g.level_m) ? ' <span class="chip stale">stale</span>' : ''}</div></span></li>`;
  function areaGaugesCard(a, nat) {
    const n = a.gauge_count || 0; const gb = S.feeds.gauges && S.feeds.gauges.gb;
    const sc = !!(nat && nat.slug === 'scotland');   

    const wa = !!(nat && nat.slug === 'wales');      

    const who = sc ? 'SEPA' : wa ? 'Natural Resources Wales' : 'Environment Agency';
    const attr = sc ? `${esc(gb && gb.scotland && gb.scotland.attribution ? gb.scotland.attribution : '© Scottish Environment Protection Agency')}; Open Government Licence v3.0.` : wa ? 'Natural Resources Wales; Open Government Licence v3.0.' : `${esc(gb && gb.attribution ? gb.attribution : 'this uses Environment Agency flood and river level data from the real-time data API (Beta)')}; Open Government Licence v3.0.`;
    if (!n) return `<div class="card"><h3>River and tide gauges</h3><p class="tiny">${esc(a.gauge_status || (a.areas ? 'The gauges are listed on each county and unitary authority page.' : 'No gauge inside this area yet.'))}${gb && gb.scotland_wales_ni && !a.areas ? ` ${esc(gb.scotland_wales_ni)}.` : ''}</p></div>`;
    if (a.areas) return `<div class="card"><h3>River and tide gauges (${who}, ${esc(n)})</h3><p class="tiny">Listed on each county and unitary authority page below. ${attr}</p></div>`;
    if (S.gbGauges === undefined) loadGbGauges();
    if (!S.gbGauges) return `<div class="card"><h3>River and tide gauges (${who}, ${esc(n)})</h3><p class="tiny">Reading the ${who} gauges…</p></div>`;
    const gs = (S.gbGauges.gauges || []).filter(g => g.area === a.slug).sort((x, y) => (num(y.level_m) ? 1 : 0) - (num(x.level_m) ? 1 : 0) || String(x.name).localeCompare(String(y.name)));
    return `<div class="card"><h3>River and tide gauges (${who}, ${esc(gs.length)})</h3>${gs.length ? `<ul class="list">${gs.map(gbRow).join('')}</ul>` : `<p class="tiny">${esc(S.gbGauges.reason || 'No gauge inside this area in the feed.')}</p>`}<p class="tiny">${esc(a.gauge_status || '')}. Levels as ${who} publishes them, on each station's own datum; the trend is measured from the readings this app has stored; nothing here is a flood forecast. ${attr}</p></div>`;
  }
  

  

  

  const GB_YEAR_WHY = { 'not enough history yet': 'not enough history yet', 'datum differs': 'datum differs from the live stage', 'datum not yet checked': 'datum not yet checked', 'no year read yet': 'the archive not read yet', 'no current level': 'no current reading' };
  function areaTroubleCard(a, nat) {
    const head = '<h3>Trouble spots</h3>';
    const wales = !!(nat && nat.slug === 'wales');
    if (nat && nat.slug === 'scotland') return `<div class="card">${head}<p class="tiny">SEPA's gauges are listed above with their level and trend. A year of daily highs is read for the Environment Agency's gauges (England) only; SEPA's own history builds as this app stores it. ${esc(a.knowledge_status)}</p></div>`;
    if (wales) return `<div class="card">${head}<p class="tiny">Wales's gauges are Natural Resources Wales's, built and waiting for its API key. ${esc(a.knowledge_status)}</p></div>`;
    if (a.areas) return `<div class="card">${head}<p class="tiny">Each county and unitary authority page below ranks its Environment Agency gauges against their own past year.</p></div>`;
    if (S.gbGauges === undefined) loadGbGauges();
    if (!S.gbGauges) return `<div class="card">${head}<p class="tiny">Reading the Environment Agency gauges…</p></div>`;
    const yr = S.gbGauges.year || {};
    const gs = (S.gbGauges.gauges || []).filter(g => g.area === a.slug && g.year);
    if (!gs.length) return `<div class="card">${head}<p class="tiny">No Environment Agency river gauge inside this area. ${esc(a.knowledge_status)}</p></div>`;
    const placed = gs.filter(g => g.year.state === 'placed').sort((x, y) => y.year.pct - x.year.pct);
    const why = {}; gs.filter(g => g.year.state !== 'placed').forEach(g => { const k = GB_YEAR_WHY[g.year.state] || g.year.state; why[k] = (why[k] || 0) + 1; });
    const P = SC.SCALES.river_pct;
    const row = g => `<li><span><i class="sw" style="display:inline-block;width:12px;height:12px;border-radius:3px;margin-right:6px;vertical-align:-1px;background:${P.colours[g.year.band] || '#9aa4ab'}"></i><b>${esc(g.name)}</b>${g.river ? ` <span class="chip">${esc(g.river)}</span>` : ''}
      <div class="sub">${g.level_m.toFixed(2)} m · higher than ${esc(Math.round(g.year.pct))} % of its daily highs over the past year${g.year.above_max ? ' · <b>above its highest day of the year</b>' : ''} · ${esc(g.year.days)} days held</div></span></li>`;
    const counts = Object.entries(why).map(([k, v]) => `${v} ${k}`).join(', ');
    return `<div class="card">${head}${placed.length ? `<ul class="list">${placed.slice(0, 6).map(row).join('')}</ul>` : '<p>Not enough history yet: no gauge in this area can be compared with its own year.</p>'}
      ${counts ? `<p class="tiny">Not ranked: ${esc(counts)}.</p>` : ''}
      <p class="tiny">${esc((yr.rule || 'a current level placed among the gauge\'s highest level of each day over the past year').replace(/^./, c => c.toUpperCase()))}. A gauge's own record, not a flood forecast; the Environment Agency's flood-history datasets are not used (their licence is not open). ${esc(yr.attribution || '')}</p></div>`;
  }
  function areaFloodsCard(a, uk) {
    const fl = a.ea_floods || []; const meta = (uk && uk.ea_floods) || {};
    if (!fl.length) return '';
    const name = k => k === 'severe_flood_warning' ? 'Severe Flood Warning' : k === 'flood_warning' ? 'Flood Warning' : k === 'flood_alert' ? 'Flood Alert' : k;
    return `<div class="card"><h3>${fl.some(f => f.source === 'sepa') ? 'SEPA' : 'Environment Agency'} flood warnings naming ${esc(a.name)}</h3><ul class="list">${fl.map(f => `<li><span>${levelChip(f.level)} <b>${esc(name(f.kind))}</b> ${esc(f.description || '')}<div class="sub">${f.river_or_sea ? esc(f.river_or_sea) + ' · ' : ''}${f.time_raised ? `raised ${esc(fmtT(f.time_raised))}` : ''}</div></span></li>`).join('')}</ul><p class="tiny">${esc(meta.match_rule || 'matched by the warning\'s county text')}. Not a forecast made here: the issuer\u2019s own warnings (SEPA in Scotland, the Environment Agency in England), read ${esc(meta.read_at ? ago(meta.read_at) : 'at an unknown time')}.</p></div>`;
  }

  

  

  function pageEuRegions() {
    const E = S.euCountries; if (!E) return '<div class="err">The Europe outlines have not loaded.</div>';
    const lv = euWarningLevels(), me = S.feeds.off_1;
    

    const none = code => { const c = me && me.countries && me.countries[code]; return !c ? 'not read yet' : c.status === 'ok' ? 'no warning in force' : c.status === 'no_feed' ? 'no MeteoAlarm feed' : 'not read'; };
    const ctry = code => { const c = E.counties[code]; const l = (lv[code] || {}).level;
      const href = c.level ? '' : `#/map/country/${code}`;
      return `<li>${c.level ? `<button type="button" class="linkbtn" data-eu-level="${esc(c.level)}">${esc(c.name)} <span class="sub">opens the ${esc(REGIONS[c.level].name)} level</span></button>` : `<a href="${href}">${esc(c.name)}${c.micro ? ' <span class="sub">small state</span>' : ''}</a>`}${l ? levelChip(l) : `<span class="tiny">${none(code)}</span>`}</li>`; };
    return `${crumbs([{ t: 'Map', href: '#/' }, { t: 'Regions' }])}<h1>Europe's regions</h1>
      <p class="muted">47 countries in six regions, each country in one (data/europe/regions.json). A country's level is the highest MeteoAlarm warning in force for it; a country whose feed is not read shows no level.</p>
      ${Object.entries(E.provinces).map(([k, r]) => `<div class="card"><div class="row between"><h2><a href="#/map/eu_region/${k}">${esc(r.name)}</a></h2><span class="tiny">${r.counties.length} countries</span></div>
        <ul class="list">${r.counties.map(ctry).join('')}</ul></div>`).join('')}
      <p class="tiny">Outlines: Made with Natural Earth (public domain), 1:10m admin 0 countries, in Lambert azimuthal equal-area (EPSG:3035).</p>`;
  }
  function pageProvinces() {
    if (onEurope()) return pageEuRegions();
    const r = S.feeds.rollup; if (!r) return '<div class="err">No feed yet.</div>';
    return `${crumbs([{ t: 'Map', href: '#/' }, { t: 'Provinces' }])}<h1>${onIreland() ? 'Provinces' : 'Provinces and nations'}</h1>
      ${onIreland() ? '' : `<p class="muted">The island's provinces first, then the UK nations: Scotland's council areas, Wales's principal areas, England's regions with their counties and unitary authorities. Northern Ireland's counties are in Ulster below.</p>`}
      ${r.provinces.map(p => `<div class="card"><div class="row between"><h2><a href="#/province/${p.slug}">${esc(p.name)}</a> <a class="tiny" href="#/map/${p.slug}">map</a></h2>${levelChip(p.level)}</div>
        <ul class="list">${r.counties.filter(c => c.province === p.slug).map(c => `<li><a href="#/county/${c.slug}">${esc(c.name)} <span class="sub">${c.jurisdiction === 'NI' ? 'Northern Ireland' : ''}${c.hotspot_count ? ` · ${c.hotspot_count} hotspots` : ''}</span></a>${levelChip(c.level)}</li>`).join('')}</ul></div>`).join('')}
      ${onIreland() ? '' : ukNationCards()}
      ${sourceStatus()}`;
  }

  function pageProvince(slug) {
    const r = S.feeds.rollup; const p = r && r.provinces.find(x => x.slug === slug);
    if (!p) return '<div class="err">Unknown province.</div>';
    const cs = r.counties.filter(c => c.province === slug);
    const [t, body] = LEVEL[p.level] || LEVEL.unknown;
    return `${crumbs([{ t: 'Map', href: '#/' }, { t: 'Provinces', href: '#/provinces' }, { t: p.name }])}
      <h1>${esc(p.name)}</h1>
      <div class="card banner ${esc(p.level)}"><div class="row between"><h2>${esc(t)}</h2>${levelChip(p.level)}</div>
        <p>${esc(p.level === 'unknown' && p.counties_unknown ? `${p.counties_unknown} of ${cs.length} counties are in Northern Ireland, whose Met Office warnings are listed on the Warnings tab and set no colour here; the rest have no Met Éireann warning in force.` : body)}</p></div>
      <div class="card"><h3>Counties</h3><ul class="list">${cs.map(c => `<li><a href="#/county/${c.slug}">${esc(c.name)}<div class="sub">${c.official_stations.length ? `${c.official_stations.length} official station${c.official_stations.length > 1 ? 's' : ''}` : 'no official hourly station'}${(c.camp_stations || []).length ? ` · ${c.camp_stations.length} CAMP climate station${c.camp_stations.length > 1 ? 's' : ''}` : ''}${c.hotspot_count ? ` · ${c.hotspot_count} hotspots researched` : ' · hotspots not yet researched'}</div></a>${levelChip(c.level)}</li>`).join('')}</ul></div>
      ${sourceStatus()}`;
  }

  

  

  const gaugeRow = g => {
    const s = g.sensors['0001'] || Object.values(g.sensors || {})[0] || {}; const tr = s.trend_3h || {};
    const lvl = num(s.value_m) ? `${s.value_m.toFixed(2)} m` : 'UNAVAILABLE';
    const trend = tr.word ? `${tr.word}${num(tr.delta_m) ? ` (${sign(tr.delta_m.toFixed(2))} m in 3 h)` : ''}` : 'trend not yet measurable';
    return `<li><span>${ICON.gauge.replace('<svg', '<svg style="width:22px;height:22px;vertical-align:-5px;margin-right:6px"')}<b>${esc(g.name)}</b> <span class="chip">${esc(g.kind)}${g.river ? ' · ' + esc(g.river) : ''}${g.town && g.source_id === 'ea' ? ' · ' + esc(g.town) : ''}</span>
      <div class="sub">${lvl} on the ${esc(s.label || 'staff gauge')} · ${esc(trend)}${num(s.age_min) ? ` · read ${s.age_min} min ago` : ''}${s.stale ? ' <span class="chip stale">stale</span>' : ''}</div>
      <div class="enth basis">${esc(tr.basis || '')}${s.history && s.history.basis ? ' · ' + esc(s.history.basis) : ''}${g.river_basis ? ' · river: ' + esc(g.river_basis) : ''}${s.note ? ' · ' + esc(s.note) : ''}${g.source_id === 'ea' ? ' · ' + esc(g.source) : ''}</div></span></li>`;
  };
  function pageCounty(slug) {
    const c = rollCounty(slug); const k = county(slug);
    if (!c || !k) return '<div class="err">Unknown county.</div>';
    const hs = (S.feeds.hotspots ? S.feeds.hotspots.hotspots : []).filter(h => h.county === slug);
    const gs = (S.feeds.gauges ? S.feeds.gauges.gauges : []).filter(g => g.county === slug);
    const [t, body] = LEVEL[c.level] || LEVEL.unknown;
    const stNames = (K() ? [...K().stations.met_eireann, ...K().stations.met_office] : []).filter(s => s.county === slug).map(s => s.names[0]);
    const campRow = s => {
      const v = (x, u) => num(x) ? `${esc(x)}${u}` : '<span class="na">UNAVAILABLE</span>';
      return `<li><span><b>${esc(s.name)}</b> <span class="chip camp">${esc(CAMP_LABEL)}</span>${num(s.elevation_m) ? ` <span class="tiny">${esc(s.elevation_m)} m</span>` : ''}
        <div class="sub">Air ${v(s.t_c, ' °C')} · grass ${v(s.grass_c, ' °C')} · humidity ${v(s.rh_pct, '%')}${s.observed_at ? ` · ${esc(fmtT(s.observed_at))} (${esc(ago(s.observed_at))})${(Date.now() - new Date(s.observed_at)) / 60000 > CAMP_STALE_MIN ? ' <span class="chip stale">stale</span>' : ''}` : ' · no reading held yet'}</div></span></li>`;
    };
    return `${crumbs([{ t: 'Map', href: '#/' }, { t: cap(c.province), href: `#/province/${c.province}` }, { t: c.name }])}
      <h1>County ${esc(c.name)}</h1>
      <p class="muted">${esc(cap(c.province))}${c.jurisdiction === 'NI' ? ' · Northern Ireland' : ''}${S.counties && S.counties.counties[slug] && S.counties.counties[slug].paths.length ? ` · <a href="#/map/${esc(slug)}">Zoom the map to ${esc(c.name)}</a>` : ''}</p>
      <div class="card banner ${esc(c.level)}"><div class="row between"><h2>${esc(t)}</h2>${levelChip(c.level)}</div><p>${esc(body)}</p>
        ${c.warnings.map(w => `<p><b>${esc(w.event)}</b>: ${esc(w.description)} <span class="tiny">${fmtT(w.onset)} to ${fmtT(w.expires)}</span></p>`).join('')}
        <div class="enth basis">${esc(c.level_basis)}</div></div>
      <div class="card"><h3>Official weather stations</h3>${stNames.length ? `<p>${esc(stNames.join(', '))}</p><p class="tiny">These are the stations whose readings can appear on the Daily Extremes page.</p>` : (c.camp_stations || []).length ? `<p>No official hourly weather station reports from ${esc(c.name)}. Met Éireann's climate station${c.camp_stations.length > 1 ? 's' : ''} below can appear on the Daily Extremes page, labelled preliminary.</p>` : `<p>No official hourly weather station reports from ${esc(c.name)}, so it cannot appear on the Daily Extremes page. Quality-checked amateur stations are a later addition and will be labelled as such.</p>`}</div>
      ${countyRainCards(slug)}
      ${(c.camp_stations || []).length ? `<div class="card"><h3>Met Éireann climate stations (CAMP)</h3><ul class="list">${c.camp_stations.map(campRow).join('')}</ul><p class="tiny">One-minute data that Met Éireann publishes once an hour, so the newest reading is usually 45 minutes to 2½ hours old. It is preliminary and not quality-controlled. These stations have no wind or pressure sensor.</p></div>` : ''}
      ${gs.length ? `<div class="card"><h3>River and tide gauges (OPW)</h3><ul class="list">${gs.map(gaugeRow).join('')}</ul><p class="tiny">${esc((S.feeds.gauges.notes || []).join(' '))}</p></div>` : ''}
      <div class="card"><h3>Known trouble spots</h3>
        ${hs.length ? `<p class="tiny">Places with a record of flooding, exposure or damage. Each one shows its evidence. Streets and roads are named, never individual homes.${hs.some(h => h.position) ? ` ${hs.filter(h => h.position).length} of ${hs.length} are pinned on the map at their named town or village${hs.some(h => !h.position) ? `; not pinned (no single place to pin without guessing): ${esc(hs.filter(h => !h.position).map(h => h.name.split(':')[0]).join('; '))}` : ''}.` : ''}</p>${hs.some(h => h.alert && (h.alert.level || h.alert.at_record)) ? `<p><b>${hs.filter(h => h.alert && h.alert.level).length} under the warning in force</b> (a hazard the warning bears on)${hs.some(h => h.alert && h.alert.at_record) ? `; ${hs.filter(h => h.alert.at_record).length} with a gauge at a recorded flood level` : ''}. Not a forecast of flooding.</p>` : ''}<ul class="list">${hs.slice().sort((a, b) => (RANK[(b.alert || {}).level] || 0) - (RANK[(a.alert || {}).level] || 0)).map(h => `<li><a href="#/hotspot/${h.id}">${h.alert && h.alert.level ? levelChip(h.alert.level) + ' ' : ''}${h.alert && h.alert.at_record ? '<span class="chip">at recorded level</span> ' : ''}${esc(h.name)}<div class="sub">${esc(hz(h.hazard))}${h.events && h.events.length ? ` · ${h.events.length} recorded event${h.events.length > 1 ? 's' : ''}` : ' · no dated event yet'}${h.live_gauges && h.live_gauges.some(g => num(g.level_m)) ? ' · live gauge' : ''}</div></a><span class="chip ev-${esc(h.evidence)}">${esc(h.evidence.replace('_', ' '))}</span></li>`).join('')}</ul>`
          : `<p>${esc(c.name)} has not been researched yet. Louth was the pilot county; the method (official flood records, council storm reports, news archives, each entry evidenced) is being applied county by county.</p>`}
      </div>
      ${sourceStatus()}`;
  }

  function pageHotspot(id) {
    const h = S.feeds.hotspots && S.feeds.hotspots.hotspots.find(x => x.id === id);
    if (!h) return '<div class="err">Unknown hotspot.</div>';
    const k = county(h.county);
    const events = (h.events || []).slice().sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    const evWords = { official: 'In an official record (OPW, council, planning or Met Éireann).', gauge_confirmed: 'Backed by a recorded gauge or tide exceedance.', reported: 'Reported in the news or locally; not yet in an official record.' };
    return `${crumbs([{ t: 'Map', href: '#/' }, { t: k.name, href: `#/county/${k.slug}` }, { t: h.name }])}
      <h1>${esc(h.name)}</h1>
      <div class="card"><div class="ill-wrap">${ill(h.hazard)}<div><h2>${esc(hz(h.hazard))}</h2><p>${esc(HAZARD[h.hazard] || '')}</p><p class="muted">${esc(h.trigger || '')}</p>
        <p><span class="chip ev-${esc(h.evidence)}">${esc(h.evidence.replace('_', ' '))}</span> <span class="tiny">${esc(evWords[h.evidence] || '')}</span></p></div></div>
        ${h.notes ? `<p class="tiny">${esc(h.notes)}</p>` : ''}${h.scheme ? `<p class="tiny"><b>Flood relief:</b> ${esc(h.scheme)}</p>` : ''}</div>
      ${alertLines(h, false) ? `<div class="card"><h3>Now, against what is in force</h3>${alertLines(h, false)}</div>` : ''}
      ${h.sea ? `<div class="card">${seaHtml(h.sea, false)}</div>` : ''}
      ${h.river ? `<div class="card">${riverHtml(h.river, false)}</div>` : ''}
      ${h.live_gauges && h.live_gauges.length && !h.river ? `<div class="card"><h3>Right now at the nearest gauge</h3><ul class="list">${h.live_gauges.map(g => g.status ? `<li><span>${esc(g.station_ref)} <span class="sub">${esc(g.status)}</span></span></li>` : `<li><span><b>${esc(g.name)}</b> <span class="chip">${esc(g.kind)}</span><div class="sub">${num(g.level_m) ? `${g.level_m.toFixed(2)} m` : 'UNAVAILABLE'}${g.trend ? ` · ${esc(g.trend)}${num(g.delta_3h_m) ? ` (${sign(g.delta_3h_m.toFixed(2))} m in 3 h)` : ''}` : ''}${num(g.age_min) ? ` · read ${g.age_min} min ago` : ''}</div></span></li>`).join('')}</ul>
        <p class="tiny">A level and its trend from the OPW gauge. This is not a flood forecast: no arrival time or depth is claimed. ${h.hazard === 'tidal' || h.hazard === 'coastal' ? 'A tidal gauge rises and falls with every tide; the surge on top of the tide is in the sea block above, from the Marine Institute forecast.' : ''}</p></div>` : ''}
      <div class="card"><h3>What has happened here</h3>${events.length ? `<ul class="timeline">${events.map(e => `<li><div class="d">${esc(e.date || 'undated')}</div><div>${esc(e.impact)}</div><div class="enth tiny">Source: ${esc(e.source)}</div></li>`).join('')}</ul>` : '<p class="muted">No dated event is on record yet; the place is listed on an official at-risk list or a documented description.</p>'}</div>
      <div class="card enth"><h3>Sources</h3><ul>${(h.sources || []).map(s => `<li class="tiny"><a href="${esc(s)}" target="_blank" rel="noopener">${esc(s)}</a></li>`).join('')}</ul><p class="tiny">Linked gauges: ${esc((h.linked_gauges || []).join(', ') || 'none')} · compiled ${esc(h.compiled || '')}</p></div>
      ${sourceStatus()}`;
  }

  

  

  function europeSourcesCard() {
    const E = S.euCountries, me = S.feeds.off_1;
    const issuers = me && me.countries ? Object.entries(me.countries).filter(([, c]) => c.issuers && c.issuers.length).map(([k, c]) => `${esc((E && E.counties[k] || {}).name || k)}: ${esc(c.issuers.join(', '))}`) : [];
    return `<div class="card"><h3>The Europe level</h3><ul>
      <li><b>Country outlines</b> <span class="tiny">Made with Natural Earth, 1:10m admin 0 countries; public domain</span> <a class="tiny" href="https://www.naturalearthdata.com/about/terms-of-use/" target="_blank" rel="noopener">terms</a></li>
      <li><b>The charts' coastline and borders</b> <span class="tiny">Natural Earth 1:50m; public domain</span></li>
      <li><b>Charts</b> <span class="tiny">ECMWF IFS 0.25° open data on the Europe domain (30 to 72°N, 30°W to 45°E); CC BY 4.0</span> <a class="tiny" href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">deed</a></li>
      <li><b>Warnings</b> <span class="tiny">MeteoAlarm JSON feeds, CC BY 4.0, each warning as its national service issued it${issuers.length ? `: ${issuers.join('; ')}` : ''}</span> <a class="tiny" href="https://feeds.meteoalarm.org/" target="_blank" rel="noopener">MeteoAlarm</a></li>
      <li><b>Satellite</b> <span class="tiny">EUMETSAT Meteosat over the Europe frame, as on the Ireland level</span></li>
      ${S.feeds.off_4 ? `<li><b>Radar</b> <span class="tiny">${esc(S.feeds.off_4.credit || 'EUMETNET OPERA')}; ${esc(S.feeds.off_4.licence || '')}</span></li>` : ''}
      ${S.feeds.off_0 ? `<li><b>Stations</b> <span class="tiny">${esc(S.feeds.off_0.attribution || 'METAR from aviationweather.gov')}</span></li>` : ''}</ul>
      ${S.feeds.off_2 && (S.feeds.off_2.sources || []).length ? `<p class="tiny"><b>Rain</b>: each country's own weather service:</p><ul>${S.feeds.off_2.sources.map(x => `<li class="tiny"><b>${esc(x.service || x.source || '')}</b>: ${esc(x.licence || '')}${x.attribution ? `, ${esc(x.attribution)}` : ''}</li>`).join('')}</ul>` : ''}
      ${S.feeds.off_3 && S.feeds.off_3.countries ? `<p class="tiny"><b>Rivers</b>: each country's own service:</p><ul>${Object.entries(S.feeds.off_3.countries).filter(([, c]) => c && c.licence).map(([k, c]) => `<li class="tiny"><b>${esc(k)}</b>: ${esc(c.attribution || '')}; ${esc(c.licence)}</li>`).join('')}</ul>` : ''}
      <p class="tiny"><b>Different at Europe, on purpose</b> (the parity gate's list):</p><ul>${EU_DIFFERENCES.map(([w, why]) => `<li class="tiny"><b>${esc(w)}</b>: ${esc(why)}</li>`).join('')}</ul></div>`;
  }
  function pageAbout() {
    const st = S.feeds.status, w = S.feeds.warnings;
    const lic = (st && st.licences) || (K() && K().licences) || [];
    return `${crumbs([{ t: 'Map', href: '#/' }, { t: 'Sources' }])}<h1>Sources and rules</h1>
      <div class="card pub-terms"><p><b>Cooley Peninsula:</b> <a href="https://cooleyweather.com" rel="noopener">cooleyweather.com</a></p><p>Met Office data and maps made from it are offered under CC BY-SA 4.0 (<a href="https://creativecommons.org/licenses/by-sa/4.0/" rel="license noopener">CC BY-SA 4.0</a>).</p><p class="tiny">Warnings: data provided by EUMETNET members via <a href="https://www.meteoalarm.org" rel="noopener">MeteoAlarm</a>; each warning as its national service issued it (Met \u00c9ireann for Ireland, the Met Office for the United Kingdom). ${esc(MA_DISCLAIMER)}</p></div>
      <div class="card"><h3>Where the numbers come from</h3><ul>${lic.map(l => `<li><b>${esc(l.source)}</b> <span class="tiny">${esc(l.licence)}</span>${l.provenance ? ` <span class="tiny enth">(${esc(l.provenance)})</span>` : ''}${l.url ? ` <a class="tiny" href="${esc(l.url)}" target="_blank" rel="noopener">link</a>` : ''}</li>`).join('')}
        ${S.feeds.radar ? `<li><b>${esc(S.feeds.radar.source)}</b> <span class="tiny">${esc(S.feeds.radar.licence)} (${esc(S.feeds.radar.licence_basis)})</span> <a class="tiny" href="${esc(S.feeds.radar.licence_url)}" target="_blank" rel="noopener">deed</a></li>` : ''}
        ${S.counties ? S.counties.sources.map(x => `<li><b>${esc(x.source)}</b> <span class="tiny">${esc(x.attribution)}</span> <a class="tiny" href="${esc(x.licence_url)}" target="_blank" rel="noopener">${esc(x.licence)}</a></li>`).join('') : ''}
        ${S.feeds.hotspots && S.feeds.hotspots.positions && S.feeds.hotspots.positions.source ? `<li><b>${esc(S.feeds.hotspots.positions.source)}</b> <span class="tiny">the hotspots' map pins: ${esc(S.feeds.hotspots.positions.rule)}</span> <a class="tiny" href="${esc(S.feeds.hotspots.positions.licence_url)}" target="_blank" rel="noopener">CC BY 4.0</a></li>` : ''}
        ${S.feeds.satellite ? `<li><b>${esc(S.feeds.satellite.satellite)}, ${esc(S.feeds.satellite.source)}</b> <span class="tiny">${esc(S.feeds.satellite.credit)}, ${esc(S.feeds.satellite.licence)} (${esc(S.feeds.satellite.licence_basis)})</span> <a class="tiny" href="${esc(S.feeds.satellite.licence_url)}" target="_blank" rel="noopener">deed</a></li>` : ''}</ul>
        <p class="tiny">Met Office warnings for Northern Ireland: ${esc(w && w.met_office_ni ? w.met_office_ni.reason : 'not connected')}</p></div>
      <div class="card" id="posts-credit"><h3>Our Facebook posts and reels</h3><p class="tiny">The forecast posts and reels are made from the ECMWF IFS open data and say &ldquo;Contains modified ECMWF data (CC BY 4.0)&rdquo;. In full: Contains modified ECMWF data: ECMWF open data, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener license">CC BY 4.0</a>. Source: <a href="https://www.ecmwf.int/" target="_blank" rel="noopener">www.ecmwf.int</a>. ECMWF does not accept any liability for the data or its use. They are computer forecasts, not warnings: for warnings see Met &Eacute;ireann (met.ie) and, in Northern Ireland and Great Britain, the Met Office.</p></div>
      ${onEurope() ? europeSourcesCard() : ''}
      ${S.region === 'ireland_uk' && S.feeds.coast && S.feeds.coast.gb ? `<div class="card"><h3>The sea at Great Britain\u2019s shore</h3><p class="tiny">${esc(S.feeds.coast.gb.count)} Environment Agency tidal gauge${S.feeds.coast.gb.count === 1 ? '' : 's'}: ${esc(S.feeds.coast.gb.measured)}. ${esc(S.feeds.coast.gb.source)}. ${Object.values(S.feeds.coast.gb.not_connected || {}).map(esc).join(' ')}</p>${S.feeds.coast.gb.count ? `<ul class="list">${S.feeds.coast.gb.tidal_gauges.slice(0, 40).map(t => `<li><span><b>${esc(t.name)}</b>${t.area_name ? ` <span class="tiny">${esc(t.area_name)}</span>` : ''}<div class="sub">${num(t.level_m) ? `${t.level_m.toFixed(2)} m` : 'UNAVAILABLE'}${t.trend_3h && t.trend_3h.word ? ' · ' + esc(t.trend_3h.word) : ''}${num(t.age_min) ? ` · read ${t.age_min} min ago` : ''}${t.stale ? ' <span class="chip stale">stale</span>' : ''}</div></span></li>`).join('')}</ul>${S.feeds.coast.gb.count > 40 ? `<p class="tiny">${S.feeds.coast.gb.count - 40} more on their area pages.</p>` : ''}` : ''}</div>` : ''}
      ${S.region === 'ireland_uk' ? `<div class="card"><h3>Not yet available for Great Britain</h3><p class="tiny">Everything the Ireland map shows exists on the Ireland + UK map; these are the parts the wider map cannot fill yet, each with its reason and the source proposed for it.</p><ul>${GB_NOT_YET.map(g => `<li><b>${esc(g.what)}</b>: ${esc(g.why)}. <span class="tiny">Proposed: ${esc(g.proposed)}.</span></li>`).join('')}</ul></div>` : ''}
      <div class="card"><h3>The rules this app keeps</h3><ul>
        <li>Nothing is invented. A value the feed did not give reads UNAVAILABLE with the reason.</li>
        <li>Zero is a reading, not a gap. A blank is a gap, not a zero.</li>
        <li>Every number carries its station, its time or period and its source. The Enthusiast layer shows them.</li>
        <li>A county's level is the highest official warning in force. Nothing computed here raises a level.</li>
        <li>Gauges show a level and a measured trend. No flood arrival time, no depth, no threshold the agency has not published.</li>
        <li>Hotspots name streets, roads and reaches, never individual homes, and each carries its evidence.</li>
        <li>Met Éireann's CAMP climate stations publish one-minute data that is preliminary and not quality-controlled; every CAMP value says so. A minute its own sensor flag marks as a problem is left out.</li>
        <li>The wind arrows follow the analysed wind between stations, not a measurement; they show the analysis's direction at its speed.</li>
        <li>A county or province zoom keeps every layer on the same map; the trouble spots it pins sit at the named town or village (GeoNames), never the street, and one that cannot be placed without guessing is listed instead of drawn. The outlines are Tailte Éireann's generalised statutory boundaries, for reference only.</li>
        <li>The radar and satellite layers are pictures: the Met Office's 1 km rain-rate composite (every 15 minutes; Shannon is among its radars, Dublin is not, and grey is no radar coverage, never dry) and EUMETSAT's Meteosat-12 frames (every 10 minutes, 20 to 30 minutes behind). Neither feeds an extreme, an alert or an analysis.</li>
        <li>How live: Met Éireann's hourly reports are read every 2 minutes, the buoys every 10, the Marine Institute's coastal stations every 15, the Met Office within minutes of its publishing an hour (60 minutes after the hour ends), CAMP when Met Éireann rebuilds its files each hour. The map refreshes itself every minute.</li>
      </ul></div>
      ${(w && w.met_eireann && w.met_eireann.length) ? `<div class="card"><h3>All Met Éireann warnings in force</h3><ul class="list">${w.met_eireann.map(x => `<li><span>${levelChip(x.level)} <b>${esc(x.event)}</b>${x.marine ? ' <span class="chip">marine</span>' : ''}<div class="sub">${esc(x.area_desc)} · ${fmtT(x.onset)} to ${fmtT(x.expires)}</div><div class="sub">${esc(x.description)}</div></span></li>`).join('')}</ul></div>` : ''}
      ${st ? `${dataSourcesCard(st)}${st.loop ? `<p class="tiny"><b>Data loop</b>: ${st.loop.restarts_72h && st.loop.restarts_72h.length ? `${st.loop.restarts_72h.length} restart${st.loop.restarts_72h.length > 1 ? 's' : ''} by the watchdog in the last 72 h, the last ${fmtT(st.loop.last_restart)}: ${st.loop.restarts_72h.map(r => `${fmtT(r.at)} (${r.kind === 'hung_restarted' ? 'hung' : 'not running'}, feeds ${Math.round((r.down_s || 0) / 60)} min stale)`).join('; ')}` : 'no restart by the watchdog in the last 72 h'}. ${esc(st.loop.rule)}</p>` : ''}<p class="tiny">Version ${esc(st.version)}</p></div>` : ''}
      ${sourceStatus()}`;
  }


  

  

  

  

  const CH = { index: null, run: null, steps: [], i: 0, auto: true, shownRun: null, chart: 'sfc850', cache: new Map(), play: null, mount: null, loading: new Set(), basemap: null, basemapEu: null, frame: null };   

  try { const c = localStorage.getItem('aiw-chart'); if (c === 'sfc850' || c === 'h500' || c === 'wind10' || c === 'jet250') CH.chart = c; } catch (e) {   }   

  const fmtDub = (iso, withDay) => irishTime(iso, { day: withDay, date: withDay });
  

  const runLabel = rt => { const d = new Date(rt); return isEnth() ? `${String(d.getUTCHours()).padStart(2, '0')}Z ${new Intl.DateTimeFormat('en-IE', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' }).format(d)}` : irishTime(rt, { day: true, date: true, utc: false }); };
  const CHART_STALE_H = 18;   

  

  

  

  

  

  let FLOW_CHOICE = null;
  try { const f = localStorage.getItem('aiw-flow'); if (f === 'on' || f === 'off') FLOW_CHOICE = f; } catch (e) {   }
  

  const flowOn = () => (FLOW_CHOICE ? FLOW_CHOICE === 'on' : (S.layer === 'enthusiast' || onEurope()));
  const FLOW = { cache: new Map(), why: '', run: null, step: null, doc: null, seq: 0, eu: false, euRun: null, euStep: null, irRun: null, irStep: null, auto: true, note: null };
  const modelFlowShown = () => !!(flowOn() && FLOW.doc && FLOW.run);
  function setFlow(v) {
    if (v !== 'on' && v !== 'off') return;
    FLOW_CHOICE = v;
    try { localStorage.setItem('aiw-flow', v); } catch (e) {   }
    $app.querySelectorAll('[data-flow]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.flow === v)));
    refreshFlow();
  }
  async function windStep(run, step, g, prefix = 'wind') {
    const key = `${prefix}/${run}/${step}`;
    if (FLOW.cache.has(key)) return FLOW.cache.get(key);
    try {
      const r = await fetch(`${DATA_BASE}charts/${run}/${prefix}_${String(step).padStart(3, '0')}.bin`, { cache: 'no-store' });
      if (!r.ok) return null;
      const dv = new DataView(await r.arrayBuffer()), n = g.nx * g.ny;
      if (dv.byteLength !== 4 * n) return null;
      const sc = 1 / ((CH.index && CH.index.wind && CH.index.wind.scale) || 10), u = new Float32Array(n), v = new Float32Array(n);
      for (let k = 0; k < n; k++) { u[k] = dv.getInt16(2 * k, true) * sc; v[k] = dv.getInt16(2 * (n + k), true) * sc; }
      const doc = { u, v, grid: g, run, step };
      FLOW.cache.set(key, doc); if (FLOW.cache.size > 12) FLOW.cache.delete(FLOW.cache.keys().next().value);
      return doc;
    } catch (e) { return null; }
  }
  

  

  

  const FLOW_FAR_H = 3;
  const nearestStep = (run, ws, now = Date.now()) => { const t0 = new Date(run.run_time).getTime(); return ws.reduce((a, b) => (Math.abs(t0 + b * 36e5 - now) < Math.abs(t0 + a * 36e5 - now) ? b : a), ws[0]); };
  const flowDayHM = iso => irishTime(iso, { day: true });
  function flowLabel(run, step, now = Date.now()) {
    const valid = new Date(new Date(run.run_time).getTime() + step * 36e5).toISOString();
    const far = Math.abs(new Date(valid).getTime() - now) > FLOW_FAR_H * 36e5;
    const hm = timeHM(valid);
    return { valid, far, hm, text: `Wind flow: ECMWF IFS 10 m wind (model) · valid ${flowDayHM(valid)}`,
      chip: `Model · ${far ? 'nearest step ' : ''}${irishTime(valid, { utc: false })}`,
      short: (obs) => `Flow: ECMWF 10 m wind (model), ${far ? 'nearest model step' : 'valid'} ${flowDayHM(valid)} · ${obs} observed` };
  }
  

  function flowNote(L, run, step, obs) {
    return { k: 'flow', short: L.short(obs), full: `${L.text} (T+${step} of the ${runLabel(run.run_time)} run).${L.far ? ` The nearest model step is more than ${FLOW_FAR_H} hours from now.` : ''} The moving trails are the model, not a measurement: ECMWF's IFS at 0.25°, its wind 10 m above the ground over land and sea alike. The ${obs === 'METAR' ? 'METAR barbs' : 'station readings'} on top are observed. The slider under the map chooses another step; the step follows the time now until one is chosen.` };
  }
  function flowKey() {
    if (!flowOn()) return `<p class="flowkey"><b>Wind flow</b> is off: the arrows follow the stations' analysis over the land. Turn on <b>Model</b> for the ECMWF model's 10 m wind over land and sea.</p>`;
    if (!FLOW.doc || !FLOW.run) return `<p class="flowkey"><b>Wind flow:</b> ${esc(FLOW.why || 'reading the model wind…')}</p>`;
    const L = flowLabel(FLOW.run, FLOW.step);
    return `<p class="flowkey"><b>${esc(L.text)}</b> (T+${esc(FLOW.step)} of the ${esc(runLabel(FLOW.run.run_time))} run). <b>The moving trails are the model, not a measurement:</b> ECMWF's IFS at 0.25° (about 17 by 28 km here), its wind 10 m above the ground, over land and sea alike; the trails race where the model blows hardest. The shading and the lines are still the stations' analysis, over the land only. <b>The station readings on top are observed</b> (Met Éireann, the Met Office, the Marine Institute's M-buoys; the Met Office open feed carries no ships or buoys round Great Britain). The step opens on the one nearest now and follows the slider under the map. ${CH.index ? `${esc(CH.index.attribution || '')}` : ''}</p>`;
  }
  

  

  async function euRefreshFlow() {
    const sel = document.getElementById('flow-sel'), bar = document.getElementById('flow-bar');
    if (!sel || !S.mapApi) return;
    const seq = ++FLOW.seq, wind = S.mapMode === 'wind';
    sel.hidden = !wind;
    const idx = CH.index && Date.now() - CH.indexAt < 10 * 60 * 1000 ? CH.index : await chartIndex();
    if (seq !== FLOW.seq) return;
    const run = idx && idx.runs ? idx.runs.find(r => (r.off_8s || []).length) : null;
    const ws = run ? run.off_8s : [], g = idx && idx.europe && idx.europe.grid;
    const off = why => { FLOW.why = why; bar.hidden = true; FLOW.note = wind ? { k: 'flow', short: `Wind flow: ${why}`, full: '' } : null; setMapChip(''); renderMapNotes(); S.mapApi.setModelFlow(FLOW.doc, false); const k = document.getElementById('iso-key'); if (k) k.innerHTML = euIsoKey(); euModeButtons(); };
    if (!run || !g) { FLOW.doc = null; FLOW.run = null; FLOW.eu = false; off('the chart engine has not published the Europe model wind yet.'); return; }
    if (FLOW.euRun !== run.run || !ws.includes(FLOW.euStep)) { if (FLOW.euRun !== run.run) FLOW.auto = true; FLOW.euRun = run.run; FLOW.euStep = nearestStep(run, ws); }
    else if (FLOW.auto) FLOW.euStep = nearestStep(run, ws);
    const step = FLOW.euStep;
    const doc = await windStep(run.run, step, g, 'off_9');
    if (seq !== FLOW.seq) return;
    if (!doc) { FLOW.doc = null; FLOW.eu = false; off(`the model wind for T+${step} could not be read.`); return; }
    FLOW.doc = doc; FLOW.run = run; FLOW.step = step; FLOW.eu = true;
    if (!wind || !flowOn()) { off(flowOn() ? 'the ECMWF 10 m wind is ready; choose the Wind layer.' : 'off: the METAR barbs show the observed wind.'); return; }
    S.mapApi.setModelFlow(doc, true);
    const L = flowLabel(run, step);
    FLOW.note = flowNote(L, run, step, 'METAR'); setMapChip(L.chip); renderMapNotes();
    const i = ws.indexOf(step), bkey = `eu:${run.run}:${ws.join(',')}`;
    bar.hidden = false;
    if (bar.dataset.key !== bkey || !bar.querySelector('#flow-slider')) {
      bar.dataset.key = bkey;
      bar.innerHTML = `<div class="row wrap"><input type="range" class="picslider" id="flow-slider" min="0" max="${ws.length - 1}" value="${i}" aria-label="Model step"${ws.length < 2 ? ' disabled' : ''}><span class="tiny" id="flow-steplab"></span></div>`;
      const sl = bar.querySelector('#flow-slider');
      sl.addEventListener('input', () => { FLOW.euStep = ws[Number(sl.value)]; FLOW.auto = false; refreshFlow(); });
    }
    bar.querySelector('#flow-slider').value = String(i);
    bar.querySelector('#flow-steplab').textContent = `T+${step} · valid ${flowDayHM(L.valid)}${L.far ? ' · nearest model step' : ''}`;
    const mc = document.getElementById('map-count'); if (mc) mc.textContent = euCountText();
    const k = document.getElementById('iso-key'); if (k) k.innerHTML = euIsoKey();
    euModeButtons();
  }
  async function refreshFlow() {
    if (onEurope()) return euRefreshFlow();
    const sel = document.getElementById('flow-sel'), bar = document.getElementById('flow-bar');
    if (!sel || !S.mapApi) return;
    const seq = ++FLOW.seq, wind = S.mapMode === 'wind';
    sel.hidden = !wind;
    const off = (why) => { bar.hidden = true; FLOW.note = wind && why ? { k: 'flow', short: `Wind flow: ${why}`, full: '' } : null; setMapChip(''); renderMapNotes(); S.mapApi.setModelFlow(FLOW.doc, false); };
    if (!wind || !flowOn()) { off(); const k = document.getElementById('iso-key'); if (wind && k && !k.hidden) k.innerHTML = isoKey(S.feeds.map, 'wind'); return; }
    const idx = CH.index && Date.now() - CH.indexAt < 10 * 60 * 1000 ? CH.index : await chartIndex();
    if (seq !== FLOW.seq) return;
    const run = idx && idx.latest ? idx.runs.find(r => r.run === idx.latest) : null;
    const ws = run && Array.isArray(run.wind_steps) ? run.wind_steps : [];
    const g = idx && idx.wind && idx.wind.grid;
    if (!run || !ws.length || !g) {
      FLOW.why = !run ? 'no chart run has been published yet, so there is no model wind to draw.' : 'the chart engine has not published the model wind for this run yet; the arrows follow the stations\u2019 analysis meanwhile.';
      FLOW.doc = null; FLOW.run = null; off(FLOW.why);
      const k = document.getElementById('iso-key'); if (k && !k.hidden) k.innerHTML = isoKey(S.feeds.map, 'wind');
      return;
    }
    if (FLOW.irRun !== run.run || !ws.includes(FLOW.irStep)) { if (FLOW.irRun !== run.run) FLOW.auto = true; FLOW.irRun = run.run; FLOW.irStep = nearestStep(run, ws); }
    else if (FLOW.auto) FLOW.irStep = nearestStep(run, ws);
    const step = FLOW.irStep;
    const doc = await windStep(run.run, step, g);
    if (seq !== FLOW.seq) return;
    if (!doc) { FLOW.why = `the model wind for T+${step} could not be read.`; FLOW.doc = null; off(FLOW.why); return; }
    FLOW.doc = doc; FLOW.run = run; FLOW.step = step;
    S.mapApi.setModelFlow(doc, true);
    const L = flowLabel(run, step);
    FLOW.note = flowNote(L, run, step, 'stations'); setMapChip(L.chip); renderMapNotes();
    const i = ws.indexOf(step), bkey = `${run.run}:${ws.join(',')}`;
    bar.hidden = false;
    if (bar.dataset.key !== bkey || !bar.querySelector('#flow-slider')) {   

      bar.dataset.key = bkey;
      bar.innerHTML = `<div class="row wrap"><input type="range" class="picslider" id="flow-slider" min="0" max="${ws.length - 1}" value="${i}" aria-label="Model step"${ws.length < 2 ? ' disabled' : ''}><span class="tiny" id="flow-steplab"></span></div>`;
      const sl = bar.querySelector('#flow-slider');
      sl.addEventListener('input', () => { FLOW.irStep = ws[Number(sl.value)]; FLOW.auto = false; refreshFlow(); });
    }
    bar.querySelector('#flow-slider').value = String(i);
    bar.querySelector('#flow-steplab').textContent = `T+${step} · valid ${flowDayHM(L.valid)}${L.far ? ' · nearest model step' : ''}`;
    if (S.mapApi.redraw) S.mapApi.redraw();
    const k = document.getElementById('iso-key'); if (k && !k.hidden) k.innerHTML = isoKey(S.feeds.map, 'wind');
  }
  async function chartIndex() {
    try { const r = await fetch(`${DATA_BASE}charts/index.json`, { cache: 'no-store' }); CH.index = r.ok ? await r.json() : null; } catch (e) { CH.index = null; }
    CH.indexAt = Date.now();
    if (!CH.basemap) { try { const r = await fetch(`charts/basemap.json?v=${APP_V}`); CH.basemap = r.ok ? await r.json() : null; } catch (e) { CH.basemap = null; } }
    

    if (onEurope() && !CH.basemapEu) { try { const r = await fetch(`charts/off_7.json?v=${APP_V}`); CH.basemapEu = r.ok ? await r.json() : null; } catch (e) { CH.basemapEu = null; } }
    return CH.index;
  }
  function pageCharts() {
    const reg = region();
    return `<div class="card mapcard chartcard">
      <div class="maphead row between"><h1>Charts</h1><span class="tiny">${esc(reg.name)} · ${isEnth() ? 'ECMWF IFS 0.25°' : 'the ECMWF model'}</span></div>
      <div class="mapmode" role="group" aria-label="Chart">
        ${chartList().map(([k]) => `<button type="button" data-chart="${k}" aria-pressed="${chartNow() === k}">${esc(word(...CHART_WORDS[k]))}</button>`).join('')}
      </div>
      ${onEurope() ? chartFrameLine() : ''}
      <div id="chart-head" class="charthead"><span class="muted">Reading the chart index…</span></div>
      <div class="mapbox chartbox"><canvas class="chart" role="img" aria-label="Synoptic chart"></canvas>
        <div class="zoom"><button type="button" data-czoom="in" aria-label="Zoom in">+</button><button type="button" data-czoom="out" aria-label="Zoom out">−</button><button type="button" data-czoom="reset" aria-label="${esc((reg.map || {}).whole || 'Whole map')}">⤢</button></div></div>
      ${zoomChip(chartFrame() ? chartFrame().name : '', 'data-chart-all', 'chart-chip')}
      <div id="chart-bar" class="picbar"><div class="row wrap"><button type="button" class="picplay" data-cplay aria-label="Play" disabled>▶</button><input type="range" class="picslider" id="chart-slider" min="0" max="0" value="0" disabled aria-label="Forecast step"><span id="chart-steplab" class="tiny"></span></div><p id="chart-ends" class="tiny"></p><p id="chart-stale" class="stale" hidden></p></div>
      <div id="chart-tap" class="tiny charttap"></div>
      <div id="chart-key" class="isokey tiny"></div>
      <p class="tiny chartattr" id="chart-attr"></p>
      <div id="chart-runs" class="enth"></div>
    </div>`;
  }
  

  

  const CHART_WORDS = { sfc850: ['Pressure and rain-bearing air', 'Surface & 850 hPa'], h500: ['The jet and upper air', '500 hPa & thickness'],
    wind10: ['Wind and pressure', '10 m wind & MSLP'], jet250: ['The jet stream', '250 hPa jet'] };
  const CHART_NAMES = ['sfc850', 'h500', 'wind10', 'jet250'].map(k => [k, CHART_WORDS[k][1]]);
  const chartList = () => CHART_NAMES.filter(([k]) => onEurope() || (k !== 'wind10' && k !== 'jet250'));
  const chartNow = () => (chartList().some(([k]) => k === CH.chart) ? CH.chart : 'sfc850');
  

  

  function chartFrame() {
    if (!onEurope()) return null;
    const a = CH.frame, E = S.euCountries;
    if (a && E) {
      const it = a.kind === 'country' ? E.counties[a.slug] : a.kind === 'eu_region' ? E.provinces[a.slug] : null;
      if (it && it.lonlat) {
        let [w, s, e, n] = it.lonlat; const minSpan = 3;   

        if (n - s < minSpan) { const c = (n + s) / 2; s = c - minSpan / 2; n = c + minSpan / 2; }
        if (e - w < minSpan * 1.4) { const c = (e + w) / 2; w = c - minSpan * 0.7; e = c + minSpan * 0.7; }
        return { lonlat: [w, s, e, n], name: it.name };
      }
    }
    return null;
  }
  function chartFrameLine() {
    const f = chartFrame(), E = S.euCountries, cur = CH.frame ? `${CH.frame.kind}:${CH.frame.slug}` : '';
    const opt = (v, n) => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${esc(n)}</option>`;
    const regs = E ? Object.entries(E.provinces).map(([k, r]) => opt(`eu_region:${k}`, r.name)).join('') : '';
    const cos = E ? Object.entries(E.counties).sort((a, b) => a[1].name.localeCompare(b[1].name)).map(([k, c]) => opt(`country:${k}`, c.name)).join('') : '';
    return `<p class="tiny chartframe">${f ? `Showing <b>${esc(f.name)}</b>, zoomed to on this tab; the same Europe grids.` : 'Showing the whole of Europe.'} <label>Zoom to <select data-chart-zoomto aria-label="Zoom the charts to"><option value="">Whole of Europe</option><optgroup label="Regions">${regs}</optgroup><optgroup label="Countries">${cos}</optgroup></select></label></p>`;
  }
  function chartKey() {
    const C = window.AIWCharts; if (!C) return '';
    if (chartNow() === 'wind10') {
      return `${SC.legend('wind10', { title: '10 m wind (ECMWF model)', ...(CH.range || {}) })}<p><b>10 m wind</b> (model), arrows pointing where the wind blows, longer for stronger, coloured on the map's wind scale (5 kt bands; 34 kt is a gale, 64 kt hurricane force), each with a dark edge so the light bands read on the map ·
        <span class="keyline" style="border-color:#14202b"></span> MSLP isobars every 4 hPa (2 hPa zoomed in) · <b style="color:#1b4ea6">H</b> <b style="color:#c62828">L</b> centres. Every value is the model's.</p>`;
    }
    if (chartNow() === 'jet250') {
      return `${SC.legend('jet250', { title: '250 hPa wind (ECMWF model)', ...(CH.range || {}) })}<p><b>250 hPa wind speed</b> (model), shaded from 60 kt in 20 kt bands (160 kt and over the last band), nothing under 60 kt ·
        thin isotachs every 20 kt · arrows where the wind is 60 kt or more · <b>145 kt</b>● the labelled maxima (the highest point within about 3°, at least 100 kt, 600 km apart). Every value is the model's.</p>`;
    }
    if (chartNow() === 'sfc850') {
      return `${SC.legend('t850', { title: '850 hPa temperature (ECMWF model)', ...(CH.range || {}) })}<p><b>850 hPa temperature</b> (model), shaded in 2 °C bands on a fixed scale from −32 to +32 °C: the 2 m scale's colours, so a temperature has the same colour on the chart and on the map.</p>
        <p><span class="keyline" style="border-color:#1d3f8f;border-width:2px"></span> 850 hPa 0 °C and <span class="keyline" style="border-color:#4a2a9c;border-width:2px"></span> −5 °C, bold ·
        <span class="keyline" style="border-color:#14202b"></span> MSLP isobars every 4 hPa (every 2 hPa zoomed in), labelled in hPa ·
        <span class="keyline dotted" style="border-color:#5a1478"></span> 2 m isotherms every 2 °C, dotted, 0 °C emphasised · <b style="color:#1b4ea6">H</b> <b style="color:#c62828">L</b> pressure centres with the central pressure, from the smoothed field. Every value is the model's.</p>`;
    }
    const lv = [504, 516, 528, 540, 552, 564];
    return `<p><b>1000–500 hPa thickness</b> (model), dashed every 6 dam, cold to warm: ${lv.map(v => `<span style="color:${C.thickColour(v)};font-weight:${v === 528 ? 800 : 600}">${v}</span>`).join(' ')} (528 dam bold) ·
      <span class="keyline" style="border-color:#0b4f9c;border-width:1.5px"></span> 500 hPa height, solid every 6 dam ·
      <span class="keyline" style="border-color:#14202b"></span> MSLP isobars every 4 hPa (2 hPa zoomed in) · <b style="color:#1b4ea6">H</b> <b style="color:#c62828">L</b> centres. Every value is the model's.</p>`;
  }
  function chartHeader(doc) {
    if (!doc) return '';
    const stepLab = `T+${doc.step_h}`;
    if (!isEnth()) return `<b>${esc(relWhen(doc.valid_at))}</b> · the model's picture for ${esc(irishTime(doc.valid_at, { day: true }))}`;
    return `<b>ECMWF IFS 0.25°</b> · Run ${esc(runLabel(doc.run_time))} · ${stepLab} · Valid ${esc(fmtDub(doc.valid_at, true))}`;
  }
  

  function relWhen(iso, now = Date.now()) {
    const t = new Date(iso).getTime(); if (!Number.isFinite(t)) return '';
    const h = Math.round((t - now) / 36e5);
    if (Math.abs(h) <= 1) return 'Now';
    if (h < 0) return `${-h} h ago`;
    const day = d => irishTime(new Date(d).toISOString(), { day: true, utc: false }).split(' ')[0];
    if (day(t) === day(now)) return `+${h} h`;
    if (day(t) === day(now + 864e5)) return `Tomorrow ${irishTime(iso, { utc: false })}`;
    return irishTime(iso, { day: true, utc: false });
  }
  async function chartStep(run, step, eu = onEurope()) {
    const key = `${eu ? 'eu' : 'ie'}/${run}/${step}`; if (CH.cache.has(key)) return CH.cache.get(key);
    if (CH.loading.has(key)) return null;
    CH.loading.add(key);
    try { const r = await fetch(`${DATA_BASE}charts/${run}/${eu ? 'off_8' : 'step'}_${String(step).padStart(3, '0')}.json`, { cache: 'no-store' }); const d = r.ok ? await r.json() : null; if (d) { CH.cache.set(key, d); if (CH.cache.size > 60) CH.cache.delete(CH.cache.keys().next().value); } return d; }
    catch (e) { return null; } finally { CH.loading.delete(key); }
  }
  async function mountCharts() {
    const root = document.querySelector('.chartcard'); if (!root || !window.AIWCharts) return;
    const head = root.querySelector('#chart-head'), slider = root.querySelector('#chart-slider'), lab = root.querySelector('#chart-steplab'), play = root.querySelector('[data-cplay]'), stale = root.querySelector('#chart-stale'), tap = root.querySelector('#chart-tap');
    root.querySelector('#chart-key').innerHTML = chartKey();
    const idx = await chartIndex();
    if (!root.isConnected) return;
    const eu = onEurope();
    const m = window.AIWCharts.mount(root, { chart: chartNow(), basemap: eu ? CH.basemapEu : CH.basemap, region: region(), aspect: eu ? 1.05 : 1.1,
      projection: eu ? 'europe' : null, frame: chartFrame() || undefined, onReset: chartFrame() ? () => { CH.frame = null; route(true); } : null,
      onDraw: st => { if (st.ready) { CH.range = st.range || null; SC.setMarks(root.querySelector('#chart-key'), st.chart === 'jet250' ? 'jet250' : st.chart === 'wind10' ? 'wind10' : 't850', CH.range || {}); } if (st.ready) lab.textContent = `${lab.dataset.step || ''}${st.chart === 'jet250' ? '' : ` · isobars every ${st.isobarStep} hPa`}${st.chart === 'wind10' && !st.wind ? ' · the 10 m wind for this step is not published yet' : ''}`; } });
    CH.mount = m;
    root.querySelector('#chart-attr').innerHTML = idx ? `${esc(idx.attribution)} <a href="${esc(idx.licence_url)}" rel="license">CC BY 4.0</a>. ${eu ? 'Coastlines and borders: Natural Earth 1:50m (public domain). Lambert conformal conic projection (35 and 65°N, 10°E).' : 'Coastlines GSHHG, borders WDBII (LGPL). Lambert conformal conic projection.'}` : 'Charts based on data and products of the European Centre for Medium-Range Weather Forecasts (ECMWF), CC BY 4.0.';
    const zt = root.querySelector('[data-chart-zoomto]');
    if (zt) zt.addEventListener('change', () => { const v = zt.value; CH.frame = v ? { kind: v.split(':')[0], slug: v.split(':')[1] } : null; route(true); });
    if (!idx || !idx.latest) { head.innerHTML = `<span class="muted">No chart run has been published here yet${idx && idx.attempts_not_published && Object.keys(idx.attempts_not_published).length ? ` (last attempt: ${esc(Object.entries(idx.attempts_not_published).map(([r, a]) => `${r} ${a.status}`).join(', '))})` : ''}. The engine looks for a new ECMWF run every ${15} minutes.</span>`;
      

      root.querySelectorAll('[data-chart], [data-czoom]').forEach(b => { b.disabled = true; b.title = 'No chart run has been published yet'; }); return; }
    

    const run = eu ? (idx.runs.find(r => (r.off_8s || []).length) || null) : idx.runs.find(r => r.run === idx.latest);
    if (!run) { head.innerHTML = '<span class="muted">The Europe charts have not been published for any held run yet; the engine cuts each new step to the Europe domain, and fills the held runs a few steps a check.</span>';
      root.querySelectorAll('[data-chart], [data-czoom]').forEach(b => { b.disabled = true; b.title = 'No Europe chart run has been published yet'; }); return; }
    CH.run = run.run; CH.steps = (eu ? run.off_8s : run.steps).slice();
    const ageH = (Date.now() - new Date(run.run_time)) / 36e5;
    if (ageH > CHART_STALE_H) { stale.hidden = false; stale.textContent = `STALE — run ${runLabel(run.run_time)} is ${ageH.toFixed(0)} h old; no newer complete run has been published by the engine.${Object.keys(idx.attempts_not_published || {}).length ? ' Later runs tried: ' + Object.entries(idx.attempts_not_published).map(([r, a]) => `${r} ${a.status}`).join(', ') + '.' : ''}`; }
    if (run.status === 'partial') { stale.hidden = false; stale.textContent = (stale.textContent ? stale.textContent + ' ' : '') + `Run ${runLabel(run.run_time)} is partial: ${run.steps.length} of ${run.steps_wanted.length} steps; the missing steps are left out, never interpolated.`; }
    

    const lastStep = CH.steps[CH.steps.length - 1]; const endsAt = new Date(new Date(run.run_time).getTime() + lastStep * 36e5);
    root.querySelector('#chart-ends').textContent = `This run ends at T+${lastStep} (${fmtDub(endsAt.toISOString(), true)})${run.steps_note ? ' · ' + run.steps_note : ''}.`;
    slider.max = String(CH.steps.length - 1); slider.disabled = false; play.disabled = CH.steps.length < 2;
    

    

    const nowI = Math.max(0, CH.steps.indexOf(nearestStep(run, CH.steps)));
    if (CH.shownRun !== run.run || CH.auto) { CH.i = nowI; CH.auto = true; CH.shownRun = run.run; }
    CH.i = Math.min(CH.i, CH.steps.length - 1);
    const show = async i => {
      CH.i = i; slider.value = String(i); const step = CH.steps[i];
      const valid = new Date(new Date(run.run_time).getTime() + step * 36e5).toISOString();
      lab.dataset.step = isEnth() ? `T+${step}${i === nowI ? ' · nearest now' : ''}${step === lastStep ? ' · end of run' : ''}` : `${relWhen(valid)}${step === lastStep ? ' · the last picture' : ''}`; lab.textContent = lab.dataset.step;
      const doc = await chartStep(CH.run, step); if (!root.isConnected || CH.steps[CH.i] !== step) return;
      if (!doc) { head.innerHTML = `<span class="muted">Step T+${step} of run ${esc(runLabel(run.run_time))} could not be read.</span>`; m.setStep(null); return; }
      head.innerHTML = chartHeader(doc); m.setStep(doc);
      if (eu) { const w = await windStep(CH.run, step, doc.grid, 'off_9'); if (root.isConnected && CH.steps[CH.i] === step) m.setWind(w); }
      for (const j of [i + 1, i - 1, i + 2]) if (CH.steps[j] !== undefined) chartStep(CH.run, CH.steps[j]);   

    };
    slider.addEventListener('input', () => { stopPlay(); CH.auto = false; show(Number(slider.value)); });
    const stopPlay = () => { if (CH.play) { clearInterval(CH.play); CH.play = null; play.textContent = '▶'; play.setAttribute('aria-label', 'Play'); } };
    play.addEventListener('click', () => { if (CH.play) { stopPlay(); return; } CH.auto = false; play.textContent = '⏸'; play.setAttribute('aria-label', 'Pause'); CH.play = setInterval(() => { if (!root.isConnected) { stopPlay(); return; } show((CH.i + 1) % CH.steps.length); }, 900); });
    root.querySelectorAll('[data-chart]').forEach(b => b.addEventListener('click', () => { CH.chart = b.dataset.chart; try { localStorage.setItem('aiw-chart', CH.chart); } catch (e) {   } root.querySelectorAll('[data-chart]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); m.setChart(chartNow()); root.querySelector('#chart-key').innerHTML = chartKey(); }));
    

    let down = null; const cv = root.querySelector('canvas.chart');
    cv.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
    cv.addEventListener('pointerup', e => {
      if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) { down = null; return; } down = null;
      const b = cv.getBoundingClientRect(); const v = m.valueAt(e.clientX - b.left, e.clientY - b.top); if (!v) return;
      const f = (x, d, u) => num(x) ? `${x.toFixed(d)} ${u}` : 'outside the domain';
      const wsp = num(v.u10_ms) && num(v.v10_ms) ? `${(Math.hypot(v.u10_ms, v.v10_ms) * window.AIWCharts.KT_PER_MS).toFixed(0)} kt from ${Math.round((Math.atan2(-v.u10_ms, -v.v10_ms) * 180 / Math.PI + 360) % 360)}°` : null;
      const jsp = num(v.u250_kt) && num(v.v250_kt) ? `${Math.hypot(v.u250_kt, v.v250_kt).toFixed(0)} kt from ${Math.round((Math.atan2(-v.u250_kt, -v.v250_kt) * 180 / Math.PI + 360) % 360)}°` : null;
      tap.innerHTML = `<b>${Math.abs(v.lat).toFixed(2)}°${v.lat < 0 ? 'S' : 'N'} ${Math.abs(v.lon).toFixed(2)}°${v.lon < 0 ? 'W' : 'E'}</b> · MSLP ${f(v.mslp_hpa, 1, 'hPa')} · 850 hPa ${f(v.t850_c, 1, '°C')} · 2 m ${f(v.t2m_c, 1, '°C')} · thickness ${f(v.thick_dam, 0, 'dam')} · 500 hPa ${f(v.gh500_dam, 0, 'dam')}${wsp ? ` · 10 m wind ${wsp}` : ''}${jsp ? ` · 250 hPa ${jsp}` : ''} <span class="muted">(model, read from the 0.25° grid at the point)</span>`;
    });
    root.querySelector('#chart-runs').innerHTML = `<div class="card plain"><h3>Runs held</h3><div class="scroll"><table><tr><th>Run</th><th>Status</th><th>Steps</th><th>Processed</th><th>Took</th><th>Download</th><th>On disk</th></tr>${idx.runs.map(r => `<tr><td>${esc(runLabel(r.run_time))}</td><td>${esc(r.status)}</td><td>${r.steps.length} of ${r.steps_wanted.length}${Object.keys(r.missing || {}).length ? ` <span class="tiny">(missing ${esc(Object.keys(r.missing).join(', '))})</span>` : ''}</td><td class="tiny">${esc(fmtT(r.finished_at))}</td><td class="num">${num(r.seconds) ? `${Math.round(r.seconds / 60)} min` : ''}</td><td class="num">${num(r.bytes_downloaded) ? `${(r.bytes_downloaded / 1e6).toFixed(0)} MB` : ''}</td><td class="num">${num(r.disk_bytes) ? `${(r.disk_bytes / 1e6).toFixed(1)} MB` : ''}</td></tr>`).join('')}</table></div>
      <p class="tiny">${esc(idx.steps_rule)}. Last checked for a new run ${esc(ago(idx.last_check))}. Fields: ${Object.entries(idx.fields).map(([k, f]) => `${esc(k)} (${esc(f.unit)}, ${esc(f.kind)})`).join(', ')}.</p></div>`;
    show(CH.i);
  }

  

  const MO_COLOUR = { yellow: '#FFE923', orange: '#FF9900', red: '#CC0033' };   

  const ME_COLOUR = { yellow: '#d9a400', orange: '#e07000', red: '#c62828' };
  const LV_RANK = { yellow: 1, orange: 2, red: 3 };
  function warningsForRegion() {
    const ma = S.feeds.meteoalarm; if (!ma || !ma.alerts) return null;
    const ids = new Set((ma.views && ma.views[S.region]) || []);
    return ma.alerts.filter(a => ids.has(a.identifier));
  }
  const wLevelName = a => a.level_name || (a.level ? cap(a.level) : 'level not given');
  

  

  function eaDirectCard(items, meta) {
    const name = k => k === 'severe_flood_warning' ? 'Severe Flood Warning' : k === 'flood_warning' ? 'Flood Warning' : k === 'flood_alert' ? 'Flood Alert' : k;
    const by = {}; for (const f of items) by[f.kind] = (by[f.kind] || 0) + 1;
    const counts = ['severe_flood_warning', 'flood_warning', 'flood_alert'].filter(k => by[k]).map(k => `${by[k]} ${name(k).toLowerCase()}${by[k] === 1 ? '' : 's'}`).join(', ');
    return `<h3 class="warnsub">The Environment Agency\u2019s own list${items.length ? ` (${esc(counts)})` : ': none in force'}</h3>${items.length ? `<ul class="list warnlist">${items.slice(0, 60).map(f => `<li class="warnitem"><span>${levelChip(f.level)} <b>${esc(name(f.kind))}</b> ${esc(f.description || '')}<div class="sub">${esc([f.county, f.river_or_sea].filter(Boolean).join(' · '))}</div><div class="sub">${f.time_raised ? `raised ${esc(fmtT(f.time_raised))}` : ''}${f.time_changed ? ` · message changed ${esc(fmtT(f.time_changed))}` : ''}</div>${f.message ? `<div class="sub warntext">${esc(f.message)}</div>` : ''}</span></li>`).join('')}</ul>${items.length > 60 ? `<p class="tiny">${items.length - 60} more; each is shown on its area page.</p>` : ''}` : ''}<p class="tiny">${esc(meta && meta.attribution ? meta.attribution : 'this uses Environment Agency flood and river level data from the real-time data API (Beta)')}; ${esc(meta && meta.licence ? meta.licence : 'Open Government Licence v3.0')}. Read ${esc(meta && meta.read_at ? ago(meta.read_at) : 'at an unknown time')}; every 15 minutes with the gauges. An item whose county text names a UK area is shown on that area\u2019s page too.</p>`;
  }
  

  function sepaFloodCard(sf) {
    if (!sf) return '';
    const items = (sf.items || []).filter(f => ['flood_alert', 'flood_warning', 'severe_flood_warning'].includes(f.kind) || f.kind === 'unknown');
    return `<div class="card plain"><h3>SEPA flood alerts and warnings (Scotland)${items.length ? '' : ': none in force'}</h3>${items.length ? `<ul class="list warnlist">${items.slice(0, 60).map(f => `<li class="warnitem"><span>${levelChip(f.level)} <b>${esc(f.title || '')}</b>${f.description ? `<div class="sub warntext">${esc(f.description)}</div>` : ''}<div class="sub">${f.published ? esc(f.published) : ''}${f.link ? ` · <a href="${esc(f.link)}" rel="noopener">Floodline</a>` : ''}</div></span></li>`).join('')}</ul>` : ''}<p class="tiny">${esc(sf.source || 'SEPA Floodline RSS')}; ${esc(sf.attribution || '')}; ${esc(sf.licence || 'Open Government Licence v3.0')}. Read ${esc(sf.read_at ? ago(sf.read_at) : 'at an unknown time')}; every 15 minutes with the gauges.</p></div>`;
  }
  

  

  

  const MA_COLOUR = { yellow: '#f5d000', orange: '#ff8c00', red: '#e01b1b' };
  

  

  

  

  const EUW_HZ_ICON = { wind: '\u{1F4A8}', 'snow-ice': '\u2744\uFE0F', thunderstorm: '\u26A1', fog: '\u{1F32B}\uFE0F', 'high-temperature': '\u{1F321}\uFE0F',
    'low-temperature': '\u{1F976}', coastalevent: '\u{1F30A}', 'forest-fire': '\u{1F525}', avalanches: '\u{1F3D4}\uFE0F', rain: '\u{1F327}\uFE0F',
    flooding: '\u{1F30A}', 'rain-flood': '\u{1F327}\uFE0F' };
  const EUW_HZ_NONE = 'hazard not stated by the issuer';
  const EUW_HZ_NOTE = '<div class="tiny enth">Hazard type from the warning\u2019s awareness_type (MeteoAlarm\u2019s standard list); the event and headline are the issuer\u2019s own.</div>';
  function euwHazard(a) {
    const h = a.hazard || (a.awareness_type ? { key: String(a.awareness_type).toLowerCase(), label: String(a.awareness_type) } : { key: null, label: EUW_HZ_NONE });
    const ic = h.key ? EUW_HZ_ICON[h.key] : '';
    return `<span class="hz${h.key ? '' : ' none'}" data-hazard="${esc(h.key || '')}">${ic ? `<span aria-hidden="true">${ic}</span> ` : ''}${esc(h.label || EUW_HZ_NONE)}</span>`;
  }
  

  const euwLang = a => (a.language_name ? `<div class="sub tiny">In ${esc(a.language_name)}, as the issuer wrote it: the warning carries no English text.</div>` : '');
  const euwEnded = c => (c && c.ended_since_read ? ` ${esc(c.ended_since_read)} ended since that read and ${c.ended_since_read === 1 ? 'is' : 'are'} not shown.` : '');
  

  

  

  

  function euwPrune(now = Date.now()) {
    const me = S.feeds.off_1; if (!me || !me.countries) return false;
    let any = false;
    for (const c of Object.values(me.countries)) {
      if (!c || c.status !== 'ok' || !Array.isArray(c.alerts)) continue;
      const gone = c.alerts.filter(a => a.expires && Date.parse(a.expires) <= now);
      if (!gone.length) continue;
      any = true;
      c.alerts = c.alerts.filter(a => !gone.includes(a));
      c.by_level = Object.assign({ red: 0, orange: 0, yellow: 0 }, c.by_level || {});
      for (const a of gone) {
        if (c.by_level[a.level] > 0) c.by_level[a.level] -= 1;
        c.in_force = Math.max(0, (c.in_force || 0) - 1);
        if (me.totals) { me.totals.in_force = Math.max(0, (me.totals.in_force || 0) - 1); if (me.totals[a.level] > 0) me.totals[a.level] -= 1; }
      }
      c.ended_since_read = (c.ended_since_read || 0) + gone.length;
      c.level = ['red', 'orange', 'yellow'].find(l => c.by_level[l] > 0) || null;
    }
    return any;
  }
  const EUW_LS = 'aiw-euw';
  function euwState() {
    let st = { region: 'all', country: '' };
    try { st = Object.assign(st, JSON.parse(localStorage.getItem(EUW_LS) || '{}')); } catch (e) {   }
    const E = S.euCountries;
    if (st.region !== 'all' && !(E && E.provinces[st.region])) st.region = 'all';
    if (st.country && !(E && E.counties[st.country] && (st.region === 'all' || E.counties[st.country].region === st.region))) st.country = '';
    return st;
  }
  function setEuw(patch) {
    const st = Object.assign(euwState(), patch);
    try { localStorage.setItem(EUW_LS, JSON.stringify(st)); } catch (e) {   }
    route(true);
  }
  function euWarningsMap(st, me) {
    const E = S.euCountries, C = S.coasts.europe; if (!E || !C) return '<p class="muted">The Europe outlines have not loaded.</p>';
    const pick = st.country ? E.counties[st.country] : st.region !== 'all' ? E.provinces[st.region] : null;
    let vb = [0, 0, C.width, C.height];
    if (pick && pick.bbox) { const [x0, y0, x1, y1] = pick.bbox; const pad = Math.max(12, (x1 - x0) * 0.12, (y1 - y0) * 0.12); vb = [x0 - pad, y0 - pad, x1 - x0 + 2 * pad, y1 - y0 + 2 * pad]; }
    const inSel = code => (st.country ? code === st.country : st.region === 'all' || E.counties[code].region === st.region);
    const fill = code => { const c = me && me.countries && me.countries[code];
      if (!c || c.status !== 'ok') return 'url(#euw-hatch)';
      return c.level ? MA_COLOUR[c.level] : 'var(--euw-none)'; };
    const sw = Math.max(0.25, vb[2] / 900);
    return `<svg class="euwmap" viewBox="${vb.map(v => v.toFixed(1)).join(' ')}" role="img" aria-label="Map of the MeteoAlarm warning levels by country">
      <defs><pattern id="euw-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="var(--euw-nofeed)"/><line x1="0" y1="0" x2="0" y2="6" stroke="var(--euw-hatch)" stroke-width="2"/></pattern></defs>
      <rect x="${vb[0]}" y="${vb[1]}" width="${vb[2]}" height="${vb[3]}" class="euwsea"/>
      ${C.land.map(d => `<path d="${d}" class="euwland"/>`).join('')}
      ${Object.entries(E.counties).map(([code, c]) => c.paths.map(d => `<path d="${d}" data-euw-c="${code}" fill="${fill(code)}" class="euwc${inSel(code) ? ' sel' : ''}" style="stroke-width:${(inSel(code) && st.country ? 3 : 1) * sw}"><title>${esc(c.name)}</title></path>`).join('')).join('')}
    </svg>`;
  }
  function pageEuWarnings() {
    euwPrune();
    const me = S.feeds.off_1, E = S.euCountries, st = euwState();
    if (!E) return '<div class="err">The Europe outlines have not loaded.</div>';
    const regs = Object.entries(E.provinces);
    const codes = Object.keys(E.counties).filter(c => st.region === 'all' || E.counties[c].region === st.region).sort((a, b) => E.counties[a].name.localeCompare(E.counties[b].name));
    const shown = st.country ? [st.country] : codes;
    const cs = me && me.countries ? me.countries : {};
    const rank = c => (cs[c] && cs[c].level ? RANK[cs[c].level] : -1);
    const ordered = shown.slice().sort((a, b) => rank(b) - rank(a) || E.counties[a].name.localeCompare(E.counties[b].name));
    const alertItem = a => `<li class="warnitem"><span><span class="level" style="color:#14202b;background:${MA_COLOUR[a.level] || 'var(--unknown-bg)'}">${esc(cap(a.level || 'level not given'))}</span> · ${euwHazard(a)}${a.event ? ` <span class="ev">· ${esc(a.event)}</span>` : ''}${a.msg_type && a.msg_type !== 'Alert' ? ` <span class="chip">${esc(a.msg_type === 'Update' ? 'updated' : a.msg_type)}</span>` : ''}
      ${a.headline ? `<div class="sub"><b>${esc(a.headline)}</b></div>` : ''}
      <div class="sub">${esc(a.areas.map(x => x.name).filter(Boolean).join('; ') || 'areas not named')}</div>
      <div class="sub">${a.onset ? fmtT(a.onset) : '—'} to ${a.expires ? fmtT(a.expires) : 'until further notice'} · ${esc(a.issuer || '')}</div>${euwLang(a)}
      ${a.description ? `<div class="sub warntext enth">${esc(a.description)}</div>` : ''}${a.text_cut && a.web ? ` <a class="tiny enth" href="${esc(a.web)}" rel="noopener" target="_blank">the issuer's full text</a>` : ''}</span></li>`;
    const card = code => euFloodBlock(code, euCard(code));
    const euCard = code => { const c = cs[code] || {}; const n = E.counties[code];
      const head = `<div class="row between"><h2>${esc(n.name)}</h2>${c.level ? levelChip(c.level) : c.status === 'ok' ? '<span class="chip">no warning in force</span>' : '<span class="chip stale">not read</span>'}</div>`;
      if (c.status === 'no_feed') return `<div class="card">${head}<p class="tiny">${esc(c.reason)}; shown hatched on the map, never as no warning.</p></div>`;
      if (c.status !== 'ok') return `<div class="card">${head}<p class="tiny">The MeteoAlarm document has not been read: ${esc(c.reason || 'no feed yet')}.</p></div>`;
      return `<div class="card">${head}<p class="tiny">${esc(c.issuers && c.issuers.length ? c.issuers.join(', ') : 'issuer not named')} · read ${esc(ago(c.read_at))}${c.stale ? ' <span class="chip stale">stale</span>' : ''} · ${c.in_force} in force (${['red', 'orange', 'yellow'].filter(l => c.by_level[l]).map(l => `${c.by_level[l]} ${l}`).join(', ') || 'none'})${euwEnded(c)}</p>${c.alerts && c.alerts.length ? EUW_HZ_NOTE : ''}
        ${c.alerts && c.alerts.length ? `<ul class="list warnlist">${c.alerts.slice(0, st.country ? 250 : 6).map(alertItem).join('')}</ul>${c.alerts.length > (st.country ? 250 : 6) || c.alerts_not_listed ? `<p class="tiny">${c.alerts.length - (st.country ? 250 : 6) > 0 ? `${c.alerts.length - (st.country ? 250 : 6)} more` : ''}${c.alerts_not_listed ? ` (${c.alerts_not_listed} not in the feed's list)` : ''}: <button type="button" class="linkbtn" data-euw-country="${code}">show ${esc(n.name)} only</button></p>` : ''}` : ''}</div>`; };
    const t = me && me.totals;
    return `<div class="card mapcard warncard euwcard">
      <div class="maphead row between"><h1>Warnings</h1><span class="tiny">Europe</span></div>
      <p class="tiny">${esc((me && me.note) || 'Warnings shown cover today and tomorrow (via MeteoAlarm).')} Each warning as its national weather service issued it.</p>
      <div class="mapmode euwregs" role="group" aria-label="Region"><button type="button" data-euw-region="all" aria-pressed="${st.region === 'all'}">All Europe</button>${regs.map(([k, r]) => `<button type="button" data-euw-region="${k}" aria-pressed="${st.region === k}">${esc(r.name.replace(' Europe', '').replace(' incl. Balkans', ''))}</button>`).join('')}</div>
      <div class="row wrap"><label class="tiny">Country <select data-euw-country-sel aria-label="Country"><option value="">${st.region === 'all' ? 'every country' : 'every country in the region'}</option>${codes.map(c => `<option value="${c}"${st.country === c ? ' selected' : ''}>${esc(E.counties[c].name)}</option>`).join('')}</select></label>${st.country ? ` <button type="button" class="linkbtn" data-euw-country="">clear</button>` : ''}</div>
      <div class="mapbox warnbox">${euWarningsMap(st, me)}</div>
      ${zoomChip(st.country && E && E.counties[st.country] ? E.counties[st.country].name : st.region !== 'all' && E && E.provinces[st.region] ? E.provinces[st.region].name : '', 'data-euw-all', 'euw-chip')}
      <p class="tiny">${Object.entries(MA_COLOUR).map(([l, c]) => `<span class="swatch" style="background:${c}"></span> ${cap(l)}`).join(' ')} <span class="swatch euwnone"></span> no warning in force <span class="swatch euwnofeed"></span> no MeteoAlarm feed, or not read. ${t ? `${t.countries_read} countries read, ${t.in_force} warnings in force (${t.red} red, ${t.orange} orange, ${t.yellow} yellow).` : 'The Europe warnings feed has not been published yet.'}</p>
    </div>
    ${me ? (st.country ? ordered.map(card).join('') : euwCompact(ordered, cs, card)) : '<div class="card"><p class="muted">The Europe warnings feed has not been published yet; the engine reads every country\u2019s MeteoAlarm document every 30 minutes.</p></div>'}
    <p class="tiny">${esc((me && me.attribution) || 'via MeteoAlarm (CC BY 4.0)')}. ${esc((me && me.areas_rule) || '')}.</p>`;
  }
  

  

  

  function euwCompact(ordered, cs, card) {
    const E = S.euCountries;
    const withW = ordered.filter(c => cs[c] && cs[c].status === 'ok' && cs[c].level);
    const none = ordered.filter(c => cs[c] && cs[c].status === 'ok' && !cs[c].level);
    const other = ordered.filter(c => !(cs[c] && cs[c].status === 'ok'));
    const line = c => `<details class="card euwfold"><summary class="row between"><b data-cname>${esc(E.counties[c].name)}</b><span>${levelChip(cs[c].level)} <span class="tiny">${esc(cs[c].in_force || 0)} in force</span></span></summary>${card(c)}</details>`;
    return `<div class="euwlist">${withW.map(line).join('')}
      ${none.length ? `<div class="card"><p class="tiny"><b>No warning in force</b> (${none.length}): ${none.map(c => `<span data-cname>${esc(E.counties[c].name)}</span>`).join(', ')}.</p></div>` : ''}
      ${other.length ? `<div class="card"><p class="tiny"><b>Not read or no MeteoAlarm feed</b> (${other.length}): ${other.map(c => `<span data-cname>${esc(E.counties[c].name)}</span>${cs[c] && cs[c].reason ? ` <span class="sub">(${esc(cs[c].reason)})</span>` : ''}`).join(', ')}.</p></div>` : ''}</div>`;
  }
  

  function euFloodBlock(code, html) {
    const f = S.feeds.off_3, w = f && f.warnings && f.warnings[code]; if (!w) return html;
    let inner = '';
    if (code === 'FR') {
      const c = w.counts || {}, st = (w.stretches || []);
      inner = `<h3>Vigicrues flood vigilance</h3><p class="tiny">${w.read_at ? `${esc(c.red || 0)} red, ${esc(c.orange || 0)} orange, ${esc(c.yellow || 0)} yellow and ${esc(c.green || 0)} green stretches (bulletin ${esc(w.ref || '')}, read ${esc(ago(w.read_at))})` : 'not read yet'}. Vigicrues’ own levels; the yellow and higher stretches are drawn on the Map tab under Rivers.</p>${st.length ? `<ul class="list warnlist">${st.map(x => `<li class="warnitem"><span><span class="level" style="color:#14202b;background:${MA_COLOUR[x.level] || 'var(--unknown-bg)'}">${esc(cap(x.level))}</span> <b>${esc(x.name || x.code)}</b> <span class="tiny">${esc(x.code || '')}</span></span></li>`).join('')}</ul>` : ''}`;
    } else if (code === 'PL') {
      const items = w.items || [];
      inner = `<h3>IMGW hydrological warnings</h3><p class="tiny">${w.read_at ? `${esc(items.length)} in force (read ${esc(ago(w.read_at))}); IMGW’s own degrees: 1 to 3 for floods, −1 for a hydrological drought` : 'not read yet'}.</p>${items.length ? `<ul class="list warnlist">${items.slice(0, 40).map(x => `<li class="warnitem"><span><span class="level" style="color:#14202b;background:${x.level === '3' ? MA_COLOUR.red : x.level === '2' ? MA_COLOUR.orange : x.level === '1' ? MA_COLOUR.yellow : 'var(--unknown-bg)'}">${esc(x.level === '-1' ? 'drought' : 'degree ' + x.level)}</span> <b>${esc(x.event || '')}</b><div class="sub">${esc((x.areas || []).join('; '))}</div><div class="sub">${esc(x.from || '')} to ${esc(x.to && !x.to.startsWith('9999') ? x.to : 'until further notice')} <span class="tiny">(as IMGW gives it)</span> · ${esc(x.office || '')}</div>${x.text ? `<div class="sub warntext enth">${esc(x.text)}</div>` : ''}</span></li>`).join('')}</ul>${items.length > 40 ? `<p class="tiny">${esc(items.length - 40)} more.</p>` : ''}` : ''}`;
    }
    return html + `<div class="card plain">${inner}<p class="tiny">${esc(w.licence || '')}, ${esc(w.attribution || '')}.</p></div>`;
  }
  function mountEuWarnings() {
    const root = document.querySelector('.euwcard'); if (!root) return;
    root.querySelectorAll('[data-euw-region]').forEach(b => b.addEventListener('click', () => setEuw({ region: b.dataset.euwRegion, country: '' })));
    const sel = root.querySelector('[data-euw-country-sel]'); if (sel) sel.addEventListener('change', () => setEuw({ country: sel.value }));
    document.querySelectorAll('[data-euw-country]').forEach(b => b.addEventListener('click', () => setEuw({ country: b.dataset.euwCountry })));
    root.querySelectorAll('[data-euw-c]').forEach(p => p.addEventListener('click', () => { const c = p.dataset.euwC; const n = S.euCountries.counties[c]; if (n.level && REGIONS[n.level] && REGIONS[n.level].enabled) { setRegion(n.level); return; } setEuw({ region: n.region, country: c }); }));
  }

  function maLagMin(d) {
    if (!d) return null;
    const reads = Object.values(d.feeds || {}).map(f => f && f.read_at).filter(Boolean).map(t => Date.parse(t)).filter(Number.isFinite);
    const at = reads.length ? Math.min(...reads) : Date.parse(d.generated_at);
    return Number.isFinite(at) ? (Date.now() - at) / 60000 : null;
  }
  function maApply() {
    const d = S.maRaw, was = S.maTooOld || 0;
    if (!d) { S.maTooOld = 0; return was !== 0; }
    const lag = maLagMin(d), old = lag === null || lag > MA_MAX_LAG_MIN;
    S.maTooOld = old ? (lag === null ? -1 : Math.floor(lag)) : 0;
    S.feeds.meteoalarm = old ? Object.assign({}, d, { alerts: [], views: { ireland: [], ireland_uk: [] },
      counts: Object.assign({}, d.counts || {}, { in_force: 0, by_issuer: {}, northern_ireland_met_office: 0 }), too_old_min: S.maTooOld }) : d;
    return (was !== 0) !== (S.maTooOld !== 0);
  }
  async function maRefresh() {
    let fresh = false;
    try { const r = await fetch(`${DATA_BASE}meteoalarm.json`, { cache: 'no-store' }); if (r.ok) { const d = await r.json(); if (d && (!S.maRaw || d.generated_at !== S.maRaw.generated_at)) { S.maRaw = d; fresh = true; } } } catch (e) { }
    const flipped = maApply();
    const u = S.feeds.rollup && S.feeds.rollup.uk, ukWas = S.maUkOld;
    S.maUkOld = !!(u && maUkBlock(u) !== u);
    if (flipped || (ukWas !== undefined && ukWas !== S.maUkOld) || (fresh && (location.hash || '').startsWith('#/warnings'))) route(true);
  }
  function maUkBlock(u) {
    if (!u) return u;
    const at = Date.parse(u.meteoalarm_read_at), lag = Number.isFinite(at) ? (Date.now() - at) / 60000 : null;
    if (lag !== null && lag <= MA_MAX_LAG_MIN) return u;
    return { nations: {}, too_old_min: lag === null ? -1 : Math.floor(lag),
      reason: `The UK areas' warning levels are not shown: they come from MeteoAlarm, and the copy here is ${lag === null ? 'of an unknown age' : `${Math.floor(lag)} minutes behind MeteoAlarm`}, over the ${MA_MAX_LAG_MIN} minutes allowed. See www.meteoalarm.org for the warnings in force.` };
  }
  function maTooOldNote() {
    if (!S.maTooOld) return '';
    return `<p class="stale">MeteoAlarm\u2019s warnings are not shown: the copy here is ${S.maTooOld > 0 ? `${S.maTooOld} minutes` : 'an unknown time'} behind MeteoAlarm, over the ${MA_MAX_LAG_MIN} minutes allowed. See <a href="https://www.meteoalarm.org" rel="noopener">www.meteoalarm.org</a> for the warnings in force.</p>`;
  }
  function pageWarnings() {
    if (onEurope()) return pageEuWarnings();
    const reg = region(); const ma = S.feeds.meteoalarm; const w = S.feeds.warnings;
    const direct = (w && w.met_eireann) || [];
    const list = warningsForRegion();
    const me = direct.filter(x => !x.marine), marine = direct.filter(x => x.marine);
    const mo = (list || []).filter(a => a.issuer === 'met_office'), ea = (list || []).filter(a => a.issuer === 'environment_agency');
    const maMe = (list || []).filter(a => a.issuer === 'met_eireann');
    const eaDirect = (w && w.ea_floods && w.ea_floods.items || []).filter(f => f.kind !== 'no_longer_in_force');   

    const matched = maMe.filter(a => a.same_as_direct_met_eireann).length;
    const fresh = ma && !(S.feeds.status && S.feeds.status.sources && S.feeds.status.sources.meteoalarm && S.feeds.status.sources.meteoalarm.stale);
    const item = (a, colours) => `<li class="warnitem"><span><span class="level" style="color:${colours[a.level] || 'var(--unknown)'};background:${colours[a.level] ? colours[a.level] + '33' : 'var(--unknown-bg)'}">${esc(wLevelName(a))}</span> <b>${esc(a.event)}</b>${a.msg_type && a.msg_type !== 'Alert' ? ` <span class="chip">${esc(a.msg_type === 'Update' ? 'updated' : a.msg_type)}</span>` : ' <span class="chip">issued</span>'}
      ${a.headline ? `<div class="sub"><b>${esc(a.headline)}</b></div>` : ''}
      <div class="sub">${esc(a.areas.map(x => x.names.length ? x.names.join(', ') : x.area_desc).join('; '))}</div>
      <div class="sub">${a.onset ? fmtT(a.onset) : '—'} to ${a.expires ? fmtT(a.expires) : 'until further notice'} <span class="tiny">(local time)</span>${a.sent ? ` · issued ${fmtT(a.sent)}` : ''}</div>
      <div class="tiny">Source: ${esc(a.source_name || 'EUMETNET \u2013 MeteoAlarm')} via <a href="https://www.meteoalarm.org" rel="noopener">MeteoAlarm</a>${a.sent_as_given ? ` · time of issue ${esc(a.sent_as_given)}` : ''}</div>
      ${a.description ? `<div class="sub warntext">${esc(a.description)}</div>` : ''}
      ${a.instruction ? `<div class="sub warntext"><b>What to do:</b> ${esc(a.instruction)}</div>` : ''}
      <div class="tiny">${a.has_polygon ? 'Area drawn from the warning\u2019s own polygon.' : (a.issuer === 'met_eireann' ? 'Area by county geocode; a sea area is listed, not drawn.' : 'No area polygon in the warning: listed, not drawn.')}${a.web ? ` <a href="${esc(a.web)}" rel="noopener">${esc(a.issuer === 'met_office' ? 'Met Office warnings page' : 'Issuer\u2019s page')}</a>` : ''}</div></span></li>`;
    const meItem = x => `<li class="warnitem"><span>${levelChip(x.level)} <b>${esc(x.event)}</b>${x.marine ? ' <span class="chip">marine</span>' : ''}${x.msg_type && x.msg_type !== 'Alert' ? ` <span class="chip">${esc(x.msg_type === 'Update' ? 'updated' : x.msg_type)}</span>` : ' <span class="chip">issued</span>'}<div class="sub">${esc(x.area_desc)}</div><div class="sub">${fmtT(x.onset)} to ${fmtT(x.expires)} <span class="tiny">(local time)</span></div><div class="sub warntext">${esc(x.description)}</div><div class="tiny">${x.marine ? 'A sea area: listed, not drawn (no boundary file is held for it).' : `Drawn by county (${esc((x.counties || []).length)} ${x.counties && x.counties.length === 1 ? 'county' : 'counties'}, ${esc(x.area_basis || 'area text')}).`}</div></span></li>`;
    return `<div class="card mapcard warncard">
      <div class="maphead row between"><h1>Warnings</h1><span class="tiny">${esc(reg.name)}</span></div>
      <p class="tiny">Warnings shown cover today and tomorrow${isEnth() ? ` (via MeteoAlarm). ${esc(reg.warnings.rule)}` : ': Met Éireann for the Republic, the Met Office for Northern Ireland'}.</p>
      <div class="mapbox warnbox"><canvas class="chart" role="img" aria-label="Map of the warnings in force"></canvas>
        <div class="zoom"><button type="button" data-czoom="in" aria-label="Zoom in">+</button><button type="button" data-czoom="out" aria-label="Zoom out">−</button><button type="button" data-czoom="reset" aria-label="Whole region">⤢</button></div></div>
      <div class="wkey tiny">${S.region === 'ireland_uk' || mo.length ? `<b>Met Office:</b> <span class="sw" style="background:${MO_COLOUR.yellow}"></span>Yellow <span class="sw" style="background:${MO_COLOUR.orange}"></span>Amber <span class="sw" style="background:${MO_COLOUR.red}"></span>Red` : ''}
        <b>Met Éireann:</b> <span class="sw yellow"></span>Yellow <span class="sw orange"></span>Orange <span class="sw red"></span>Red <span class="sw" style="background:rgba(120,130,140,.18)"></span>Republic of Ireland (county outlines)</div>
      ${maTooOldNote()}
      ${!ma ? '<p class="err">The MeteoAlarm feed has not been published here yet.</p>' : ''}
      ${ma && !fresh ? `<p class="stale">MeteoAlarm last read ${esc(ago(ma.feeds && ma.feeds.ireland && ma.feeds.ireland.read_at))}; the list may be out of date.</p>` : ''}
      <div class="card plain"><h3>Met Éireann warnings${me.length || marine.length ? '' : ': none in force'}</h3>
        ${me.length ? `<ul class="list warnlist">${me.map(meItem).join('')}</ul>` : ''}
        ${marine.length ? `<h3 class="warnsub">Marine</h3><ul class="list warnlist">${marine.map(meItem).join('')}</ul>` : ''}
        <p class="tiny enth">From Met Éireann\u2019s own CAP feed, as the county map reads it (${esc(w && w.in_force_rule ? 'listed in the warnings RSS, not expired, not replaced' : '')}). ${ma ? `MeteoAlarm\u2019s Ireland document lists ${maMe.length} Met Éireann warning${maMe.length === 1 ? '' : 's'} in force, ${matched} of them the same warnings by identifier${maMe.length > matched ? `; the ${maMe.length - matched} other${maMe.length - matched === 1 ? '' : 's'} MeteoAlarm lists and Met Éireann\u2019s RSS does not are shown here from MeteoAlarm below` : ''}.` : ''}</p>
        ${maMe.filter(a => !a.same_as_direct_met_eireann).length ? `<ul class="list warnlist">${maMe.filter(a => !a.same_as_direct_met_eireann).map(a => item(a, ME_COLOUR)).join('')}</ul>` : ''}</div>
      <div class="card plain"><h3>Met Office Weather Warnings${mo.length ? '' : ': none in force' + (S.region === 'ireland' ? ' for Northern Ireland' : '')}</h3>
        ${mo.length ? `<ul class="list warnlist">${mo.map(a => item(a, MO_COLOUR)).join('')}</ul>` : ''}
        <p class="tiny">${S.region === 'ireland' ? 'Northern Ireland only: a Met Office warning is shown when its area names Northern Ireland.' : 'Every Met Office warning in force in the United Kingdom.'} Met Office Weather Warnings, British Crown ${new Date().getFullYear()}. Levels and colours are the Met Office\u2019s own (Yellow, Amber, Red). <a href="https://www.metoffice.gov.uk/public/weather/warnings/" rel="noopener">metoffice.gov.uk warnings</a>.</p></div>
      ${S.region === 'ireland_uk' ? sepaFloodCard(w && w.sepa_floods) : ''}
      ${S.region === 'ireland_uk' ? `<div class="card plain"><h3>Environment Agency flood warnings${ea.length || eaDirect.length ? '' : ': none in force'}</h3>${ea.length ? `<ul class="list warnlist">${ea.map(a => item(a, MO_COLOUR)).join('')}</ul>` : ''}<p class="tiny">England\u2019s flood alerts and warnings as MeteoAlarm relays them; each is drawn from its own polygon.</p>${eaDirectCard(eaDirect, w && w.ea_floods)}</div>` : ''}
      <p class="tiny">Sources: Met Éireann · Met Office Weather Warnings, British Crown ${new Date().getFullYear()} · Environment Agency · via <a href="https://feeds.meteoalarm.org/" rel="noopener">MeteoAlarm</a> (CC BY 4.0). ${ma ? `MeteoAlarm read ${esc(ago(ma.feeds && ma.feeds.united_kingdom && ma.feeds.united_kingdom.read_at))}, feeds built ${esc(ago(ma.generated_at))}; refreshed every 5 minutes.` : ''} Nothing is drawn without a polygon or a county geocode of its own. Warnings spanning both countries: EUMETNET \u2013 MeteoAlarm.</p>
      <p class="tiny">${esc(MA_DISCLAIMER)} <a href="https://www.meteoalarm.org" rel="noopener">www.meteoalarm.org</a></p>
    </div>`;
  }
  

  function countyRings(slug) {
    const C = S.counties; if (!C || !C.counties[slug]) return [];
    const { box, width } = C; const merc = (lon, lat) => [(lon + 180) / 360, (1 - Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)) / Math.PI) / 2];
    const [x0, y0] = merc(box.west, box.north), [x1] = merc(box.east, box.south); const s = width / (x1 - x0);
    const inv = (px, py) => { const x = px / s + x0, y = py / s + y0; return [x * 360 - 180, (Math.atan(Math.exp((1 - 2 * y) * Math.PI)) * 2 - Math.PI / 2) * 180 / Math.PI]; };
    const rings = [];
    for (const d of C.counties[slug].paths) {
      let ring = [];
      for (const m of d.matchAll(/([MLZ])([^MLZ]*)/g)) {
        if (m[1] === 'Z') { if (ring.length > 2) rings.push(ring); ring = []; continue; }
        if (m[1] === 'M' && ring.length > 2) { rings.push(ring); ring = []; }
        const n = m[2].split(',').map(Number); if (n.length >= 2 && num(n[0]) && num(n[1])) ring.push(inv(n[0], n[1]));
      }
      if (ring.length > 2) rings.push(ring);
    }
    return rings;
  }
  function mountWarnings() {
    const root = document.querySelector('.warncard'); if (!root || !window.AIWCharts) return;
    const draw = async () => {
      if (!CH.basemap) { try { const r = await fetch(`charts/basemap.json?v=${APP_V}`); CH.basemap = r.ok ? await r.json() : null; } catch (e) { CH.basemap = null; } }
      if (!root.isConnected) return;
      const list = warningsForRegion() || []; const lv = warningLevels(); const w = S.feeds.warnings;
      

      const countyFill = {}; for (const [slug, v] of Object.entries(lv)) if (v && v.level && v.level !== 'green') countyFill[slug] = v.level;
      const polys = []; for (const a of list) if (a.issuer !== 'met_eireann' && a.level) for (const ar of a.areas) for (const p of ar.polygons) polys.push({ level: a.level, pts: p, mo: true });
      polys.sort((p, q) => (LV_RANK[p.level] || 0) - (LV_RANK[q.level] || 0));   

      const overlay = ({ ctx, toScreen, dark }) => {
        ctx.save(); ctx.lineJoin = 'round';
        

        const C = S.counties;
        if (C) for (const slug of Object.keys(C.counties)) {
          const rings = countyRings(slug); if (!rings.length) continue;
          ctx.beginPath(); for (const r of rings) { r.forEach(([lon, lat], i) => { const [x, y] = toScreen(lon, lat); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }); ctx.closePath(); }
          ctx.fillStyle = countyFill[slug] ? ME_COLOUR[countyFill[slug]] + 'a0' : (dark ? 'rgba(200,210,220,.10)' : 'rgba(120,130,140,.14)'); ctx.fill();
          ctx.strokeStyle = countyFill[slug] ? ME_COLOUR[countyFill[slug]] : (dark ? 'rgba(200,210,220,.35)' : 'rgba(20,32,43,.3)'); ctx.lineWidth = countyFill[slug] ? 1.2 : 0.6; ctx.setLineDash(countyFill[slug] ? [] : [2, 2]); ctx.stroke();
        }
        ctx.setLineDash([]);
        for (const p of polys) {
          ctx.beginPath(); p.pts.forEach(([lat, lon], i) => { const [x, y] = toScreen(lon, lat); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }); ctx.closePath();
          ctx.fillStyle = MO_COLOUR[p.level] + 'a6'; ctx.fill(); ctx.strokeStyle = MO_COLOUR[p.level]; ctx.lineWidth = 1.4; ctx.stroke();
        }
        ctx.restore();
      };
      window.AIWCharts.mount(root, { basemap: CH.basemap, region: region(), frame: region().warnings_map, overlay, graticule: false, land: true, aspect: S.region === 'ireland' ? 1.15 : 1.05 });
    };
    draw();
  }


  

  

  

  const QC_LS = 'aiw-qc';
  function qcPrefs() { try { return JSON.parse(localStorage.getItem(QC_LS) || 'null') || {}; } catch (e) { return {}; } }
  function qcReviewCard() { return "<div class=\"card enth\" id=\"qc-card\"><h3>Rain hours under review</h3><p class=\"tiny\">Rain hours under review: an hour of 50 mm or more at a CAMP station is checked by hand before it counts. So is any other value far outside its neighbours (a temperature, a gust, a pressure or a rain reading). That review is not on the public site. A value still under review is left out of the rankings until it is confirmed; one rejected is left out of the totals too.</p></div>"; }
  function mountQcReview() { return; }

  

  function route(keepScroll) {
    const h = (location.hash || '#/').slice(1);
    const parts = h.split('/').filter(Boolean);
    let html, nav = 'home';
    

    const missing = pageNeeds(parts).filter(f => S.feeds[f] === undefined);
    if (missing.length) {
      $app.innerHTML = '<div class="card muted loading">Loading…</div>';
      need(missing).then(() => { if ((location.hash || '#/').slice(1) === h) route(keepScroll); });
      return;
    }
    try {
      if (parts.length === 0) html = pageHome();
      else if (parts[0] === 'extremes') { html = pageExtremes(parts[1]); nav = 'extremes'; }
      else if (parts[0] === 'map' && parts[1]) {
        const slug = parts[1];
        if (slug === 'nation' && parts[2]) S.area = { kind: 'nation', slug: parts[2] };   

        else if (slug === 'area' && parts[2]) S.area = { kind: 'area', slug: parts[2] };
        else if ((slug === 'country' || slug === 'eu_region') && parts[2]) S.area = { kind: slug, slug: parts[2] };   

        else if (S.counties && S.counties.counties[slug]) S.area = { kind: 'county', slug }; else if (S.counties && S.counties.provinces[slug]) S.area = { kind: 'province', slug };
        try { if (S.area) localStorage.setItem(areaKey(S.region), JSON.stringify(S.area)); } catch (e) {   }
        S.mapView = { k: 1, tx: 0, ty: 0 }; S.hotSel = null;
        html = pageHome();
      }
      else if (parts[0] === 'provinces') { html = pageProvinces(); nav = 'provinces'; }
      else if (parts[0] === 'province') { html = pageProvince(parts[1]); nav = 'provinces'; }
      else if (parts[0] === 'county') { html = pageCounty(parts[1]); nav = 'provinces'; }
      else if (parts[0] === 'nation') { html = pageNation(parts[1]); nav = 'provinces'; }
      else if (parts[0] === 'area') { html = pageArea(parts[1]); nav = 'provinces'; }
      else if (parts[0] === 'hotspot') { html = pageHotspot(parts.slice(1).join('/')); nav = 'provinces'; }
      else if (parts[0] === 'about') { html = pageAbout(); nav = 'about'; }
      else if (parts[0] === 'charts') { html = pageCharts(); nav = 'charts'; }
      else if (parts[0] === 'warnings') { html = pageWarnings(); nav = 'warnings'; }
      else html = pageHome();
    } catch (e) { html = `<div class="err">This page could not be drawn: ${esc(e.message)}</div>`; console.error(e); }
    $app.innerHTML = html;
    if (nav === 'home') { try { mountHome(); } catch (e) { console.error(e); } }
    if (nav === 'charts') { mountCharts().catch(e => console.error(e)); }
    if (nav === 'warnings') { try { if (onEurope()) mountEuWarnings(); else mountWarnings(); } catch (e) { console.error(e); } }
    if (nav === 'extremes' && onEurope()) { try { mountEuExtremes(); } catch (e) { console.error(e); } }
    mountPush();
    try { mountQcReview(); } catch (e) { console.error(e); }
    document.querySelectorAll('nav.bottom a').forEach(a => a.toggleAttribute('aria-current', a.dataset.nav === nav) || (a.dataset.nav === nav ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
    $app.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => { location.hash = `#/extremes/${b.dataset.tab}`; }));
    $app.querySelectorAll('[data-eu-level]').forEach(b => b.addEventListener('click', () => { const keep = nav === 'extremes'; if (!keep) location.hash = '#/'; setRegion(b.dataset.euLevel); }));
    { const pv = document.querySelector('nav.bottom a[data-nav="provinces"]'); if (pv && pv.lastChild) pv.lastChild.textContent = onEurope() ? 'Regions' : 'Provinces'; }
    $app.querySelectorAll('[data-exscope]').forEach(b => b.addEventListener('click', () => { S.exScope = b.dataset.exscope; try { localStorage.setItem('aiw-exscope', S.exScope); } catch (e) {   } route(true); }));
    if (!keepScroll) window.scrollTo(0, 0);
  }

  function setLayer(l) {
    S.layer = l; document.body.dataset.layer = l;
    document.querySelectorAll('[data-layer-btn]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.layerBtn === l)));
    try { localStorage.setItem('aiw-layer', l); } catch (e) {   }
    route(true);   

  }
  document.querySelectorAll('[data-layer-btn]').forEach(b => b.addEventListener('click', () => setLayer(b.dataset.layerBtn)));

  function setRegion(id) {
    if (!REGIONS[id] || !REGIONS[id].enabled) return;
    if (id !== S.region) {   

      S.area = null; S.areaBy = {}; CH.frame = null; S.euWarnSel = null;
      try { localStorage.removeItem(areaKey(id)); localStorage.removeItem(EUW_LS); } catch (e) {   }
      S.mapView = null; S.hotSel = null;
      if (id !== 'ireland' && (S.mapMode === 'iso' || S.mapMode === 'wind')) S.mapMode = 'stations';
    }
    S.region = id; document.body.dataset.region = id;
    document.querySelectorAll('[data-region-btn]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.regionBtn === id)));
    try { localStorage.setItem('aiw-region', id); } catch (e) {   }
    ensureRegion(id).then(() => route(true));
  }
  document.querySelectorAll('[data-region-btn]').forEach(b => { if (!REGIONS[b.dataset.regionBtn] || !REGIONS[b.dataset.regionBtn].enabled) { b.disabled = true; b.title = (REGIONS[b.dataset.regionBtn] || {}).reason || 'coming later'; } b.addEventListener('click', () => setRegion(b.dataset.regionBtn)); b.setAttribute('aria-pressed', String(b.dataset.regionBtn === S.region)); });
  document.body.dataset.region = S.region;
  try { const l = localStorage.getItem('aiw-layer'); if (l === 'enthusiast' || l === 'everyone') setLayer(l); } catch (e) {   }

  $app.addEventListener('click', e => {
    const b = e.target.closest('[data-area-all], [data-chart-all], [data-euw-all]'); if (!b) return;
    if (b.hasAttribute('data-area-all')) setArea(null);
    else if (b.hasAttribute('data-chart-all')) { CH.frame = null; route(true); }
    else setEuw({ region: 'all', country: '' });
  });
  window.addEventListener('hashchange', () => route());
  load().then(() => route());
  setInterval(() => load().then(() => route(true)), 5 * 60 * 1000);
  

  

  async function refreshLive() {
    if (!S.mapApi || !document.querySelector('.mapbox')) return;
    if (onEurope()) {   

      try {
        const [r, rs, rr] = await Promise.all([fetch(`${DATA_BASE}off_0.json`, { cache: 'no-store' }), fetch(`${DATA_BASE}satellite.json`, { cache: 'no-store' }), fetch(`${DATA_BASE}off_4.json`, { cache: 'no-store' })]);
        let pc = false;
        if (rs.ok) { const d = await rs.json(); if (d && (!S.feeds.satellite || d.generated_at !== S.feeds.satellite.generated_at)) { S.feeds.satellite = d; pc = true; } }
        if (rr.ok) { const d = await rr.json(); if (d && (!S.feeds.off_4 || d.generated_at !== S.feeds.off_4.generated_at)) { S.feeds.off_4 = d; pc = true; } }
        if (pc) S.mapApi.setPictures(picDoc('radar'), picDoc('sat'));
        if (r.ok) { const d = await r.json(); if (d && (!S.feeds.off_0 || d.generated_at !== S.feeds.off_0.generated_at)) { S.feeds.off_0 = d; S.mapApi.setData(metarDoc()); } }
        euRefreshText();
      } catch (e) {   }
      return;
    }
    try {
      const [r, rr, rs] = await Promise.all([fetch(`${DATA_BASE}map.json`, { cache: 'no-store' }), fetch(`${DATA_BASE}radar.json`, { cache: 'no-store' }), fetch(`${DATA_BASE}satellite.json`, { cache: 'no-store' })]);
      let picsChanged = false;
      for (const [k, res] of [['radar', rr], ['satellite', rs]]) {
        if (!res.ok) continue;
        const d = await res.json();
        if (d && (!S.feeds[k] || d.generated_at !== S.feeds[k].generated_at)) { S.feeds[k] = d; picsChanged = true; }
      }
      if (picsChanged && S.mapApi) { S.mapApi.setPictures(picDoc('radar'), picDoc('sat')); if (isPic(S.mapMode)) refreshMapText(); else $app.querySelectorAll('[data-mode]').forEach(b => { if (isPic(b.dataset.mode)) b.disabled = !picReady(b.dataset.mode); }); }
      if (!r.ok) return;
      const m = await r.json();
      if (!m || !m.stations || (S.feeds.map && m.generated_at === S.feeds.map.generated_at)) return;
      S.feeds.map = m;
      if (S.mapMode !== 'stations' && !isoReady(m, S.mapMode)) { S.mapMode = 'stations'; S.mapApi.setMode('stations'); }
      S.mapApi.setData(mapDocForRegion(m));
      refreshMapText();
    } catch (e) {   }
  }
  setInterval(refreshLive, 60 * 1000);
  setInterval(maRefresh, 60 * 1000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') refreshLive(); });
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    

    

    const hadController = !!navigator.serviceWorker.controller;
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController && !reloaded) { reloaded = true; location.reload(); } });
    navigator.serviceWorker.register('sw.js?v=0.48.17').catch(() => {});
  }
})();
