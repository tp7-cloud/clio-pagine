/* ==========================================================
   CLIO GARAGE – i dati della Clio dentro un QR
   RAC.pack(R)   → testo cortissimo da mettere in fondo all'indirizzo (#…)
   RAC.unpack(t) → gli stessi dati, pronti per RPT.calc
   I numeri si scrivono con un codificatore aritmetico adattivo, i testi con
   un modello che impara le parole tipiche dell'officina. Solo numeri interi:
   ogni telefono ottiene lo stesso risultato. FORMATO CONGELATO: i QR stampati
   devono restare leggibili, quindi la versione 1 non va mai modificata; per
   cambiare qualcosa se ne aggiunge un'altra.
   ========================================================== */
'use strict';
const RAC = (() => {
  const A41 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ-./:$';
  // parole e frasi tipiche: insegnano al modello l'italiano dell'officina (non cambiare: fa parte del formato 1)
  const SCUOLA = 'Tagliando completo con olio e filtri. Sostituito filtro olio, filtro aria e filtro abitacolo. Cambio olio motore e filtro. Controllati freni, luci, livelli, gomme. freni, luci, livelli, gomme… Elf Evolution 900 SXR 5W-30 Elf Evolution Full-Tech Motul 8100 Eco-clean Castrol Edge Castrol Magnatec Total Quartz Selenia Shell Helix Ultra Mobil 1 5W-40 RN0700 RN0710 RN17 FRAM CH11442ECO Purflux LS924 Mann-Filter W 7032 CUK 24 003 Bosch Mahle Knecht UFI Brembo ATE TRW Ferodo Textar Valeo LuK Sachs Monroe KYB Bilstein Gates K026PK1205 Dayco SKF INA NGK 91121 Denso Champion Varta Blue Dynamic Exide Premium Fiamm Bosch S4 S5 EFB AGM Philips Osram H7 H4 W5W P21W PY21W Michelin CrossClimate Pirelli Cinturato Continental Goodyear Vector 4Seasons Bridgestone Hankook Dunlop Nokian Kleber Toyo Yokohama Firestone 185/65 R15 88T 195/55 R16 87H 205/45 R17 DOT 4+ Glaceol RX tipo D TRJ 75W-80 antigelo -25 °C liquido refrigerante. Autofficina Officina meccanica di Mario Rossi & C. S.r.l. Renault concessionaria Gommista Elettrauto Carrozzeria Centro revisioni Via Roma Terni Perugia Milano Torino Napoli Bari Bologna Firenze Palermo Catania Verona Genova. Fatto in garage, da solo, coppia controllata con la chiave dinamometrica. Consigliato di controllare i dischi e le pastiglie al prossimo tagliando. Prima si sentiva un rumore a freddo, un fruscio in autostrada, una vibrazione in frenata. Il meccanico ha detto che la macchina è in buone condizioni. Pezzo in garanzia per due anni. Sostituiti anche i cuscinetti e i silent block. La batteria vecchia non partiva più con il freddo. Compresa equilibratura e convergenza. Gomme invernali montate, estive in deposito. Da rifare tra 10000 km. Perdita di olio dal motore, spia accesa sul cruscotto. Revisione regolare, nessuna osservazione. Pagato online con pagoPA, tabaccheria, banca. Assicurazione Unipol Generali Allianz Axa Prima Conte.it Verti Genertel ConTe classe 1 furto e incendio, cristalli, assistenza stradale. Bollo gennaio aprile agosto dicembre. Rifornimento Eni Q8 Easy IP Tamoil Esso Conad Self Agip Shell Repsol Total Erg Api Superstrada Autostrada. Viaggio al mare in montagna senza problemi, consumo basso: 5,2 litri per 100 km di media. Lavaggio interno ed esterno, cera. La mia Clio Renault Clio IV 0.9 TCe 90 CV Bianco 2013 Controllo dischi anteriori, posteriori, sinistro, destro. ';
  const TAB = { // categorie e campi del formato 1: [chiave, tipo, scelte]; ordine congelato
    c: ['tagliando', 'olio', 'refrigerante', 'cinghia', 'catena', 'candele', 'filtri', 'batteria', 'lampadine', 'pastiglie', 'dischi', 'ganasce', 'liquido_freni', 'frizione', 'cambio', 'pneumatici', 'ammortizzatori', 'tergicristalli', 'clima', 'carrozzeria', 'revisione', 'bollo', 'assicurazione', 'altro'],
    i: [[15000, 12], [2000, 1], [120000, 48], [120000, 72], [0, 0], [60000, 72], [30000, 24], [0, 60], [0, 0], [40000, 0], [80000, 0], [80000, 0], [0, 24], [0, 0], [0, 0], [40000, 60], [80000, 0], [0, 12], [0, 24], [0, 0], [0, 24], [0, 12], [0, 12], [0, 0]],
    f: [
      [['olio_marca'], ['olio_grad', 1, ['5W-40', '5W-30', '0W-30', '0W-20', 'altro']], ['olio_spec', 1, ['RN0700', 'RN0710', 'RN17', 'non indicata']], ['litri'], ['f_olio'], ['f_aria', 2], ['f_aria_m'], ['f_abit', 2], ['f_abit_m'], ['guarnizione', 2], ['spia', 2], ['controlli']],
      [['livello', 1, ['Al MAX', 'A metà', 'Al MIN', 'Sotto il MIN']], ['litri'], ['olio_marca'], ['olio_grad'], ['motore_freddo', 2]],
      [['op', 1, ['Controllo livello', 'Rabbocco', 'Sostituzione completa']], ['litri'], ['tipo'], ['marca'], ['protezione']],
      [['marca'], ['codice'], ['tendicinghia', 2], ['tend_m']],
      [['op', 1, ['Controllo rumorosità', 'Sostituzione kit catena', 'Altro']], ['marca'], ['codice'], ['sintomi']],
      [['marca'], ['codice'], ['qta'], ['gap']],
      [['f_aria', 2], ['f_aria_m'], ['f_abit', 2], ['f_abit_m'], ['carboni', 2]],
      [['marca'], ['modello'], ['tipo', 1, ['Standard', 'EFB (Start&Stop)', 'AGM']], ['ah'], ['cca'], ['tensione']],
      [['pos', 1, ['Anabbagliante SX', 'Anabbagliante DX', 'Abbagliante', 'Posizione', 'Freccia', 'Stop', 'Retromarcia', 'Retronebbia', 'Targa', 'Interna', 'Altro']], ['tipo'], ['marca']],
      [['asse', 1, ['Anteriore', 'Posteriore']], ['marca'], ['modello'], ['codice'], ['sensore', 2], ['residuo'], ['rodaggio', 2]],
      [['asse', 1, ['Anteriore', 'Posteriore']], ['marca'], ['codice'], ['diam'], ['spess'], ['con_past', 2]],
      [['op', 1, ['Sostituzione ganasce', 'Sostituzione tamburi', 'Ganasce + tamburi', 'Registrazione / pulizia', 'Cilindretto']], ['marca'], ['codice'], ['freno_mano', 2]],
      [['tipo', 1, ['DOT 4+', 'DOT 4', 'DOT 4 LV', 'DOT 5.1']], ['marca'], ['litri'], ['spurgo', 2]],
      [['marca'], ['codice'], ['disco', 2], ['spingidisco', 2], ['reggispinta', 2], ['volano', 2], ['volano_m'], ['motivo']],
      [['op', 1, ['Olio cambio', 'Cuffia semiasse', 'Semiasse', 'Giunto omocinetico', 'Supporto motore/cambio', 'Cavi/leveraggi cambio', 'Cuscinetto ruota', 'Altro']], ['lato', 1, ['-', 'Sinistro', 'Destro', 'Entrambi']], ['olio'], ['litri'], ['marca'], ['codice']],
      [['op', 1, ['Montaggio gomme nuove', 'Cambio stagionale', 'Inversione', 'Equilibratura', 'Convergenza', 'Riparazione', 'Controllo pressione']], ['stagione', 1, ['Estive', 'Invernali', '4 stagioni']], ['pos', 1, ['Tutte e 4', 'Anteriori', 'Posteriori', 'Singola']], ['marca'], ['modello'], ['misura'], ['dot'], ['p_ant'], ['p_post'], ['battistrada']],
      [['asse', 1, ['Anteriore', 'Posteriore', 'Tutti']], ['op', 1, ['Ammortizzatori', 'Molle', 'Testine sterzo', 'Bracci / silentblock', 'Biellette barra', 'Cuscinetti duomi']], ['marca'], ['codice']],
      [['marca'], ['misura'], ['liquido', 2]],
      [['op', 1, ['Ricarica gas', 'Igienizzazione', 'Controllo perdite', 'Compressore', 'Altro']], ['gas', 1, ['R134a', 'R1234yf', 'non so']], ['grammi']],
      [['op', 1, ['Lavaggio', 'Lucidatura / cera', 'Riparazione', 'Verniciatura', 'Vetro / parabrezza', 'Altro']], ['dove_auto']],
      [['esito', 1, ['Regolare', 'Ripetere', 'Sospesa']], ['centro'], ['osservazioni']],
      [['mese'], ['metodo']],
      [['compagnia'], ['polizza'], ['classe'], ['garanzie']],
      [['titolo'], ['marca'], ['codice']]],
    w: ['Officina', 'Fai da te', 'Concessionaria Renault', 'Gommista', 'Elettrauto', 'Carrozzeria'], g: ['Nota', 'Rumore strano', 'Spia accesa', 'Consumi', 'Idea / da fare', 'Viaggio', 'Spesa']
  };
  // che cosa può restare fuori quando i dati sono troppi
  const FUORI = ['i rifornimenti sono riassunti mese per mese', 'le note del diario non ci sono', 'le note degli interventi più vecchi sono accorciate', 'gli interventi più vecchi non hanno i dettagli', 'gli interventi più vecchi non ci sono', 'mancano i mesi più vecchi dei rifornimenti'];

  /* ---------------- codificatore aritmetico ---------------- */
  const SQ = (() => { const t = [1, 2, 3, 6, 10, 16, 27, 45, 73, 120, 194, 310, 488, 747, 1101, 1546, 2047, 2549, 2994, 3348, 3607, 3785, 3901, 3975, 4024, 4050, 4068, 4079, 4085, 4089, 4092, 4093, 4094], a = new Int16Array(4096); for (let i = 0; i < 4096; i++) { const d = i - 2048, w = d & 127, k = (d >> 7) + 16; a[i] = d >= 2047 ? 4095 : d <= -2047 ? 1 : (t[k] * (128 - w) + t[Math.min(32, k + 1)] * w + 64) >> 7; } return a; })();
  const sq = d => SQ[d > 2047 ? 4095 : d < -2047 ? 1 : d + 2048], ST = (() => { const a = new Int16Array(4096); let p = 0; for (let x = -2047; x <= 2047; x++) { const v = sq(x); for (let i = p; i <= v; i++) a[i] = x; if (v + 1 > p) p = v + 1; } for (let i = p; i < 4096; i++) a[i] = 2047; return a; })();
  const RT = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30].map(n => Math.floor(65536 / (n + 1.6))); // velocità di apprendimento
  class Cod {
    constructor(src) { this.dec = !!src; this.x1 = 0; this.x2 = 4294967295; this.out = []; this.m = new Map(); if (src) { this.src = src; this.p = 0; this.x = 0; for (let i = 0; i < 4; i++) this.x = this.x * 256 + this.rd(); } this.T = null; this.mtf = {}; }
    rd() { return this.p < this.src.length ? this.src[this.p++] : (this.p++, 0); }
    raw(b, p) { // b bit, p probabilità di 1 su 65536
      const xm = this.x1 + Math.floor((this.x2 - this.x1) / 65536) * p + Math.floor(((this.x2 - this.x1) % 65536) * p / 65536); if (this.dec) b = this.x <= xm ? 1 : 0; if (b) this.x2 = xm; else this.x1 = xm + 1;
      while (Math.floor(this.x1 / 16777216) === Math.floor(this.x2 / 16777216)) { if (!this.dec) this.out.push(Math.floor(this.x2 / 16777216)); this.x1 = (this.x1 % 16777216) * 256; this.x2 = (this.x2 % 16777216) * 256 + 255; if (this.dec) this.x = (this.x % 16777216) * 256 + this.rd(); } return b;
    }
    end() { for (let n = 1; n <= 4; n++) { const u = Math.pow(2, 32 - 8 * n), v = Math.ceil(this.x1 / u) * u; if (v <= this.x2) { for (let i = 0; i < n; i++) this.out.push(Math.floor(v / Math.pow(2, 24 - 8 * i)) % 256); break; } } while (this.out.length && this.out[this.out.length - 1] === 0) this.out.pop(); return Uint8Array.from(this.out); }
    bit(k, b) { let s = this.m.get(k); if (!s) { s = [32768, 0]; this.m.set(k, s); } b = this.raw(b ? 1 : 0, Math.max(64, Math.min(65472, s[0]))); s[0] += Math.floor(((b ? 65535 : 0) - s[0]) * RT[s[1]] / 65536); if (s[1] < 24) s[1]++; return b; }
    sym(k, v, n) { let c = 1; for (let i = n - 1; i >= 0; i--) c = c * 2 + this.bit(k + '|' + c, (v >> i) & 1); return c - (1 << n); } // simbolo a n bit
    num(k, v) { // intero ≥ 0: prima quante cifre binarie, poi le cifre
      let n = 0; if (!this.dec) { v = v + 1; while (Math.pow(2, n + 1) <= v) n++; } let i = 0; while (this.bit(k + 'u' + i, i < n)) { i++; if (i > 44) throw new Error('numero'); } n = i; let r = 1; for (let j = n - 1; j >= 0; j--) { const b = this.dec ? 0 : Math.floor(v / Math.pow(2, j)) % 2, d = n - 1 - j; r = r * 2 + this.bit(k + 'b' + n + (d < 3 ? '.' + r : ':' + d), b); } return r - 1;
    }
    snum(k, v) { const a = this.num(k, Math.abs(v || 0)); return a && this.bit(k + 's', v < 0) ? -a : a; }
    tondo(k, v, pr) { // numero spesso tondo: zeri finali a parte, poi scarto dalla previsione
      let z = 0; if (!this.dec) while (z < 3 && v % Math.pow(10, z + 1) === 0) z++; z = this.sym(k + 'z', z, 2); const u = Math.pow(10, z); if (pr == null) return this.num(k + 'q' + z, v / u) * u; const e = Math.round(pr / u); return (e + this.snum(k + 'r' + z, v / u - e)) * u;
    }
    testo(k, s) { if (!this.T) this.T = new Testi(this); return this.T.go(k, s); }
    voce(k, s) { // testo che si ripete spesso: prima si guarda fra gli ultimi usati
      const L = this.mtf[k] = this.mtf[k] || []; let i = this.dec ? 0 : L.indexOf(s) + 1; i = this.num(k + 'i', i); if (i > L.length) throw new Error('voce'); if (i) { s = L[i - 1]; L.splice(i - 1, 1); } else s = this.testo(k, s); L.unshift(s); return s;
    }
  }

  /* ---------------- modello dei testi ---------------- */
  const CHS = (() => { const x = 'ıŒœ–—‘’‚“”„•…‹›€™↑↓−', m = new Map(), r = []; for (let c = 1; c < 256; c++) { let h = null; if (c === 1) h = '\n'; else if (c >= 32 && c < 127) h = String.fromCharCode(c); else if (c >= 161) h = String.fromCharCode(c); else if (c >= 128 && c - 128 < x.length) h = x[c - 128]; if (h) { m.set(h, c); r[c] = h; } } return { m, r }; })();
  const NI = 7, HB = 18;
  class Testi { // previsione di ogni bit mescolando contesti di 1-5 lettere, parola in corso e tipo di campo
    constructor(cod) { this.c = cod; this.t = new Uint16Array(NI << HB).fill(32768); this.n = new Uint8Array(NI << HB); this.w = new Int32Array(NI * 8).fill(20000); this.h = [0, 0, 0, 0, 0]; this.wd = 0; this.ix = new Int32Array(NI); this.st = new Int32Array(NI); this.f = 0; this.scuola = true; for (const g of SCUOLA) this.byte(CHS.m.get(g)); this.scuola = false; }
    byte(v) {
      const h = this.h, H = [h[0] + 1, h[0] * 257 + h[1] + 7001, (h[0] * 257 + h[1]) * 257 + h[2] + 90001, ((h[0] * 257 + h[1]) * 257 + h[2]) * 31 + h[3] * 7 + 500009, (((h[0] * 257 + h[1]) * 31 + h[2]) * 257 + h[3]) * 29 + h[4] * 11 + 3000017, this.wd * 3 + 77003, this.f * 65537 + 12007]; let c0 = 1;
      for (let i = 7; i >= 0; i--) {
        let ord = 0, dot = 0; for (let j = 0; j < NI; j++) { const x = (Math.imul((H[j] % 4294967296) | 0, 0x2F0B4C47) ^ Math.imul(c0 + j * 263, 0x5BD1E995)) >>> 0, q = (j << HB) + ((x ^ (x >>> 15)) & ((1 << HB) - 1)); this.ix[j] = q; const n = this.n[q]; if (n && j < 5) ord = j + 1; this.st[j] = n ? Math.trunc(ST[this.t[q] >> 4] * (n > 3 ? 4 : n + 1) / 4) : 0; }
        const W = ord * NI; for (let j = 0; j < NI; j++) dot += this.w[W + j] * this.st[j]; const p = sq(Math.trunc(dot / 65536)), P = Math.max(1, Math.min(4094, p)); let b = (v >> i) & 1; if (!this.scuola) b = this.c.raw(b, P * 16 + 8);
        const err = ((b << 12) - p) * 10; for (let j = 0; j < NI; j++) { const q = this.ix[j], n = this.n[q]; this.w[W + j] += Math.trunc((this.st[j] * err + 32768) / 65536); this.t[q] += Math.floor(((b ? 65535 : 0) - this.t[q]) * RT[n > 20 ? 20 : n] / 65536); if (n < 20) this.n[q] = n + 1; } c0 = c0 * 2 + b;
      }
      v = c0 & 255; h[4] = h[3]; h[3] = h[2]; h[2] = h[1]; h[1] = h[0]; h[0] = v; this.wd = v > 64 ? (this.wd * 773 + (v < 128 ? v | 32 : v)) % 16777213 : 0; return v;
    }
    go(k, s) { this.f = 1; for (const c of k) this.f = (this.f * 131 + c.charCodeAt(0)) % 65521; this.h = [10, 0, 0, 0, 0]; this.wd = 0; if (!this.c.dec) { for (const g of s) { const v = CHS.m.get(g); if (v) this.byte(v); } this.byte(0); return s; } let o = ''; for (;;) { const v = this.byte(0); if (!v) return o; o += CHS.r[v] || ''; if (o.length > 6000) throw new Error('testo'); } }
  }

  /* ---------------- i dati, letti e scritti dalla stessa funzione ---------------- */
  const { dn, di, addM } = RPT, B0 = dn('2000-01-01'), tetto = n => { if (n > 20000) throw new Error('danneggiato'); return n; };
  function io(c, R, ver) { // c: codificatore; R: dati da scrivere, oppure {} se si legge; ver: versione del formato
    const D = c.dec, tx = (k, s) => { const y = c.bit(k + '?', D ? 0 : s ? 1 : 0); return y ? c.testo(k, s) : ''; }, vo = (k, s) => { const y = c.bit(k + '?', D ? 0 : s ? 1 : 0); return y ? c.voce(k, s) : ''; }, sel = (k, v, L, nb) => { let i = D ? 0 : v ? L.indexOf(v) + 1 : 0; if (!D && v && !i) i = L.length + 1; i = c.sym(k, i, nb); return i === 0 ? '' : i <= L.length ? L[i - 1] : c.testo(k + 'e', v); };
    const O = { v: 1, src: 'qr', car: {}, kp: [], iv: {}, rec: [], plan: [], note: [], wear: null, fuel: [], cut: [] }; O.gen = di(B0 + c.num('gen', D ? 0 : dn(R.gen) - B0)); const g0 = dn(O.gen); O.oc = !!c.bit('oc', R.oc); O.oi = !!c.bit('oi', R.oi); O.km = c.num('km', R.km); O.rate = c.num('rate', D ? 0 : Math.round(R.rate * 1000)) / 1000; FUORI.forEach((t, i) => { if (c.bit('cut' + i, !D && R.cut && R.cut.includes(t))) O.cut.push(t); });
    const C = R.car || {}, q = O.car; q.nome = c.bit('n0', C.nome === 'La mia Clio') ? 'La mia Clio' : tx('nome', C.nome); q.modello = c.bit('m0', C.modello === 'Renault Clio IV 0.9 TCe 90 CV') ? 'Renault Clio IV 0.9 TCe 90 CV' : tx('modello', C.modello); q.anno = c.bit('a0', C.anno === '2013') ? '2013' : tx('anno', C.anno); q.colore = c.bit('c0', C.colore === 'Bianco') ? 'Bianco' : tx('colore', C.colore); q.targa = tx('targa', C.targa); q.telaio = tx('telaio', C.telaio); q.imm = c.bit('imm?', !!C.imm) ? di(B0 + c.snum('imm', D ? 0 : dn(C.imm) - B0)) : ''; q.gomme = tx('gomme', C.gomme); q.olio = tx('olio', C.olio); q.tank = c.num('tank', D ? 0 : Math.round((C.tank || 0) * 2)) / 2;
    TAB.c.forEach((k, i) => { const d = TAB.i[i], v = D ? null : (R.iv[k] || [0, 0]), same = c.bit('iv0', !D && v[0] === d[0] && v[1] === d[1]); const w = same ? d : [c.tondo('ivk', D ? 0 : v[0]), c.num('ivm', D ? 0 : v[1])]; if (w[0] || w[1]) O.iv[k] = w.slice(); });
    // interventi, dal più recente
    const L = D ? [] : R.rec.slice().sort((a, b) => b.d.localeCompare(a.d) || (b.k || 0) - (a.k || 0)), n = tetto(c.num('nr', L.length)), last = {}; let pd = g0, pk = O.km;
    for (let i = 0; i < n; i++) {
      const r = L[i] || { f: {} }, o = { f: {} }, dd = i ? c.num('dd', D ? 0 : pd - dn(r.d)) : c.snum('d0', D ? 0 : pd - dn(r.d)); const day = pd - dd; o.d = di(day); const ci = c.sym('cat', D ? 0 : Math.max(0, TAB.c.indexOf(r.c)), 5); o.c = TAB.c[ci] || 'altro'; const T = TAB.f[ci] || [], P = last[ci];
      o.k = c.bit('k?', r.k != null) ? Math.max(0, c.tondo('k', r.k, Math.max(0, pk - O.rate * Math.max(0, dd)))) : null; if (o.k != null) pk = o.k; pd = day; o.e = O.oc && c.bit('e?' + ci, r.e != null) ? c.tondo('e' + (ci === 0 ? 't' : ''), D ? 0 : Math.round(r.e * 100)) / 100 : null;
      o.w = sel('w' + ci, r.w, TAB.w, 3); o.s = vo('s', r.s); if (c.bit('g?', !!r.g)) { let m = 0; if (!D) { m = (+r.g.slice(0, 4) - +r.d.slice(0, 4)) * 12 + +r.g.slice(5, 7) - +r.d.slice(5, 7); if (m < 0 || addM(r.d, m) !== r.g) m = -1; } const ex = c.bit('gx', m >= 0); o.g = ex ? addM(o.d, c.num('gm', m)) : di(day + c.snum('gd', D ? 0 : dn(r.g) - dn(r.d))); } else o.g = '';
      const det = c.bit('det', D ? 0 : !r.z); if (det) { T.forEach(([k, t, S]) => { const id = ci + '.' + k, v = r.f[k]; let w; if (t === 2) w = c.bit(id + (P ? (P[k] ? '+' : '-') : ''), v === true) ? true : ''; else if (t === 1) w = sel(id, typeof v === 'string' ? v : '', S, S.length > 6 ? 4 : 3); else { const old = P && P[k]; if (old && c.bit(id + '=', v === old)) w = old; else w = tx('f_' + k, typeof v === 'string' ? v : ''); } if (w) o.f[k] = w; }); last[ci] = o.f; } o.n = tx('n', r.n); O.rec.push(o);
    }
    // altre letture del contachilometri
    const K = D ? [] : R.kp.slice().sort((a, b) => b[0].localeCompare(a[0])), nk = tetto(c.num('nk', K.length)); pd = g0; pk = O.km; for (let i = 0; i < nk; i++) { const p = K[i] || [0, 0], d = c.snum('kd', D ? 0 : pd - dn(p[0])); pd -= d; const k = Math.max(0, c.tondo('kk', p[1], Math.max(0, pk - O.rate * d))); O.kp.push([di(pd), k]); pk = k; } O.kp.reverse();
    // programmi
    const np = tetto(c.num('np', D ? 0 : R.plan.length)); for (let i = 0; i < np; i++) { const p = D ? {} : R.plan[i], o = {}, ci = c.sym('pc', D ? 0 : Math.max(0, TAB.c.indexOf(p.c)), 5); o.c = TAB.c[ci] || 'altro'; o.t = c.bit('pt', p.t === RPT.cat(o.c).n) ? RPT.cat(o.c).n : tx('n', p.t); o.d = di(g0 + c.snum('pd', D ? 0 : dn(p.d) - g0)); o.k = c.bit('pk', p.k != null) ? c.tondo('pq', p.k, O.km) : null; o.n = tx('n', p.n); O.plan.push(o); }
    // rifornimenti: uno per uno, oppure mese per mese
    const F = D ? [] : (R.fuel || []).slice().reverse(), nf = tetto(c.num('nf', F.length)); pd = g0; pk = O.km; let pp = 1750; for (let i = 0; i < nf; i++) { const f = F[i] || {}, o = {}, d = c.snum('fd', D ? 0 : pd - dn(f.d)); pd -= d; o.d = di(pd); o.k = c.bit('fk?', f.k != null) ? Math.max(0, pk - c.snum('fk', D ? 0 : pk - Math.round(f.k))) : null; if (o.k != null) pk = o.k; o.l = c.bit('fl?', f.l != null) ? c.num('fl', D ? 0 : Math.round(f.l * 100)) / 100 : null; o.p = null; o.e = null; if (O.oc) { o.p = c.bit('fp?', f.p != null) ? (pp - c.snum('fp', D ? 0 : pp - Math.round(f.p * 1000))) / 1000 : null; if (o.p != null) pp = Math.round(o.p * 1000); const at = o.l != null && o.p != null ? Math.round(o.l * o.p * 100) : null, ce = D || f.e == null ? 0 : Math.round(f.e * 100); if (c.bit('fe?', f.e != null)) o.e = (at != null ? Math.max(0, at + c.snum('fd', ce - at)) : c.num('fe', ce)) / 100; } o.full = !!c.bit('ff', f.full); o.st = vo('st', f.st); O.fuel.push(o); } O.fuel.reverse();
    const hs = c.bit('fs', !D && !!R.fs); if (hs) { const s = R.fs || { m: [] }, o = { seg: [] }, z = (k, v, m) => c.bit(k + '?', v != null) ? c.num(k, D ? 0 : Math.round(v * m)) / m : null; o.n = c.num('sn', s.n); o.tot = O.oc ? c.num('st', D ? 0 : Math.round(s.tot * 100)) / 100 : 0; o.lit = c.num('sl', D ? 0 : Math.round(s.lit * 10)) / 10; o.avg = z('sa', s.avg, 100); o.eurKm = O.oc ? z('sk', s.eurKm, 1e5) : null; o.best = z('sb', s.best, 10); o.worst = z('sw', s.worst, 10); o.prezzo = O.oc ? z('sp', s.prezzo, 1000) : null; o.ultimo = O.oc ? z('su', s.ultimo, 1000) : null; const M = D ? [] : s.m.slice().reverse(), nm = tetto(c.num('mn', M.length)); o.m = []; let ym = (+O.gen.slice(0, 4)) * 12 + +O.gen.slice(5, 7) - 1, pc = 60; pp = 175; for (let i = 0; i < nm; i++) { const m = M[i] || {}, t = {}; ym -= c.num('md', D ? 0 : ym - ((+m.ym.slice(0, 4)) * 12 + +m.ym.slice(5, 7) - 1)); t.ym = Math.floor(ym / 12) + '-' + String(ym % 12 + 1).padStart(2, '0'); t.n = c.num('mq', m.n); t.l = c.num('ml', D ? 0 : Math.round(m.l)); t.e = O.oc ? c.num('me', D ? 0 : Math.round(m.e)) : 0; t.c = c.bit('mc?', m.c != null) ? (pc - c.snum('mc', D ? 0 : pc - Math.round(m.c * 10))) / 10 : null; if (t.c != null) pc = Math.round(t.c * 10); t.p = O.oc && c.bit('mp?', m.p != null) ? (pp - c.snum('mp', D ? 0 : pp - Math.round(m.p * 100))) / 100 : null; if (t.p != null) pp = Math.round(t.p * 100); o.m.push(t); } o.m.reverse(); O.fs = o; O.fuel = []; }
    // usura: un valore all'anno per curva
    if (c.bit('wr', !D && !!R.wear)) { const w = R.wear || {}, o = {}; o.da = di(B0 + c.snum('imm', D ? 0 : dn(w.da) - B0)); const m = c.num('wn', D ? 0 : w.real.length); if (m > 90) throw new Error('usura'); ['real', 'ideal', 'none'].forEach(k => { let v = 100; o[k] = []; for (let i = 0; i < m; i++) { v = Math.max(0, v - c.num('w' + k, D ? 0 : Math.max(0, v - Math.round(w[k][i])))); o[k].push(v); } }); ['now', 'idN', 'noN', 'eq'].forEach(k => { o[k] = c.num('w_' + k, D ? 0 : Math.max(0, Math.round((w[k] || 0) * 10))) / 10; }); O.wear = o; }
    // diario
    const N = D ? [] : R.note, nn = tetto(c.num('nn', N.length)); pd = g0; for (let i = 0; i < nn; i++) { const x = N[i] || {}, o = {}, d = c.snum('nd', D ? 0 : pd - dn(x.d)); pd -= d; o.d = di(pd); o.g = sel('ng', x.g, TAB.g, 4); o.t = tx('n', x.t); o.x = tx('n', x.x); O.note.push(o); }
    if (ver > 1) { // formato 2
      const X = D ? [] : R.fuel.map((f, i) => f.x ? i : -1).filter(i => i >= 0), nx = tetto(c.num('nx', X.length)); let u = 0; for (let i = 0; i < nx; i++) { u += c.num('xi', D ? 0 : X[i] - u); if (O.fuel[u]) O.fuel[u].x = 1; } // rifornimenti con numeri che non tornano, fuori dalle medie
      const kn = c.num('kn', D ? 0 : Math.max(0, (R.kmN || R.km) - O.km)); if (kn) O.kmN = O.km + kn; const Z = Object.keys(RPT.MT), M = D ? [] : (R.mis || []), nm = c.num('mz', M.length), stt = ['ok', 'presto', 'scaduto']; if (nm > 40) throw new Error('misure'); if (nm) O.mis = []; pd = g0; // ultime misure sui pezzi
      for (let i = 0; i < nm; i++) { const m = M[i] || {}, o = {}, ki = c.sym('mt', D ? 0 : Z.indexOf(m.k), 5); o.k = Z[ki]; const d = c.snum('mdd', D ? 0 : pd - dn(m.d)); pd -= d; o.d = di(pd); const cz = (q, v) => c.bit(q + '?', v != null) ? c.snum(q, D ? 0 : Math.round(v * 100)) / 100 : null; o.a = cz('ma', m.a); o.b = cz('mb', m.b); const b0 = Math.round((o.a != null ? o.a : o.b || 0) * 100); o.v = (b0 + c.snum('mv' + ki, D ? 0 : Math.round(m.v * 100) - b0)) / 100; if (c.bit('mk?', m.km != null)) o.km = Math.max(0, c.tondo('mkm', D ? 0 : Math.round(m.km), O.km)); o.s = stt[c.sym('ms', D ? 0 : Math.max(0, stt.indexOf(m.s)), 2)] || 'ok'; if (c.bit('me?', !!m.e)) o.e = di(g0 + c.num('me', D ? 0 : Math.max(0, dn(m.e) - g0))); O.mis.push(o); }
      if (c.bit('ds', !D && !!R.ds)) { O.ds = {}; TAB.c.forEach((k, i) => { const x = D ? null : R.ds[k]; if (!c.bit('ds?', !!x)) return; const o = [di(g0 + c.snum('de', D ? 0 : dn(x[0]) - g0)), null, null, null]; if (c.bit('dm?', !D && x[3] != null)) { o[1] = c.num('dq', D ? 0 : Math.round(x[1])); if (c.bit('dk?', !D && x[2] != null)) o[2] = c.tondo('dk', D ? 0 : Math.max(0, Math.round(x[2]))); o[3] = c.num('di', D ? 0 : x[3]); } O.ds[k] = o; }); } // date calcolate dall'app e pezzi misurati
    }
    return O;
  }

  const crc = d => { let r = 0xFFFF; for (const b of d) { r ^= b << 8; for (let i = 0; i < 8; i++) r = r & 0x8000 ? ((r << 1) ^ 0x1021) & 0xFFFF : (r << 1) & 0xFFFF; } return r; };
  function a41(d) { let s = ''; for (let i = 0; i < d.length; i += 2) { const v = d[i] * 256 + (i + 1 < d.length ? d[i + 1] : 0); s += A41[Math.floor(v / 1681)] + A41[Math.floor(v / 41) % 41] + A41[v % 41]; } return s; }
  function b41(s) { const o = []; for (let i = 0; i + 2 < s.length; i += 3) { const a = A41.indexOf(s[i]), b = A41.indexOf(s[i + 1]), c = A41.indexOf(s[i + 2]), v = a * 1681 + b * 41 + c; if (a < 0 || b < 0 || c < 0 || v > 65535) throw new Error('codice'); o.push(v >> 8, v & 255); } return Uint8Array.from(o); }
  /* prepara i dati per la scrittura: testi puliti, numeri interi */
  function netto(R) {
    const cl = (s, n) => RPT.clean(s, true).slice(0, n || 400), Q = JSON.parse(JSON.stringify(R)), noto = c => TAB.c.includes(c); Q.rec.forEach(r => { if (!noto(r.c)) { r.f = { titolo: RPT.tit(r) }; r.c = 'altro'; } }); Q.plan.forEach(p => { if (!noto(p.c)) { p.t = p.t || RPT.nome(p.c); p.c = 'altro'; } }); /* categorie nate dopo il formato 1 */ Object.keys(Q.car).forEach(k => { if (typeof Q.car[k] === 'string') Q.car[k] = cl(Q.car[k], 80); }); Q.rec.forEach(r => { r.s = cl(r.s, 90); r.w = cl(r.w, 40); r.n = cl(r.n, 1200); Object.keys(r.f).forEach(k => { if (r.f[k] !== true) { r.f[k] = cl(r.f[k], 120); if (!r.f[k]) delete r.f[k]; } }); }); Q.plan.forEach(p => { p.t = cl(p.t, 80); p.n = cl(p.n, 300); }); Q.note.forEach(n => { n.t = cl(n.t, 100); n.x = cl(n.x, 3000); n.g = cl(n.g, 40); }); (Q.fuel || []).forEach(f => { f.st = cl(f.st, 40); }); Q.cut = Q.cut || []; return Q;
  }
  function scrivi(Q) { const c = new Cod(), v = (Q.fuel || []).some(f => f.x) || (Q.mis || []).length || Q.ds || Q.kmN ? 2 : 1; io(c, Q, v); const d = c.end(), k = crc(d); return v + a41([k >> 8, k & 255, ...d]) + 'Z'; } // 1 o 2 = versione (la 2 solo se serve), Z = fine: se manca, il QR è stato letto a metà
  function pack(R, max) { // max: caratteri disponibili; se non basta si toglie il meno importante
    const Q = netto(R); let s = scrivi(Q); if (!max || s.length <= max) return { s, cut: Q.cut, rec: Q.rec.length }; const add = t => { if (!Q.cut.includes(t)) Q.cut.push(t); }, prova = () => (s = scrivi(Q)).length <= max, fine = () => ({ s, cut: Q.cut, rec: Q.rec.length });
    Q.rec.sort((a, b) => b.d.localeCompare(a.d) || (b.k || 0) - (a.k || 0)); if (Q.fuel && Q.fuel.length > 3) { Q.fs = RPT.pieni(Q.fuel); Q.fuel = []; add(FUORI[0]); if (prova()) return fine(); }
    const Nn = Q.rec.length, corte = (da, n) => { let h = 0; Q.rec.forEach((r, i) => { if (i >= da && r.n && r.n.length > n) { r.n = n ? RPT.clean(r.n.slice(0, n - 1)) + '…' : ''; h = 1; } }); return h; };
    if (corte(12, 60)) { add(FUORI[2]); if (prova()) return fine(); } if (Q.note.length) { Q.note = []; add(FUORI[1]); if (prova()) return fine(); } if (corte(0, 60)) { add(FUORI[2]); if (prova()) return fine(); } if (corte(8, 0)) { add(FUORI[2]); if (prova()) return fine(); }
    if (Q.fs && Q.fs.m.length > 24) { Q.fs.m = Q.fs.m.slice(-24); add(FUORI[5]); if (prova()) return fine(); }
    if (Nn > 20) { Q.rec.forEach((r, i) => { if (i >= 20 && r.c !== 'tagliando') r.z = 1; }); add(FUORI[3]); if (prova()) return fine(); } let lo = 0, hi = Q.rec.length; const tutti = Q.rec, pr = tutti.map((r, i) => [r.c === 'tagliando' ? i - 40 : i, r]).sort((a, b) => a[0] - b[0]).map(x => x[1]); add(FUORI[4]); while (lo < hi) { const m = (lo + hi + 1) >> 1; Q.rec = pr.slice(0, m); if (prova()) lo = m; else hi = m - 1; } Q.rec = pr.slice(0, lo); prova(); return fine();
  }
  function unpack(t) {
    t = String(t || '').trim().toUpperCase().replace(/^#/, ''); if (!t) throw new Error('vuoto'); if (t[0] !== '1' && t[0] !== '2') throw new Error('versione'); if (!t.endsWith('Z')) throw new Error('incompleto'); let d; const body = t.slice(1, -1); if (body.length % 3 || body.length < 6) throw new Error('incompleto'); d = b41(body); const k = d[0] * 256 + d[1]; d = d.slice(2); let ok = crc(d) === k; if (!ok) { let e = d.length; while (e && !d[e - 1]) { e--; if (crc(d.slice(0, e)) === k) { d = d.slice(0, e); ok = true; break; } } } if (!ok) throw new Error('danneggiato'); return io(new Cod(d), { car: {}, iv: {} }, +t[0]);
  }
  return { pack, unpack, A41, TAB, FUORI };
})();
if (typeof module !== 'undefined') module.exports = RAC;
