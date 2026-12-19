/* Quillo × LibreOffice engine.
   LibreOffice (compiled to WebAssembly, files in ./lo/) does the heavy document work:
     open  : .doc .odt .rtf .txt … -> .docx   (then Quillo's native importer builds the page)
     export: editor .docx -> PDF / ODT / RTF / DOC / TXT  (real vector text, not page screenshots)
   The engine is loaded lazily on first use (it is ~250 MB), runs in a Web Worker and needs
   SharedArrayBuffer (the Android shell serves the app cross-origin isolated).
   If the engine cannot run on this device, QuilloLO.supported() is false and Quillo falls back
   to its previous built-in converters, so no feature is lost. */
(function () {
  'use strict';
  const BASE = new URL('lo/', document.baseURI).href;
  const MIME = {
    pdf: 'application/pdf',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    odt: 'application/vnd.oasis.opendocument.text',
    rtf: 'application/rtf',
    doc: 'application/msword',
    txt: 'text/plain'
  };
  const say = m => { try { if (typeof toast === 'function') toast(m); } catch (e) {} };

  let conv = null, initP = null, filesOk = null, lastPct = -10, queue = Promise.resolve();

  /* can this WebView run the threaded WASM build at all?  The only thing that matters is whether a
     *shared* WebAssembly memory can be created (that is what pthreads need); crossOriginIsolated is
     not reliable across WebView versions, so it is deliberately not used as a gate. */
  let _thr = null;
  const threadsOk = () => {
    if (_thr !== null) return _thr;
    try {
      _thr = typeof Worker === 'function' && typeof SharedArrayBuffer === 'function' &&
        new WebAssembly.Memory({ initial: 1, maximum: 2, shared: true }).buffer instanceof SharedArrayBuffer;
    } catch (e) { _thr = false; }
    return _thr;
  };

  async function haveFiles() {
    if (filesOk !== null) return filesOk;
    try {
      const r = await fetch(BASE + 'browser.js', { method: 'HEAD' });
      filesOk = r.ok;
    } catch (e) { filesOk = false; }
    return filesOk;
  }

  async function init() {
    if (conv) return conv;
    if (initP) return initP;
    initP = (async () => {
      if (!threadsOk()) throw new Error('This WebView has no WebAssembly threads');
      if (!(await haveFiles())) throw new Error('LibreOffice engine files are not bundled in this build');
      say('Starting the LibreOffice engine… (first time can take a while)');
      const m = await import(BASE + 'browser.js');
      const c = new m.WorkerBrowserConverter({
        ...m.createWasmPaths(BASE),
        browserWorkerJs: BASE + 'browser.worker.global.js',
        onProgress: p => {
          if (!p || typeof p.percent !== 'number') return;
          if (p.percent - lastPct >= 10 || p.percent >= 100) {
            lastPct = p.percent;
            say('LibreOffice engine: ' + Math.round(p.percent) + '%');
          }
        }
      });
      await c.initialize();
      conv = c;
      return c;
    })();
    initP.catch(() => { initP = null; });
    return initP;
  }

  const toU8 = d => d instanceof Uint8Array ? d : new Uint8Array(d);

  /* a conversion that never returns must not freeze the app: give up, drop the engine, restart it next time */
  const LIMIT = 90000;
  function reset() {
    const c = conv; conv = null; initP = null;
    try { c && c.destroy && c.destroy().catch(() => {}); } catch (e) {}
  }

  /** Convert document bytes to another format with LibreOffice. Resolves to a Uint8Array. */
  function convert(input, filename, outputFormat, extra) {
    const job = queue.then(async () => {
      const c = await init();
      let timer;
      const stuck = new Promise((_, no) => { timer = setTimeout(() => no(new Error('LibreOffice timed out')), LIMIT); });
      try {
        const r = await Promise.race([
          c.convert(toU8(input), Object.assign({ outputFormat }, extra || {}), filename), stuck]);
        return toU8(r.data);
      } catch (e) {
        if (/timed out/.test(String(e && e.message))) reset();
        throw e;
      } finally { clearTimeout(timer); }
    });
    queue = job.catch(() => {});
    return job;
  }

  window.QuilloLO = {
    MIME,
    /** cheap synchronous check: could the engine run here? (files are probed on first use) */
    supported: () => threadsOk() && filesOk !== false,
    /** async check that also verifies the engine files were bundled */
    available: async () => threadsOk() && await haveFiles(),
    /** true once the engine is loaded and warm */
    ready: () => !!conv,
    /** start loading in the background (e.g. when the Save menu opens) */
    warm: () => { if (!conv && !initP && threadsOk()) init().catch(() => {}); },
    convert,
    toBlob: (bytes, fmt) => new Blob([bytes], { type: MIME[fmt] || 'application/octet-stream' })
  };
})();
