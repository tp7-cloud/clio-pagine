/* ==========================================================
   CLIO GARAGE – scrittura del PDF e anteprima
   Riceve i fogli preparati da rap_pagine.js e crea un file PDF 1.7:
   caratteri incorporati, testo selezionabile, segnalibri, indice con
   collegamenti. Lo stesso foglio si può disegnare su un canvas (anteprima).
   ========================================================== */
'use strict';
const RPDF = (() => {
  const { PW, PH, fm } = RPT, hex4 = n => ('000' + n.toString(16)).slice(-4), N = v => { const s = (Math.round(v * 100) / 100).toString(); return s === '-0' ? '0' : s; };
  const rgb = h => [1, 3, 5].map(i => N(parseInt(h.substr(i, 2), 16) / 255)).join(' '), u8 = s => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; };
  const ascii = s => { const a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i) & 255; return a; };
  const ustr = s => { let h = 'feff'; for (let i = 0; i < s.length; i++) h += hex4(s.charCodeAt(i)); return '<' + h + '>'; };
  async function defl(d) { // compressione, se il browser la possiede
    if (typeof CompressionStream === 'undefined') return null; try { const cs = new CompressionStream('deflate'), w = cs.writable.getWriter(); w.write(d).catch(() => { }); w.close().catch(() => { }); const out = [], r = cs.readable.getReader(); let n = 0; for (;;) { const q = await r.read(); if (q.done) break; out.push(q.value); n += q.value.length; } const a = new Uint8Array(n); let o = 0; out.forEach(x => { a.set(x, o); o += x.length; }); return a; } catch (e) { return null; }
  }
  /* icona a pixel: "larghezza,altezza,colore+ripetizioni…" → indici 0-3, 4 = trasparente */
  const SP = {}; function spr(n) { if (SP[n]) return SP[n]; const [w, h, d] = (RPD.spr[n] || RPD.spr.altro).split(','), a = new Uint8Array(w * h); let p = 0; for (let i = 0; i < d.length; i += 2) { const c = +d[i], k = d.charCodeAt(i + 1) - 96; for (let j = 0; j < k; j++) a[p++] = c; } return (SP[n] = { w: +w, h: +h, a }); }
  const PAL = ['14110f', '4a3f35', 'a89272', 'f2ead3', 'ffffff'];

  function content(p, res) { // operatori di pagina
    const o = [], Y = y => PH - y; let st = {}; const stack = [], set = (k, v, s) => { if (st[k] !== v) { st[k] = v; o.push(s); } };
    const path = d => d.map(c => c[0] === 'Z' ? 'h' : c[0] === 'C' ? `${N(c[1])} ${N(Y(c[2]))} ${N(c[3])} ${N(Y(c[4]))} ${N(c[5])} ${N(Y(c[6]))} c` : `${N(c[1])} ${N(Y(c[2]))} ${c[0] === 'M' ? 'm' : 'l'}`).join(' ');
    const alpha = a => { const v = a == null ? 1 : a; if ((st.a == null ? 1 : st.a) !== v) { st.a = v; const k = 'G' + Math.round(v * 100); res.gs[k] = v; o.push('/' + k + ' gs'); } };
    p.o.forEach(e => {
      if (e.t === 'p') { alpha(e.a); if (e.f) set('f', e.f, rgb(e.f) + ' rg'); if (e.s) { set('s', e.s, rgb(e.s) + ' RG'); set('w', e.w, N(e.w) + ' w'); const da = e.da ? '[' + e.da.map(N).join(' ') + '] 0 d' : '[] 0 d'; if ((st.d || '[] 0 d') !== da) { st.d = da; o.push(da); } const c = e.cap ? 1 : 0; if ((st.c || 0) !== c) { st.c = c; o.push(c + ' J ' + c + ' j'); } } o.push(path(e.d) + ' ' + (e.f && e.s ? 'B' : e.f ? 'f' : 'S')); }
      else if (e.t === 't') { alpha(e.al); set('f', e.c, rgb(e.c) + ' rg'); const F = fm()[e.f]; let run = '', prev = null; const tj = []; for (const c of e.s) { const g = F.g.get(c); if (!g) continue; const k = prev && F.kr.has(prev) ? F.kr.get(prev).get(c) || 0 : 0; if (k) { tj.push('<' + run + '>', N(-k)); run = ''; } run += hex4(g[0]); (res.use[e.f] = res.use[e.f] || new Map()).set(g[0], c); prev = c; } if (run) tj.push('<' + run + '>'); if (!tj.length) return; set('tr', e.tr || 0, N(e.tr || 0) + ' Tc'); o.push(`BT /F${e.f} ${N(e.z)} Tf ${N(e.x)} ${N(Y(e.y))} Td [${tj.join('')}] TJ ET`); }
      else if (e.t === 'i' || e.t === 's') { alpha(e.al); const n = (e.t === 'i' ? 'I' : 'S') + e.n; (e.t === 'i' ? res.img : res.spr).add(e.n); o.push(`q ${N(e.w)} 0 0 ${N(e.h)} ${N(e.x)} ${N(Y(e.y + e.h))} cm /${n} Do Q`); }
      else if (e.t === 'q') { stack.push(Object.assign({}, st)); o.push('q'); } else if (e.t === 'Q') { st = stack.pop() || {}; o.push('Q'); } else if (e.t === 'c') o.push(path(e.d) + ' W n');
      else if (e.t === 'l') p.links = (p.links || []).concat(e);
    }); return o.join('\n');
  }

  async function write(G, info) { // G: fogli (Foglio); info: { titolo, soggetto }
    const objs = [null], add = b => { objs.push(b); return objs.length - 1; }, res = { gs: {}, img: new Set(), spr: new Set(), use: {} };
    const stream = async (dict, data, noz) => { const z = noz ? null : await defl(data); return { d: `<< ${dict} ${z ? '/Filter /FlateDecode ' : ''}/Length ${(z || data).length} >>`, s: z || data }; };
    const cat = add(''), pages = add(''), pg = G.pg.map(p => ({ p, c: content(p, res) })); pg.forEach(q => { q.id = add(''); });
    for (const q of pg) q.cid = add(await stream('', ascii(q.c)));
    const X = [], NM = { r: ['Medium', 90], m: ['Bold', 130], b: ['ExtraBold', 150] }, fonts = [];
    for (const k of Object.keys(res.use).sort()) {
      const F = RPD.fonts[k], n = 'CLIOGR+Figtree-' + NM[k][0], data = u8(F.d), ff = add(await stream('/Length1 ' + data.length, data)), use = Array.from(res.use[k].entries()).sort((a, b) => a[0] - b[0]), wid = new Map(Array.from(fm()[k].g.values()));
      const fd = add(`<< /Type /FontDescriptor /FontName /${n} /Flags 32 /FontBBox [${F.bbox.join(' ')}] /ItalicAngle 0 /Ascent ${F.asc} /Descent ${F.desc} /CapHeight ${F.cap} /StemV ${NM[k][1]} /FontFile2 ${ff} 0 R >>`);
      const cid = add(`<< /Type /Font /Subtype /CIDFontType2 /BaseFont /${n} /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor ${fd} 0 R /DW 600 /W [${use.map(([g]) => g + ' [' + wid.get(g) + ']').join(' ')}] /CIDToGIDMap /Identity >>`);
      const bf = []; for (let i = 0; i < use.length; i += 90) { const q = use.slice(i, i + 90); bf.push(q.length + ' beginbfchar\n' + q.map(([g, c]) => `<${hex4(g)}> <${Array.from(c).map(x => hex4(x.charCodeAt(0))).join('')}>`).join('\n') + '\nendbfchar'); }
      const tu = add(await stream('', ascii('/CIDInit /ProcSet findresource begin 12 dict begin begincmap /CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def /CMapName /Adobe-Identity-UCS def /CMapType 2 def\n1 begincodespacerange <0000> <ffff> endcodespacerange\n' + bf.join('\n') + '\nendcmap CMapName currentdict /CMap defineresource pop end end')));
      fonts.push(`/F${k} ${add(`<< /Type /Font /Subtype /Type0 /BaseFont /${n} /Encoding /Identity-H /DescendantFonts [${cid} 0 R] /ToUnicode ${tu} 0 R >>`)} 0 R`);
    }
    for (const n of res.img) { const [w, h, d] = RPD.img[n]; X.push(`/I${n} ${add(await stream(`/Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode`, u8(d), true))} 0 R`); }
    const up = typeof CompressionStream === 'undefined' ? 2 : 4;
    for (const n of res.spr) { const s = spr(n), W = s.w * up, H = s.h * up, rb = Math.ceil(W / 2), d = new Uint8Array(rb * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const v = s.a[Math.floor(y / up) * s.w + Math.floor(x / up)]; d[y * rb + (x >> 1)] |= x & 1 ? v : v << 4; } X.push(`/S${n} ${add(await stream(`/Type /XObject /Subtype /Image /Width ${W} /Height ${H} /ColorSpace [/Indexed /DeviceRGB 4 <${PAL.join('')}>] /BitsPerComponent 4 /Mask [4 4] /Interpolate false`, d))} 0 R`); }
    const gs = Object.keys(res.gs).map(k => `/${k} ${add(`<< /Type /ExtGState /ca ${N(res.gs[k])} /CA ${N(res.gs[k])} >>`)} 0 R`), R = add(`<< /Font << ${fonts.join(' ')} >> /XObject << ${X.join(' ')} >> /ExtGState << ${gs.join(' ')} >> /ProcSet [/PDF /Text /ImageC /ImageI] >>`);
    const dest = to => { const t = typeof to === 'number' ? G.toc[to] : to; return t ? `[${pg[t[1]].id} 0 R /XYZ 0 ${N(PH - Math.max(0, t[2]))} 0]` : null; };
    for (const q of pg) { const an = []; (q.p.links || []).forEach(l => { const d = dest(l.to); if (d) an.push(add(`<< /Type /Annot /Subtype /Link /Rect [${N(l.x)} ${N(PH - l.y - l.h)} ${N(l.x + l.w)} ${N(PH - l.y)}] /Border [0 0 0] /Dest ${d} >>`) + ' 0 R'); }); q.p.links = null; objs[q.id] = `<< /Type /Page /Parent ${pages} 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources ${R} 0 R /Contents ${q.cid} 0 R${an.length ? ' /Annots [' + an.join(' ') + ']' : ''} >>`; }
    objs[pages] = `<< /Type /Pages /Count ${pg.length} /Kids [${pg.map(q => q.id + ' 0 R').join(' ')}] >>`;
    let ol = 0; if (G.toc.length > 1) { ol = add(''); const ids = G.toc.map(() => add('')); G.toc.forEach((t, i) => { objs[ids[i]] = `<< /Title ${ustr(t[0])} /Parent ${ol} 0 R /Dest ${dest(i)}${i ? ` /Prev ${ids[i - 1]} 0 R` : ''}${i < ids.length - 1 ? ` /Next ${ids[i + 1]} 0 R` : ''} >>`; }); objs[ol] = `<< /Type /Outlines /First ${ids[0]} 0 R /Last ${ids[ids.length - 1]} 0 R /Count ${ids.length} >>`; }
    objs[cat] = `<< /Type /Catalog /Pages ${pages} 0 R /Lang (it-IT) /ViewerPreferences << /DisplayDocTitle true >>${ol ? ` /Outlines ${ol} 0 R` : ''} >>`;
    const d = info.data || new Date(), z = n => String(n).padStart(2, '0'), inf = add(`<< /Title ${ustr(info.titolo)} /Subject ${ustr(info.soggetto || '')} /Creator ${ustr('Clio Garage')} /Producer ${ustr('Clio Garage')} /CreationDate (D:${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}) >>`);
    const parts = [], off = []; let len = 0; const push = x => { const b = typeof x === 'string' ? ascii(x) : x; parts.push(b); len += b.length; };
    push('%PDF-1.7\n%\xe2\xe3\xcf\xd3\n'); for (let i = 1; i < objs.length; i++) { off[i] = len; const b = objs[i]; push(i + ' 0 obj\n'); if (typeof b === 'string') push(b + '\n'); else { push(b.d + '\nstream\n'); push(b.s); push('\nendstream\n'); } push('endobj\n'); }
    const xr = len; push(`xref\n0 ${objs.length}\n0000000000 65535 f \n` + off.slice(1).map(x => String(x).padStart(10, '0') + ' 00000 n \n').join('')); push(`trailer\n<< /Size ${objs.length} /Root ${cat} 0 R /Info ${inf} 0 R >>\nstartxref\n${xr}\n%%EOF\n`);
    const out = new Uint8Array(len); let p = 0; parts.forEach(b => { out.set(b, p); p += b.length; }); return out;
  }

  /* ---------------- anteprima su canvas ---------------- */
  const IM = {}; let ready = null;
  function prep() { // caratteri e immagini pronti per il canvas
    if (ready) return ready; const jobs = []; Object.keys(RPD.img).forEach(n => jobs.push(new Promise(ok => { const i = new Image(); i.onload = () => { IM['i' + n] = i; ok(); }; i.onerror = () => ok(); i.src = 'data:image/jpeg;base64,' + RPD.img[n][2]; })));
    ['r', 'm', 'b'].forEach(k => jobs.push((async () => { try { const f = new FontFace('Rap' + k, u8(RPD.fonts[k].d).buffer); await f.load(); document.fonts.add(f); } catch (e) { /* resta il carattere di sistema */ } })())); return (ready = Promise.all(jobs));
  }
  function sprCv(n) { const k = 's' + n; if (IM[k]) return IM[k]; const s = spr(n), c = document.createElement('canvas'); c.width = s.w; c.height = s.h; const x = c.getContext('2d'), d = x.createImageData(s.w, s.h); s.a.forEach((v, i) => { const h = parseInt(PAL[v], 16); d.data.set([h >> 16, h >> 8 & 255, h & 255, v === 4 ? 0 : 255], i * 4); }); x.putImageData(d, 0, 0); return (IM[k] = c); }
  function draw(cv, p, scale) {
    cv.width = Math.round(PW * scale); cv.height = Math.round(PH * scale); const c = cv.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height); c.setTransform(scale, 0, 0, scale, 0, 0);
    const path = d => { c.beginPath(); d.forEach(q => q[0] === 'Z' ? c.closePath() : q[0] === 'M' ? c.moveTo(q[1], q[2]) : q[0] === 'L' ? c.lineTo(q[1], q[2]) : c.bezierCurveTo(q[1], q[2], q[3], q[4], q[5], q[6])); };
    p.o.forEach(e => {
      if (e.t === 'q') c.save(); else if (e.t === 'Q') c.restore(); else if (e.t === 'c') { path(e.d); c.clip(); }
      else if (e.t === 'p') { c.globalAlpha = e.a == null ? 1 : e.a; path(e.d); if (e.f) { c.fillStyle = e.f; c.fill(); } if (e.s) { c.strokeStyle = e.s; c.lineWidth = e.w; c.setLineDash(e.da || []); c.lineCap = c.lineJoin = e.cap ? 'round' : 'butt'; if (!e.cap) c.lineJoin = 'miter'; c.stroke(); } c.globalAlpha = 1; }
      else if (e.t === 't') { c.globalAlpha = e.al == null ? 1 : e.al; c.fillStyle = e.c; c.font = `${e.z}px Rap${e.f}, sans-serif`; const F = fm()[e.f]; let x = e.x, x0 = x, run = '', prev = null; for (const g of e.s) { const m = F.g.get(g); if (!m) continue; const k = prev && F.kr.has(prev) ? F.kr.get(prev).get(g) || 0 : 0; if (k || e.tr) { if (run) c.fillText(run, x0, e.y); x += k * e.z / 1000; x0 = x; run = ''; } run += g; x += m[1] * e.z / 1000 + (e.tr || 0); prev = g; } if (run) c.fillText(run, x0, e.y); c.globalAlpha = 1; }
      else if (e.t === 'i') { const i = IM['i' + e.n]; if (i) c.drawImage(i, e.x, e.y, e.w, e.h); } else if (e.t === 's') { c.imageSmoothingEnabled = e.w * scale < 60; c.drawImage(sprCv(e.n), e.x, e.y, e.w, e.h); c.imageSmoothingEnabled = true; }
    });
  }
  return { write, prep, draw };
})();
if (typeof module !== 'undefined') module.exports = RPDF;
