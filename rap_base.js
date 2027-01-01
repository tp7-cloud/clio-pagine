/* ==========================================================
   CLIO GARAGE – rapporti in PDF: completo e breve
   Motore indipendente dal resto dell'app: lo usano sia l'app sia la pagina
   che si apre inquadrando il QR. Prende i dati ordinati (R), impagina su A4
   e scrive da solo il PDF: testo vero (si cerca e si copia), grafici
   vettoriali, immagini. Non usa la rete. Dati fissi in rap_dati.js (RPD); pagine in rap_pagine.js; scrittura in rap_pdf.js.
   ========================================================== */
'use strict';
const RPT = (() => {
  const PW = 595.28, PH = 841.89, MX = 42, CW = PW - 2 * MX, TOP = 60, BOT = PH - 48;
  const K = {
    ink: '#17130f', mid: '#575046', soft: '#7d7568', hair: '#e7e2d7', grid: '#ebe7dd', base: '#c6c0b2', panel: '#f8f5ee', cream: '#f2ead3', hz: '#e8b422', navy: '#070f20', white: '#ffffff',
    blue: '#257de0', blueL: '#d3e6fb', orange: '#f47230', aqua: '#00b894', grey: '#bdb6a8', ok: '#0aac23', okL: '#d5f0d9', warn: '#fbb315', warnL: '#feefc9', bad: '#dc3c3d', badL: '#f8d9d9', none: '#a59d8f', noneL: '#eae6dc'
  };
  const MES = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'], MS = MES.map(m => m.slice(0, 3));
  const BR = { olio: 'Livello olio', refrigerante: 'Refrigerante', catena: 'Catena', filtri: 'Filtri', ganasce: 'Freni posteriori', pastiglie: 'Pastiglie freni', dischi: 'Dischi freni', cambio: 'Cambio', ammortizzatori: 'Sospensioni', carrozzeria: 'Carrozzeria', bollo: 'Bollo', assicurazione: 'Assicurazione', altro: 'Altro' };
  const cat = c => RPD.cats[c] || RPD.cats.altro, nome = c => BR[c] || cat(c).n;

  /* ---------------- numeri e date ---------------- */
  const grp = s => s.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const nI = n => (Math.round(n) < 0 ? '−' : '') + grp(String(Math.abs(Math.round(n))));
  const nD = (n, d = 1) => { const a = Math.abs(n).toFixed(d).split('.'); return (n < 0 && +Math.abs(n).toFixed(d) ? '−' : '') + grp(a[0]) + (a[1] ? ',' + a[1] : ''); };
  const kmT = n => n == null ? '—' : nI(n) + ' km', eur0 = n => nI(n) + ' €', eur = n => nD(n, Math.abs(n - Math.round(n)) < .005 ? 0 : 2) + ' €';
  const dn = s => { const a = String(s).split('-').map(Number); return Math.round(Date.UTC(a[0], (a[1] || 1) - 1, a[2] || 1) / 864e5); }; // numero del giorno
  const di = n => new Date(n * 864e5).toISOString().slice(0, 10);
  const addM = (s, n) => { const a = s.split('-').map(Number), m = a[0] * 12 + a[1] - 1 + n, y = Math.floor(m / 12), mm = m - y * 12, last = new Date(Date.UTC(y, mm + 1, 0)).getUTCDate(); return String(y).padStart(4, '0') + '-' + String(mm + 1).padStart(2, '0') + '-' + String(Math.min(a[2], last)).padStart(2, '0'); };
  const dS = s => s ? s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4) : '—';
  const aD = (a, s) => /^(0?8|11)(\D|$)/.test(s) ? { il: 'l\'', del: 'dell\'', al: 'all\'' }[a] + s : a + ' ' + s; // il 7/3, l'8/3, dell'11/3
  const dL = s => +s.slice(8, 10) + ' ' + MES[+s.slice(5, 7) - 1] + ' ' + s.slice(0, 4), dM = s => MS[+s.slice(5, 7) - 1] + ' ' + s.slice(0, 4), dMM = s => MES[+s.slice(5, 7) - 1] + ' ' + s.slice(0, 4);
  const mesi = (a, b) => (dn(b) - dn(a)) / 30.44, plur = (n, s, p) => nI(n) + ' ' + (n === 1 ? s : p);
  const locale = t => { const d = new Date(t); return isNaN(d) ? '2000-01-01' : d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }; // giorno secondo l'orologio del telefono
  const cl = (x, a, b) => x < a ? a : x > b ? b : x, sum = (a, f) => a.reduce((s, x) => s + (f ? f(x) : x), 0);

  /* ---------------- caratteri: misure, crenatura, segni ammessi ---------------- */
  let FM = null;
  function fm() {
    if (FM) return FM; const F = RPD.fonts, ch = Array.from(F.ch); FM = { set: new Set(ch) };
    ['r', 'm', 'b'].forEach(k => { const o = F[k], g = new Map(), kr = new Map(); ch.forEach((c, i) => g.set(c, [o.g[i], o.w[i]])); g.set('\u00a0', g.get(' ')); Object.keys(o.k).forEach(a => { const q = new Map(); Object.keys(o.k[a]).forEach(v => { for (const b of o.k[a][v]) q.set(b, +v); }); kr.set(a, q); }); FM[k] = { g, kr, o }; });
    return FM;
  }
  const SUB = { '\u00a0': ' ', '\u202f': ' ', '\u2009': ' ', '\u2007': ' ', '\t': ' ', '\u2010': '-', '\u2011': '-', '\u2012': '–', '\u2015': '—', '′': '\'', '″': '"', 'ʼ': '’', '≈': '~', '≤': '<=', '≥': '>=', '→': '>', '←': '<', '‰': '%', '†': '+', 'ƒ': 'f', 'ß': 'ß', 'Ł': 'L', 'ł': 'l', 'Đ': 'D', 'đ': 'd', '\u00ad': '' };
  function clean(s, nl) { // solo segni che il carattere del PDF possiede; il resto si semplifica
    const F = fm(); let o = ''; s = String(s == null ? '' : s); if (s.normalize) s = s.normalize('NFC');
    for (const c of s) {
      if (F.set.has(c)) { o += c; continue; } if (c === '\n') { o += nl ? '\n' : ' '; continue; } if (SUB[c] != null) { o += SUB[c]; continue; }
      const d = c.normalize ? Array.from(c.normalize('NFD').replace(/[\u0300-\u036f]/g, '')) : []; if (d.length && d.every(x => F.set.has(x))) o += d.join(''); else if (/[\p{L}\p{N}]/u.test(c)) o += '?';
    }
    return o.replace(/ {2,}/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
  }
  function tw(s, f, z, tr) { const F = fm()[f]; let w = 0, p = null, n = 0; for (const c of s) { const g = F.g.get(c); if (!g) continue; w += g[1]; if (p && F.kr.has(p)) w += F.kr.get(p).get(c) || 0; p = c; n++; } return w * z / 1000 + (tr ? tr * n : 0); }
  function ell(s, f, z, w) { if (tw(s, f, z) <= w) return s; let a = Array.from(s); while (a.length > 1 && tw(a.join('').trimEnd() + '…', f, z) > w) a.pop(); return a.join('').trimEnd() + '…'; }
  function fit(s, f, z, w, zm) { while (z > zm && tw(s, f, z) > w) z -= .5; return [ell(s, f, z, w), z]; }
  const UNI = /(\d) (?=(?:km|L|mm|€|mesi|mese|anni|bar|g|Ah|A|V|stagioni|pezzi|°C|CV)(?![A-Za-z]))/g;
  function wrap(s, f, z, w, max) { // a capo sulle parole; numero e unità restano insieme; le parole più lunghe della riga si spezzano
    const out = []; s = String(s).replace(UNI, '$1\u00a0'); for (const par of s.split('\n')) {
      let l = ''; for (let q of par.split(' ')) {
        while (tw(q, f, z) > w) { let a = Array.from(q), n = a.length; const room = l ? w - tw(l + ' ', f, z) : w; if (l && room < w * .35) { out.push(l); l = ''; continue; } while (n > 1 && tw(a.slice(0, n).join(''), f, z) > room) n--; out.push((l ? l + ' ' : '') + a.slice(0, n).join('')); l = ''; q = a.slice(n).join(''); }
        const t = l ? l + ' ' + q : q; if (tw(t, f, z) <= w) l = t; else { out.push(l); l = q; }
      } out.push(l);
    }
    if (max && out.length > max) { const c = out.slice(0, max); c[max - 1] = ell(c[max - 1] + ' ' + out[max], f, z, w); if (!c[max - 1].endsWith('…')) c[max - 1] = ell(c[max - 1] + ' …', f, z, w + 6); return c; } return out;
  }

  /* ---------------- forme ---------------- */
  const KP = .5523;
  function rr(x, y, w, h, r) { const q = Array.isArray(r) ? r : [r, r, r, r], m = Math.min(w, h) / 2, [a, b, c, d] = q.map(v => Math.max(0, Math.min(v || 0, m))), P = [['M', x + a, y], ['L', x + w - b, y]];
    if (b) P.push(['C', x + w - b + b * KP, y, x + w, y + b - b * KP, x + w, y + b]); P.push(['L', x + w, y + h - c]); if (c) P.push(['C', x + w, y + h - c + c * KP, x + w - c + c * KP, y + h, x + w - c, y + h]);
    P.push(['L', x + d, y + h]); if (d) P.push(['C', x + d - d * KP, y + h, x, y + h - d + d * KP, x, y + h - d]); P.push(['L', x, y + a]); if (a) P.push(['C', x, y + a - a * KP, x + a - a * KP, y, x + a, y]); P.push(['Z']); return P; }
  const circ = (x, y, r) => [['M', x + r, y], ['C', x + r, y + r * KP, x + r * KP, y + r, x, y + r], ['C', x - r * KP, y + r, x - r, y + r * KP, x - r, y], ['C', x - r, y - r * KP, x - r * KP, y - r, x, y - r], ['C', x + r * KP, y - r, x + r, y - r * KP, x + r, y], ['Z']];
  const poly = (p, open) => p.map((q, i) => [i ? 'L' : 'M', q[0], q[1]]).concat(open ? [] : [['Z']]);

  /* ---------------- foglio: raccoglie i segni di ogni pagina ---------------- */
  class Foglio {
    constructor(D, kind) { this.D = D; this.kind = kind; this.pg = []; this.toc = []; this.y = 0; this.n = 0; }
    page(dark) { this.p = { o: [], dark: !!dark }; this.pg.push(this.p); this.y = TOP; if (!dark) this.testata(); return this; }
    add(o) { this.p.o.push(o); }
    path(d, o) { this.add(Object.assign({ t: 'p', d }, o)); return this; }
    box(x, y, w, h, r, f, s, lw) { return this.path(rr(x, y, w, h, r || 0), { f, s, w: lw || .75 }); }
    dot(x, y, r, f, s, lw) { return this.path(circ(x, y, r), { f, s, w: lw }); }
    ln(x1, y1, x2, y2, s, w, da) { return this.path([['M', x1, y1], ['L', x2, y2]], { s, w: w || .6, da }); }
    img(n, x, y, w, h) { this.add({ t: 'i', n, x, y, w, h }); return this; }
    clip(d, fn) { this.add({ t: 'q' }); this.add({ t: 'c', d }); fn(); this.add({ t: 'Q' }); return this; }
    link(x, y, w, h, to) { this.add({ t: 'l', x, y, w, h, to }); return this; }
    /* testo: y è la linea di base. o: f carattere, z corpo, c colore, a allineamento (l r c), tr spaziatura, w larghezza massima */
    tx(s, x, y, o = {}) { const f = o.f || 'r', z = o.z || 9.5; s = String(s).replace(/([A-Za-zÀ-ÿ0-9])'/g, '$1’'); if (o.w) s = ell(s, f, z, o.w); const W = tw(s, f, z, o.tr); if (o.a === 'r') x -= W - (o.tr || 0); else if (o.a === 'c') x -= (W - (o.tr || 0)) / 2; this.add({ t: 't', x, y, s, f, z, c: o.c || K.ink, tr: o.tr || 0, al: o.al }); return W; }
    par(s, x, y, w, o = {}) { const z = o.z || 9.5, lh = o.lh || z * 1.4; wrap(s, o.f || 'r', z, w, o.max).forEach(l => { this.tx(l, o.a === 'r' ? x + w : o.a === 'c' ? x + w / 2 : x, y, Object.assign({}, o, { w: 0 })); y += lh; }); return y; }
    /* righe con parole in neretto: [[testo, 'm'], …] */
    rich(runs, x, y, w, o = {}) {
      const z = o.z || 9.5, lh = o.lh || z * 1.4, tk = []; runs.forEach(([s, f, c]) => String(s).split(/( )/).forEach(q => { if (q !== '') tk.push([q, f || 'r', c || o.c || K.ink]); }));
      let cx = x, buf = []; const flush = () => { let i = 0; while (i < buf.length) { let j = i, s = ''; const [x0, , f, c] = buf[i]; while (j < buf.length && buf[j][2] === f && buf[j][3] === c) s += buf[j++][1]; this.tx(s, x0, y, { f, z, c }); i = j; } buf = []; };
      tk.forEach(([q, f, c]) => { const W = tw(q, f, z); if (q !== ' ' && cx + W > x + w && buf.length) { flush(); y += lh; cx = x; } if (q === ' ' && !buf.length) return; buf.push([cx, q, f, c]); cx += W; }); flush(); return y + lh;
    }
    spr(n, x, y, z) { const h = n === 'clio' ? z * 42 / 102 : z; this.add({ t: 's', n, x, y, w: z, h }); return this; }
    libera(h) { if (this.y <= TOP + 10) return; if (this.y + 28 + h > BOT) this.page(); else this.y += 28; } // nuova sezione: nella stessa pagina se c'è posto
    need(h, again) { if (this.y + h > BOT) { this.page(); if (again) again(); return true; } return false; }
    testata() {
      const D = this.D; this.hz(MX, 22, 15, 8); this.tx('CLIO GARAGE', MX + 21, 29, { f: 'b', z: 7.6, tr: 1.1 });
      this.tx([D.car.nome, D.car.targaT].filter(Boolean).join(' · '), PW - MX, 29, { z: 8.4, c: K.mid, a: 'r', w: 280 }); this.ln(MX, 39, PW - MX, 39, K.hair, .8);
    }
    hz(x, y, w, h, bg) { // striscia da officina
      this.clip(rr(x, y, w, h, Math.min(2, h / 4)), () => { this.box(x, y, w, h, 0, K.hz); const s = h * .95; for (let u = x - h; u < x + w + h; u += s * 2) this.path(poly([[u, y + h], [u + h, y], [u + h + s, y], [u + s, y + h]]), { f: bg || K.ink }); }); return this;
    }
    sez(t, sub) { // titolo di sezione numerato
      this.n++; const y = this.y; this.box(MX, y, 23, 23, 5, K.hz); this.tx(this.n, MX + 11.5, y + 16.2, { f: 'b', z: 13, a: 'c' }); this.tx(t, MX + 33, y + 18.6, { f: 'b', z: 22 });
      this.toc.push([t, this.pg.length - 1, y - 20]); this.y = y + 34; if (sub) { this.y = this.par(sub, MX, this.y + 8, CW, { z: 10, c: K.mid }) + 2; } this.y += 4;
    }
    card(x, y, w, h, t, sub) { this.box(x, y, w, h, 9, K.white, K.hair, .9); if (t) this.tx(t, x + 14, y + 21, { f: 'm', z: 11.2, w: w - 28 }); if (sub) this.tx(sub, x + 14, y + 34, { z: 8.6, c: K.mid, w: w - 28 }); }
    kpi(x, y, w, h, lab, val, sub, o = {}) {
      this.box(x, y, w, h, 9, o.bg || K.panel); this.tx(lab, x + 12, y + 18, { z: 8.8, c: o.dk ? '#b9c4d8' : K.mid, w: w - 24 }); const [s, z] = fit(val, 'b', o.z || 19, w - 24, 11); this.tx(s, x + 12, y + 40, { f: 'b', z, c: o.dk ? K.white : K.ink });
      if (sub) this.tx(sub, x + 12, y + h - 11, { z: 8.4, c: o.dk ? '#b9c4d8' : K.mid, w: w - 24 });
    }
    stato(x, y, r, s) { // simbolo di stato: forma e colore insieme
      if (s === 'ok') { this.dot(x, y, r, K.ok); this.path(poly([[x - r * .45, y + r * .03], [x - r * .1, y + r * .4], [x + r * .5, y - r * .35]], true), { s: K.white, w: r * .3, cap: 1 }); }
      else if (s === 'presto') { const q = r * 1.12; this.path(poly([[x, y - q], [x + q * 1.05, y + q * .82], [x - q * 1.05, y + q * .82]]), { f: K.warn, s: K.warn, w: r * .3, cap: 1 }); this.ln(x, y - q * .42, x, y + q * .18, K.ink, r * .27); this.dot(x, y + q * .52, r * .17, K.ink); }
      else if (s === 'scaduto') { this.dot(x, y, r, K.bad); this.ln(x, y - r * .5, x, y + r * .12, K.white, r * .3); this.dot(x, y + r * .5, r * .19, K.white); }
      else { this.dot(x, y, r * .86, K.white, K.none, r * .24); this.ln(x - r * .36, y, x + r * .36, y, K.none, r * .24); }
    }
    meter(x, y, w, h, q, s) { const c = { ok: [K.blue, K.blueL], presto: [K.warn, K.warnL], scaduto: [K.bad, K.badL] }[s] || [K.none, K.noneL]; this.box(x, y, w, h, h / 2, c[1]); if (q > 0) this.box(x, y, Math.max(h, w * cl(q, 0, 1)), h, h / 2, c[0]); }
    odo(x, y, h, v, o = {}) { // contachilometri
      const s = String(Math.max(0, Math.round(v))).padStart(6, '0'), cw = h * .66, W = cw * s.length + 6, F = 'b'; this.box(x, y, W, h + 6, 4, '#0a0907', o.edge || '#3b352c', 1);
      Array.from(s).forEach((c, i) => { const cx = x + 3 + i * cw; this.box(cx + .7, y + 3, cw - 1.4, h, 2, '#26221c'); this.box(cx + .7, y + 3, cw - 1.4, h * .2, [2, 2, 0, 0], '#15120e'); this.box(cx + .7, y + 3 + h * .8, cw - 1.4, h * .2, [0, 0, 2, 2], '#15120e'); this.tx(c, cx + cw / 2, y + 3 + h * .745, { f: F, z: h * .7, a: 'c', c: i === s.length - 1 ? K.hz : K.cream }); });
      if (o.km !== false) this.tx('km', x + W + 7, y + h * .78 + 2, { f: 'm', z: h * .46, c: o.c || K.mid }); return W;
    }
    targa(x, y, h, t) { // targa italiana
      const w = h * 4.5, b = h * .42; this.box(x, y, w, h, h * .13, '#fbfbf9', '#1a1a1a', .9); this.box(x + .9, y + .9, b, h - 1.8, [h * .1, 0, 0, h * .1], '#1a4fa3'); this.box(x + w - b - .9, y + .9, b, h - 1.8, [0, h * .1, h * .1, 0], '#1a4fa3');
      for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; this.dot(x + .9 + b / 2 + Math.cos(a) * b * .27, y + h * .3 + Math.sin(a) * b * .27, h * .016, '#ffd83b'); } this.tx('I', x + .9 + b / 2, y + h * .84, { f: 'b', z: h * .3, a: 'c', c: K.white });
      const [s, z] = fit(t, 'b', h * .72, w - b * 2 - h * .3, 6); this.tx(s, x + w / 2, y + h / 2 + z * .355, { f: 'b', z, a: 'c', c: '#111111' }); return w;
    }
  }

  /* ---------------- dal salvataggio dell'app ai dati del rapporto ---------------- */
  /* misure sui pezzi: [nome, unità, tipo: 0 si consuma, 1 controllo, 2 pressione]. L'ordine fa parte del formato 2 dei QR: si può solo aggiungere in fondo.
     I valori di riferimento (a = da nuovo o minimo, b = limite o massimo) viaggiano con i dati, qui non ci sono */
  const MT = { past: ['Pastiglie anteriori', 'mm', 0], disc: ['Dischi anteriori', 'mm', 0], ond: ['Oscillazione del disco', 'mm', 1], gana: ['Ganasce posteriori', 'mm', 0], tamb: ['Tamburi posteriori', 'mm', 0], fman: ['Corsa del freno a mano', 'tacche', 1], acqua: ['Acqua nel liquido freni', '%', 0], gomA: ['Battistrada davanti', 'mm', 0], gomP: ['Battistrada dietro', 'mm', 0], preA: ['Pressione davanti', 'bar', 2], preP: ['Pressione dietro', 'bar', 2], vbat: ['Batteria a riposo', 'V', 0], vavv: ['Batteria in avviamento', 'V', 0], vric: ['Ricarica a motore acceso', 'V', 1], gvA: ['Gioco valvole aspirazione', 'mm', 1], gvS: ['Gioco valvole scarico', 'mm', 1], polM: ['Pressione olio al minimo', 'bar', 1], polG: ['Pressione olio a 3.500 giri', 'bar', 1], antig: ['Protezione antigelo', '°C', 1] };
  const nM = v => { const a = String(Math.round(v * 100) / 100).split('.')[1]; return nD(v, a ? a.length : 0); }, misU = m => MT[m.k][1] === '%' ? '%' : ' ' + MT[m.k][1], misT = (m, v) => MT[m.k] ? nM(v == null ? m.v : v) + misU(m) : '', misL = m => { const { a, b } = m, u = misU(m); return a == null && b == null ? '' : MT[m.k][2] === 0 ? nM(a) + ' · ' + nM(b) + u : b == null || a === b ? nM(a) + u : a == null ? (b < 0 ? 'almeno ' : 'massimo ') + nM(b) + u : 'fra ' + nM(a) + ' e ' + nM(b) + u; }; // valore da nuovo e limite, oppure valori ammessi

  /* o: { gen data, cost, ids, diario, wear, rate ritmo in km al giorno calcolato dall'app, sus rifornimenti con numeri che non tornano, oggi km stimati di oggi,
     ds date calcolate dall'app { categoria: [data, quota di usura su 1000, km rimasti, posizione della misura] }, mis ultime misure [{ k, d, km, v, s stato, e data prevista, a e b riferimenti }] } */
  function collect(S, o) {
    const c = S.car || {}, gen = o.gen, num = v => { const n = +v; return v == null || v === '' || !isFinite(n) ? null : n; }, iso = /^\d{4}-\d\d-\d\d$/;
    const pos = v => { const n = num(v); return n != null && n > 0 ? n : null; };
    const rec = (S.records || []).filter(r => r && iso.test(r.date || '')).map(r => { const f = {}; Object.keys(r.f || {}).forEach(k => { const v = r.f[k]; if (v === true || (v !== false && v != null && String(v).trim() !== '' && !(!o.ids && k === 'polizza'))) f[k] = v === true ? true : String(v); }); return { c: RPD.cats[r.cat] ? r.cat : 'altro', d: r.date, k: num(r.km) != null && r.km !== '' && +r.km >= 0 ? Math.round(+r.km) : null, e: o.cost ? pos(r.cost) : null, w: r.where || '', s: r.shop || '', g: iso.test(r.warranty || '') ? r.warranty : '', n: r.notes || '', f }; });
    const fuel = (S.fuel || []).filter(f => f && iso.test(f.date || '')).slice().sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')) || (a.km || 0) - (b.km || 0)).map(f => ({ d: f.date, k: pos(f.km), l: pos(f.liters), e: o.cost ? pos(f.total) : null, p: o.cost ? pos(f.price) : null, full: !!f.full, st: f.station || '', ...(o.sus && o.sus[f.id] ? { x: 1 } : {}) }));
    const kp = (S.kmLog || []).filter(k => k && iso.test(k.date || '') && num(k.km) != null).map(k => [k.date, Math.round(+k.km)]); if (+c.kmInit) kp.push([iso.test(c.kmInitDate || '') ? c.kmInitDate : String(S.created || gen).slice(0, 10), Math.round(+c.kmInit)]);
    const R = { v: 1, gen, src: 'app', oc: !!o.cost, oi: !!o.ids, car: { nome: c.nome || 'La mia Clio', modello: c.modello || '', anno: c.anno || '', colore: c.colore || '', targa: o.ids ? c.targa || '' : '', telaio: o.ids ? c.telaio || '' : '', imm: iso.test(c.immatricolazione || '') ? c.immatricolazione : '', gomme: c.gomme || '', olio: c.olio || '', tank: num(S.settings && S.settings.tank) || 0 }, kp: kp.sort((a, b) => a[0].localeCompare(b[0]) || a[1] - b[1]), iv: {}, rec, fuel, plan: [], note: [], wear: o.wear || null };
    Object.keys(RPD.cats).forEach(k => { const v = (S.intervals || {})[k]; if (v && v.on && (+v.km || +v.m)) R.iv[k] = [+v.km || 0, +v.m || 0]; });
    R.plan = (S.plans || []).filter(p => p && !p.done && iso.test(p.date || '')).map(p => ({ c: RPD.cats[p.cat] ? p.cat : 'altro', t: p.title || '', d: p.date, k: pos(p.km), n: p.notes || '' })).sort((a, b) => a.d.localeCompare(b.d));
    if (o.diario) R.note = (S.notes || []).filter(n => n && n.ts && !n.trip).map(n => ({ d: iso.test(n.day || '') ? n.day : locale(n.ts), t: n.title || '', x: n.text || '', g: n.tag || '' })).sort((a, b) => b.d.localeCompare(a.d));
    const P = punti(R); R.km = P.reduce((m, p) => Math.max(m, p[1]), 0); R.rate = 0;
    if (P.length >= 2) { const a = P[0], b = P.reduce((m, x) => x[1] >= m[1] ? x : m, P[0]), g = dn(b[0]) - dn(a[0]); if (g >= 20 && b[1] > a[1]) R.rate = (b[1] - a[1]) / g; }
    if (!R.rate) R.rate = Math.max(1, ((S.settings && +S.settings.kmYear) || 10000) / 365); if (o.rate > 0) R.rate = o.rate; if (o.oggi > R.km) R.kmN = Math.round(o.oggi); if (o.ds) R.ds = o.ds; if (o.mis && o.mis.length) R.mis = o.mis.filter(m => MT[m.k]); return R;
  }
  function punti(R) { const P = R.kp.slice(); R.rec.forEach(r => { if (r.k) P.push([r.d, r.k]); }); (R.fuel || []).forEach(f => { if (f.k) P.push([f.d, f.k]); }); return P.sort((a, b) => a[0].localeCompare(b[0]) || a[1] - b[1]); }

  function oggi(R, tn) { if (R.kmN) return R.kmN; // km stimati per oggi: ultima lettura credibile più il ritmo attuale, come nell'app; se la data dell'ultima lettura manca, i km letti
    const by = {}; punti(R).forEach(p => { by[p[0]] = Math.max(by[p[0]] || 0, p[1]); }); const P = Object.keys(by).sort().map(d => [d, by[d]]), T = [], pr = []; if (!P.some(p => p[1] === R.km)) return R.km;
    P.forEach((p, i) => { let l = 0, h = T.length; while (l < h) { const m = (l + h) >> 1; if (P[T[m]][1] <= p[1]) l = m + 1; else h = m; } pr[i] = l ? T[l - 1] : -1; T[l] = i; }); const u = P[T[T.length - 1]]; return Math.max(R.km, Math.round(u[1] + R.rate * Math.max(0, tn - dn(u[0]))));
  }

  /* ---------------- conti ---------------- */
  const RESET = { refrigerante: f => f.op === 'Sostituzione completa', pneumatici: f => f.op === 'Montaggio gomme nuove', batteria: f => !f.tensione || !!(f.marca || f.modello || f.ah || f.cca) };
  const fatto = (r, c) => (r.c === c && (!RESET[c] || RESET[c](r.f))) || (c === 'filtri' && r.c === 'tagliando' && !!r.f.f_aria && !!r.f.f_abit); // i filtri cambiati con il tagliando contano
  function stato(R, D, c) { // stessa regola dell'app: scade prima chi arriva prima fra km e mesi
    const iv = R.iv[c]; if (!iv) return null; const last = R.rec.filter(r => fatto(r, c)).sort((a, b) => b.d.localeCompare(a.d) || (b.k || 0) - (a.k || 0))[0], s = { c, iv, last, q: 0, s: 'unknown' }; if (!last) return daApp(R, D, s);
    const q = [], ds = []; if (iv[0] && last.k) { s.dueK = last.k + iv[0]; s.leftK = s.dueK - D.kmO; s.qk = (D.kmO - last.k) / iv[0]; q.push(s.qk); ds.push(di(D.tn + Math.max(0, Math.min(14600, Math.round(s.leftK / R.rate))))); }
    if (iv[1]) { s.dueD = addM(last.d, iv[1]); s.leftD = dn(s.dueD) - D.tn; s.qd = (D.tn - dn(last.d)) / Math.max(1, dn(s.dueD) - dn(last.d)); q.push(s.qd); ds.push(s.dueD); }
    if (!q.length) return s; s.q = Math.max(...q); s.est = ds.sort()[0]; s.s = s.q >= 1 ? 'scaduto' : s.q >= .85 ? 'presto' : 'ok'; return daApp(R, D, s);
  }
  function daApp(R, D, s) { // pezzo misurato: vale la misura; altrimenti la data calcolata dall'app, che tiene conto anche della stagione
    const x = R.ds && R.ds[s.c], m = x && x[3] != null && R.mis ? R.mis[x[3]] : null; if (!x || (!m && s.s === 'unknown')) return s; s.est = x[0]; if (!m) return s; s.mis = m; s.q = x[1] / 1000; s.s = s.q >= 1 ? 'scaduto' : s.q >= .85 ? 'presto' : 'ok'; if (x[2] != null) { s.qk = s.q; s.leftK = x[2]; s.dueK = D.kmO + x[2]; if (s.qd != null && s.qd >= s.q) s.qk = Math.min(s.qk, s.qd - .001); } else { delete s.qk; delete s.dueK; s.qd = s.q; s.dueD = x[0]; s.leftD = dn(x[0]) - D.tn; } return s;
  }
  function quando(s, br) { // quanto manca, nella misura che scade prima; br = forma corta con mese e anno
    if (s.s === 'unknown') return br ? 'nessun dato' : 'mai registrato'; const k = s.qk != null && (s.qd == null || s.qk >= s.qd);
    if (s.mis && s.s === 'scaduto' && s.mis.s === 'scaduto') return 'limite raggiunto'; if (k) return s.leftK >= 0 ? 'tra ' + kmT(s.leftK) : 'superato di ' + kmT(-s.leftK); return (s.leftD >= 0 ? 'entro ' : 'scaduto ') + (br ? s.dueD.slice(5, 7) + '/' + s.dueD.slice(0, 4) : aD('il', dS(s.dueD)));
  }
  function pieni(F) { // consumo da pieno a pieno, come nell'app
    const seg = []; let prev = -1; F.forEach(f => { f.c = null; }); // contano anche i litri dei rifornimenti senza km; x = numeri che non tornano, restano fuori
    F.forEach((f, i) => { if (!f.full || !f.k) return; if (prev >= 0 && f.k > F[prev].k && !f.x) { let l = 0, e = 0; for (let j = prev + 1; j <= i; j++) { l += F[j].l || 0; e += F[j].e || 0; } const k = f.k - F[prev].k; if (l > 0 && k > 0 && k < 3000) { f.c = l / k * 100; seg.push({ d: f.d, k, l, e, c: f.c }); } } prev = i; });
    const m = {}, get = d => m[d.slice(0, 7)] = m[d.slice(0, 7)] || { ym: d.slice(0, 7), e: 0, l: 0, n: 0, pe: 0, pl: 0, sk: 0, sl: 0 }; F.forEach(f => { const q = get(f.d); q.e += f.e || 0; q.l += f.l || 0; q.n++; if (f.p && f.l) { q.pe += f.p * f.l; q.pl += f.l; } }); seg.forEach(s => { const q = get(s.d); q.sk += s.k; q.sl += s.l; });
    const sk = sum(seg, s => s.k), sl = sum(seg, s => s.l), pr = F.filter(f => f.p), pl = sum(pr, f => f.l || 0);
    return { n: F.length, tot: sum(F, f => f.e || 0), lit: sum(F, f => f.l || 0), avg: sk ? sl / sk * 100 : null, eurKm: sk ? sum(seg, s => s.e) / sk : null, best: seg.length ? Math.min(...seg.map(s => s.c)) : null, worst: seg.length ? Math.max(...seg.map(s => s.c)) : null, prezzo: pr.length && pl ? sum(pr, f => f.e || 0) / pl : null, ultimo: pr.length ? pr[pr.length - 1].p : null, seg: seg.map(s => [s.d, s.c]), m: Object.values(m).sort((a, b) => a.ym.localeCompare(b.ym)).map(q => ({ ym: q.ym, e: q.e, l: q.l, n: q.n, p: q.pl ? q.pe / q.pl : null, c: q.sk ? q.sl / q.sk * 100 : null })) };
  }
  function calc(R) {
    const D = { R, t: R.gen, tn: dn(R.gen), oc: R.oc }, C = R.car, C_ = {}; Object.keys(C).forEach(k => { C_[k] = typeof C[k] === 'string' ? clean(C[k]) : C[k]; }); D.car = C_; C_.nome = C_.nome || 'La mia Clio'; C_.modello = C_.modello || 'Renault Clio IV 0.9 TCe';
    const tg = C_.targa.toUpperCase().replace(/[^A-Z0-9]/g, ''); C_.targaT = /^[A-Z]{2}\d{3}[A-Z]{2}$/.test(tg) ? tg.slice(0, 2) + ' ' + tg.slice(2, 5) + ' ' + tg.slice(5) : C_.targa.toUpperCase();
    D.rec = R.rec.slice().sort((a, b) => a.d.localeCompare(b.d) || (a.k || 0) - (b.k || 0)); D.nascita = C_.imm || ((/^\d{4}$/.test(C_.anno) ? C_.anno : '2013') + '-06-01');
    D.eta = Math.max(0, (D.tn - dn(D.nascita)) / 365.25); D.kmA = R.rate * 365; { const p = punti(R), a = p[0], b = p[p.length - 1]; D.ritmo = p.length > 1 && b[1] > a[1] && dn(b[0]) - dn(a[0]) >= 20; } // i km all'anno sono misurati o solo ipotizzati?
    // curva dei km: dalla nascita dell'auto, senza letture all'indietro
    let P = punti(R).filter(p => p[0] >= D.nascita && p[0] <= R.gen); D.kmPt = [[D.nascita, 0]]; P.forEach(p => { const l = D.kmPt[D.kmPt.length - 1]; if (p[1] >= l[1]) { if (p[0] === l[0] && D.kmPt.length > 1) l[1] = p[1]; else D.kmPt.push(p.slice()); } }); if (D.kmPt[D.kmPt.length - 1][0] < R.gen && R.km >= D.kmPt[D.kmPt.length - 1][1]) D.kmPt.push([R.gen, R.km]);
    D.tag = D.rec.filter(r => r.c === 'tagliando').map((r, i, a) => { const p = a[i - 1], iv = R.iv.tagliando || [0, 0], x = { r, n: i + 1 }; if (p) { x.dk = r.k && p.k ? r.k - p.k : null; x.dm = mesi(p.d, r.d); x.ok = (!iv[0] || x.dk == null || x.dk <= iv[0] * 1.05) && (!iv[1] || x.dm <= iv[1] + .5); } else { const primo = C_.imm && r.d >= C_.imm && (!r.k || r.k <= (iv[0] || 15000) * 1.6) && mesi(C_.imm, r.d) <= (iv[1] || 12) * 1.8; x.dk = primo && r.k ? r.k : null; x.dm = primo ? mesi(C_.imm, r.d) : null; x.ok = null; if (x.dk != null || x.dm != null) x.ok = (!iv[0] || x.dk == null || x.dk <= iv[0] * 1.05) && (!iv[1] || x.dm == null || x.dm <= iv[1] + .5); } return x; });
    D.kmO = oggi(R, D.tn); D.mis = (R.mis || []).slice(); D.st = Object.keys(RPD.cats).map(c => stato(R, D, c)).filter(Boolean); const O = { scaduto: 0, presto: 1, ok: 2, unknown: 3 }; D.stO = D.st.slice().sort((a, b) => O[a.s] - O[b.s] || b.q - a.q); D.cnt = { ok: 0, presto: 0, scaduto: 0, unknown: 0 }; D.st.forEach(s => D.cnt[s.s]++);
    D.stTag = D.st.find(s => s.c === 'tagliando') || null; D.planTag = R.plan.find(p => p.c === 'tagliando') || null;
    // prossimi 12 mesi: programmi e scadenze stimate
    const lim = addM(R.gen, 12), costo = c => { const r = R.rec.filter(x => x.c === c && x.e > 0 && (!RESET[c] || RESET[c](x.f))).sort((a, b) => b.d.localeCompare(a.d))[0]; return r ? r.e : null; }; D.next = [];
    D.st.forEach(s => { if (s.est && s.est <= lim && !R.plan.some(p => p.c === s.c)) D.next.push({ c: s.c, t: nome(s.c), d: s.est, s: s.s, x: quando(s), e: costo(s.c), late: s.s === 'scaduto', stima: s.est !== s.dueD }); }); R.plan.filter(p => p.d <= lim).forEach(p => D.next.push({ c: p.c, t: clean(p.t) || nome(p.c), d: p.d, s: p.d < R.gen ? 'scaduto' : 'ok', x: ['in programma', p.k ? 'a ' + kmT(p.k) : '', clean(p.n)].filter(Boolean).join(' · '), e: !clean(p.t) || [nome(p.c), cat(p.c).n].includes(clean(p.t)) ? costo(p.c) : null, late: p.d < R.gen, plan: true })); D.next.sort((a, b) => a.d.localeCompare(b.d));
    const W = R.rec.filter(r => r.e > 0); D.cost = null; if (R.oc && W.length) { const y = {}, c = {}; W.forEach(r => { const k = +r.d.slice(0, 4); y[k] = (y[k] || 0) + r.e; c[r.c] = (c[r.c] || 0) + r.e; }); const ys = Object.keys(y).map(Number), a = Math.max(Math.min(...ys), +R.gen.slice(0, 4) - 40), b = Math.max(...ys), yy = []; for (let k = a; k <= b; k++) yy.push([k, y[k] || 0]); const tot = sum(W, r => r.e), P0 = punti(R).filter(p => p[1] > 0), span = P0.length ? R.km - Math.min(...P0.map(p => p[1])) : 0, giorni = Math.max(365, D.tn - dn(W.map(r => r.d).sort()[0])); D.cost = { tot, n: W.length, yy, cc: Object.entries(c).sort((p, q) => q[1] - p[1]), k100: span > 500 ? tot / span * 100 : null, anno: tot / giorni * 365, diy: sum(W.filter(r => r.w === 'Fai da te'), r => r.e), man: sum(W.filter(r => cat(r.c).g !== 'Scadenze'), r => r.e), y: y[+R.gen.slice(0, 4)] || 0, ma: W.slice().sort((p, q) => q.e - p.e)[0] }; }
    D.fs = R.fs || (R.fuel && R.fuel.length ? pieni(R.fuel) : null); D.fills = R.fuel && R.fuel.length ? R.fuel : null;
    D.war = D.rec.filter(r => r.g && r.g >= R.gen).sort((a, b) => a.g.localeCompare(b.g)); D.diy = D.rec.filter(r => r.w === 'Fai da te').length; return D;
  }
  const min1 = s => { s = String(s || ''); return s.charAt(0).toLowerCase() + s.slice(1); };
  function tit(r) { // titolo di un intervento
    const f = r.f || {}, c = r.c, op = f.op && f.op !== 'Altro' ? String(f.op) : '', asse = f.asse ? (f.asse === 'Tutti' ? 'tutti' : 'asse ' + min1(f.asse)) : ''; let n = cat(c).n;
    if (c === 'altro') n = clean(f.titolo) || n; else if (c === 'olio') n = +String(f.litri || 0).replace(',', '.') > 0 ? 'Controllo e rabbocco olio' : 'Controllo olio'; else if (c === 'ammortizzatori') n = [op || 'Sospensioni', asse].filter(Boolean).join(' · '); else if (c === 'carrozzeria') n = /^(Lavaggio|Lucidatura)/.test(op) ? op : 'Carrozzeria' + (op ? ' · ' + min1(op) : ''); else if (c === 'cambio') n = op || n; else n = [n, asse, op && c !== 'tagliando' ? min1(op) : ''].filter(Boolean).join(' · '); return clean(n);
  }
  const un = (v, u) => { v = clean(v).replace(/^(\d+)\.(\d+)$/, '$1,$2'); return /[a-z%°]$/i.test(v) ? v : v + ' ' + u; };
  const DET = { marca: v => v, modello: v => v, codice: v => 'cod. ' + v, tipo: v => v, qta: v => /\D/.test(v) ? v : v + ' pezzi', gap: v => 'elettrodi ' + un(v, 'mm'), livello: v => 'livello ' + v.charAt(0).toLowerCase() + v.slice(1), motore_freddo: () => 'a motore freddo', litri: v => un(v, 'L'), protezione: v => 'protezione ' + v, tendicinghia: () => 'tendicinghia nuovo', sintomi: v => 'sintomi: ' + v, f_aria: (v, f) => 'filtro aria' + (f.f_aria_m ? ' ' + f.f_aria_m : ''), f_abit: (v, f) => 'filtro abitacolo' + (f.f_abit_m ? ' ' + f.f_abit_m : ''), carboni: () => 'a carboni attivi', ah: v => un(v, 'Ah'), cca: v => 'spunto ' + un(v, 'A'), tensione: v => un(v, 'V'), pos: v => v, sensore: () => 'sensore usura nuovo', residuo: v => 'vecchie a ' + un(v, 'mm'), rodaggio: () => 'rodaggio fatto', diam: v => 'diametro ' + un(v, 'mm'), spess: v => 'spessore ' + un(v, 'mm'), con_past: () => 'con pastiglie nuove', freno_mano: () => 'freno a mano registrato', spurgo: () => 'spurgo completo', disco: () => 'disco', spingidisco: () => 'spingidisco', reggispinta: () => 'cuscinetto reggispinta', volano: (v, f) => 'volano' + (f.volano_m ? ' ' + f.volano_m : ''), motivo: v => 'motivo: ' + v, lato: v => v === '-' ? '' : 'lato ' + v.toLowerCase(), olio: v => 'olio ' + v, stagione: v => v.toLowerCase(), misura: v => v, dot: v => 'DOT ' + v.replace(/^DOT\s*/i, ''), p_ant: v => 'anteriori ' + un(v, 'bar'), p_post: v => 'posteriori ' + un(v, 'bar'), battistrada: v => 'battistrada ' + un(v, 'mm'), liquido: () => 'liquido lavavetri', gas: v => v === 'non so' ? '' : 'gas ' + v, grammi: v => un(v, 'g'), dove_auto: v => v, esito: v => 'esito ' + v.toLowerCase(), centro: v => v, osservazioni: v => 'osservazioni: ' + v, mese: v => 'scadenza ' + v, metodo: v => 'pagato con ' + v, compagnia: v => v, polizza: v => 'polizza ' + v, classe: v => 'classe ' + v, garanzie: v => 'garanzie: ' + v, olio_marca: v => 'olio ' + v, olio_grad: v => v, olio_spec: v => v === 'non indicata' ? '' : v, f_olio: v => 'filtro olio ' + v, guarnizione: () => 'guarnizione tappo nuova', spia: () => 'spia service azzerata', controlli: v => 'controlli: ' + v };
  function olio(f) { return clean([f.olio_marca, f.olio_grad, f.olio_spec && f.olio_spec !== 'non indicata' ? f.olio_spec : ''].filter(Boolean).join(' ')); }
  function det(r) { // dettagli di un intervento in una frase
    const f = r.f || {}, o = [], skip = new Set(['op', 'asse', 'titolo', 'f_aria_m', 'f_abit_m', 'tend_m', 'volano_m']); if (r.c === 'tagliando') { const q = olio(f); if (q) o.push('olio ' + q + (f.litri ? ', ' + un(f.litri, 'L') : '')); ['olio_marca', 'olio_grad', 'olio_spec', 'litri'].forEach(k => skip.add(k)); }
    if (f.op === 'Controllo livello') o.push('controllo livello'); cat(r.c).f.forEach(([k]) => { const v = f[k]; if (skip.has(k) || v == null || v === '' || v === false) return; let t = DET[k] ? DET[k](v === true ? '' : clean(v), f) : clean(v); if (k === 'tendicinghia' && f.tend_m) t += ' ' + f.tend_m; if (t) o.push(clean(t)); });
    ['f_aria', 'f_abit'].forEach(k => { if (!f[k] && f[k + '_m']) o.push(clean((k === 'f_aria' ? 'filtro aria ' : 'filtro abitacolo ') + f[k + '_m'])); }); (r.x || []).forEach(([k, v]) => o.push(clean(k + ': ' + v))); const s = o.join(' · '); return s.charAt(0).toUpperCase() + s.slice(1);
  }
  const chi = r => { const s = clean(r.s), w = clean(r.w); return r.w === 'Fai da te' ? 'Fai da te' : s || w; };

  return { PW, PH, MX, CW, TOP, BOT, K, MES, MS, Foglio, collect, calc, clean, tw, ell, fit, wrap, rr, circ, poly, nI, nD, kmT, eur, eur0, dn, di, addM, aD, dS, dL, dM, dMM, mesi, plur, cl, sum, nome, cat, tit, det, chi, olio, un, quando, punti, pieni, fm, MT, misT, misL };
})();
if (typeof module !== 'undefined') module.exports = RPT;
