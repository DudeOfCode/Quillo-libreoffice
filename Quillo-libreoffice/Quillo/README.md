# Quillo — Document Editor for Android

Quillo is a native Android wrapper around a full, on-device rich-text document
editor. It writes real paginated A4 pages, opens and saves Word `.docx`, `.doc`, OpenDocument
`.odt`, `.rtf`, plain text and print-ready PDF, and supports tables, images, headings, lists, section breaks and
per-section page numbering — all rendered inside a redesigned, icon-driven UI.

## What's inside

- `app/src/main/assets/index.html` — the complete editor (redesigned chrome:
  icon toolbar, grouped ribbon, tabbed navigation, light/dark theme toggle).
- `app/src/main/java/com/quillo/app/MainActivity.kt` — the WebView shell:
  - serves the app over the secure origin `https://appassets.androidplatform.net`
    via `WebViewAssetLoader`;
  - a file chooser that honours the editor's `accept` types (`.docx`, images);
  - serves every file cross-origin-isolated (COOP/COEP) so the LibreOffice WebAssembly
    engine can use threads;
  - a JavaScript bridge that captures the editor's `Save .docx` / `Export PDF`
    downloads and writes them to **Downloads/Quillo/**.
- `.github/workflows/android.yml` — CI that builds a debug APK in the cloud.

- `app/src/main/assets/loengine.js` — glue to the **LibreOffice engine** (see below).
- `scripts/fetch-libreoffice.sh` — downloads the engine into `assets/lo/` at build time.

## The LibreOffice engine

Document conversion and rendering now run on **LibreOffice 24.8 compiled to WebAssembly**
(`@matbee/libreoffice-converter` 2.7.2, MPL-2.0), fully on-device in a Web Worker.
The editor surface, native DOCX importer, tables, images, sections, page numbering,
table of contents, autosave, themes etc. are unchanged.

| Action                         | Before                    | Now                                                         |
|--------------------------------|---------------------------|-------------------------------------------------------------|
| Open `.docx`                   | native importer           | native importer (LibreOffice repairs damaged files first)   |
| Open `.doc` `.odt` `.rtf` `.txt` | not supported           | LibreOffice → `.docx` → native importer                     |
| Save `.docx`                   | docx.js                   | docx.js serialiser (unchanged — keeps all editor features)  |
| Export PDF                     | page screenshots (jsPDF)  | LibreOffice: real vector text, selectable, links, small     |
| Save `.odt` `.rtf` `.doc`      | —                         | LibreOffice                                                 |
| Save `.txt`                    | —                         | built-in (LibreOffice's TXT filter hangs on TOC documents)  |

**Fallbacks:** if the device's WebView cannot run WebAssembly threads (or the engine was
not bundled), Quillo automatically uses the previous converters (mammoth, html2canvas +
jsPDF — kept in `assets/vendor/` and loaded only on demand). Nothing is lost; the new
formats just need the engine.

The engine loads lazily (first Open of a non-docx file, first PDF export, or when the
*Save as ▾* menu is opened) and takes a while the first time. A 90-second watchdog resets
it if a conversion ever hangs (PDF then falls back to the built-in exporter).

## Build it

The LibreOffice engine (~250 MB; `soffice.wasm` alone exceeds GitHub's 100 MB file limit) is
**not committed**. Gradle runs `scripts/fetch-libreoffice.sh` before every build; it needs
Node.js 18+ (npm) and internet once, then skips itself. Set `SKIP_LO=1` to build without the
engine (the app then uses its built-in fallbacks). Expect a debug APK of roughly 250 MB.

### Option A — one command (needs JDK 17 + Android SDK + Node.js + internet)

```bash
./gradlew assembleDebug
```

The debug APK lands at `app/build/outputs/apk/debug/app-debug.apk`.
The Gradle wrapper JAR is not committed; `gradlew` downloads the matching
version (Gradle 8.7) automatically on first run.

### Option B — Android Studio

Run `bash scripts/fetch-libreoffice.sh` once, open the project folder, let it sync, then
**Run** or **Build > Build APK(s)**.

### Option C — GitHub Actions (no local toolchain)

Push to GitHub. The workflow installs Node, fetches (and caches) the engine, and builds a
debug APK on every push to `main`/`master`; it can also be run from the **Actions** tab.
Download the `quillo-debug-apk` artifact. A signed-release job is included, commented out.

## Offline use

Everything — editor, `.docx` import/export and the LibreOffice engine — is bundled and runs
**100% offline**. (The old CDN dependency is gone.)

## Page layout (on-screen pagination)

The pages you see while editing are laid out by Quillo's own JavaScript (not LibreOffice). Two things
keep that layout in step with Word / WPS:

- Word font names (Times New Roman, Arial, Calibri, Cambria, Courier New) are bound to the bundled
  metric-compatible fonts (Tinos, Arimo, Carlito, Caladea, Cousine) with `@font-face`, so Android's own
  font aliases can never widen the text and push content onto the next page.
- The first layout after opening a file waits for fonts and images, and the layout re-runs whenever a
  font or image finishes loading late.

## Verification status

Verified in this change (outside Android): the pinned LibreOffice engine converts
DOCX → PDF/ODT/RTF/DOC and DOC/ODT/RTF/TXT → DOCX; those results load correctly through
Quillo's native importer (tables, lists, page and section breaks, page size); a DOCX built
with the app's own docx.js code (two sections, roman/decimal page numbers, TOC field,
bookmarks, internal links) exports to a correct A4 PDF with working links; the engine glue
was unit-tested; all scripts pass syntax checks.

Also verified in headless Chromium: the layout audit reports no line outside its page body, the late-font
reflow that broke pagination is reproduced on the old code and gone on the new, and the engine starts
in the browser with working threads. PDF/RTF conversions hung in that single-core test browser (they
work in Node), so LibreOffice inside a real WebView is still unproven.

**Not verified:** no APK was compiled and nothing was run inside an Android WebView. The key
risk is whether the device's WebView exposes `SharedArrayBuffer` for the cross-origin-isolated
page (needs a recent Android System WebView / Chrome). If it does not, the app falls back
silently as described above. Please test on a real device: open a `.odt`, export a PDF.
