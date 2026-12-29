/* Eclipse 2027 calculator. Runs in the visitor's browser: the town, location and price they enter never leave the page.
   Besselian elements: Fred Espenak, NASA's GSFC. Same method as src/eclipse_core.py, checked against it by src/test_site.mjs. */
(function (root) {
  'use strict';
  var X = [-0.019645, 0.5447105, -0.0000444, -0.0000091], Y = [0.160063, -0.2111569, -0.0001217, 0.0000037],
    D = [17.76247, -0.010181, -0.000004], L1 = [0.530596, 0.0000138, -0.0000128], L2 = [-0.015464, 0.0000137, -0.0000128],
    MU = [328.42249, 15.002093], TF1 = 0.0046064, TF2 = 0.0045834, T0 = 10, DT = 71.7, RAD = Math.PI / 180;

  function poly(c, t) { var s = 0; for (var i = c.length - 1; i >= 0; i--) s = s * t + c[i]; return s; }
  function state(t, lat, lon) {
    var ph = lat * RAD, u = Math.atan(0.99664719 * Math.tan(ph)), rs = 0.99664719 * Math.sin(u), rc = Math.cos(u),
      d = poly(D, t) * RAD, h = (poly(MU, t) + lon - 0.00417807 * DT) * RAD,
      sd = Math.sin(d), cd = Math.cos(d), sh = Math.sin(h), ch = Math.cos(h), sp = Math.sin(ph), cp = Math.cos(ph),
      ze = rs * sd + rc * ch * cd;
    return {
      m: Math.hypot(poly(X, t) - rc * sh, poly(Y, t) - (rs * cd - rc * ch * sd)), l1: poly(L1, t) - ze * TF1, l2: poly(L2, t) - ze * TF2,
      alt: Math.asin(sd * sp + cd * cp * ch) / RAD, az: (Math.atan2(-cd * sh, sd * cp - cd * ch * sp) / RAD + 360) % 360
    };
  }
  function bisect(f, lo, hi) {
    var a = f(lo) < 0;
    for (var i = 0; i < 40; i++) { var mid = (lo + hi) / 2; if ((f(mid) < 0) === a) lo = mid; else hi = mid; }
    return (lo + hi) / 2;
  }
  /* Seconds of totality, UT hours of each contact, Sun position, and the share of the Sun covered at most. */
  function solve(lat, lon) {
    var tm = -3, best = Infinity, i, t, m;
    for (i = 0; i <= 120; i++) { t = -3 + i * 0.05; m = state(t, lat, lon).m; if (m < best) { best = m; tm = t; } }
    var a = tm - 0.05, b = tm + 0.05;
    for (i = 0; i < 50; i++) {
      var p = a + (b - a) / 3, q = b - (b - a) / 3;
      if (state(p, lat, lon).m < state(q, lat, lon).m) b = q; else a = p;
    }
    tm = (a + b) / 2;
    var s = state(tm, lat, lon), ut = function (x) { return T0 + x - DT / 3600; }, out = { total: 0, max: ut(tm), alt: s.alt, az: s.az, cover: 0 };
    if (s.m >= s.l1) return out;
    var pen = function (x) { var z = state(x, lat, lon); return z.m - z.l1; };
    out.c1 = ut(bisect(pen, tm - 2.5, tm)); out.c4 = ut(bisect(pen, tm, tm + 2.5));
    if (s.m < -s.l2) {
      var umb = function (x) { var z = state(x, lat, lon); return z.m - Math.abs(z.l2); }, c2 = bisect(umb, tm - 0.1, tm), c3 = bisect(umb, tm, tm + 0.1);
      out.total = (c3 - c2) * 3600; out.c2 = ut(c2); out.c3 = ut(c3); out.cover = 1;
      return out;
    }
    var r = (s.l1 - s.l2) / (s.l1 + s.l2), e = 2 * s.m / (s.l1 + s.l2);
    if (e <= r - 1) out.cover = 1;
    else {
      var clamp = function (v) { return Math.max(-1, Math.min(1, v)); };
      out.cover = (r * r * Math.acos(clamp((e * e + r * r - 1) / (2 * e * r))) + Math.acos(clamp((e * e + 1 - r * r) / (2 * e))) -
        0.5 * Math.sqrt(Math.max(0, (-e + r + 1) * (e + r - 1) * (e - r + 1) * (e + r + 1)))) / Math.PI;
    }
    return out;
  }
  function km(a, b) {
    var p = a[0] * RAD, q = b[0] * RAD, h = Math.pow(Math.sin((q - p) / 2), 2) + Math.cos(p) * Math.cos(q) * Math.pow(Math.sin((b[1] - a[1]) * RAD / 2), 2);
    return 2 * 6371 * Math.asin(Math.sqrt(h));
  }
  function move(lat, lon, dist, deg) { return [lat + dist * Math.cos(deg * RAD) / 111.2, lon + dist * Math.sin(deg * RAD) / (111.32 * Math.cos(lat * RAD))]; }
  var DIRS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
  function dirName(deg) { return DIRS[Math.round(deg / 45) % 8]; }
  function bearing(a, b) { return (Math.atan2((b[1] - a[1]) * Math.cos((a[0] + b[0]) / 2 * RAD), b[0] - a[0]) / RAD + 360) % 360; }
  /* Kilometres to the nearest edge of the path, and which way to move for the quickest gain. */
  function edgeInfo(lat, lon, here) {
    var edge = Infinity, gain = 0, way = '';
    for (var i = 0; i < 8; i++) {
      var deg = i * 45, one = move(lat, lon, 1, deg), g = solve(one[0], one[1]).total - here;
      if (g > gain) { gain = g; way = DIRS[i]; }
      var far = move(lat, lon, 40, deg);
      if (solve(far[0], far[1]).total === 0) {
        var lo = 0, hi = 40;
        for (var k = 0; k < 9; k++) { var mid = (lo + hi) / 2, p = move(lat, lon, mid, deg); if (solve(p[0], p[1]).total > 0) lo = mid; else hi = mid; }
        edge = Math.min(edge, hi);
      }
    }
    return { edge: edge, gain: gain, way: way };
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function clock(ut, off, secs) {
    var s = Math.round(ut * 3600 + off * 60); if (!secs) s = Math.round(s / 60) * 60;
    s = (s + 86400) % 86400;
    return pad(Math.floor(s / 3600)) + ':' + pad(Math.floor(s % 3600 / 60)) + (secs ? ':' + pad(s % 60) : '');
  }
  function dur(sec) { var s = Math.round(sec); return Math.floor(s / 60) + 'm' + pad(s % 60) + 's'; }
  function plain(s) { return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’'`]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }

  var api = { solve: solve, km: km, dur: dur, clock: clock, edgeInfo: edgeInfo, plain: plain };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }
  root.E27 = api;

  /* ---------- Page ---------- */
  var cfg = root.E27_CONFIG || {}, data = root.E27_DATA, host = root.location.hostname,
    preview = host === '' || host === 'localhost' || /^127\./.test(host) || /\.netlify\.app$/.test(host);
  var COUNTRY = { ES: 'Spain', GI: 'Gibraltar', PT: 'Portugal', MA: 'Morocco', DZ: 'Algeria', TN: 'Tunisia', LY: 'Libya', EG: 'Egypt', SD: 'Sudan', SA: 'Saudi Arabia', YE: 'Yemen', SO: 'Somalia', GB: 'United Kingdom', IE: 'Ireland', FR: 'France', DE: 'Germany', IT: 'Italy', MT: 'Malta' };
  var NO_BOOKING = { LY: 1, SD: 1, YE: 1, SO: 1 };
  var ALIAS = { sevilla: 'seville', tanger: 'tangier', tangiers: 'tangier', jerez: 'jerez-de-la-frontera', djerba: 'djerba-houmt-souk', jerba: 'djerba-houmt-souk', 'houmt-souk': 'djerba-houmt-souk', makkah: 'mecca', tetuan: 'tetouan', chaouen: 'chefchaouen', jeddah: 'jeddah', jidda: 'jeddah', cordoba: 'cordoba' };
  var VIATOR = { malaga: 'Malaga/d956-ttd', marbella: 'Marbella/d22304-ttd', cadiz: 'Cadiz/d22439-ttd', tarifa: 'Tarifa/d50288-ttd', gibraltar: 'Gibraltar/d50813-ttd', tangier: 'Tangier/d4388-ttd', luxor: 'Luxor/d826-ttd' };
  var CARS = { malaga: 'spain/malaga', cadiz: 'spain/cadiz', 'jerez-de-la-frontera': 'spain/jerez', tangier: 'morocco/tangier', 'djerba-houmt-souk': 'tunisia/djerba' }, CARS_CC = { ES: 'spain', MA: 'morocco', TN: 'tunisia' };
  var SYM = { GBP: '£', EUR: '€', USD: '$', ZAR: 'R' };

  function $(sel, el) { return (el || document).querySelector(sel); }
  function all(sel, el) { return Array.prototype.slice.call((el || document).querySelectorAll(sel)); }
  function el(tag, attrs) {
    var n = document.createElement(tag), k;
    for (k in attrs || {}) { if (k === 'text') n.textContent = attrs[k]; else if (k === 'on') n.addEventListener('click', attrs[k]); else if (attrs[k] !== null && attrs[k] !== undefined) n.setAttribute(k, attrs[k]); }
    for (var i = 2; i < arguments.length; i++) { var c = arguments[i]; if (c === null || c === undefined) continue; n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); }
    return n;
  }
  /* Counts visits and clicks in GoatCounter: p = page or event name, e = it's an event, r = referrer, q = campaign tags. No cookies. */
  function send(x) {
    if (!cfg.trackEndpoint || navigator.doNotTrack === '1') return;
    var name = { outbound_click: 'click-' + x.partner, map_load: 'map-stay22' }[x.event] || x.event;
    var hit = x.event === 'pageview'
      ? { p: x.path, t: document.title, r: document.referrer, q: '?' + (location.search.match(/utm_(source|campaign)=[^&]*/g) || []).join('&') }
      : { p: name + ' ' + (x.path || location.pathname), e: 'true' };
    try { navigator.sendBeacon(cfg.trackEndpoint + '?' + query(hit)); } catch (e) { /* never break the page */ }
  }
  function money(v, cur, whole) {
    if (whole) return SYM[cur] + Math.round(v).toLocaleString('en-GB');
    if (v < 1 && cur === 'GBP') return Math.round(v * 100) + 'p';
    var big = v >= 100; return SYM[cur] + v.toLocaleString('en-GB', { minimumFractionDigits: big ? 0 : 2, maximumFractionDigits: big ? 0 : 2 });
  }
  function query(o) { return Object.keys(o).map(function (k) { return [].concat(o[k]).map(function (v) { return k + '=' + encodeURIComponent(v); }).join('&'); }).join('&'); }

  function stayParams(t) { return { lat: t.lat, lng: t.lon, checkin: '2027-08-01', checkout: '2027-08-02', adults: 2 }; }
  function roomUrl(t) {
    var p = stayParams(t); p.address = t.name + ', ' + (COUNTRY[t.cc] || ''); p.aid = cfg.stay22Aid; p.campaign = [cfg.campaign, 'e27_' + t.slug.replace(/-/g, '_')];
    return 'https://www.stay22.com/allez/roam?' + query(p);
  }
  /* The TourRadar setting is either the utm_source value or a whole link copied from TourRadar, whose parameters are kept exactly as given. */
  function tourUrl(id) {
    var q = cfg.tourRadarPartner.replace(/^.*\?/, ''); if (q.indexOf('=') < 0) q = query({ utm_source: q });
    return 'https://www.tourradar.com/t/' + id + '?' + q + (/(^|&)utm_campaign=/.test(q) ? '' : '&' + query({ utm_campaign: cfg.campaign }));
  }
  function mapUrl(t) {
    var p = stayParams(t); p.aid = cfg.stay22Aid; p.campaign = cfg.campaign; p.zoom = 12; p.mapstyle = 'dark'; p.currency = currency;
    return 'https://www.stay22.com/embed/gm?' + query(p);
  }
  function partnerLinks(t) {
    if (NO_BOOKING[t.cc]) return [];
    var car = CARS[t.slug] || (t.slug === 'ceuta' || t.slug === 'melilla' ? null : CARS_CC[t.cc]), out = [];
    out.push({ who: 'stay22', id: cfg.stay22Aid, needs: 'Stay22 ID', label: 'See live room prices', main: true, href: roomUrl(t) });
    if (VIATOR[t.slug]) out.push({ who: 'viator', id: cfg.viatorPid, needs: 'Viator ID', label: 'Day trips and tours', href: 'https://www.viator.com/' + VIATOR[t.slug] + '?' + query({ pid: cfg.viatorPid, mcid: cfg.viatorMcid, medium: 'link', campaign: cfg.campaign.replace(/_/g, '-') }) });
    if (car) out.push({ who: 'discovercars', id: cfg.discoverCarsId, needs: 'Discover Cars ID', label: 'Hire a car', href: 'https://www.discovercars.com/' + car + '?' + query({ a_aid: cfg.discoverCarsId }) });
    return out;
  }
  function partnerButton(l, place) {
    if (l.id) return el('a', { class: 'btn' + (l.main ? ' main' : ''), href: l.href, target: '_blank', rel: 'sponsored nofollow noopener', 'data-partner': l.who, 'data-place': place, text: l.label });
    return preview ? el('span', { class: 'btn off', text: l.label + ' (needs ' + l.needs + ')' }) : null;
  }
  function bookingBlock(t, place) {
    if (NO_BOOKING[t.cc]) return el('p', { class: 'small', text: 'We don’t show booking links for ' + COUNTRY[t.cc] + ' because governments including the UK warn against travel there. Check your own government’s advice.' });
    var row = el('div', { class: 'btns' }), n = 0;
    partnerLinks(t).forEach(function (l) { var b = partnerButton(l, place); if (b) { row.appendChild(b); n++; } });
    if (!n) return null;
    var box = el('div', { class: 'book-in' }, row);
    if (cfg.stay22Aid || preview) {
      var holder = el('div', { class: 'maphold' });
      holder.appendChild(el('button', {
        type: 'button', class: 'linkish', text: 'Load a live price map for ' + t.name, on: function () {
          if (!cfg.stay22Aid) { holder.textContent = 'The live map appears here once the Stay22 ID is set.'; return; }
          holder.textContent = ''; holder.appendChild(el('iframe', { src: mapUrl(t), title: 'Live room prices near ' + t.name + ' for the night of 1 August 2027', loading: 'lazy' }));
          send({ event: 'map_load', path: location.pathname, place: place });
        }
      }));
      holder.appendChild(el('span', { class: 'small', text: ' The map comes from Stay22, which may set cookies.' })); box.appendChild(holder);
    }
    box.appendChild(el('p', { class: 'small', text: 'We earn commission on bookings made through these links and the map.' }));
    return box;
  }

  /* Towns */
  function townFrom(a, inside) { return { name: a[0], cc: a[1], lat: a[2], lon: a[3], off: a[4], slug: plain(a[0]), inside: inside }; }
  var towns = data ? data.inside.map(function (a) { return townFrom(a, true); }).concat(data.outside.map(function (a) { return townFrom(a, false); })) : [];
  var bySlug = {}; towns.forEach(function (t) { var s = t.slug, n = 2; while (bySlug[t.slug]) t.slug = s + '-' + n++; bySlug[t.slug] = t; });
  function find(q) { var s = plain(q || ''); return bySlug[ALIAS[s] || s] || null; }
  function label(t) { return t.name + (COUNTRY[t.cc] && COUNTRY[t.cc] !== t.name ? ', ' + COUNTRY[t.cc] : ''); }
  function matches(q) {
    var s = plain(q); if (!s) return [];
    var head = [], rest = [], hit = ALIAS[s] && bySlug[ALIAS[s]];
    towns.forEach(function (t) { if (t === hit) return; var i = t.slug.indexOf(s); if (i === 0) head.push(t); else if (i > 0 && t.slug[i - 1] === '-') rest.push(t); });
    return (hit ? [hit] : []).concat(head, rest).slice(0, 8);
  }
  var currency = 'GBP';
  function convert(gbp, cur) { return gbp * (cur === 'GBP' ? 1 : data.prices.fx[cur]); }

  function calendar(t, r) {
    var z = function (ut) { var s = Math.round(ut * 3600); return '20270802T' + pad(Math.floor(s / 3600)) + pad(Math.floor(s % 3600 / 60)) + pad(s % 60) + 'Z'; };
    var url = 'https://sunrisecalculator.com/eclipse-2027/?town=' + t.slug;
    var lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Sunrise Calculator//Eclipse 2027//EN', 'BEGIN:VEVENT', 'UID:eclipse-2027-' + t.slug + '@sunrisecalculator.com', 'DTSTAMP:20270101T000000Z',
      'DTSTART:' + z(r.c2), 'DTEND:' + z(r.c3), 'SUMMARY:Total eclipse in ' + t.name + ': ' + dur(r.total) + ' of darkness',
      'DESCRIPTION:Keep eclipse glasses on until the Sun is completely covered\\, and put them back on the moment it reappears. Partial phase starts ' + clock(r.c1, t.off) + ' local time.\\n' + url,
      'URL:' + url, 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Eclipse tomorrow', 'TRIGGER:-P1D', 'END:VALARM', 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Total eclipse in 90 minutes', 'TRIGGER:-PT90M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'];
    var a = el('a', { href: URL.createObjectURL(new Blob([lines.join('\r\n')], { type: 'text/calendar' })), download: 'eclipse-2027-' + t.slug + '.ics' });
    document.body.appendChild(a); a.click(); a.remove();
  }
  function where(r) { return r.alt > 75 ? 'Almost straight up, ' + Math.round(r.alt) + '° high' : 'In the ' + dirName(r.az) + ', ' + Math.round(r.alt) + '° up (about ' + ['one fist', 'two fists', 'three fists', 'four fists', 'five fists', 'six fists', 'seven fists'][Math.max(0, Math.min(6, Math.round(r.alt / 10) - 1))] + ' at arm’s length)'; }
  function utc(off) { return off === 0 ? 'GMT' : 'UTC' + (off > 0 ? '+' : '−') + Math.abs(off / 60); }

  function render(t) {
    var out = $('#result'), side = $('#money'), r = solve(t.lat, t.lon), sec = Math.round(r.total), input = parseFloat(($('#price').value || '').replace(/[^0-9.]/g, '')); out.textContent = ''; side.textContent = '';
    out.appendChild(el('p', { class: 'kicker', text: label(t) }));
    if (sec > 0) {
      out.appendChild(el('p', { class: 'big' }, el('b', { text: dur(r.total) }), ' of darkness'));
      var e = edgeInfo(t.lat, t.lon, r.total);
      out.appendChild(el('dl', { class: 'facts' },
        el('div', {}, el('dt', { text: 'Goes dark at' }), el('dd', { text: clock(r.c2, t.off, true) + ' local time (' + utc(t.off) + ')' })),
        el('div', {}, el('dt', { text: 'Where to look' }), el('dd', { text: where(r) })),
        el('div', {}, el('dt', { text: 'Partly covered' }), el('dd', { text: clock(r.c1, t.off) + ' to ' + clock(r.c4, t.off) + '. Glasses on except in the dark minutes' }))));
      if (t.cc === 'MA') out.appendChild(el('p', { class: 'warn', text: 'Morocco went back to GMT for good in September 2026. Several guides still show this an hour too late.' }));
      if (e.edge < 20 && e.gain >= 2) out.appendChild(el('p', { class: 'warn', text: 'You’re about ' + Math.max(1, Math.round(e.edge)) + ' km inside the edge of the shadow. Each kilometre ' + e.way + ' adds about ' + Math.round(e.gain) + ' seconds.' }));
    } else if (r.cover < 0.005 || r.alt < 0) {
      out.appendChild(el('p', { class: 'big' }, el('b', { text: 'Not visible' }), ' here'));
      out.appendChild(el('p', { text: 'You won’t see this eclipse from here. Type a town in the path, such as Tangier, Málaga or Luxor.' }));
    } else {
      out.appendChild(el('p', { class: 'big' }, el('b', { text: 'No darkness' }), ' here'));
      out.appendChild(el('p', { text: (r.cover > 0.995 ? 'More than 99' : Math.round(r.cover * 100)) + '% of the Sun is covered at most, at ' + clock(r.max, t.off) + ' local time. ' + (r.cover > 0.9 ? 'The light dims, but it doesn’t go dark and you won’t see the corona. ' : '') + 'Keep eclipse glasses on the whole time.' }));
    }
    /* Price */
    var ref = data.prices.rows, own = ref.filter(function (p) { return p.slug === t.slug; })[0], priceBox = el('div', { class: 'pricebox' });
    if (sec > 0 && input > 0) {
      var per = input / sec, gbp = per / (currency === 'GBP' ? 1 : data.prices.fx[currency]);
      priceBox.appendChild(el('p', { class: 'big' }, el('b', { text: money(per, currency) }), ' a second at your price'));
      var cheaper = ref.filter(function (p) { return p.perSecond > gbp; }).map(function (p) { return p.name; }), dearer = ref.filter(function (p) { return p.perSecond <= gbp; }).map(function (p) { return p.name; });
      var list = function (a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; };
      priceBox.appendChild(el('p', { class: 'small', text: (cheaper.length ? 'Better value per second than a typical cheapest room in ' + list(cheaper) + '. ' : '') + (dearer.length ? 'Worse than ' + list(dearer) + '.' : '') }));
    } else if (sec > 0 && own) {
      priceBox.appendChild(el('p', { class: 'big' }, el('b', { text: money(convert(own.night, currency) / sec, currency) }), ' a second'));
      priceBox.appendChild(el('p', { text: 'That’s for a typical cheapest room here, at ' + money(convert(own.night, currency), currency, true) + ' for the night before.' }));
      priceBox.appendChild(el('p', { class: 'small', text: 'Source: Local Hotel, ' + data.prices.updated + '. Been quoted something else? Enter it above.' }));
    } else if (sec > 0) priceBox.appendChild(el('p', { class: 'small', text: 'Enter a price you’ve been quoted to see what each second costs.' }));
    if (priceBox.childNodes.length) side.appendChild(priceBox);
    /* Better places nearby */
    var here = [t.lat, t.lon], near = [];
    towns.forEach(function (o, i) {
      if (!o.inside || o === t || (sec > 0 && i >= 420)) return; var d = km(here, [o.lat, o.lon]); if (d > (sec > 0 ? 90 : 600)) return;
      near.push({ t: o, d: d });
    });
    if (sec > 0) {
      near.forEach(function (n) { n.s = solve(n.t.lat, n.t.lon).total; n.score = (n.s - r.total) / (n.d + 12); });
      near = near.filter(function (n) { return Math.round(n.s) - sec >= Math.max(15, sec / 10); }).sort(function (a, b) { return b.score - a.score; }); near = spread(near, 4);
    } else {
      near.sort(function (a, b) { return a.d - b.d; }); near = near.slice(0, 40); near.forEach(function (n) { n.s = solve(n.t.lat, n.t.lon).total; });
      var first = near[0], long = near.filter(function (n) { return n.s >= 120 && n !== first; }).slice(0, 2); near = first ? [first].concat(long) : [];
    }
    if (near.length) {
      out.appendChild(el('h3', { text: sec > 0 ? 'More darkness nearby' : 'Nearest places that do go dark' }));
      var ul = el('ul', { class: 'near' });
      near.forEach(function (n) {
        ul.appendChild(el('li', {}, el('button', { type: 'button', class: 'linkish', text: n.t.name, on: function () { choose(n.t, true); } }),
          ' ' + Math.round(n.d) + ' km ' + dirName(bearing(here, [n.t.lat, n.t.lon])) + ': ' + dur(n.s) + (sec > 0 ? ', ' + (Math.round(n.s) - sec) + ' seconds more' : '')));
      });
      out.appendChild(ul);
    }
    if (sec > 0) {
      var b = bookingBlock(t, 'calculator'); if (b) side.appendChild(b);
      out.appendChild(el('p', {}, el('button', { type: 'button', class: 'linkish', text: 'Add the eclipse to your calendar', on: function () { calendar(t, r); send({ event: 'calendar', path: location.pathname }); } }),
        data.guides[t.slug] ? ' · ' : null, data.guides[t.slug] ? el('a', { href: '/eclipse-2027/' + data.guides[t.slug][0] + '/', text: 'Read the ' + data.guides[t.slug][1] + ' guide' }) : null));
    }
    out.hidden = false; side.hidden = !side.childNodes.length;
  }
  /* Best first, skipping places within 8 km of one already picked; then nearest first. */
  function spread(list, n) {
    var out = []; list.forEach(function (x) { if (out.length < n && out.every(function (o) { return km([o.t.lat, o.t.lon], [x.t.lat, x.t.lon]) >= 8; })) out.push(x); });
    return out.sort(function (a, b) { return a.d - b.d; });
  }
  var current = null;
  function choose(t, scroll) {
    current = t; $('#town').value = t.name; closeList(); render(t);
    if (!t.here) { try { history.replaceState(null, '', '?town=' + t.slug); } catch (e) { /* file:// */ } }
    if (scroll) $('#result').scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  var active = -1, shown = [];
  function closeList() { var l = $('#town-list'); l.hidden = true; l.textContent = ''; shown = []; active = -1; $('#town').setAttribute('aria-expanded', 'false'); $('#town').removeAttribute('aria-activedescendant'); }
  function openList(q) {
    var l = $('#town-list'); l.textContent = ''; shown = matches(q); active = -1;
    if (!q.trim()) { closeList(); return; }
    if (!shown.length) l.appendChild(el('li', { class: 'none', text: 'No match. Try a bigger town nearby, or use your location.' }));
    shown.forEach(function (t, i) {
      var li = el('li', { id: 'opt' + i, role: 'option', 'aria-selected': 'false' }, t.name, el('span', { text: (COUNTRY[t.cc] || t.cc) + (t.inside ? '' : ' · outside the path') }));
      li.addEventListener('mousedown', function (ev) { ev.preventDefault(); choose(t); }); l.appendChild(li);
    });
    l.hidden = false; $('#town').setAttribute('aria-expanded', 'true');
  }
  function mark(i) {
    var li = all('#town-list [role=option]'); if (!li.length) return; active = (i + li.length) % li.length;
    li.forEach(function (n, k) { n.setAttribute('aria-selected', k === active ? 'true' : 'false'); }); $('#town').setAttribute('aria-activedescendant', 'opt' + active);
  }
  function setCurrency(c) {
    currency = c; all('[data-gbp]').forEach(function (n) { n.textContent = money(convert(parseFloat(n.getAttribute('data-gbp')), c), c, n.hasAttribute('data-whole')); });
    all('.cur button').forEach(function (b) { b.setAttribute('aria-pressed', b.value === c ? 'true' : 'false'); }); var s = $('#currency'); if (s) s.value = c;
  }
  function initCalculator() {
    var box = $('#town'); if (!box || !data) return;
    box.addEventListener('input', function () { openList(box.value); });
    box.addEventListener('focus', function () { box.select(); });
    box.addEventListener('blur', function () { setTimeout(closeList, 120); });
    box.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); if ($('#town-list').hidden) openList(box.value); mark(active + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); mark(active - 1); }
      else if (e.key === 'Escape') closeList();
      else if (e.key === 'Enter') { e.preventDefault(); var t = shown[active] || find(box.value) || shown[0]; if (t) choose(t); }
    });
    $('#calc').addEventListener('submit', function (e) { e.preventDefault(); var t = find(box.value) || matches(box.value)[0]; if (t) choose(t, true); else openList(box.value || ' '); });
    $('#price').addEventListener('input', function () { if (current) render(current); });
    $('#currency').addEventListener('change', function () { setCurrency(this.value); if (current) render(current); });
    $('#locate').addEventListener('click', function () {
      var btn = this, old = btn.textContent; if (!navigator.geolocation) { btn.textContent = 'Location isn’t available'; return; } btn.textContent = 'Finding you…';
      navigator.geolocation.getCurrentPosition(function (p) {
        btn.textContent = old; var c = p.coords, best = null, bd = Infinity;
        towns.forEach(function (t) { var d = km([c.latitude, c.longitude], [t.lat, t.lon]); if (d < bd) { bd = d; best = t; } });
        choose({ name: 'Your location', cc: best.cc, lat: c.latitude, lon: c.longitude, off: best.off, slug: 'my-location', here: true });
      }, function () { btn.textContent = 'Couldn’t get your location'; }, { timeout: 10000 });
    });
    choose(find(new URLSearchParams(location.search).get('town')) || bySlug.malaga);
  }
  function tips() {
    var tip = el('div', { class: 'tip', role: 'status', hidden: '' }); document.body.appendChild(tip);
    function show(n) { tip.textContent = n.getAttribute('data-tip'); tip.hidden = false; var b = n.getBoundingClientRect(), w = tip.offsetWidth; tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, b.left + b.width / 2 - w / 2)) + 'px'; tip.style.top = Math.max(8, b.top - tip.offsetHeight - 8) + 'px'; }
    all('[data-tip]').forEach(function (n) {
      ['mouseenter', 'focus'].forEach(function (e) { n.addEventListener(e, function () { show(n); }); });
      ['mouseleave', 'blur'].forEach(function (e) { n.addEventListener(e, function () { tip.hidden = true; }); });
    });
  }
  function init() {
    all('.cur button').forEach(function (b) { b.addEventListener('click', function () { setCurrency(b.value); if (current) render(current); }); });
    initCalculator(); tips();
    all('[data-book]').forEach(function (n) { var t = find(n.getAttribute('data-book')), b = t && bookingBlock(t, n.getAttribute('data-place') || 'guide'); if (b) n.appendChild(b); });
    all('[data-tour]').forEach(function (n) {
      var label = n.getAttribute('data-text') || 'See dates';
      if (cfg.tourRadarPartner) n.appendChild(el('a', { class: 'btn', href: tourUrl(n.getAttribute('data-tour')), target: '_blank', rel: 'sponsored nofollow noopener', 'data-partner': 'tourradar', 'data-place': 'tours', text: label }));
      else if (preview) n.appendChild(el('span', { class: 'btn off', text: label + ' (needs TourRadar ID)' }));
    });
    all('[data-contact]').forEach(function (n) { if (cfg.contactEmail) n.appendChild(el('a', { href: 'mailto:' + cfg.contactEmail, text: cfg.contactEmail })); else if (preview) n.textContent = '[contact email needed in config.js]'; else n.parentNode.hidden = true; });
    var missing = [['Stay22', cfg.stay22Aid], ['Viator', cfg.viatorPid], ['Discover Cars', cfg.discoverCarsId], ['TourRadar', cfg.tourRadarPartner], ['contact email', cfg.contactEmail]].filter(function (p) { return !p[1]; }).map(function (p) { return p[0]; });
    if (preview && missing.length) document.body.insertBefore(el('p', { class: 'preview', text: 'Preview. Still to add in assets/config.js: ' + missing.join(', ') + '. Visitors won’t see this bar.' }), document.body.firstChild);
    document.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('[data-partner]'); if (a) send({ event: 'outbound_click', path: location.pathname, partner: a.getAttribute('data-partner'), place: a.getAttribute('data-place') }); }, true);
    var utm = new URLSearchParams(location.search).get('utm_source'); send({ event: 'pageview', path: location.pathname, utm_source: utm || undefined });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})(typeof window !== 'undefined' ? window : globalThis);
