(() => {
  if (window !== window.top) return;
  const boot = () => {
    if (document.documentElement.hasAttribute('data-crawlingo-launcher')) return;
    if (document.getElementById('crawlingo-selector-studio')) return;
    const host = document.createElement('div');
    host.id = 'crawlingo-selector-studio';
    host.style.cssText = 'all:initial;position:fixed;inset:0;z-index:2147483647;pointer-events:none';
    document.documentElement.append(host);
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = `
      <style>
      :host{color-scheme:light}*{box-sizing:border-box}.hidden{display:none!important}
      .panel{--accent:#007f78;--soft:#e6f5f3;--line:#dfe7ed;--ink:#1a2d42;--muted:#586a7d;color-scheme:light;accent-color:var(--accent);pointer-events:auto;position:fixed;bottom:18px;right:18px;width:392px;max-width:calc(100vw - 24px);max-height:calc(100dvh - 36px);overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:#c8d5e0 #fff;scroll-padding:68px 0 56px;border:1px solid #cddbe3;border-radius:16px;background:white;color:var(--ink);box-shadow:0 15px 54px #1a2d4226,0 2px 8px #1a2d4210;font:14px/1.45 Inter,"Segoe UI",system-ui,sans-serif}
      .panel.left{left:18px;right:auto}
      header,.mode,.inline,.studio-options,.source,summary,.required,.fields li,.bar{display:flex;align-items:center;gap:8px}
      header{padding:14px 16px;background:white;position:sticky;top:0;z-index:2;border-bottom:1px solid var(--line)}
      header strong{font-size:19px;letter-spacing:-.9px;white-space:nowrap}header strong span{font-size:13px;font-weight:500;color:var(--muted);letter-spacing:0}header svg{width:30px;height:30px;display:block}
      button,input,select,textarea{font:inherit;color:inherit;min-width:0}button,select,summary{cursor:pointer}button,select,input,textarea{border:1px solid #cedae3;border-radius:8px;padding:9px 10px;background:white}
      button{font-weight:550}button:hover{background:#f0f6f9;border-color:#b3c8d3}button:disabled{opacity:.55;cursor:default}:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
      button.primary,#pause-auto{background:var(--accent);color:white;border-color:var(--accent);font-weight:650}
      button.primary:hover,#pause-auto:hover{background:#006b65}#stop-auto{color:#a43e20;background:#fff6f0;border-color:#f1c4ac}
      .small{font-size:12px;padding:7px 9px}header .small{padding:4px;width:28px;height:28px;font-size:17px;line-height:1.1;color:var(--muted);border:0}
      .phase{margin-left:auto;border-radius:20px;font-size:11px;font-weight:600;color:#006961;background:var(--soft);padding:4px 9px}
      .phase[data-phase=gripping],.phase[data-phase=paused]{color:#964912;background:#fff1e5}
      .body{padding:0 18px 16px}.source,.row-note,.fields code,.preview{font:12px/1.55 ui-monospace,Consolas,monospace}
      .source{color:var(--muted);padding:9px 18px;margin:0 -18px 14px;background:#f7f9fc;border-bottom:1px solid var(--line)}.source span{white-space:nowrap;text-overflow:ellipsis;overflow:hidden}
      .source:before{content:'';width:7px;height:7px;background:#f28b42;border-radius:50%;flex-shrink:0}
      .mode button,.inline>*{flex:1;min-width:0}#auto:disabled,#stop-auto:disabled{display:none}
      #manual .mode{background:#f1f5f8;border-radius:10px;gap:4px;padding:4px}
      #manual .mode button{background:transparent;border:0;font-size:13px;color:var(--muted)}
      #manual .mode button[aria-pressed=true]{background:white;color:#00736b;box-shadow:0 1px 4px #1a2d421a}
      .inline{margin-top:8px}.bar{justify-content:space-between;font-weight:650;margin:0 0 6px}.hint,.notice,.status{font-size:12px;line-height:1.5;color:var(--muted);margin:8px 0}
      #scan,#toggle-spider{color:#00736b;border:0;background:transparent;padding:6px 0}#scan:hover,#toggle-spider:hover{text-decoration:underline}
      .studio-options{font-size:12px;justify-content:space-between;flex-wrap:wrap;margin:12px 0 16px}.studio-options label{display:flex;align-items:center;gap:5px;font-weight:500}.studio-options select,.studio-options input{padding:6px}#limit{width:54px}
      .row-note,.status{overflow-wrap:anywhere;color:#006b65;margin-top:8px}.row-note:empty,.hint:empty{display:none}
      progress{display:block;width:100%;height:5px;appearance:none;border:none;border-radius:5px;overflow:hidden;margin:12px 0 0}
      progress::-webkit-progress-bar{background:#e3ecef}progress::-webkit-progress-value{background:var(--accent)}
      details{border-top:1px solid var(--line);margin-top:14px}summary{padding:13px 0 0;font-weight:600;font-size:14px;justify-content:space-between}
      summary:after{content:'+';font-size:17px;color:var(--accent)}details[open]>summary:after{content:'−'}details[open]>summary{padding-bottom:10px}
      .label{display:block;font-size:12px;font-weight:600;margin:12px 0 5px}.required{font-size:13px;margin:10px 0}
      .input,.preview{display:block;width:100%;padding:9px 10px;font-size:13px}
      .preview{background:#f7f9fc;border:1px solid var(--line);border-radius:8px;white-space:pre-wrap;max-height:128px;overflow:auto;overflow-wrap:anywhere;margin:10px 0}
      .pair{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px}#attribute{margin-top:8px}
      .fields{list-style:none;margin:10px 0;padding:0}.fields li{padding:9px 0;border-top:1px solid var(--line)}.fields li span{flex:1;min-width:0;overflow-wrap:anywhere}.fields code{display:block;color:var(--muted)}
      #record-count{background:var(--soft);color:#006b65;border-radius:6px;padding:3px 6px;margin-right:auto;font:12px ui-monospace,monospace}
      #auto-results{overflow:auto;max-height:min(32dvh,300px);scrollbar-width:thin}#auto-results details{margin-top:8px}
      #auto-results summary{font-size:13px;font-weight:500;overflow-wrap:anywhere;padding-top:7px}
      #auto-results p{color:var(--muted);font-size:12px;overflow-wrap:anywhere;white-space:pre-wrap;margin:4px 0}
      #auto-results code{display:block;color:#00736b;overflow-wrap:anywhere;font-size:11px}
      #status{position:sticky;bottom:0;background:var(--soft);margin:10px 0 0;padding:8px;max-height:72px;overflow:auto;border-radius:6px}
      .panel:has(#manual[open]) .collection,.panel:has(#results[open]) .collection> :is(.bar,#group,.hint,.studio-options){display:none}
      .panel:has(#results[open]) #auto{display:none}
      .panel:has(#results[open]) #collection-progress{margin-top:4px}
      #manual[open],.panel:has(#manual[open]) #results{border-top:0;margin-top:0}
      #manual[open]>summary{padding-top:0}
      @media(max-width:700px){.panel,.panel.left{left:12px;right:12px;bottom:12px;width:auto;max-height:52dvh}.panel.left{top:12px;bottom:auto}.body{padding:0 12px 12px}.source{margin:0 -12px 8px;padding:7px 12px}header{padding:10px 12px;gap:5px}header strong{font-size:17px}.spider{width:104px!important;height:104px!important}.studio-options{margin:8px 0}.phase{padding:3px 6px}}
      @media(max-width:375px){header strong span{display:none}.pair{display:block}.studio-options{gap:5px}.studio-options label{gap:3px}.studio-options select,.studio-options input{padding:6px 3px}#limit{width:42px}}
      @media(max-height:500px){.panel{max-height:65dvh}}
      .outline{position:fixed;pointer-events:none;border:2px solid #00877f;box-shadow:0 0 0 1px #ffffffaa;border-radius:4px;will-change:transform;width:0;height:0}.match{position:fixed;pointer-events:none;border:1px dashed #00877f;border-radius:3px}.spider{position:fixed;width:144px;height:144px;color:#1a2d42;will-change:transform;pointer-events:none;filter:drop-shadow(0 0 1px #fff) drop-shadow(0 3px 3px #0004)}.spider svg{width:100%;height:100%;overflow:visible}.spider .leg{transform-origin:16px 18px;animation:scuttle 1600ms ease-in-out infinite alternate}.spider .leg.even{animation-delay:-1600ms}.spider .body-shape{transform-origin:16px 18px;animation:breathe 1200ms ease-in-out infinite alternate}.spider .silk{stroke:#718b88;stroke-width:.45;opacity:0;fill:none}.spider.catching .body-shape{animation:grab 560ms ease-out}.spider.catching .silk{animation:web-catch 650ms ease-out}.outline.catching{animation:catch-glow 650ms ease-out}.badge{position:fixed;background:#1a2d42;color:#fff;padding:3px 7px;border-radius:4px;font:11px ui-monospace,monospace;pointer-events:none;max-width:260px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      @keyframes scuttle{from{transform:rotate(-6deg)}to{transform:rotate(6deg)}}@keyframes breathe{from{transform:translateY(-.4px)}to{transform:translateY(.4px)}}@keyframes grab{0%{transform:translateY(-3px) scale(.95)}45%{transform:translateY(3px) scale(1.12)}100%{transform:translateY(0) scale(1)}}@keyframes web-catch{0%{opacity:0;stroke-dasharray:0 80}35%{opacity:.9;stroke-dasharray:80 0}100%{opacity:0;stroke-dasharray:80 0}}@keyframes catch-glow{35%{box-shadow:0 0 0 5px #00877f44}100%{box-shadow:0 0 0 1px #ffffffaa}}
      .reach{position:fixed;inset:0;width:100vw;height:100vh;overflow:visible;pointer-events:none;filter:drop-shadow(0 0 1px #fff) drop-shadow(0 2px 2px #0003)}.reach path{fill:none;stroke:#1a2d42;stroke-width:4;stroke-linecap:round;stroke-linejoin:round}.spider .leg.active-reach{visibility:hidden}
      .spider{left:50%;top:50%;transform:translate(-50%,-50%);}
      @media(prefers-reduced-motion:reduce){.spider *,.spider.catching *,.outline.catching{animation:none!important}}
      .contact{position:fixed;pointer-events:none;width:18px;height:18px;border-radius:50%;border:2px solid #9d460d;background:#f28b42;box-shadow:0 0 0 5px #f28b4255;transform:translate(-50%,-50%)}
      .spider.catching .body-shape,.spider.catching .silk,.outline.catching{animation-duration:var(--catch-time)}
      :host(.still) .spider *,:host(.still) .outline,:host(.still) .spider.catching *{animation:none!important}
      #record-count{font-variant-numeric:tabular-nums}

      </style>
      <div class="outline hidden"></div><div class="spider hidden" aria-hidden="true"></div><div class="badge hidden"></div><div class="contact hidden" aria-hidden="true"></div>
      <section class="panel" aria-label="Crawlingo selector inspector">
        <header><span class="logo" aria-hidden="true"></span><strong>crawlingo <span>Studio</span></strong><span id="phase" class="phase" data-phase="idle">Ready</span><button class="small" id="dock" title="Move panel" aria-label="Move panel">⇄</button><button class="small" id="minimize" aria-label="Collapse inspector" aria-expanded="true">−</button></header>
        <div class="body">
          <div class="source"><span id="source-host"></span></div>
          <div class="collection">
          <div class="bar"><label for="group">Record group</label><button id="scan" class="small">Scan page</button></div>
          <select id="group" class="input" aria-label="Record group"><option value="">Detect automatically</option></select>
          <p class="hint" id="scan-info">Scan the page to compare groups before collecting.</p>
          <div class="studio-options"><label for="pace">Speed <select id="pace"><option value="gentle">Gentle</option><option value="normal" selected>Normal</option><option value="quick">Quick</option><option value="instant">Instant</option></select></label><label for="limit">Limit <input id="limit" type="number" min="1" max="30" value="30"></label><button id="toggle-spider" class="small" aria-pressed="true">Hide spider</button></div>
          <div class="mode"><button class="primary" id="auto">Watch spider collect</button><button id="pause-auto" class="hidden">Pause</button><button id="stop-auto" disabled>Stop</button></div>
          <p class="hint">Save up to 30 rows locally as JSON and JSONL.</p>
          <progress id="collection-progress" class="hidden" max="30" value="0" aria-label="Records collected"></progress>
          <div id="auto-progress" class="row-note" role="status" aria-live="polite"></div>
          </div>
          <details id="results" class="hidden"><summary>Collected records <span id="record-count">0</span></summary>
          <input class="input" id="search" type="search" placeholder="Search titles, text or URLs" aria-label="Search records">
          <div id="auto-results" class="hidden"></div>
          <p class="hint hidden" id="no-results">No records match your search.</p>
          <div class="inline"><button id="copy-data" class="small">Copy JSON</button>
          <button id="save-preview" class="small hidden">Save files</button></div><p id="review-status" class="hint" role="status"></p>
          </details>
          <details id="manual"><summary>Choose fields & export a job</summary>
          <div class="mode"><button id="pick" aria-pressed="true">◎ Pick element</button><button id="browse" aria-pressed="false">↗ Browse page</button></div>
          <p class="hint">Click an element to inspect it. Press Esc to switch modes.</p>
          <div class="inline"><button id="parent" class="small" disabled>Select parent ↑</button><button id="rows" class="small" disabled>Use as rows</button></div>
          <label class="label" for="row">Row selector · optional</label><input class="input" id="row" placeholder="e.g. article.product" autocomplete="off" spellcheck="false">
          <div class="inline"><button class="small" id="apply-row">Apply rows</button><button class="small" id="clear-row">Clear rows</button></div>
          <div class="row-note" id="row-status">One record per page</div>
          <label class="label" for="selector">Field selector</label><input class="input" id="selector" placeholder="Pick an element on the page" autocomplete="off" spellcheck="false">
          <div class="inline"><button class="small" id="test">Preview matches</button><button class="small" id="copy-selector">Copy selector</button></div>
          <label class="label" for="name">Dataset field name</label><input class="input" id="name" placeholder="title" value="title" maxlength="64" autocomplete="off">
          <div class="pair"><div><label class="label" for="extract">Extract</label><select class="input" id="extract"><option value="text">Text</option><option value="attr:href">Link · href</option><option value="attr:src">Image · src</option><option value="attr:title">Attribute · title</option><option value="custom">Other attribute…</option></select>
          <input class="input hidden" id="attribute" aria-label="Attribute name" placeholder="data-id" autocomplete="off">
          </div><div><label class="label" for="type">Validate as</label><select class="input" id="type"><option value="string">Text</option><option value="integer">Integer</option><option value="float">Decimal number</option><option value="boolean">Boolean</option></select></div></div>
          <label class="required"><input type="checkbox" id="required" checked>Required field</label>
          <div class="preview" id="preview">Pick an element to see its value.</div>
          <div class="inline"><button class="primary" id="add">+ Add field</button><button id="cancel-edit" class="hidden">Cancel edit</button></div>
          <ul class="fields" id="fields" aria-label="Dataset fields"></ul>
          <div class="pair"><div><label class="label" for="format">Job output</label>
          <select class="input" id="format"><option value="jsonl">JSONL</option><option value="csv">CSV</option></select>
          </div><div><label class="label" for="render">Job rendering</label>
          <select class="input" id="render"><option value="http">HTTP only</option><option value="fallback">HTTP with Chromium fallback</option><option value="browser">Always use Chromium</option></select></div></div>
          <p id="render-hint" class="hint hidden">Requires a browser build. The job waits up to 5 seconds for selected rows and finite animations.</p>
          <div class="inline"><button id="copy-job">Copy job JSON</button><button class="primary" id="export">Export files</button></div>
          <p class="status" id="status" role="status" aria-live="polite">Ready · top-level page only</p>
          <p class="notice">Jobs start a new session and may receive different HTML. Selectors support tags, classes, IDs, descendant spaces and positive :nth-child(N). Iframes and shadow-root content are not supported. Navigation starts a new selection.</p>
          </details>
          <textarea id="copy-fallback" aria-label="Copy manually" readonly class="hidden input" rows="4"></textarea>
        </div>
      </section>`;
    const svg = '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"><g class="silk"><path d="M16 21 0 32M16 21 8 36M16 21 24 36M16 21 32 32M6 28Q16 31 26 28M3 30Q16 36 29 30"/></g><path class="leg" d="M12 13 7 9 6 3 3 1"/><path class="leg even" d="M11 16 5 13 2 7 0 6"/><path class="leg" d="M11 19 4 21 2 27 0 29"/><path class="leg even" d="M13 22 8 26 8 30 6 32"/><path class="leg even" d="M20 13 25 9 26 3 29 1"/><path class="leg" d="M21 16 27 13 30 7 32 6"/><path class="leg even" d="M21 19 28 21 30 27 32 29"/><path class="leg" d="M19 22 24 26 24 30 26 32"/><g class="body-shape"><ellipse cx="16" cy="20" rx="5" ry="7" fill="currentColor"/><ellipse cx="16" cy="11" rx="3.5" ry="4" fill="currentColor"/><path d="M14 7 13 5M18 7 19 5"/><path d="M14 18Q16 16 18 18M14 21Q16 19 18 21" stroke="#f28b42" stroke-width="1.1"/><circle cx="14.8" cy="10" r=".65" fill="#fff" stroke="none"/><circle cx="17.2" cy="10" r=".65" fill="#fff" stroke="none"/></g></svg>';
    root.querySelector('.logo').innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" fill="none">
  <rect x=".5" y=".5" width="39" height="39" rx="10" fill="#E6F5F3" stroke="#C4E5E0"/>
  <path d="M30.3 10.9a13.3 13.3 0 1 0 1.1 16.8" stroke="#00877F" stroke-width="3.6" stroke-linecap="round"/>
  <path d="m19.4 22.1-4.8 4.6v4.2m7.3-7.6-2.1 6.4m5.1-7.9 5 3.3v4.3M18.6 18l-4.9-2.6m10.4 1.8 4.9-3.1" stroke="#1A2D42" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="22" cy="19.5" r="6.4" fill="#1A2D42"/>
  <circle cx="22" cy="18.9" r="3.3" fill="#F28B42"/>
</svg>`;
    root.querySelector('.spider').innerHTML = svg;
    const $ = id => root.getElementById(id);
    $('source-host').textContent = location.host;
    const outline = root.querySelector('.outline');
    const spider = root.querySelector('.spider');
    const reach = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    reach.setAttribute('class', 'reach hidden'); reach.setAttribute('aria-hidden', 'true');
    const reachLeg = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    reach.append(reachLeg);
    const restingLegs = [...spider.querySelectorAll('.leg')];
    spider.before(reach);
    const badge = root.querySelector('.badge');
    let picking = true, selected = null, hovered = null, rowSelector = '', matches = [], fields = [];
    let point = null, lastUrl = location.href, frameId, catchTimer;
    let catchStarted = 0;
    let activeLeg = 0;
    let catchDuration = 1200, showSpider = true;
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    let collecting = false, runId = 0, collected = [];
    const boxes = [];
    const contact = root.querySelector('.contact');
    const instant = () => reducedMotion.matches || $('pace').value === 'instant';
    let paused = false, resumeWaiter;
    function setPaused(value) {
      paused = value;
      $('pause-auto').textContent = value ? 'Resume' : 'Pause';
      if (value) {
        endCatch();
        $('auto-progress').textContent = 'Paused after ' + collected.length + ' records.';
      } else {
        resumeWaiter?.();
        resumeWaiter = undefined;
      }
      requestDraw();
    }
    function endCatch() {
      clearTimeout(catchTimer);
      for (const node of [spider, outline]) node.classList.remove('catching');
      requestDraw();
    }
    function updateMotion() {
      host.classList.toggle('still', instant());
      if (instant()) endCatch();
    }
    reducedMotion.addEventListener('change', updateMotion);
    $('pace').onchange = updateMotion;
    $('pause-auto').onclick = () => setPaused(!paused);
    function setRunning(value) {
      collecting = value;
      setPaused(false);
      $('auto').disabled = value;
      $('stop-auto').disabled = !value;
      $('limit').disabled = value;
      $('scan').disabled = value;
      $('group').disabled = value;
      $('save-preview').disabled = value;
      $('pause-auto').classList.toggle('hidden', !value);
    }
    const say = message => { $('status').textContent = message; };
    function phase(label) {
      if ($('phase').textContent !== label) { $('phase').textContent = label; $('phase').dataset.phase = label.toLowerCase(); }
    }
    const validName = value => /^[a-zA-Z_][\w-]*$/.test(value);
    function supported(selector) {
      const atom = /^(?:[a-zA-Z][\w-]*|\*)?(?:(?:[.#][a-zA-Z_][\w-]*)|(?::nth-child\([1-9][0-9]*\)))*$/;
      return !!selector.trim() && selector.length <= 2048 && selector.trim().split(/\s+/).every(part => atom.test(part));
    }
    function find(selector, scope = document) {
      if (!supported(selector)) throw new Error('Use tags, classes, IDs, spaces and positive :nth-child(N).');
      const found = [...scope.querySelectorAll(selector)].filter(el => el !== host && !host.contains(el));
      if (scope instanceof Element && scope.matches(selector)) found.unshift(scope);
      return found;
    }
    function simple(el) {
      return el.localName + [...el.classList].filter(validName).slice(0, 3).map(c => '.' + c).join('');
    }
    function selectorFor(el, scope = document, repeated = false) {
      if (el.getRootNode() !== document) throw new Error('Shadow-root elements are not supported.');
      const candidates = [simple(el)];
      if (el.id && validName(el.id)) candidates.push('#' + el.id);
      candidates.push(el.localName);
      for (const candidate of candidates) {
        const found = find(candidate, scope);
        if ((repeated && found.includes(el)) || (found.length === 1 && found[0] === el)) return candidate;
      }
      const parts = [];
      for (let cursor = el; cursor && cursor !== scope; cursor = cursor.parentElement) {
        const position = cursor.parentElement ? [...cursor.parentElement.children].indexOf(cursor) + 1 : 1;
        parts.unshift(cursor.localName + ':nth-child(' + position + ')');
        const candidate = parts.join(' ');
        const found = find(candidate, scope);
        if (found.length === 1 && found[0] === el) return candidate;
      }
      if (scope === el) return simple(el);
      throw new Error('Could not generate a selector; choose a different element.');
    }
    const extractType = () => $('extract').value === 'custom' ? 'attr:' + $('attribute').value.trim() : $('extract').value;
    function preview() {
      const selector = $('selector').value.trim();
      const scopes = rowSelector ? find(rowSelector) : [document];
      const type = extractType();
      if (type !== 'text' && !/^attr:[a-zA-Z_][\w:.-]*$/.test(type)) throw new Error('Enter an attribute name, such as data-id.');
      let total = 0;
      matches = [];
      const values = [];
      for (const scope of scopes) {
        const found = find(selector, scope);
        total += found.length;
        matches.push(...found.slice(0, Math.max(0, 40 - matches.length)));
        if (values.length < 5) {
          const value = type === 'text' ? found.map(el => el.textContent || '').join(' ').replace(/\s+/g, ' ').trim() : found[0]?.getAttribute(type.slice(5)) || '';
          values.push(value ? value.slice(0, 350) : '(missing)');
        }
      }
      requestDraw();
      $('preview').textContent = values.map((value, i) => (rowSelector ? 'Row ' + (i + 1) + ': ' : '') + value).join('\n\n') || 'No matching rows.';
      say(total + ' element matches across ' + scopes.length + ' record scope(s). Showing up to 5 values / 40 outlines.');
      return total;
    }
    function select(el) {
      if (!(el instanceof Element) || el === host) return;
      selected = el;
      hovered = null;
      $('parent').disabled = !el.parentElement || el.parentElement === document.documentElement;
      $('rows').disabled = false;
      const scope = rowSelector ? el.closest(rowSelector) : document;
      if (!scope) { $('selector').value = ''; matches = []; throw new Error('Choose a field inside one of the selected rows.'); }
      $('selector').value = selectorFor(el, scope);
      preview();
      beginCatch();
    }
    function legPoints(index, body) {
      const joints = [[12,13],[11,16],[11,19],[13,22],[20,13],[21,16],[21,19],[19,22]];
      const tips = [[3,1],[0,6],[0,29],[6,32],[29,1],[32,6],[32,29],[26,32]];
      const point = coordinates => ({ x: body.left + coordinates[0] * body.width / 32, y: body.top + coordinates[1] * body.height / 32 });
      return { joint: point(joints[index]), tip: point(tips[index]) };
    }
    function nearestEdge(point, rect) {
      const x = Math.max(rect.left, Math.min(rect.right, point.x));
      const y = Math.max(rect.top, Math.min(rect.bottom, point.y));
      // Inside the box, choose its closest boundary instead of grabbing empty space.
      if (point.x >= rect.left && point.x <= rect.right && point.y >= rect.top && point.y <= rect.bottom) {
        return [{ x: rect.left, y }, { x: rect.right, y }, { x, y: rect.top }, { x, y: rect.bottom }]
          .sort((a, b) => Math.hypot(a.x - point.x, a.y - point.y) - Math.hypot(b.x - point.x, b.y - point.y))[0];
      }
      return { x, y };
    }
    function beginCatch() {
      endCatch();
      if (instant() || !showSpider) return 0;
      if (selected?.isConnected) {
        const rect = selected.getBoundingClientRect(), body = spider.getBoundingClientRect();
        let distance = Infinity;
        restingLegs.forEach((leg, index) => {
          const { tip } = legPoints(index, body), edge = nearestEdge(tip, rect);
          const candidate = Math.hypot(tip.x - edge.x, tip.y - edge.y);
          if (candidate < distance) { distance = candidate; activeLeg = index; }
        });
      }
      catchDuration = { gentle: 1800, normal: 1200, quick: 800 }[$('pace').value];
      host.style.setProperty('--catch-time', catchDuration + 'ms');
      catchStarted = performance.now();
      for (const node of [spider, outline]) node.classList.remove('catching');
      // Restart the short capture animation even when selecting the same element.
      void spider.offsetWidth;
      for (const node of [spider, outline]) node.classList.add('catching');
      catchTimer = setTimeout(endCatch, catchDuration);
      return catchDuration;
    }
    function guard(fn) {
      return (...args) => {
        try { fn(...args); }
        catch (error) { matches = []; requestDraw(); say(error.message); }
      };
    }
    function mode(value) {
      if (collecting) stopCollection();
      requestDraw();
      picking = value; hovered = null;
      $('pick').setAttribute('aria-pressed', String(value));
      $('browse').setAttribute('aria-pressed', String(!value));
      say(value ? 'Pick mode · click an element to pin it.' : 'Browse mode · links and controls work normally.');
    }
    function applyRows(value) {
      const next = value.trim();
      const rows = next ? find(next) : [];
      if (next && !rows.length) throw new Error('No matching rows. Check the selector before applying it.');
      if (fields.length && next !== rowSelector) throw new Error('Remove saved fields before changing their row scope.');
      rowSelector = next;
      $('row').value = next;
      $('row-status').textContent = next ? rows.length + ' rows · ' + next : 'One record per page';
      resetGroups();
      if (selected?.isConnected && (!next || selected.closest(next))) select(selected);
      else {
        selected = null;
        $('parent').disabled = $('rows').disabled = true;
        matches = rows.slice(0, 40);
        requestDraw();
      }
    }
    let editing = null;
    function editField(field) {
      editing = field;
      $('cancel-edit').classList.toggle('hidden', !field);
      $('add').textContent = field ? 'Update field' : '+ Add field';
      $('name').value = field?.name ?? 'title';
      $('selector').value = field?.selector ?? '';
      $('required').checked = field?.required ?? true;
      $('type').value = field?.data_type ?? 'string';
      const type = field?.extract_type ?? 'text';
      const custom = ![...$('extract').options].some(option => option.value === type);
      $('extract').value = custom ? 'custom' : type;
      $('attribute').value = custom ? type.slice(5) : '';
      $('attribute').classList.toggle('hidden', !custom);
      $('preview').textContent = 'Pick an element to see its value.';
      if (field) {
        $('name').focus();
        preview();
      }
    }
    $('cancel-edit').onclick = () => editField(null);
    function renderFields() {
      $('fields').replaceChildren();
      fields.forEach((field, index) => {
        const li = document.createElement('li');
        const label = document.createElement('span');
        label.textContent = field.name + (field.required ? ' *' : '');
        const code = document.createElement('code'); code.textContent = field.selector + ' → ' + field.extract_type; label.append(code);
        const remove = document.createElement('button'); remove.className = 'small'; remove.textContent = '×'; remove.setAttribute('aria-label', 'Remove ' + field.name);
        const edit = document.createElement('button');
        edit.textContent = 'Edit'; edit.className = 'small'; edit.setAttribute('aria-label', 'Edit ' + field.name);
        edit.onclick = guard(() => editField(field));
        remove.onclick = () => {
          if (editing === field) editField(null);
          fields.splice(index, 1);
          renderFields();
        };
        li.append(label, edit, remove); $('fields').append(li);
      });
    }
    function job() {
      if (editing) throw new Error('Update the field or cancel the edit first.');
      if (!fields.length) throw new Error('Add a field first.');
      const render = $('render').value;
      if (render !== 'http' && !rowSelector) throw new Error('Apply a row selector before enabling browser rendering.');
      const browser = render === 'http' ? {} : { [render === 'browser' ? 'browser_render' : 'browser_fallback']: true, browser_wait_ms: 5000 };
      return { ...browser, urls_file: 'urls.txt', output_dir: 'datasets/selected', ...(rowSelector ? { row_selector: rowSelector } : {}), fields, concurrency: 2, respect_robots: true, format: $('format').value };
    }
    async function copy(text, report = say) {
      const fallback = $('copy-fallback');
      fallback.classList.add('hidden');
      const url = location.href;
      try {
        await navigator.clipboard.writeText(text);
        if (location.href === url) report('Copied to clipboard.');
      } catch {
        if (location.href !== url) return;
        fallback.value = text;
        fallback.classList.remove('hidden');
        fallback.focus(); fallback.select();
        report('Clipboard unavailable. Copy the selected text manually.');
      }
    }
    $('dock').onclick = () => root.querySelector('.panel').classList.toggle('left');
    $('copy-data').onclick = () => copy(JSON.stringify(collected, null, 2), message => { $('review-status').textContent = message; });
    $('render').onchange = () => $('render-hint').classList.toggle('hidden', $('render').value === 'http');
    $('pick').onclick = () => mode(true);
    $('toggle-spider').onclick = () => {
      showSpider = !showSpider; requestDraw();
      $('toggle-spider').textContent = showSpider ? 'Hide spider' : 'Show spider';
      $('toggle-spider').setAttribute('aria-pressed', String(showSpider));
    };
    $('manual').ontoggle = () => {
      if ($('manual').open) {
        $('results').open = false;
        if (collecting) stopCollection();
      }
      root.querySelector('.panel').scrollTop = 0;
      mode($('manual').open);
    };
    $('results').ontoggle = () => {
      if ($('results').open) $('manual').open = false;
      root.querySelector('.panel').scrollTop = 0;
    };
    $('browse').onclick = () => mode(false);
    $('parent').onclick = guard(() => select(selected.parentElement));
    $('rows').onclick = guard(() => applyRows(selectorFor(selected, document, true)));
    $('apply-row').onclick = guard(() => applyRows($('row').value));
    $('clear-row').onclick = guard(() => applyRows(''));
    $('test').onclick = guard(preview);
    $('extract').onchange = guard(() => { $('attribute').classList.toggle('hidden', $('extract').value !== 'custom'); if ($('selector').value) preview(); });
    $('copy-selector').onclick = guard(() => { if (!supported($('selector').value)) throw new Error('Pick or enter a supported selector first.'); void copy($('selector').value); });
    $('copy-job').onclick = guard(() => { void copy(JSON.stringify(job(), null, 2)); });
    $('add').onclick = guard(() => {
      const name = $('name').value.trim();
      if (!/^[a-zA-Z][a-zA-Z0-9_]{0,63}$/.test(name)) throw new Error('Use a field name starting with a letter, then letters, numbers or underscores.');
      if (fields.some(field => field !== editing && field.name === name)) throw new Error('This field name already exists.');
      if (!editing && fields.length >= 50) throw new Error('This inspector supports up to 50 fields.');
      if (!preview()) throw new Error('The selector has no matches.');
      const field = { name, selector: $('selector').value.trim(), extract_type: extractType(), required: $('required').checked, data_type: $('type').value };
      const action = editing ? 'Updated ' : 'Added ';
      if (editing) fields[fields.indexOf(editing)] = field;
      else fields.push(field);
      editField(null);
      renderFields(); say(action + name + '. Pick the next field or export.');
    });
    $('export').onclick = async () => {
      try {
        const config = job();
        if (typeof window.__crawlingoExport !== 'function') throw new Error('Start this page through the Selector Studio CLI to export files.');
        $('export').disabled = true;
        say(await window.__crawlingoExport(config));
      } catch (error) { say(error.message); }
      finally { $('export').disabled = false; }
    };
    $('minimize').onclick = () => {
      const collapsed = root.querySelector('.body').classList.toggle('hidden');
      if (!collecting && $('manual').open) mode(!collapsed);
      $('minimize').textContent = collapsed ? '+' : '−';
      $('minimize').setAttribute('aria-expanded', String(!collapsed));
      $('minimize').setAttribute('aria-label', collapsed ? 'Expand inspector' : 'Collapse inspector');
    };
    const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
    function stopCollection() {
      runId++;
      setRunning(false);
      endCatch();
      $('auto-progress').textContent = 'Stopped. ' + collected.length + ' records kept for review.';
      $('save-preview').classList.toggle('hidden', !collected.length);
    }
    let groupsFound = [];
    function resetGroups() {
      groupsFound = [];
      $('group').replaceChildren(new Option(rowSelector ? 'Manual rows · ' + rowSelector : 'Detect automatically', ''));
      $('scan-info').textContent = 'Scan the page to compare groups before collecting.';
    }
    const visibleRow = el => el.isConnected && el.checkVisibility({ visibilityProperty: true }) && el.getClientRects().length;
    function detectGroups() {
      if (rowSelector) {
        const rows = find(rowSelector).filter(visibleRow);
        return rows.length ? [rows] : [];
      }
      // Prefer repeated siblings in content regions over navigation or arbitrary containers.
      const groups = new Map();
      const nodes = document.querySelectorAll('article, tr, li, div[class], [role="listitem"]');
      for (let i = 0; i < Math.min(5000, nodes.length); i++) {
        const el = nodes[i];
        if (el.closest('nav,header,footer,aside,[role="navigation"],#crawlingo-selector-studio') || !visibleRow(el)) continue;
        const text = (el.textContent || '').trim();
        if (text.length < 2 || text.length > 12000 || !el.matches('article,li,[role=listitem]') && !el.querySelector('a,h2,h3,td')) continue;
        if (el.localName === 'div' && !el.matches('[role=listitem]') && !el.querySelector('a,h2,h3')) continue;
        const parent = el.parentElement;
        if (!groups.has(parent)) groups.set(parent, new Map());
        const key = el.localName === 'div' ? simple(el) : el.localName, siblings = groups.get(parent);
        if (!siblings.has(key)) siblings.set(key, []);
        siblings.get(key).push(el);
      }
      const candidates = [...groups.values()].flatMap(group => [...group.values()]).filter(group => group.length >= 3);
      candidates.sort((a, b) => {
        const score = group => Math.min(group.length, 30) * (group[0].closest('main,[role="main"]') ? 2 : 1) * (group[0].localName === 'div' ? 0.5 : 1);
        return score(b) - score(a);
      });
      return candidates.slice(0, 20);
    }
    function showGroup() {
      matches = (groupsFound[Number($('group').value)] || []).slice(0, 30);
      $('scan-info').textContent = matches.length ? 'Highlighted ' + matches.length + ' sample rows. Choose a group or start collecting.' : 'No group found. Choose fields and apply a row selector.';
      requestDraw();
    }
    $('scan').onclick = guard(() => {
      resetGroups();
      groupsFound = detectGroups();
      groupsFound.forEach((group, index) => {
        const first = group[0];
        const example = first.innerText.replace(/\s+/g, ' ').trim().slice(0, 32);
        $('group').add(new Option(group.length + ' × ' + first.localName + ' · ' + example, String(index)));
      });
      if (groupsFound.length) $('group').value = '0';
      showGroup();
    });
    $('group').onchange = showGroup;
    function detectRecords() {
      const choice = $('group').value;
      const group = choice === '' ? detectGroups()[0] : groupsFound[Number(choice)];
      return group?.filter(visibleRow).slice(0, 30) || [];
    }
    function appendRecord(record) {
      const item = document.createElement('details');
      const summary = document.createElement('summary');
      summary.textContent = collected.length + '. ' + (record.title || record.text.slice(0, 120));
      const text = document.createElement('p');
      text.textContent = record.text;
      const url = document.createElement('code');
      url.textContent = record.url || 'No web link';
      item.append(summary, text, url);
      $('auto-results').append(item);
      if ($('search').value) filterResults();
    }
    function filterResults() {
      const query = $('search').value.trim().toLowerCase();
      let shown = 0;
      for (const item of $('auto-results').children) {
        item.hidden = !item.textContent.toLowerCase().includes(query);
        if (!item.hidden) shown++;
      }
      $('no-results').classList.toggle('hidden', shown > 0);
    }
    $('search').oninput = filterResults;
    async function waitForScroll(row) {
      let lastTop = row.getBoundingClientRect().top, steady = 0;
      const until = performance.now() + 900;
      while (performance.now() < until && !paused && collecting && steady < 3) {
        await pause(40);
        const top = row.getBoundingClientRect().top;
        steady = Math.abs(top - lastTop) < 0.5 ? steady + 1 : 0;
        lastTop = top;
      }
    }
    async function saveCollected() {
      if (!collected.length) throw new Error('No records collected yet.');
      if (typeof window.__crawlingoSavePreview !== 'function') throw new Error('Use the Selector Studio launcher to save data.');
      $('save-preview').disabled = true;
      const id = runId;
      try {
        const message = await window.__crawlingoSavePreview(collected);
        if (id === runId) $('auto-progress').textContent = message;
      }
      finally { $('save-preview').disabled = false; }
    }
    $('save-preview').onclick = () => { void saveCollected().catch(error => { $('auto-progress').textContent = error.message; }); };
    $('stop-auto').onclick = stopCollection;
    root.addEventListener('click', event => {
      if (collecting && event.target.closest('#manual button')) stopCollection();
    }, true);
    $('auto').onclick = async () => {
      if (collecting) return;
      if (!$('limit').value || !$('limit').reportValidity()) {
        $('auto-progress').textContent = 'Choose a row limit from 1 to 30.';
        return;
      }
      const limit = $('limit').valueAsNumber;
      mode(false);
      $('results').open = false;
      $('search').value = ''; $('review-status').textContent = '';
      $('no-results').classList.add('hidden');
      const id = ++runId, startUrl = location.href;
      setRunning(true);
      collected = []; matches = [];
      const current = () => collecting && id === runId && startUrl === location.href;
      async function ready() {
        if (current() && paused) await new Promise(resolve => { resumeWaiter = resolve; });
        return current();
      }
      $('collection-progress').value = 0; $('collection-progress').classList.remove('hidden');
      $('results').classList.add('hidden'); $('record-count').textContent = '0';
      $('auto-progress').textContent = 'Looking for records…';
      $('auto-results').textContent = ''; $('auto-results').classList.remove('hidden');
      $('save-preview').classList.add('hidden');
      try {
        let rows = detectRecords();
        // A bounded wait gives client-rendered lists time to appear.
        for (let attempt = 0; !rows.length && attempt < 8; attempt++) {
          await pause(250);
          if (!await ready()) return;
          rows = detectRecords();
        }
        rows = rows.slice(0, limit);
        if (!rows.length) throw new Error('No repeated records found. Select a record and use “Use as rows”, then try again.');
        $('collection-progress').max = rows.length;
        for (let index = 0; index < rows.length; index++) {
          if (!await ready()) return;
          const row = rows[index];
          if (!visibleRow(row)) continue;
          selected = row; hovered = null;
          $('auto-progress').textContent = 'Reaching for record ' + (index + 1) + ' of ' + rows.length + '…';
          if (!instant()) {
            row.scrollIntoView({ behavior: 'smooth', block: 'center' });
            await waitForScroll(row);
          }
          if (!await ready()) return;
          if (!visibleRow(row)) continue;
          await pause(beginCatch());
          if (!await ready()) return;
          endCatch();
          if (!visibleRow(row)) continue;
          const link = row.matches('a[href]') ? row : row.querySelector('a[href]');
          const raw = link?.getAttribute('href')?.trim();
          const href = raw && !raw.startsWith('#') ? URL.parse(raw, document.baseURI) : null;
          const record = {
            title: (row.querySelector('h1,h2,h3,h4,td')?.innerText || link?.innerText || '').trim().slice(0, 1000),
            text: (row.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 12000),
            url: href && !href.username && !href.password && ['http:', 'https:'].includes(href.protocol) ? href.href.slice(0, 12000) : '',
          };
          if (!record.text && !record.title && !record.url) continue;
          collected.push(record); matches.push(row);
          $('results').classList.remove('hidden'); $('record-count').textContent = String(collected.length);
          $('collection-progress').value = collected.length;
          appendRecord(record);
          $('auto-progress').textContent = 'Caught ' + collected.length + ' / ' + rows.length + ' records.';
          $('save-preview').classList.remove('hidden');
        }
        if (!current()) return;
        $('pause-auto').classList.add('hidden');
        $('stop-auto').disabled = true;
        if (!collected.length) throw new Error('Rows disappeared or were empty. Scan the page again.');
        if (rows.length > collected.length) $('review-status').textContent = (rows.length - collected.length) + ' missing or empty rows skipped.';
        await saveCollected();
      } catch (error) {
        if (current()) $('auto-progress').textContent = error.message;
      } finally {
        if (id === runId) setRunning(false);
      }
    };
    document.addEventListener('pointermove', event => {
      if (!picking) return;
      requestDraw();
      point = { x: event.clientX, y: event.clientY };
      hovered = picking && !event.composedPath().includes(host) ? event.target : null;
    }, true);
    document.addEventListener('click', event => {
      if (!picking || event.composedPath().includes(host)) return;
      event.preventDefault(); event.stopImmediatePropagation();
      guard(select)(event.target);
    }, true);
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && (picking || collecting || $('manual').open)) {
        event.preventDefault(); mode(!picking && !collecting);
      }
    }, true);
    document.addEventListener('scroll', () => {
      requestDraw();
      if (picking && point) {
        const el = document.elementFromPoint(point.x, point.y);
        hovered = el === host ? null : el;
      }
    }, { capture: true, passive: true });
    function box(el, node) {
      const rect = el.getBoundingClientRect();
      node.style.transform = 'translate(' + rect.left + 'px,' + rect.top + 'px)';
      node.style.width = rect.width + 'px'; node.style.height = rect.height + 'px';
      return rect;
    }
    // Keep only one frame in flight. Scroll, layout and input wake the overlay.
    function requestDraw() {
      if (!frameId && !document.hidden && host.isConnected) frameId = requestAnimationFrame(draw);
    }
    function draw() {
      frameId = 0;
      if (!host.isConnected) return;
      if (location.href !== lastUrl) {
        if (collecting) stopCollection();
        runId++; endCatch();
        collected = []; $('auto-results').textContent = ''; $('save-preview').classList.add('hidden');
        $('results').open = false;
        $('results').classList.add('hidden'); $('record-count').textContent = '0'; $('collection-progress').classList.add('hidden');
        lastUrl = location.href; fields = []; rowSelector = ''; selected = null; hovered = null; matches = [];
        resetGroups();
        $('auto-progress').textContent = ''; $('review-status').textContent = '';
        $('copy-fallback').value = ''; $('copy-fallback').classList.add('hidden');
        $('parent').disabled = $('rows').disabled = true;
        $('format').value = 'jsonl'; editField(null);
        $('render').value = 'http'; $('render').onchange();
        $('row').value = ''; $('selector').value = ''; $('row-status').textContent = 'One record per page'; renderFields(); say('URL changed. Start a new selection.');
      }
      const target = spider.classList.contains('catching') ? selected : (picking && hovered) || selected;
      const visible = target instanceof Element && target.isConnected && target.getRootNode() === document && target !== host;
      for (const el of [outline, badge]) el.classList.toggle('hidden', !visible);
      spider.classList.toggle('hidden', !showSpider);
      const elapsed = Math.min(1, (performance.now() - catchStarted) / catchDuration);
      const catching = spider.classList.contains('catching');
      phase(paused ? 'Paused' : catching ? (elapsed < .4 ? 'Reaching' : elapsed < .65 ? 'Gripping' : 'Retracting') : collecting ? 'Scrolling' : collected.length ? 'Collected' : picking ? 'Picking' : 'Ready');
      let stretching = false;
      if (visible) {
        const rect = box(target, outline);
        const onScreen = rect.bottom > 0 && rect.right > 0 && rect.top < innerHeight && rect.left < innerWidth && rect.width > 0 && rect.height > 0;
        badge.classList.toggle('hidden', !onScreen);
        badge.style.transform = 'translate(' + Math.max(0, Math.min(innerWidth - 265, rect.left + 22)) + 'px,' + Math.max(0, Math.min(innerHeight - 22, rect.top - 24)) + 'px)';
        const label = simple(target);
        if (badge.textContent !== label) badge.textContent = label;
        stretching = showSpider && onScreen && catching && !instant();
        if (stretching) {
          // Keep seven legs at rest; only the nearest leg reaches to the moving target.
          const body = spider.getBoundingClientRect();
          {
            const index = activeLeg;
            const side = index < 4 ? -1 : 1, row = index % 4, t = row / 3;
            const extension = elapsed < .4 ? elapsed / .4 : elapsed < .65 ? 1 : Math.max(0, (1 - elapsed) / .35);
            const amount = extension * extension * (3 - 2 * extension);
            const { joint, tip } = legPoints(index, body), edge = nearestEdge(tip, rect);
            const sx = joint.x, sy = joint.y;
            const x = tip.x + (edge.x - tip.x) * amount;
            const y = tip.y + (edge.y - tip.y) * amount;
            const dx = x - sx, dy = y - sy, length = Math.max(1, Math.hypot(dx, dy));
            // Preserve the top-to-bottom leg order instead of crossing adjacent limbs.
            const kneeX = sx + dx * .48 + side * Math.min(40, length * .12);
            const kneeY = sy + dy * .48 + (t - .5) * Math.min(150, 36 + length * .4);
            const inwardX = (rect.left + rect.right) / 2 - edge.x;
            const inwardY = (rect.top + rect.bottom) / 2 - edge.y;
            const inwardLength = Math.max(1, Math.hypot(inwardX, inwardY));
            const hookX = x + inwardX / inwardLength * 8 * amount;
            const hookY = y + inwardY / inwardLength * 8 * amount;
            contact.style.left = x + 'px';
            contact.style.top = y + 'px';
            contact.style.opacity = Math.min(1, Math.max(0, (amount - .82) * 6));
            // Rounded joints, a long shin and a curled toe make the contact readable.
            reachLeg.setAttribute('d', `M${sx},${sy} L${kneeX - dx * .04},${kneeY - dy * .04} Q${kneeX},${kneeY} ${kneeX + dx * .04},${kneeY + dy * .04} L${x},${y} Q${hookX},${y} ${hookX},${hookY}`);
          }
        }
      }
      contact.classList.toggle('hidden', !stretching);
      reach.classList.toggle('hidden', !stretching);
      spider.classList.toggle('reaching', stretching);
      restingLegs.forEach((leg, index) => leg.classList.toggle('active-reach', stretching && index === activeLeg));
      while (boxes.length < matches.length) { const node = document.createElement('div'); node.className = 'match'; root.prepend(node); boxes.push(node); }
      boxes.forEach((node, index) => { const el = matches[index]; node.classList.toggle('hidden', !el?.isConnected); if (el?.isConnected) box(el, node); });
      if (catching) requestDraw();
    }
    document.addEventListener('visibilitychange', () => {
      cancelAnimationFrame(frameId);
      frameId = 0;
      requestDraw();
    });
    window.addEventListener('resize', requestDraw);
    window.navigation?.addEventListener('currententrychange', requestDraw);
    const changes = new MutationObserver(() => {
      if (selected || hovered || matches.length || lastUrl !== location.href) requestDraw();
    });
    changes.observe(document.documentElement, { subtree: true, attributes: true, childList: true, characterData: true });
    new ResizeObserver(requestDraw).observe(document.documentElement);
    // Track layout shifts without a permanent per-frame polling loop.
    setInterval(() => {
      if (host.isConnected && (location.href !== lastUrl || selected?.isConnected || matches.length)) requestDraw();
    }, 250);
    updateMotion();
    mode(false);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})();
