/* ==========================================================
   CLIO GARAGE – pagina del QR
   Legge i dati scritti dopo il # dell'indirizzo (il browser non li manda al
   sito), crea i due PDF sul telefono e li fa scaricare, condividere o sfogliare.
   ========================================================== */
'use strict';
(async () => {
  const $ = id => document.getElementById(id), show = (e, on) => e.classList.toggle('nascosto', !on), avviso = t => { const a = $('avviso'); a.textContent = t; show(a, !!t); };
  window.addEventListener('hashchange', () => location.reload()); // un altro QR letto nella stessa scheda
  if (typeof RPD === 'undefined' || typeof RPT === 'undefined' || typeof RPDF === 'undefined' || typeof RAP === 'undefined' || typeof RAC === 'undefined') { show($('carte'), false); return avviso('La pagina non si è caricata tutta: controlla la connessione e ricaricala.'); }
  let h = location.hash.slice(1); try { h = decodeURIComponent(h); } catch (e) { /* già in chiaro */ }
  let R; try { R = RAC.unpack(h); } catch (e) {
    show($('carte'), false); RPDF.prep(); if (!h) { show($('nota'), false); return avviso('Qui si aprono i PDF con lo storico di una Clio. Per vederli inquadra il QR che trovi nell\'app Clio Garage, in Attrezzi, QR storico.'); }
    return avviso({ incompleto: 'Il QR è stato letto solo in parte. Inquadralo di nuovo, tutto intero e da un po\' più vicino.', danneggiato: 'Il QR è stato letto con un errore. Inquadralo di nuovo con più luce e senza riflessi.', codice: 'L\'indirizzo contiene segni non validi: inquadra di nuovo il QR.', versione: 'Questo QR è stato creato con una versione più nuova. Ricarica la pagina fra qualche minuto e riprova.' }[e.message] || 'Non riesco a leggere questo QR. Inquadralo di nuovo.');
  }
  const D = RPT.calc(R), c = D.car, U = D.tag[D.tag.length - 1], s = D.stTag; document.title = c.nome + ' – storico';
  $('nome').textContent = c.nome; $('modello').textContent = [c.modello, c.anno].filter(Boolean).join(' · '); show($('riga'), true);
  const o = $('odo'); String(R.km).padStart(6, '0').split('').forEach(x => { const i = document.createElement('i'); i.textContent = x; o.appendChild(i); }); const em = document.createElement('em'); em.textContent = 'km'; o.appendChild(em); o.setAttribute('aria-label', RPT.kmT(R.km));
  if (c.targaT) { const t = document.createElement('span'); t.textContent = c.targaT; $('targa').appendChild(t); show($('targa'), true); }
  const q = [['Ultimo tagliando', U ? RPT.dS(U.r.d) : 'non registrato'], ['Prossimo tagliando', s && s.est ? (s.s === 'scaduto' ? 'da fare' : RPT.dMM(D.planTag ? D.planTag.d : s.est)) : '—'], ['Interventi registrati', RPT.nI(D.rec.length)], ['Lavori da fare', D.cnt.scaduto ? RPT.nI(D.cnt.scaduto) : D.st.length > D.cnt.unknown ? 'nessuno' : '—']];
  q.forEach(([a, b]) => { const d = document.createElement('div'), x = document.createElement('span'), y = document.createElement('b'); x.textContent = a; y.textContent = b; d.append(x, y); $('sintesi').appendChild(d); }); show($('sintesi'), true);
  const eta = RPT.dn(new Date().toISOString().slice(0, 10)) - D.tn; $('nota').textContent = 'Dati ' + RPT.aD('al', RPT.dL(D.t)) + '. Sono scritti dentro il QR, non su internet: questa pagina li legge sul tuo telefono e non li invia a nessuno.'; if (eta > 90) avviso('Questo QR è ' + RPT.aD('del', RPT.dL(D.t)) + ': da allora possono esserci stati altri interventi.');

  const respiro = () => new Promise(r => setTimeout(r, 30)), F = {};
  await RPDF.prep(); await respiro();
  for (const k of ['completo', 'breve']) {
    const el = $('c-' + k), meta = el.querySelector('.meta'), a = el.querySelector('a.tasto'), b = el.querySelector('.condividi'), f = el.querySelector('.foglio');
    try {
      const G = RAP[k](D), u = await RPDF.write(G, { titolo: (k === 'completo' ? 'Storico di manutenzione – ' : 'Storico in breve – ') + c.nome, soggetto: c.modello }), name = 'Clio_storico_' + k + '_' + D.t + '.pdf', bl = new Blob([u], { type: 'application/pdf' }), url = URL.createObjectURL(bl); F[k] = { G, url, name };
      meta.textContent = (G.pg.length === 1 ? '1 pagina' : G.pg.length + ' pagine') + ' · ' + (u.length > 999e3 ? RPT.nD(u.length / 1e6, 1) + ' MB' : Math.round(u.length / 1000) + ' KB'); a.href = url; a.download = name; a.classList.remove('spento'); a.removeAttribute('aria-disabled');
      RPDF.draw(f.querySelector('canvas'), G.pg[0], Math.min(2, window.devicePixelRatio || 1) * f.clientWidth / RPT.PW); f.classList.add('pronto'); f.disabled = false; f.addEventListener('click', () => apri(k));
      let file = null; try { file = new File([bl], name, { type: 'application/pdf' }); } catch (e) { /* browser vecchio */ } if (file && navigator.canShare && navigator.canShare({ files: [file] })) { show(b, true); b.addEventListener('click', () => navigator.share({ files: [file], title: name }).catch(() => { /* annullato */ })); }
    } catch (e) { console.error(e); meta.textContent = 'Non sono riuscito a creare questo file.'; }
    await respiro();
  }

  /* ---------------- sfoglia: disegna solo le pagine vicine allo schermo ---------------- */
  let oss = null, da = null; const V = $('visore'), P = $('v-pagine');
  function apri(k) {
    const { G, url, name } = F[k]; da = document.activeElement; $('v-titolo').textContent = k === 'completo' ? 'PDF completo' : 'PDF breve'; $('v-scarica').href = url; $('v-scarica').download = name; P.textContent = ''; show(V, true); document.body.style.overflow = 'hidden';
    oss = new IntersectionObserver(L => L.forEach(x => { const e = x.target; if (x.isIntersecting) { if (!e.firstChild) { const cv = document.createElement('canvas'); e.appendChild(cv); RPDF.draw(cv, G.pg[+e.dataset.i], Math.min(2.6, Math.min(2.5, window.devicePixelRatio || 1) * e.clientWidth / RPT.PW)); } } else if (e.firstChild) { e.firstChild.width = 0; e.textContent = ''; } }), { root: P, rootMargin: '900px 0px' });
    G.pg.forEach((_, i) => { const e = document.createElement('div'); e.className = 'pag'; e.dataset.i = i; e.setAttribute('role', 'img'); e.setAttribute('aria-label', 'Pagina ' + (i + 1) + ' di ' + G.pg.length); P.appendChild(e); oss.observe(e); }); P.scrollTop = 0; P.focus(); history.pushState({ v: 1 }, '');
  }
  function chiudi() { if (V.classList.contains('nascosto')) return; if (oss) oss.disconnect(); P.textContent = ''; show(V, false); document.body.style.overflow = ''; if (da) da.focus(); }
  $('v-chiudi').addEventListener('click', () => { if (history.state && history.state.v) history.back(); else chiudi(); }); window.addEventListener('popstate', chiudi); document.addEventListener('keydown', e => { if (e.key === 'Escape' && !V.classList.contains('nascosto')) $('v-chiudi').click(); });
  document.documentElement.dataset.pronto = '1';
})();
