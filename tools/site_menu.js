/* AuraFleet site menu — shared navigation polish for every page.
 * Clean: one Menu button opens a tidy grouped panel over the page.
 * Hidable: panel opens/closes; every group collapses; each page's old link
 *   strip folds away too (state remembered per strip).
 * Scaled: S/M/L density control (remembered), viewport-fit panel.
 * More functions: quick filter over all links, "on this page" section jumps,
 *   page-control shortcuts (buttons/sliders on the current page), current
 *   page highlight, keyboard (M toggle, / filter, Esc close, arrows+enter),
 *   copy-link action, expand/collapse-all.
 * Progressive enhancement: the original links stay in the DOM and keep
 *   working without JavaScript. */
(function () {
  'use strict';

  /* Canonical directory — live, non-retired pages only. */
  var DIRECTORY = [
    { group: 'Fleet works', items: [
      ['Mercedes works', '/workshop'],
      ['GLE assembly arena', '/gle'],
      ['Scania works', '/scania'],
      ['Scania × Irizar coach', '/scania-coach'],
      ['MAN assembly arena', '/man'],
      ['Isuzu site works', '/isuzu'],
      ['Isuzu Gala bus works', '/isuzu-bus']
    ] },
    { group: 'Studios & machines', items: [
      ['Lion’s Coach design studio', '/man-coach'],
      ['MAN TGS construction machines', '/man-construction']
    ] },
    { group: 'City & maps', items: [
      ['City network', '/cities'],
      ['Central Bus Station', '/bus-station'],
      ['Mombasa scene', '/mombasa'],
      ['Counties & geography', '/regions'],
      ['Metro atlas', '/atlas'],
      ['Full Nairobi source', '/survey']
    ] },
    { group: 'Street & terrain studies', items: [
      ['Street materials', '/nairobi-street-materials'],
      ['Road lab', '/road-lab'],
      ['Streetscape lab', '/streetscape-lab'],
      ['Terrain lab', '/terrain-lab'],
      ['Skyline study', '/skyline-study'],
      ['Architecture studies', '/architecture-studies'],
      ['South corridor', '/south-corridor'],
      ['South construction', '/south-construction']
    ] },
    { group: 'Research', items: [
      ['MAN research', '/man-research'],
      ['MAN construction research', '/man-construction-research'],
      ['MAN bench research', '/man-bench-research'],
      ['Isuzu research', '/isuzu-research'],
      ['Isuzu bus research', '/isuzu-bus-research']
    ] }
  ];

  var RETIRED = ['/drive', '/2d', '/index', '/nairobi'];
  function safePath(p) {
    for (var i = 0; i < RETIRED.length; i++) {
      if (p === RETIRED[i] || p === RETIRED[i] + '/') return false;
    }
    return true;
  }

  if (typeof document === 'undefined') {
    if (typeof module !== 'undefined') module.exports = { DIRECTORY: DIRECTORY, AURA_SITE_MENU: true, safePath: safePath };
    return;
  }

  var store = {
    get: function (k, d) { try { var v = localStorage.getItem('afm.' + k); return v === null ? d : v; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem('afm.' + k, v); } catch (e) { /* private mode */ } }
  };

  /* ---------------- styling (injected once) ---------------- */
  var SCALE = { s: 0.88, m: 1, l: 1.16 };
  function injectStyle() {
    var css = [
      '.afm-btn{position:fixed;top:10px;right:10px;z-index:9998;font:600 13px/1 system-ui,sans-serif;',
      '  color:#eef4f2;background:#16262b;border:1px solid #3d5a57;border-radius:10px;padding:9px 13px;',
      '  cursor:pointer;box-shadow:0 6px 22px rgba(0,0,0,.35);letter-spacing:.02em}',
      '.afm-btn:hover{background:#1e343a}',
      '.afm-btn b{color:#e8c987;margin-right:6px}',
      '.afm-btn .afm-hint{opacity:.55;font-weight:500;margin-left:7px;font-size:11px}',
      '.afm-panel{position:fixed;top:52px;right:10px;z-index:9999;width:clamp(258px,31vw,346px);',
      '  max-height:min(78vh,760px);display:none;flex-direction:column;background:rgba(14,23,26,.97);',
      '  border:1px solid #33504d;border-radius:14px;box-shadow:0 18px 60px rgba(0,0,0,.5);',
      '  font:calc(13px*var(--afm-scale,1))/1.45 system-ui,sans-serif;color:#dfe9e6;overflow:hidden}',
      '.afm-panel.afm-open{display:flex}',
      '.afm-search{padding:11px 12px 9px;border-bottom:1px solid #24393c}',
      '.afm-search input{width:100%;font:inherit;padding:8px 10px;border-radius:9px;border:1px solid #33504d;',
      '  background:#0d1a1d;color:#eef4f2;outline:none}',
      '.afm-search input:focus{border-color:#e8c987}',
      '.afm-count{font-size:11px;opacity:.55;margin-top:6px}',
      '.afm-body{overflow-y:auto;padding:8px 8px 4px;scrollbar-width:thin}',
      '.afm-group{margin:4px 0 8px}',
      '.afm-ghead{display:flex;align-items:center;gap:8px;width:100%;text-align:left;font:600 11.5px/1 system-ui,sans-serif;',
      '  letter-spacing:.08em;text-transform:uppercase;color:#8fb3ac;background:transparent;border:0;',
      '  padding:8px 8px 6px;cursor:pointer}',
      '.afm-ghead:hover{color:#e8c987}',
      '.afm-ghead .afm-chev{transition:transform .15s ease;font-size:10px}',
      '.afm-group.afm-folded .afm-chev{transform:rotate(-90deg)}',
      '.afm-group.afm-folded .afm-list{display:none}',
      '.afm-list{display:flex;flex-direction:column;gap:2px}',
      '.afm-list a{display:flex;align-items:center;justify-content:space-between;gap:8px;text-decoration:none;',
      '  color:#dfe9e6;padding:calc(7px*var(--afm-scale,1)) 10px;border-radius:9px;font-weight:500}',
      '.afm-list a:hover{background:#1c2f33;color:#fff}',
      '.afm-list a.afm-here{background:#22383c;color:#e8c987}',
      '.afm-list a.afm-here::after{content:"you are here";font-size:10px;opacity:.8;font-weight:600}',
      '.afm-list a .afm-tag{font-size:10px;opacity:.5}',
      '.afm-empty{padding:10px;opacity:.55;font-size:12px}',
      '.afm-foot{display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:9px 11px;',
      '  border-top:1px solid #24393c;background:#101d20}',
      '.afm-chip{font:600 11px/1 system-ui,sans-serif;color:#cfe0dc;background:#1a2c31;border:1px solid #2e4a48;',
      '  border-radius:999px;padding:6px 10px;cursor:pointer}',
      '.afm-chip:hover{border-color:#e8c987;color:#fff}',
      '.afm-chip.afm-on{background:#e8c987;color:#14232b;border-color:#e8c987}',
      '.afm-scale{display:flex;gap:3px;margin-left:auto}',
      '.afm-scale .afm-chip{padding:6px 8px}',
      '.afm-kbd{margin-left:4px;font:600 10px/1 ui-monospace,monospace;background:#22383c;',
      '  border:1px solid #33504d;border-radius:5px;padding:3px 5px;color:#9fc2bb}',
      '.afm-strip-wrap{position:relative}',
      '.afm-strip-toggle{font:600 11px/1 system-ui,sans-serif;color:#9fc2bb;background:rgba(18,32,36,.85);',
      '  border:1px solid #2e4a48;border-radius:8px;padding:5px 9px;cursor:pointer;margin:2px 0}',
      '.afm-strip-toggle:hover{color:#e8c987}',
      '.afm-strip-wrap.afm-strip-hidden .afm-strip{display:none}',
      '.afm-flash{outline:2px solid #e8c987 !important;outline-offset:2px;transition:outline .2s}',
      '@media (max-width:720px){.afm-panel{width:min(92vw,346px)} .afm-btn .afm-hint{display:none}}',
      '@media (prefers-reduced-motion: reduce){*{transition:none !important}}'
    ].join('\n');
    var st = document.createElement('style');
    st.id = 'afm-style';
    st.textContent = css;
    document.head.appendChild(st);
  }

  function currentPath() {
    var p = location.pathname || '/';
    return p.length > 1 && p.charAt(p.length - 1) === '/' ? p.slice(0, -1) : p;
  }

  /* ---------------- panel construction ---------------- */
  function buildPanel() {
    var open = false;
    var btn = document.createElement('button');
    btn.className = 'afm-btn';
    btn.id = 'afmMenuBtn';
    btn.setAttribute('aria-expanded', 'false');
    btn.innerHTML = '<b>☰</b>Menu<span class="afm-hint">M</span>';

    var panel = document.createElement('div');
    panel.className = 'afm-panel';
    panel.id = 'afmMenuPanel';

    /* search */
    var search = document.createElement('div');
    search.className = 'afm-search';
    search.innerHTML = '<input id="afmFilter" type="search" placeholder="Filter pages…   ( / )" aria-label="Filter pages">' +
      '<div class="afm-count" id="afmCount"></div>';
    panel.appendChild(search);

    var body = document.createElement('div');
    body.className = 'afm-body';
    panel.appendChild(body);

    /* directory groups */
    var linkIndex = [];
    var here = currentPath();
    for (var g = 0; g < DIRECTORY.length; g++) {
      var cat = DIRECTORY[g];
      var group = document.createElement('div');
      group.className = 'afm-group';
      group.setAttribute('data-group', cat.group);
      var head = document.createElement('button');
      head.className = 'afm-ghead';
      head.innerHTML = '<span class="afm-chev">▼</span>' + cat.group;
      group.appendChild(head);
      var list = document.createElement('div');
      list.className = 'afm-list';
      for (var i = 0; i < cat.items.length; i++) {
        var label = cat.items[i][0], href = cat.items[i][1];
        if (!safePath(href)) continue;
        var a = document.createElement('a');
        a.href = href;
        a.textContent = label;
        if (href === here || href + '/' === here || (here + '/') === href) a.className = 'afm-here';
        list.appendChild(a);
        linkIndex.push({ el: a, text: (label + ' ' + href + ' ' + cat.group).toLowerCase() });
      }
      group.appendChild(list);
      body.appendChild(group);
      /* collapse memory */
      var folded = store.get('grp.' + cat.group, '0') === '1';
      if (folded) group.classList.add('afm-folded');
      head.addEventListener('click', function (gr) {
        return function () {
          gr.classList.toggle('afm-folded');
          var name = gr.getAttribute('data-group');
          store.set('grp.' + name, gr.classList.contains('afm-folded') ? '1' : '0');
        };
      }(group));
    }

    /* on this page */
    var sections = [];
    var hs = document.querySelectorAll('h2[id],h3[id],h2,h3');
    for (var s = 0; s < hs.length && s < 24; s++) {
      var h = hs[s];
      if (!h.id) h.id = 'afm-sec-' + s;
      sections.push(h.textContent.replace(/\s+/g, ' ').trim().slice(0, 42));
    }
    if (sections.length) {
      var sGroup = document.createElement('div');
      sGroup.className = 'afm-group';
      sGroup.setAttribute('data-group', 'On this page');
      var sHead = document.createElement('button');
      sHead.className = 'afm-ghead';
      sHead.innerHTML = '<span class="afm-chev">▼</span>On this page';
      sGroup.appendChild(sHead);
      var sList = document.createElement('div');
      sList.className = 'afm-list';
      for (var k = 0; k < sections.length; k++) {
        var sa = document.createElement('a');
        sa.href = '#' + hs[k].id;
        sa.textContent = sections[k];
        sa.addEventListener('click', function () { setOpen(false); });
        sList.appendChild(sa);
        linkIndex.push({ el: sa, text: ('on this page ' + sections[k]).toLowerCase() });
      }
      sGroup.appendChild(sList);
      body.appendChild(sGroup);
      sHead.addEventListener('click', function () {
        sGroup.classList.toggle('afm-folded');
        store.set('grp.On this page', sGroup.classList.contains('afm-folded') ? '1' : '0');
      });
      if (store.get('grp.On this page', '0') === '1') sGroup.classList.add('afm-folded');
    }

    /* page controls — quick jump to interactive tools on this page */
    var ctrls = document.querySelectorAll('button[id],input[type=range],select[id]');
    if (ctrls.length) {
      var cGroup = document.createElement('div');
      cGroup.className = 'afm-group';
      cGroup.setAttribute('data-group', 'Page controls');
      var cHead = document.createElement('button');
      cHead.className = 'afm-ghead';
      cHead.innerHTML = '<span class="afm-chev">▼</span>Page controls';
      cGroup.appendChild(cHead);
      var cList = document.createElement('div');
      cList.className = 'afm-list';
      for (var c = 0; c < ctrls.length && c < 18; c++) {
        (function (ctrl, idx) {
          var a = document.createElement('a');
          a.href = 'javascript:void(0)';
          var tag = ctrl.tagName.toLowerCase();
          var idLabel = ctrl.id.replace(/([A-Z])/g, ' $1').replace(/^./, function (x) { return x.toUpperCase(); });
          a.textContent = idLabel || (tag + ' ' + (idx + 1));
          a.addEventListener('click', function () {
            setOpen(false);
            ctrl.scrollIntoView({ block: 'center', behavior: 'smooth' });
            ctrl.classList.add('afm-flash');
            setTimeout(function () { ctrl.classList.remove('afm-flash'); }, 900);
            if (tag === 'button') { try { ctrl.focus(); } catch (e) {} }
          });
          cList.appendChild(a);
          linkIndex.push({ el: a, text: ('page control ' + idLabel + ' ' + tag).toLowerCase() });
        })(ctrls[c], c);
      }
      cGroup.appendChild(cList);
      body.appendChild(cGroup);
      cHead.addEventListener('click', function () {
        cGroup.classList.toggle('afm-folded');
        store.set('grp.Page controls', cGroup.classList.contains('afm-folded') ? '1' : '0');
      });
      if (store.get('grp.Page controls', '1') === '1') cGroup.classList.add('afm-folded');
    }

    /* footer: expand/collapse all, copy link, density scale */
    var foot = document.createElement('div');
    foot.className = 'afm-foot';
    var expand = document.createElement('button');
    expand.className = 'afm-chip'; expand.textContent = 'Expand all';
    var collapse = document.createElement('button');
    collapse.className = 'afm-chip'; collapse.textContent = 'Collapse all';
    var copy = document.createElement('button');
    copy.className = 'afm-chip'; copy.textContent = 'Copy link';
    var scaleBox = document.createElement('div');
    scaleBox.className = 'afm-scale';
    scaleBox.innerHTML = '<button class="afm-chip afm-scale-btn" data-scale="s">S</button>' +
      '<button class="afm-chip afm-scale-btn" data-scale="m">M</button>' +
      '<button class="afm-chip afm-scale-btn" data-scale="l">L</button>';
    foot.appendChild(expand); foot.appendChild(collapse); foot.appendChild(copy); foot.appendChild(scaleBox);
    panel.appendChild(foot);

    function allGroups() { return panel.querySelectorAll('.afm-group'); }
    expand.addEventListener('click', function () {
      var gs = allGroups();
      for (var i = 0; i < gs.length; i++) {
        gs[i].classList.remove('afm-folded');
        store.set('grp.' + gs[i].getAttribute('data-group'), '0');
      }
    });
    collapse.addEventListener('click', function () {
      var gs = allGroups();
      for (var i = 0; i < gs.length; i++) {
        gs[i].classList.add('afm-folded');
        store.set('grp.' + gs[i].getAttribute('data-group'), '1');
      }
    });
    copy.addEventListener('click', function () {
      var url = location.href;
      function done() {
        copy.textContent = 'Copied ✓';
        setTimeout(function () { copy.textContent = 'Copy link'; }, 1200);
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(done, done);
      } else {
        var ta = document.createElement('textarea');
        ta.value = url; document.body.appendChild(ta); ta.select();
        try { document.execCommand('copy'); } catch (e) {}
        document.body.removeChild(ta); done();
      }
    });

    /* density scale */
    function applyScale(name) {
      if (!SCALE[name]) name = 'm';
      panel.style.setProperty('--afm-scale', String(SCALE[name]));
      store.set('scale', name);
      var btns = scaleBox.querySelectorAll('.afm-scale-btn');
      for (var i = 0; i < btns.length; i++) {
        btns[i].classList.toggle('afm-on', btns[i].getAttribute('data-scale') === name);
      }
    }
    var scaleBtns = scaleBox.querySelectorAll('.afm-scale-btn');
    for (var b = 0; b < scaleBtns.length; b++) {
      scaleBtns[b].addEventListener('click', function (e) {
        applyScale(e.currentTarget.getAttribute('data-scale'));
      });
    }
    applyScale(store.get('scale', 'm'));

    /* filter */
    var filter = search.querySelector('#afmFilter');
    var count = search.querySelector('#afmCount');
    function applyFilter() {
      var q = filter.value.trim().toLowerCase();
      var shown = 0;
      for (var i = 0; i < linkIndex.length; i++) {
        var hit = !q || linkIndex[i].text.indexOf(q) !== -1;
        linkIndex[i].el.style.display = hit ? '' : 'none';
        if (hit) shown++;
      }
      var gs = allGroups();
      for (var g2 = 0; g2 < gs.length; g2++) {
        var any = gs[g2].querySelectorAll('.afm-list a:not([style*="display: none"])').length;
        gs[g2].style.display = any ? '' : 'none';
        if (q && any) gs[g2].classList.remove('afm-folded');
      }
      count.textContent = q ? (shown + ' match' + (shown === 1 ? '' : 'es')) :
        (linkIndex.length + ' links · ' + DIRECTORY.length + ' groups · M toggles · Esc closes');
    }
    filter.addEventListener('input', applyFilter);
    applyFilter();

    /* open/close + keyboard */
    function setOpen(v) {
      open = v;
      panel.classList.toggle('afm-open', v);
      btn.setAttribute('aria-expanded', v ? 'true' : 'false');
      if (v) { applyFilter(); try { filter.focus(); } catch (e) {} }
    }
    btn.addEventListener('click', function () { setOpen(!open); });

    document.addEventListener('keydown', function (e) {
      var tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
      var typing = tag === 'input' || tag === 'textarea' || tag === 'select' ||
        (e.target && e.target.isContentEditable);
      if (e.key === 'Escape') { setOpen(false); return; }
      if (typing) return;
      if (e.key === 'm' || e.key === 'M') { e.preventDefault(); setOpen(!open); return; }
      if (e.key === '/') { e.preventDefault(); setOpen(true); return; }
      if (open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
        var vis = [];
        for (var i = 0; i < linkIndex.length; i++) {
          if (linkIndex[i].el.style.display !== 'none') vis.push(linkIndex[i].el);
        }
        if (!vis.length) return;
        e.preventDefault();
        var idx = vis.indexOf(document.activeElement);
        idx = e.key === 'ArrowDown' ? Math.min(idx + 1, vis.length - 1) : Math.max(idx - 1, 0);
        if (idx < 0) idx = 0;
        try { vis[idx].focus(); } catch (err) {}
      }
      if (open && e.key === 'Enter' && document.activeElement &&
        document.activeElement.tagName === 'A') {
        document.activeElement.click();
      }
    });

    document.body.appendChild(btn);
    document.body.appendChild(panel);
    setOpen(false);
  }

  /* ---------------- fold the legacy link strips ---------------- */
  function tidyStrips() {
    var strips = document.querySelectorAll('nav, header .strip');
    for (var i = 0; i < strips.length; i++) {
      (function (strip, idx) {
        var wrap = document.createElement('div');
        wrap.className = 'afm-strip-wrap';
        strip.parentNode.insertBefore(wrap, strip);
        strip.classList.add('afm-strip');
        wrap.appendChild(strip);
        var t = document.createElement('button');
        t.className = 'afm-strip-toggle';
        wrap.appendChild(t);
        function paint() {
          var hidden = wrap.classList.contains('afm-strip-hidden');
          t.textContent = hidden ? '▸ show links' : '▾ hide links';
        }
        t.addEventListener('click', function () {
          wrap.classList.toggle('afm-strip-hidden');
          store.set('strip' + idx, wrap.classList.contains('afm-strip-hidden') ? '1' : '0');
          paint();
        });
        if (store.get('strip' + idx, '0') === '1') wrap.classList.add('afm-strip-hidden');
        paint();
      })(strips[i], i);
    }
  }

  function boot() {
    if (document.getElementById('afmMenuPanel')) return;
    injectStyle();
    tidyStrips();
    buildPanel();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  if (typeof module !== 'undefined') {
    module.exports = { DIRECTORY: DIRECTORY, AURA_SITE_MENU: true, safePath: safePath };
  }
})();
