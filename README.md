# Clio Garage – pagina del QR

Pagina che si apre inquadrando il QR dello storico nell'app Clio Garage (Attrezzi → QR storico).
Indirizzo: https://tp7-cloud.github.io/clio-pagine/

Offre due file, creati direttamente sul telefono di chi inquadra:

- **PDF completo**: tagliandi, stato dei componenti, scadenze, spese, consumi e tutti gli interventi
- **PDF breve**: l'essenziale in due pagine

## Dove stanno i dati

Qui non c'è nessun dato dell'auto. I dati sono scritti dentro il QR, nella parte dell'indirizzo dopo il `#`:
il browser non la invia al sito e la pagina non può collegarsi ad altri indirizzi (`connect-src 'none'`).

## File

| File | A che cosa serve |
|---|---|
| `index.html`, `pagina.css`, `pagina.js` | la pagina |
| `rap_codice.js` | legge i dati compressi nel QR (formato 1, da non modificare: i QR già stampati devono restare leggibili) |
| `rap_base.js`, `rap_pagine.js`, `rap_pdf.js` | conti, impaginazione e scrittura dei PDF |
| `rap_dati.js` | carattere, immagini disegnate dal motore 3D dell'app, icone |

I file `rap_*.js` sono identici a quelli dell'app: si cambiano là e si copiano qui.
Il sito è pubblicato dal ramo `gh-pages`, che va tenuto uguale a `main`.

Carattere: Figtree, licenza SIL Open Font License 1.1 (`OFL-Figtree.txt`).
Progetto personale, non collegato a Renault.
