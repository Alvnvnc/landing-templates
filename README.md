# landing-templates

Standalone static reconstructions of 19 reference landing pages, each kept as its own document root and ZIP package. This is **not** a single combined gallery and not a pixel-perfect clone of any site.

Each website was rebuilt from measured page evidence (DOM geometry, computed styles, content, media, and limited interaction state) and compiled into a static React bundle. Everything runs locally without a backend.

## Contents

- [`websites/<slug>/`](websites/) — 19 independent document roots. Upload the contents of one folder to a hosting root.
- [`packages/<slug>.zip`](packages/) — 19 standalone ZIPs. `index.html` is at the root of each ZIP.
- [`manifest.json`](manifest.json) — site list, source URLs, file counts, byte counts, ZIP SHA-256 hashes.
- [`verification.json`](verification.json) — per-site HTTP and offline `file://` verification results.
- [`NOTICE.md`](NOTICE.md) — source attributions and rights notice.

## Sites

| Slug | Reference site | Document root | Package | Status / notes |
|---|---|---|---|---|
| [`alphamark`](websites/alphamark/) | [Alphamark™](https://alphamark.design) | [`index.html`](websites/alphamark/index.html) | [`alphamark.zip`](packages/alphamark.zip) | Passed — Built; HTTP + offline checks passed. |
| [`kerna`](websites/kerna/) | [Kerna Studio](https://www.kerna.studio/) | [`index.html`](websites/kerna/index.html) | [`kerna.zip`](packages/kerna.zip) | Passed — Built; HTTP + offline checks passed. |
| [`sstr`](websites/sstr/) | [SSTR – Friction Reduction](https://sstr.tech/en/) | [`index.html`](websites/sstr/index.html) | [`sstr.zip`](packages/sstr.zip) | Passed — Scrollport and pseudo fixes; height 14114px vs live 14062px; text coverage ~0.87; top-fold MAE 7.30–8.35 across runs. |
| [`function`](websites/function/) | [FUNCTION](https://function10.ca/) | [`index.html`](websites/function/index.html) | [`function.zip`](packages/function.zip) | Passed — Built; HTTP + offline checks passed. |
| [`mja`](websites/mja/) | [Maria João Abrantes](http://www.mariajoaoabrantes.work/) | [`index.html`](websites/mja/index.html) | [`mja.zip`](packages/mja.zip) | Passed — Built; HTTP + offline checks passed. |
| [`pittogramma`](websites/pittogramma/) | [Pittogramma – Digital Platform](https://www.pittogramma.xyz/) | [`index.html`](websites/pittogramma/index.html) | [`pittogramma.zip`](packages/pittogramma.zip) | Passed — Built; HTTP + offline checks passed. |
| [`apoha`](websites/apoha/) | [Apoha](https://www.apoha.com/) | [`index.html`](websites/apoha/index.html) | [`apoha.zip`](packages/apoha.zip) | Passed — Built; HTTP + offline checks passed. |
| [`gorilla`](websites/gorilla/) | [Gorilla Cash](https://gorilla.cash/) | [`index.html`](websites/gorilla/index.html) | [`gorilla.zip`](packages/gorilla.zip) | Passed — Built; HTTP + offline checks passed. |
| [`payload`](websites/payload/) | [Payload CMS](https://payloadcms.com/) | [`index.html`](websites/payload/index.html) | [`payload.zip`](packages/payload.zip) | Passed — Measured content parity; native form controls and footer theme interaction replayed. |
| [`cadro`](websites/cadro/) | [Cadro](https://www.cadro.com/) | [`index.html`](websites/cadro/index.html) | [`cadro.zip`](packages/cadro.zip) | Passed — Built; HTTP + offline checks passed. |
| [`lunardi`](websites/lunardi/) | [Edoardo Lunardi](https://www.edoardolunardi.dev/) | [`index.html`](websites/lunardi/index.html) | [`lunardi.zip`](packages/lunardi.zip) | Passed — Built; HTTP + offline checks passed. |
| `energypark` | Energy Park | — | — | Domain mati: sertifikat TLS untuk guk1007.siteground.eu, isi halaman hanya default vhost SiteGround. |
| [`analogue`](websites/analogue/) | [Analogue Foundation](https://analoguefoundation.com/) | [`index.html`](websites/analogue/index.html) | [`analogue.zip`](packages/analogue.zip) | Passed — Verified; SVG/pseudo fixes; responsive desktop/tablet/mobile variants. |
| [`ozgur`](websites/ozgur/) | [Oz Gultekin](https://ozgur.design) | [`index.html`](websites/ozgur/index.html) | [`ozgur.zip`](packages/ozgur.zip) | Passed — Built; HTTP + offline checks passed. |
| [`saladartjove`](websites/saladartjove/) | [Sala Art Jove](https://saladartjove.cat/) | [`index.html`](websites/saladartjove/index.html) | [`saladartjove.zip`](packages/saladartjove.zip) | Passed — Built, but live DOM was empty during baseline audit (empty-live-dom). |
| [`okada`](websites/okada/) | [Tomoya Okada – portfolio v6](https://v6.usestate.org/) | [`index.html`](websites/okada/index.html) | [`okada.zip`](packages/okada.zip) | Passed — Window-scroll emulation over a fixed 900px stage; live scrolls inside a `.lenis` container (doc 900 / scrollHeight 11468; template doc 11495). |
| [`enecom`](websites/enecom/) | [Enecom](https://www.enecompower.com/) | [`index.html`](websites/enecom/index.html) | [`enecom.zip`](packages/enecom.zip) | Passed — Built; HTTP + offline checks passed. |
| [`gokul`](websites/gokul/) | [Gokul krishnan](http://gokulkrishnan.com/) | [`index.html`](websites/gokul/index.html) | [`gokul.zip`](packages/gokul.zip) | Passed — Built; HTTP + offline checks passed. |
| [`kostya`](websites/kostya/) | [Kostya Farber's Website](https://kostyafarber.com/) | [`index.html`](websites/kostya/index.html) | [`kostya.zip`](packages/kostya.zip) | Passed — Built; HTTP + offline checks passed. |
| [`kbnk`](websites/kbnk/) | [kbnk architects](https://www.kbnk.de/) | [`index.html`](websites/kbnk/index.html) | [`kbnk.zip`](packages/kbnk.zip) | Passed — Static initial slide (`Holsten Viertel`); vertical facts and neighbour slides render; Swiper wheel/arrow navigation is not reconstructed. |

## Verification summary

- **19** website roots and **19** ZIP packages are included.
- **19 of 19** built sites pass the HTTP-root and offline `file://` checks recorded in `verification.json`.
- **`kbnk`** passes the technical checks on its captured initial slide, but the live Swiper deck (16 slides driven by wheel/arrow keys) is not replayed; the typewriter logo is shown as static text in black.
- **`energypark` is not included** because the source domain is dead.
- **`saladartjove`** is built, but the live page DOM was empty during baseline audit, so it has no valid live-fidelity comparison.
- Refreshed top-fold audit (2026-12-27, 18 measurable sites): median MAE `8.34`, median text ratio `0.98`, median exact-pixel ratio `0.85`; no site is pixel-identical. Lowest text coverage: `pittogramma` (0.49), `ozgur` (0.64), `alphamark` (0.71). Audit artifacts are kept outside this repository.
- Technical verification passing **does not** mean visual or behavioural parity. See [Fidelity limitations](#fidelity-limitations).

## Preview locally

Open any `websites/<slug>/index.html` directly, or serve the repository root:

```bash
python3 -m http.server 8080
# then open http://localhost:8080/websites/payload/
```

Individual sites also work from their own document root, so they can be hosted under any subpath.

## Using a package

Download one ZIP from `packages/`, extract it, and upload the extracted files to the target document root. Do not extract all packages into one folder.

## Fidelity limitations

These are reconstructions, not production clones:

- Layout is measured at fixed reference viewports (1440×900, 768×1024, 390×844) and uses absolute positioning; resizing far outside those widths can differ from the original.
- Motion, scroll-driven timelines, video, canvas/WebGL, cursor effects, and third-party scripts are static or only partially replayed.
- Interactive states are replayed only where they were explicitly measured and recorded. Not every live control or navigation flow works.
- `payload`: measured content parity and footer theme interaction; top-fold screenshot still differs from the live page.
- `analogue`: responsive variants promoted with controlled evidence; not pixel-identical.
- `sstr`: re-audit with instant scroll-to-top gives top-fold MAE 7.30–8.35 across two runs, height 14114 vs live 14062, template text 4083 vs live 4696 (ratio 0.87; live text varies 4696–4918 across runs), collisions 9 vs 16. Main visible copy renders, but some SVG chart labels are missing and the live hero is video so the captured frame/crop differs.
- `okada`: rebuilt as a window-scroll page (document height 11495) that translates a fixed 900px stage; live keeps document height 900 and scrolls inside a `.lenis` container (`clientHeight 900`, `scrollHeight 11468`). The internal scroll-container model is not reconstructed; no height parity is claimed.
- `kbnk`: captured on the initial slide (`Holsten Viertel`) at 1440×900; vertical facts and immediate neighbour slides match the measured layout, but wheel/arrow navigation between the 16 live slides is not reconstructed and the animated typewriter wordmark is static.
- Some pages still contain layout collisions or missing text/media compared with their sources.

No threshold was lowered to make a site pass; failing results are left visible in `verification.json`.

## Repository hygiene

This repository intentionally contains only the curated static websites, ZIP packages, manifest, verification report, README, and NOTICE. It excludes raw capture traces, backups, internal build logs, `node_modules`, and signed URLs. No credentials or API keys are included.

## Rights

Reference names, trademarks, copy, images, fonts, videos, and other original assets belong to their respective owners. See [`NOTICE.md`](NOTICE.md). No license is granted for third-party material.
