/* Our Ebook Maker — Muse-first.
   The book comes from a Muse chat: the user attaches a scanned PDF
   there, pastes the full prompt from Step 2, and gets a formatted
   Google Doc (whole book, no DONE/continue round trip). They download
   the .docx from that Doc and upload it here in Step 3. This site
   then builds the EPUB in the browser (plus the manual online-convert
   and Calibre paths for Kindle formats), with the cover and credit
   page set in Step 3. Nothing the user uploads leaves the browser:
   the .docx is read locally with JSZip, and the PDF itself only ever
   goes to the user's own Muse chat. Libraries (CDN): JSZip for the
   .docx/EPUB work, Tailwind for styling, Google Fonts for text.
   (A dormant one-click PDF builder remains in this file from v13–v16
   so the button can return; nothing calls it today.) */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var titleEl = $('title'), authorEl = $('author'), creatorEl = $('creator'), creatorLinkEl = $('creatorLink');
  var coverFileEl = $('coverFile'), coverOnlineBtn = $('coverOnlineBtn'), coverTextBtn = $('coverTextBtn'), coverUseBtn = $('coverUseBtn');
  var coverImg = $('coverImg'), coverStatusEl = $('coverStatus'), coverCarouselWrap = $('coverCarouselWrap'), coverCarousel = $('coverCarousel'), coverPrevBtn = $('coverPrevBtn'), coverNextBtn = $('coverNextBtn');
  var langToggle = $('lang-toggle'), langLabel = $('lang-label');
  var docFileEl = $('docFile'), docFileStatusEl = $('docFileStatus'), finalStatusEl = $('finalStatus');
  var proofEpubBtn = $('proofEpubBtn');
  var navHome = $('navHome'), navMuse = $('navMuse'), navEbook = $('navEbook'), navGuide = $('navGuide');
  var state = { proofText: '', coverBlob: null, coverExt: 'png', coverAuto: false, docxCover: null, textCoverBlob: null, footnotes: {} };

  /* ---- Language (EN/BN toggle, like Our Boighar) ---- */
  var LANG = 'en';
  try { LANG = localStorage.getItem('oem-lang') || 'en'; } catch (e) {}
  var DYNAMIC_IDS = { coverStatus: 1, docFileStatus: 1, finalStatus: 1 };
  function L(en, bn) { return LANG === 'bn' ? bn : en; }
  function applyLang() {
    document.querySelectorAll('[data-bn]').forEach(function (el) {
      if (DYNAMIC_IDS[el.id]) return;
      el.textContent = LANG === 'bn' ? el.getAttribute('data-bn') : el.getAttribute('data-en');
    });
    document.querySelectorAll('[data-bn-ph]').forEach(function (el) {
      el.placeholder = LANG === 'bn' ? el.getAttribute('data-bn-ph') : el.getAttribute('data-en-ph');
    });
    document.documentElement.lang = LANG;
    if (langLabel) langLabel.textContent = LANG === 'bn' ? 'BN' : 'EN';
    var dl = $('drawer-lang-label'); if (dl) dl.textContent = LANG === 'bn' ? 'বাংলা' : 'English';
    try { localStorage.setItem('oem-lang', LANG); } catch (e) {}
  }
  function toggleLang() { LANG = LANG === 'bn' ? 'en' : 'bn'; applyLang(); }
  if (langToggle) langToggle.addEventListener('click', toggleLang);
  var drawerLangBtn = $('drawer-lang');
  if (drawerLangBtn) drawerLangBtn.addEventListener('click', toggleLang);
  applyLang();

  /* ---- v7: Boighar-style theme, drawer, collapsibles, panels, nav, guide pop-ups ---- */
  function paintTheme() {
    var dark = document.documentElement.classList.contains('dark');
    var tt = $('theme-toggle'); if (tt) tt.textContent = dark ? '☀️' : '🌙';
    var di = $('drawer-theme-icon'); if (di) di.textContent = dark ? '☀️' : '🌙';
    var dl2 = $('drawer-theme-label'); if (dl2) dl2.textContent = dark ? L('Dark', 'অন্ধকার') : L('Light', 'আলো');
    var cur = 'purple';
    try { cur = localStorage.getItem('oem-color') || 'purple'; } catch (e) {}
    document.querySelectorAll('.swatch').forEach(function (s) { s.classList.toggle('on', s.getAttribute('data-setcolor') === cur); });
  }
  function toggleTheme() {
    var on = document.documentElement.classList.toggle('dark');
    try { localStorage.setItem('oem-theme', on ? 'dark' : 'light'); } catch (e) {}
    paintTheme();
  }
  var themeToggle = $('theme-toggle');
  if (themeToggle) themeToggle.addEventListener('click', toggleTheme);
  var drawerThemeBtn = $('drawer-theme-btn');
  if (drawerThemeBtn) drawerThemeBtn.addEventListener('click', toggleTheme);
  document.querySelectorAll('.swatch').forEach(function (s) {
    s.addEventListener('click', function () {
      document.documentElement.setAttribute('data-color', s.getAttribute('data-setcolor'));
      try { localStorage.setItem('oem-color', s.getAttribute('data-setcolor')); } catch (e) {}
      paintTheme();
    });
  });
  paintTheme();
  function openDrawer() {
    var d = $('drawer'), o = $('drawer-overlay');
    if (d) d.classList.remove('-translate-x-full');
    if (o) { o.classList.remove('opacity-0', 'pointer-events-none'); }
  }
  function closeDrawer() {
    var d = $('drawer'), o = $('drawer-overlay');
    if (d) d.classList.add('-translate-x-full');
    if (o) { o.classList.add('opacity-0', 'pointer-events-none'); }
  }
  var menuBtn = $('menu-btn');
  if (menuBtn) menuBtn.addEventListener('click', openDrawer);
  var drawerClose = $('drawer-close');
  if (drawerClose) drawerClose.addEventListener('click', closeDrawer);
  var drawerOverlay = $('drawer-overlay');
  if (drawerOverlay) drawerOverlay.addEventListener('click', closeDrawer);
  document.querySelectorAll('.drawer-link').forEach(function (b) {
    b.addEventListener('click', function () {
      closeDrawer();
      var t = b.getAttribute('data-scroll');
      if (t === 'top') window.scrollTo({ top: 0, behavior: 'smooth' });
      else { var el = $(t); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    });
  });
  function setCollapse(id, open) {
    var body = $(id); if (!body) return;
    body.classList.toggle('hidden', !open);
    var btn = document.querySelector('.collapse-toggle[data-target="' + id + '"]');
    if (btn) { var chev = btn.querySelector('.collapse-chev'); if (chev) chev.textContent = open ? '▲' : '▼'; }
  }
  document.querySelectorAll('.collapse-toggle').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var id = btn.getAttribute('data-target');
      var body = $(id); if (body) setCollapse(id, body.classList.contains('hidden'));
    });
  });
  function setNavActive(btn) {
    document.querySelectorAll('.nav-btn').forEach(function (b) { b.classList.remove('accent-soft-bg', 'accent-text'); });
    if (btn) btn.classList.add('accent-soft-bg', 'accent-text');
  }
  if (navHome) navHome.addEventListener('click', function () { setNavActive(navHome); window.scrollTo({ top: 0, behavior: 'smooth' }); });
  if (navMuse) navMuse.addEventListener('click', function () { setNavActive(navMuse); var el = $('museRoute'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  if (navEbook) navEbook.addEventListener('click', function () { setNavActive(navEbook); var el = $('finalFormats'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  /* Guide pop-ups (v7): the maker no longer navigates to guide.html for the
     proofreading links — the necessary information opens here instead. */
  document.querySelectorAll('.guide-open').forEach(function (b) {
    b.addEventListener('click', function () { closeDrawer(); openModal($('guideModal')); });
  });
  document.querySelectorAll('.guide-close').forEach(function (b) {
    b.addEventListener('click', function () { closeModal($('guideModal')); });
  });
  document.querySelectorAll('.privacy-open').forEach(function (b) {
    b.addEventListener('click', function () { closeDrawer(); openModal($('privacyModal')); });
  });
  document.querySelectorAll('.privacy-close').forEach(function (b) {
    b.addEventListener('click', function () { closeModal($('privacyModal')); });
  });
  if (navGuide) navGuide.addEventListener('click', function () { setNavActive(navGuide); openModal($('guideModal')); });
  ['guideModal', 'museDirectModal', 'privacyModal'].forEach(function (id) {
    var m = $(id);
    if (m) m.addEventListener('click', function (ev) { if (ev.target === m) closeModal(m); });
  });
  /* v31: video-ad popup — shows once per visitor, shortly after open.
     Closing it (button or backdrop) or tapping Watch remembers the
     dismissal, so repeat visitors are not nagged. */
  function closeVideoAd() {
    closeModal($('videoAdModal'));
    try { localStorage.setItem('oem-video-ad-seen', '1'); } catch (e) {}
  }
  document.querySelectorAll('.videoAd-close').forEach(function (b) {
    b.addEventListener('click', closeVideoAd);
  });
  document.querySelectorAll('.videoAd-watch').forEach(function (b) {
    b.addEventListener('click', closeVideoAd);
  });
  (function () {
    var m = $('videoAdModal');
    if (m) m.addEventListener('click', function (ev) { if (ev.target === m) closeVideoAd(); });
  })();
  try {
    if (!localStorage.getItem('oem-video-ad-seen')) {
      setTimeout(function () { openModal($('videoAdModal')); }, 1500);
    }
  } catch (e) {}
  function copyTextarea(id, btn, doneBn, doneEn) {
    var ta = $(id); if (!ta) return;
    var done = function () {
      var old = btn.textContent;
      btn.textContent = L(doneEn, doneBn);
      setTimeout(function () { btn.textContent = old; }, 2000);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(ta.value).then(done).catch(function () { ta.select(); document.execCommand('copy'); done(); });
    } else { ta.select(); document.execCommand('copy'); done(); }
  }
  /* v8: Muse direct route — full prompt modal + direct copy buttons. */
  document.querySelectorAll('.museDirect-open').forEach(function (b) { b.addEventListener('click', function () { openModal($('museDirectModal')); }); });
  document.querySelectorAll('.museDirect-close').forEach(function (b) { b.addEventListener('click', function () { closeModal($('museDirectModal')); }); });
  var copyMuseDirectBtn = $('copyMuseDirectBtn');
  if (copyMuseDirectBtn) copyMuseDirectBtn.addEventListener('click', function () { copyTextarea('museDirectPromptText', copyMuseDirectBtn, 'কপি হয়েছে!', 'Copied!'); });

  function download(blob, filename) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
  }
  function safeName(s) { return s.replace(/[^a-zA-Z0-9\u0980-\u09FF\u0600-\u06FF _-]+/g, '').trim().replace(/\s+/g, '-') || 'book'; }

  function openModal(m) { if (m) m.classList.remove('hidden'); }
  function closeModal(m) { if (m) m.classList.add('hidden'); }
  /* v10: a .docx paragraph is XML — its properties (<w:pPr>, <w:rPr>,
     fonts, spacing, justification) are NOT text. The old code only
     unwrapped <w:t> elements and left every other tag in place, so a
     Google Doc .docx came out as raw XML in the EPUB. Now only the
     <w:t> run texts are collected, in order, and joined exactly as
     written (spaces live inside the runs, so no separator is added).
     Tabs and line breaks become spaces; XML entities are decoded. */
  function decodeXmlEntities(t) {
    return String(t).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&')
      .replace(/&#(\d+);/g, function (m, d) { return String.fromCharCode(parseInt(d, 10)); })
      .replace(/&#x([0-9a-fA-F]+);/g, function (m, h) { return String.fromCharCode(parseInt(h, 16)); });
  }
  async function parseDocxToMd(file) {
    if (typeof JSZip === 'undefined') throw new Error('The document library did not load — check connection and try again.');
    state.footnotes = {};
    var zip = await JSZip.loadAsync(await file.arrayBuffer());
    var doc = zip.file('word/document.xml');
    if (!doc) throw new Error('Not a readable .docx file.');
    var xml = await doc.async('string');
    /* v33: cover from the document itself, like Calibre. If the first
       image in the document sits before any text (a cover page image,
       the shape our DOCX builder and Google Docs covers take), use it
       as the cover when the user has not set one by hand. An image
       that appears after text has started is an illustration, not a
       cover, and is left alone. */
    state.docxCover = null;
    try {
      var firstBlip = xml.search(/<a:blip[^>]*r:embed="([^"]+)"/);
      var firstText = xml.search(/<w:t[ >]/);
      if (firstBlip !== -1 && (firstText === -1 || firstBlip < firstText)) {
        var embedId = (xml.slice(firstBlip).match(/r:embed="([^"]+)"/) || [])[1];
        var relsFile = zip.file('word/_rels/document.xml.rels');
        if (embedId && relsFile) {
          var relsXml = await relsFile.async('string');
          var relRe = /<Relationship[^>]*Id="([^"]+)"[^>]*Target="([^"]+)"/g, relM, target = null;
          while ((relM = relRe.exec(relsXml)) !== null) { if (relM[1] === embedId) { target = relM[2]; break; } }
          if (target) {
            var mediaPath = target.replace(/^\//, '');
            if (mediaPath.indexOf('word/') !== 0) mediaPath = 'word/' + mediaPath.replace(/^\.\//, '');
            var mediaFile = zip.file(mediaPath);
            if (mediaFile) {
              var mediaBuf = await mediaFile.async('arraybuffer');
              var extM = (mediaPath.match(/\.([a-zA-Z0-9]+)$/) || [])[1] || '';
              var mime = /jpe?g/i.test(extM) ? 'image/jpeg' : (/png/i.test(extM) ? 'image/png' : (/gif/i.test(extM) ? 'image/gif' : ''));
              if (mime && mediaBuf && mediaBuf.byteLength >= 10000) {
                var coverBlob = new Blob([mediaBuf], { type: mime });
                var bigEnough = true;
                if (typeof Image !== 'undefined' && typeof URL !== 'undefined' && URL.createObjectURL) {
                  bigEnough = await new Promise(function (resolve) {
                    try {
                      var probe = new Image();
                      var probeUrl = URL.createObjectURL(coverBlob);
                      probe.onload = function () { var ok = probe.naturalWidth >= 200 && probe.naturalHeight >= 200; try { URL.revokeObjectURL(probeUrl); } catch (e) {} resolve(ok); };
                      probe.onerror = function () { resolve(false); };
                      probe.src = probeUrl;
                    } catch (e) { resolve(true); }
                  });
                }
                if (bigEnough) {
                  state.docxCover = { blob: coverBlob, ext: mime === 'image/jpeg' ? 'jpg' : 'png', type: mime };
                  if (!state.coverBlob || state.coverAuto) {
                    showCover(URL.createObjectURL(coverBlob), 'cover.' + state.docxCover.ext, coverBlob, true);
                    if (coverStatusEl) coverStatusEl.textContent = L('Cover taken from your document — replace it above if you want a different one.', 'কভার আপনার ডকুমেন্ট থেকে নেওয়া হয়েছে — অন্য কভার চাইলে উপরে বদলে দিন।');
                  }
                }
              }
            }
          }
        }
      }
    } catch (e) { state.docxCover = null; }
    /* v30: real Word footnotes used to vanish silently — only the main
       document was read. v32: each footnote reference becomes a
       [[FN:id]] marker in the Markdown and the texts are kept on
       state.footnotes, so buildEpub can emit real popup footnotes
       (noteref + aside) instead of pasting the text inline. Word's
       separator/continuation entries are skipped by their w:type,
       not by id — some builders number real notes from 0. */
    /* v37: relationship targets, loaded before footnote parsing
       so links inside footnotes resolve too. */
    var relTargets = {};
    var relsPart = zip.file('word/_rels/document.xml.rels');
    if (relsPart) {
      var relsText = await relsPart.async('string');
      var relRe2 = /<Relationship[^>]*Id="([^"]+)"[^>]*Target="([^"]+)"/g, rm2;
      while ((rm2 = relRe2.exec(relsText)) !== null) relTargets[rm2[1]] = decodeXmlEntities(rm2[2]);
    }
    var footnotes = {};
    var fnFile = zip.file('word/footnotes.xml');
    if (fnFile) {
      var fnXml = await fnFile.async('string');
      /* The lookahead keeps <w:footnotes> (the root) and
         <w:footnoteRef/> from matching as footnote entries. */
      var fnRe = /<w:footnote(?=[\s>])([^>]*)>([\s\S]*?)<\/w:footnote>/g, fm;
      while ((fm = fnRe.exec(fnXml)) !== null) {
        var fid = (fm[1].match(/w:id="(\d+)"/) || [])[1];
        if (fid == null) continue;
        if (/w:type="(separator|continuationSeparator|continuationNotice)"/.test(fm[1])) continue;
        var ft = [], fp;
        var fpRe = /<w:p[ >][\s\S]*?<\/w:p>/g;
        while ((fp = fpRe.exec(fm[2])) !== null) {
          var fb = inlineLinks(fp[0]).replace(/<w:tab[^>]*\/>/g, ' ').replace(/<w:br[^>]*\/>/g, ' ');
          var fparts = [], ftm;
          var ftRe = /<w:t[^>]*>([^<]*)<\/w:t>/g;
          while ((ftm = ftRe.exec(fb)) !== null) fparts.push(ftm[1]);
          var ftext = decodeXmlEntities(fparts.join('')).trim();
          if (ftext) ft.push(ftext);
        }
        if (ft.length) footnotes[fid] = ft.join(' ');
      }
    }
    state.footnotes = footnotes;
    function inlineFootnotes(fragment) {
      return fragment.replace(/<w:footnoteReference[^>]*w:id="(\d+)"[^>]*\/?>(?:<\/w:footnoteReference>)?/g, function (m, id) {
        if (!Object.prototype.hasOwnProperty.call(footnotes, id)) return '';
        return '<w:r><w:t xml:space="preserve">[[FN:' + id + ']]</w:t></w:r>';
      });
    }
    /* v37: keep the document's embedded links. A Word hyperlink's
       address lives in the relationships part; without this the
       EPUB kept the link text but lost the link itself (creator
       name, source lines, courtesy links all went dead). Each
       hyperlink becomes Markdown [text](url), which the EPUB
       builder turns back into a real link. */
    function inlineLinks(fragment) {
      return fragment.replace(/<w:hyperlink[^>]*r:id="([^"]+)"[^>]*>([\s\S]*?)<\/w:hyperlink>/g, function (m, id, inner) {
        var url = relTargets[id] || '';
        var parts = [], tm;
        var tRe = /<w:t[^>]*>([^<]*)<\/w:t>/g;
        while ((tm = tRe.exec(inner)) !== null) parts.push(tm[1]);
        var text = parts.join('');
        if (!url || !text) return inner;
        return '<w:r><w:t xml:space="preserve">[' + text.replace(/\]/g, '') + '](' + url + ')</w:t></w:r>';
      });
    }
    /* Pass 1: collect blocks in document order. Tables become one line
       per row (cells joined with ' | ') instead of loose paragraphs. */
    var raw = [];
    var blockRe = /(<w:p[ >][\s\S]*?<\/w:p>)|(<w:tbl[ >][\s\S]*?<\/w:tbl>)/g, bm;
    while ((bm = blockRe.exec(xml)) !== null) {
      if (bm[2]) {
        var rows = [], rm;
        var rowRe = /<w:tr[ >][\s\S]*?<\/w:tr>/g;
        while ((rm = rowRe.exec(bm[2])) !== null) {
          var cells = [], cm;
          var cellRe = /<w:tc[ >][\s\S]*?<\/w:tc>/g;
          while ((cm = cellRe.exec(rm[0])) !== null) {
            var ct = [];
            var cp;
            var cpRe = /<w:p[ >][\s\S]*?<\/w:p>/g;
            while ((cp = cpRe.exec(cm[0])) !== null) {
              var cb = inlineLinks(inlineFootnotes(cp[0])).replace(/<w:tab[^>]*\/>/g, ' ').replace(/<w:br[^>]*\/>/g, ' ');
              var ps = [], tr;
              var trRe = /<w:t[^>]*>([^<]*)<\/w:t>/g;
              while ((tr = trRe.exec(cb)) !== null) ps.push(tr[1]);
              ct.push(decodeXmlEntities(ps.join('')).trim());
            }
            cells.push(ct.join(' ').trim());
          }
          var row = cells.filter(function (c) { return c; }).join(' | ');
          if (row) rows.push(row);
        }
        rows.forEach(function (r) { raw.push({ table: true, text: r }); });
      } else {
        var p = inlineLinks(inlineFootnotes(bm[1]));
        var style = (p.match(/<w:pStyle w:val="([^"]+)"/) || [])[1] || '';
        var body = p.replace(/<w:tab[^>]*\/>/g, ' ').replace(/<w:br[^>]*\/>/g, ' ');
        var parts = [], tm;
        var tRe = /<w:t[^>]*>([^<]*)<\/w:t>/g;
        while ((tm = tRe.exec(body)) !== null) parts.push(tm[1]);
        var text = decodeXmlEntities(parts.join('')).trim();
        if (!text) continue;
        var bold = /<w:b\/>|<w:b w:val="(1|true|on)"\/>/.test(p);
        /* v34: keep the document's own centering (title blocks,
           dividers, centred lines) the way Calibre does — the EPUB
           used to justify everything but headings. */
        var centered = /<w:jc w:val="center"\s*\/>/.test(p);
        var szs = [], szm;
        var szRe = /<w:sz(?:Cs)? w:val="(\d+)"/g;
        while ((szm = szRe.exec(p)) !== null) szs.push(parseInt(szm[1], 10));
        var maxSz = szs.length ? Math.max.apply(null, szs) : 0;
        raw.push({ style: style, text: text, bold: bold, maxSz: maxSz, centered: centered });
      }
    }
    /* Body size = the most common run size; headings are bold runs
       clearly larger than it. Titles are bold runs at 40 half-points
       (20pt) or more. This covers .docx files that carry no styles
       at all and mark headings only by direct formatting. */
    var counts = {};
    raw.forEach(function (b) { if (!b.table && b.maxSz) counts[b.maxSz] = (counts[b.maxSz] || 0) + 1; });
    var bodySz = 24, best = 0;
    Object.keys(counts).forEach(function (k) { if (counts[k] > best) { best = counts[k]; bodySz = parseInt(k, 10); } });
    /* v32: some builders (our own DOCX builder) use Heading 1 for the
       book title, Heading 2 for chapters and Heading 3 for sections,
       with no Title style at all. Detect that shape — exactly one
       Heading 1 with Heading 2 chapters and Heading 3 sections below
       it — and shift levels so chapters stay chapters. Every other
       shape keeps the Google Docs mapping (Title/H1/H2). */
    var titleCount = 0, h1Count = 0, h2Count = 0, h3Count = 0;
    raw.forEach(function (b) {
      if (b.table) return;
      if (/^Title/i.test(b.style)) titleCount++;
      else if (/^Heading\s*1/i.test(b.style)) h1Count++;
      else if (/^Heading\s*2/i.test(b.style)) h2Count++;
      else if (/^Heading\s*3/i.test(b.style)) h3Count++;
    });
    /* v36: Heading 3 may be absent (a book of chapters only) —
       one Heading 1 + Heading 2 chapters + no Title style is
       still the builder shape. */
    var shiftLevels = (!titleCount && h1Count === 1 && h2Count > 0);
    var md = [], tblRows = [];
    function flushTblRows() { if (tblRows.length) { md.push(tblRows.join('\n')); tblRows = []; } }
    raw.forEach(function (b, i) {
      /* v32: table rows stay on consecutive lines so mdToBlocks can
         rebuild a real table instead of loose paragraphs. */
      if (b.table) { tblRows.push(b.text); return; }
      flushTblRows();
      if (/^Title/i.test(b.style)) md.push('# ' + b.text);
      else if (/^Heading\s*1/i.test(b.style)) md.push((shiftLevels ? '# ' : '## ') + b.text);
      else if (/^Heading\s*2/i.test(b.style)) md.push((shiftLevels ? '## ' : '### ') + b.text);
      else if (/^Heading\s*3/i.test(b.style)) md.push('### ' + b.text);
      else if (b.bold && b.maxSz >= 40 && b.text.length <= 150) md.push('# ' + b.text);
      else if (b.bold && b.maxSz > bodySz && b.text.length <= 150) md.push('## ' + b.text);
      /* v34: centred paragraphs carry a marker the EPUB builder
         turns back into centred text (delete it in proofreading
         to make the paragraph justified again). */
      else md.push((b.centered ? '@@C@@ ' : '') + b.text);
    });
    flushTblRows();
    return md.join('\n\n');
  }
  /* v16: a phone photo can be 2400x3600 and 2.6 MB — that one file
     was 80% of a finished EPUB. Covers are downscaled to at most
     1200 px on the long edge and re-encoded as JPEG (quality 82),
     which keeps a photo cover near 200-400 KB. Small covers pass
     through untouched, and any failure keeps the original — the
     EPUB must never fail because of the cover. */
  function compressCover(blob) {
    return new Promise(function (resolve) {
      try {
        var url = URL.createObjectURL(blob);
        var img = new Image();
        img.onload = function () {
          try {
            var w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
            if (w <= 1200 && h <= 1200 && blob.size <= 500 * 1024) { URL.revokeObjectURL(url); resolve(blob); return; }
            var scale = Math.min(1, 1200 / Math.max(w, h));
            var cv = document.createElement('canvas');
            cv.width = Math.max(1, Math.round(w * scale)); cv.height = Math.max(1, Math.round(h * scale));
            var ctx = cv.getContext('2d');
            ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, cv.width, cv.height);
            ctx.drawImage(img, 0, 0, cv.width, cv.height);
            URL.revokeObjectURL(url);
            if (cv.toBlob) cv.toBlob(function (b) { resolve(b || blob); }, 'image/jpeg', 0.82);
            else resolve(blob);
          } catch (e) { resolve(blob); }
        };
        img.onerror = function () { resolve(blob); };
        img.src = url;
      } catch (e) { resolve(blob); }
    });
  }
  /* ---- Cover: upload first, else online, else text cover ---- */
  function showCover(src, filename, blob, auto) {
    coverImg.src = src;
    coverImg.classList.remove('hidden');
    if (coverUseBtn) coverUseBtn.classList.add('hidden');
    /* The uploaded/generated file itself is what the ebook builder embeds.
       v33: auto marks a cover taken from the document itself, so a later
       document upload may replace it; a cover the user set by hand is
       never overridden. */
    state.coverBlob = blob || null;
    state.coverAuto = !!auto;
    state.coverExt = (blob && blob.type && blob.type.indexOf('jpeg') !== -1) ? 'jpg' : 'png';
  }
  if (coverFileEl) coverFileEl.addEventListener('change', async function () {
    var f = coverFileEl.files[0];
    if (!f) return;
    var c = await compressCover(f);
    showCover(URL.createObjectURL(c), f.name, c);
    coverStatusEl.textContent = (c.size < f.size)
      ? L('Cover uploaded (compressed to ' + Math.round(c.size / 1024) + ' KB) — this is the cover that will go into your final ebook.',
        'কভার আপলোড হয়েছে (' + Math.round(c.size / 1024) + ' KB-তে কমানো হয়েছে) — এই কভারটাই চূড়ান্ত ইবুকে যাবে।')
      : L('Cover uploaded — this is the cover that will go into your final ebook.',
        'কভার আপলোড হয়েছে — এই কভারটাই চূড়ান্ত ইবুকে যাবে।');
  });
  /* v11: the old code showed only ONE online cover as a preview URL and
     never put it in the ebook (coverBlob stayed null) — that is why
     search "did not work". Now every cover with an image is shown in a
     swipeable strip, and "Use as cover" fetches that image and sets it
     as the cover at once — no download-and-upload round trip. */
  async function searchCovers(params) {
    var url = 'https://openlibrary.org/search.json?' + params;
    var res = await fetch(url);
    if (!res.ok) return [];
    var data = await res.json();
    var seen = {}, out = [];
    (data.docs || []).forEach(function (d) {
      if (d.cover_i && !seen[d.cover_i]) {
        seen[d.cover_i] = true;
        out.push({ src: 'https://covers.openlibrary.org/b/id/' + d.cover_i + '-L.jpg',
          title: (d.title || ''), author: ((d.author_name || [])[0] || '') });
      }
    });
    return out.slice(0, 12);
  }
  function renderCoverCarousel(covers) {
    if (!coverCarousel) return;
    coverCarousel.innerHTML = '';
    covers.forEach(function (c) {
      var card = document.createElement('div');
      card.className = 'shrink-0 w-32 snap-start';
      var img = document.createElement('img');
      img.src = c.src; img.alt = c.title; img.className = 'w-32 rounded-xl shadow';
      img.addEventListener('click', function () { coverImg.src = c.src; coverImg.classList.remove('hidden'); });
      var btn = document.createElement('button');
      btn.className = 'accent-bg text-white rounded-xl px-3 py-2 font-bold text-[13px] w-full mt-2';
      btn.textContent = 'Use as cover';
      btn.addEventListener('click', async function () {
        btn.disabled = true;
        coverStatusEl.textContent = L('Setting this cover…', 'কভার সেট করা হচ্ছে…');
        try {
          var r = await fetch(c.src);
          if (!r.ok) throw new Error('cover fetch failed');
          var blob = await r.blob();
          blob = await compressCover(blob);
          showCover(URL.createObjectURL(blob), 'cover.jpg', blob);
          coverStatusEl.textContent = L('Cover set — this is the cover that will go into your final ebook.',
            'কভার সেট হয়েছে — এই কভারটাই চূড়ান্ত ইবুকে যাবে।');
        } catch (e) {
          coverStatusEl.textContent = L('Could not fetch that cover — try another one.',
            'এই কভার আনা যায়নি — আরেকটি চেষ্টা করুন।');
        }
        btn.disabled = false;
      });
      card.appendChild(img); card.appendChild(btn);
      coverCarousel.appendChild(card);
    });
    if (coverCarouselWrap) coverCarouselWrap.classList.remove('hidden');
  }
  /* v12: Open Library has nothing for many Bengali titles (0 results
     for "হিমু"), so Google Books is the second source before giving up. */
  async function searchGoogleBooks(query) {
    var url = 'https://www.googleapis.com/books/v1/volumes?q=' + encodeURIComponent(query) + '&maxResults=10';
    var res = await fetch(url);
    if (!res.ok) return [];
    var data = await res.json();
    var out = [];
    (data.items || []).forEach(function (it) {
      var links = (it.volumeInfo || {}).imageLinks || {};
      var thumb = links.thumbnail || links.smallThumbnail;
      if (thumb) out.push({ src: thumb.replace(/^http:/, 'https:'), title: (it.volumeInfo.title || ''), author: ((it.volumeInfo.authors || [])[0] || '') });
    });
    return out;
  }
  if (coverPrevBtn) coverPrevBtn.addEventListener('click', function () { if (coverCarousel) coverCarousel.scrollBy({ left: -160, behavior: 'smooth' }); });
  if (coverNextBtn) coverNextBtn.addEventListener('click', function () { if (coverCarousel) coverCarousel.scrollBy({ left: 160, behavior: 'smooth' }); });
  coverOnlineBtn.addEventListener('click', async function () {
    var title = (titleEl.value || '').trim();
    var author = (authorEl.value || '').trim();
    if (!title) { coverStatusEl.textContent = L('Enter the book title first.', 'আগে বইয়ের নাম লিখুন।'); return; }
    coverOnlineBtn.disabled = true;
    coverStatusEl.textContent = L('Searching online for a cover…', 'অনলাইনে কভার খোঁজা হচ্ছে…');
    try {
      var covers = await searchCovers('title=' + encodeURIComponent(title) + (author ? '&author=' + encodeURIComponent(author) : ''));
      if (!covers.length) covers = await searchCovers('title=' + encodeURIComponent(title));
      if (!covers.length) covers = await searchCovers('q=' + encodeURIComponent(title));
      if (!covers.length) covers = await searchGoogleBooks('intitle:' + title + (author ? ' inauthor:' + author : ''));
      if (!covers.length) covers = await searchGoogleBooks(title);
      if (covers.length) {
        renderCoverCarousel(covers);
        coverStatusEl.textContent = L(covers.length + ' covers found — swipe left/right and tap "Use as cover" on the one you like.',
          covers.length + 'টি কভার পাওয়া গেছে — ডানে/বামে সোয়াইপ করে পছন্দেরটিতে "Use as cover" চাপুন।');
      } else {
        coverStatusEl.textContent = L('No cover found online — make a text cover instead.',
          'অনলাইনে কভার পাওয়া যায়নি — লেখা-প্রচ্ছদ বানিয়ে নিন।');
      }
    } catch (e) {
      coverStatusEl.textContent = L('Could not reach the cover search — make a text cover instead.',
        'কভার খোঁজা যায়নি — লেখা-প্রচ্ছদ বানিয়ে নিন।');
    }
    coverOnlineBtn.disabled = false;
  });

  /* Text cover styles: unlimited, generated by an algorithm. Each tap
     advances the seed, so the design never repeats in a fixed cycle:
     hue rotates by the golden angle, lightness and layout vary by seed. */
  var coverStyleIdx = 0;
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function coverStyleFor(seed) {
    var rnd = mulberry32(seed * 1000 + 7);
    var h1 = Math.floor((seed * 137.508) % 360);
    var h2 = (h1 + 30 + Math.floor(rnd() * 40)) % 360;
    var ha = (h1 + 150 + Math.floor(rnd() * 60)) % 360;
    var layout = seed % 3;
    return {
      bg0: 'hsl(' + h1 + ', ' + (55 + Math.floor(rnd() * 20)) + '%, ' + (24 + Math.floor(rnd() * 10)) + '%)',
      bg1: 'hsl(' + h2 + ', ' + (60 + Math.floor(rnd() * 20)) + '%, ' + (10 + Math.floor(rnd() * 8)) + '%)',
      accent: 'hsl(' + ha + ', 85%, ' + (60 + Math.floor(rnd() * 10)) + '%)',
      author: 'hsl(' + h1 + ', 70%, 85%)',
      layout: layout
    };
  }
  function drawTextCover() {
    var title = (titleEl.value || 'Untitled').trim();
    var author = (authorEl.value || '').trim();
    var st = coverStyleFor(coverStyleIdx);
    var cv = document.createElement('canvas');
    cv.width = 600; cv.height = 900;
    var ctx = cv.getContext('2d');
    var grad = ctx.createLinearGradient(0, 0, 0, 900);
    grad.addColorStop(0, st.bg0); grad.addColorStop(1, st.bg1);
    ctx.fillStyle = grad; ctx.fillRect(0, 0, 600, 900);
    ctx.fillStyle = st.accent;
    if (st.layout === 0) { ctx.fillRect(240, 120, 120, 6); }
    else if (st.layout === 1) { ctx.fillRect(200, 840, 200, 6); }
    else { ctx.fillRect(240, 100, 120, 6); ctx.fillRect(240, 840, 120, 6); }
    ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center';
    var size = 54;
    var lines = [];
    function wrap() {
      lines = [];
      ctx.font = '700 ' + size + 'px "Hind Siliguri", "Noto Serif Bengali", sans-serif';
      var words = title.split(/\s+/), line = '';
      words.forEach(function (w) {
        var test = line ? line + ' ' + w : w;
        if (ctx.measureText(test).width > 480 && line) { lines.push(line); line = w; }
        else line = test;
      });
      if (line) lines.push(line);
    }
    wrap();
    while (lines.length > 7 && size > 30) { size -= 4; wrap(); }
    var baseY = st.layout === 1 ? 380 : (st.layout === 2 ? 450 : 420);
    var y = baseY - (lines.length - 1) * 34;
    lines.forEach(function (ln) { ctx.fillText(ln, 300, y); y += 68; });
    if (author) {
      ctx.font = '500 30px "Hind Siliguri", sans-serif';
      ctx.fillStyle = st.author;
      ctx.fillText(author, 300, 780);
    }
    cv.toBlob(function (blob) {
      /* v12: preview only — the cover is set when "Use as cover" is
         tapped, so the button the user asked for always exists. */
      state.textCoverBlob = blob;
      coverImg.src = URL.createObjectURL(blob);
      coverImg.classList.remove('hidden');
      if (coverUseBtn) coverUseBtn.classList.remove('hidden');
      coverStatusEl.textContent = L('Text cover ready (design #' + (coverStyleIdx + 1) + ', unlimited styles) — tap "Use as cover" below it to set it for your final ebook. Tap "Make a text cover" again for a brand-new design.',
        'লেখা-প্রচ্ছদ তৈরি (ডিজাইন #' + (coverStyleIdx + 1) + ', স্টাইলের শেষ নেই) — চূড়ান্ত ইবুকের জন্য সেট করতে নিচের "Use as cover" চাপুন। নতুন ডিজাইনের জন্য "Make a text cover" আবার চাপুন।');
    }, 'image/png');
  }
  /* v12: one button — first tap makes the cover, every later tap
     advances the style, so there is no second button to maintain. */
  var textCoverMade = false;
  if (coverTextBtn) coverTextBtn.addEventListener('click', function () {
    if (textCoverMade) coverStyleIdx += 1;
    textCoverMade = true;
    drawTextCover();
  });
  if (coverUseBtn) coverUseBtn.addEventListener('click', async function () {
    if (!state.textCoverBlob) return;
    var c = await compressCover(state.textCoverBlob);
    showCover(URL.createObjectURL(c), 'cover.png', c);
    coverStatusEl.textContent = L('Cover set — this is the cover that will go into your final ebook.',
      'কভার সেট হয়েছে — এই কভারটাই চূড়ান্ত ইবুকে যাবে।');
  });

  /* ---- Automatic proofreading (visitor's own Gemini or OpenRouter key) ---- */
  /* ---- From proofread Markdown to .docx and EPUB ---- */
  function escapeXml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function escapeHtml(s) {
    return escapeXml(s).replace(/'/g, '&#39;');
  }
  function mdInline(s) {
    /* v35: the ayah-end mark ۝ is a combining enclosing mark —
       left bare it overlaps the last word and clips against the
       line above in readers. Isolate "۝ + number" as one unit. */
    return escapeHtml(s)
      .replace(/۝([٠-٩]+)/g, '<span class="ayah">۝$1</span>')
      /* v37: Markdown links from the document become real links. */
      .replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2">$1</a>')
      .replace(/\*([^\s*](?:[^*]*[^\s*])?)\*/g, '<em>$1</em>');
  }
  /* v32: our DOCXs store footnote text as " [content]". v33: keep
     the text exactly as written, brackets included — the same
     popup text Calibre produces from the same DOCX. Only the
     leading space is trimmed. */
  function cleanFnText(t) {
    return String(t || '').trim();
  }
  /* First strong directional character: Arabic-script passages read
     right-to-left, everything else left-to-right. Used so Arabic
     paragraphs in the EPUB are right-aligned instead of justified. */
  function paraDir(text) {
    var t = String(text || '');
    for (var i = 0; i < t.length; i++) {
      var c = t.charCodeAt(i);
      if ((c >= 0x0600 && c <= 0x06FF) || (c >= 0x0750 && c <= 0x077F) || (c >= 0x08A0 && c <= 0x08FF) || (c >= 0xFB50 && c <= 0xFDFF) || (c >= 0xFE70 && c <= 0xFEFF)) return 'rtl';
      if ((c >= 0x0980 && c <= 0x09FF) || (c >= 0x0041 && c <= 0x005A) || (c >= 0x0061 && c <= 0x007A)) return 'ltr';
    }
    return '';
  }
  function mdToBlocks(md) {
    var blocks = [], para = [], ul = [], quote = [], tbl = [];
    function flushPara() { if (para.length) { var txt = para.join(' '); var centered = txt.indexOf('@@C@@ ') === 0; if (centered) txt = txt.slice(6); blocks.push({ t: 'p', text: txt, centered: centered }); para = []; } }
    function flushUl() { if (ul.length) { blocks.push({ t: 'ul', items: ul.slice() }); ul = []; } }
    function flushQuote() { if (quote.length) { blocks.push({ t: 'quote', text: quote.join(' ') }); quote = []; } }
    /* v32: consecutive "cell | cell" lines (the DOCX table form) and
       Markdown pipe tables become real table blocks. The |---|
       separator row is structure, not content, so it is skipped. */
    function flushTable() { if (tbl.length) { blocks.push({ t: 'table', rows: tbl }); tbl = []; } }
    function tableCells(line) {
      var s = line;
      if (s.charAt(0) === '|') s = s.slice(1);
      if (s.charAt(s.length - 1) === '|') s = s.slice(0, -1);
      return s.split('|').map(function (c) { return c.trim(); });
    }
    md.split('\n').forEach(function (raw) {
      var line = raw.trim();
      if (!line) { flushPara(); flushUl(); flushQuote(); flushTable(); return; }
      if (/^#{1,3}\s+/.test(line)) {
        flushPara(); flushUl(); flushQuote(); flushTable();
        var level = line.match(/^#+/)[0].length;
        blocks.push({ t: 'h' + level, text: line.replace(/^#+\s+/, '') });
      } else if (line === '***' || line === '---') {
        flushPara(); flushUl(); flushQuote(); flushTable(); blocks.push({ t: 'hr' });
      } else if (tbl.length && /^\|?[\s:\-|]+\|?$/.test(line) && line.indexOf('-') !== -1) {
        /* pipe-table separator row — skip */
      } else if (line.indexOf(' | ') !== -1 || (line.charAt(0) === '|' && line.indexOf('|', 1) !== -1)) {
        var cells = tableCells(line);
        if (cells.length >= 2) { flushPara(); flushUl(); flushQuote(); tbl.push(cells); }
        else { flushUl(); flushQuote(); flushTable(); para.push(line); }
      } else if (line.indexOf('> ') === 0) {
        flushPara(); flushUl(); flushTable(); quote.push(line.slice(2));
      } else if (line.indexOf('- ') === 0) {
        flushPara(); flushQuote(); flushTable(); ul.push(line.slice(2));
      } else {
        flushUl(); flushQuote(); flushTable(); para.push(line);
      }
    });
    flushPara(); flushUl(); flushQuote(); flushTable();
    return blocks;
  }
  function detectLang(text) {
    if (/[\u0980-\u09FF]/.test(text)) return 'bn';
    if (/[\u0600-\u06FF]/.test(text)) return 'ar';
    return 'en';
  }
  function creditName() { return (creatorEl && creatorEl.value ? creatorEl.value : '').trim(); }
  /* v20: optional creator link from Step 1 (social media / contact).
     A bare handle or domain gets https:// prepended; empty means
     the creator name stays plain text — no invented link. */
  function creditLink() {
    var v = (creatorLinkEl && creatorLinkEl.value ? creatorLinkEl.value : '').trim();
    if (!v) return '';
    if (!/^(https?:|mailto:)/i.test(v)) v = 'https://' + v;
    return v;
  }
  /* v11: credit page like his own books — "ইবুক নির্মাতা: <name>" then
     "সৌজন্যে: Our Ebook Maker ও Our Boighar" (labels follow the book's
     language: Bengali for Bengali books, English otherwise). */
  function creditBlockHtml(title) {
    var bn = detectLang(title || '') === 'bn';
    var html = '<h2>' + (bn ? 'এই ইবুক সম্পর্কে' : 'About this ebook') + '</h2>';
    /* v20: image-1 pattern — the creator name is a link when the
       optional Step 1 link box is filled, plain text otherwise. */
    /* v35: the About block is centred, like the credit pages of
       his own books; the creator's message below stays justified. */
    if (creditName()) {
      var cl = creditLink();
      html += '<p class="c">' + (bn ? 'ইবুক নির্মাতা: ' : 'Ebook creator: ')
        + (cl ? '<a href="' + escapeHtml(cl) + '">' + escapeHtml(creditName()) + '</a>' : escapeHtml(creditName())) + '</p>';
    }
    html += '<p class="c">' + (bn ? 'সৌজন্যে: ' : 'Courtesy: ')
      + '<a href="https://mdtowfiqul.github.io/our-ebook-maker/">Our Ebook Maker</a>'
      + (bn ? ' ও ' : ' and ')
      + '<a href="https://mdtowfiqul.github.io/our-boighar/">Our Boighar</a></p>';
    /* v17: the creator's message, on the last page of every ebook. */
    html += '<h2>ই-বুক নির্মাতার বার্তা</h2>'
      + '<p>এই ই-বুক বইটি শুধুমাত্র পাঠের সুবিধার্থে ডিজিটাল আকারে প্রস্তুত করা হয়েছে।</p>'
      + '<p>এর মূল লক্ষ্য—জ্ঞান ও সৎ চিন্তার প্রসার।</p>'
      + '<p>তবে অনুরোধ রইল,</p>'
      + '<p>আপনি যেন লেখক, অনুবাদক ও প্রকাশকের ন্যায্য অধিকারকে সম্মান করেন।</p>'
      + '<p>বইটি বিনামূল্যে ছড়িয়ে দেওয়া, বাণিজ্যিক উদ্দেশ্যে ব্যবহার করা, লেখকের অথবা প্রকাশকের ক্ষতি করা একেবারেই কাম্য নয়।</p>'
      + '<p>যদি এই বইটি আপনার ভালো লাগে —</p>'
      + '<p>তবে অনুগ্রহ করে মূল মুদ্রিত (hard copy) বইটি সংগ্রহ করুন।</p>'
      + '<p>[বিঃদ্রঃ - এই ই-বুকটি AI Generate কৃত, তাই বইটিতে ভুল থাকা স্বাভাবিক]</p>';
    return html;
  }
  function blockToXhtml(b) {
    var dir = paraDir(b.text) === 'rtl' ? ' dir="rtl"' : '';
    if (b.t === 'h1') return '<h1' + dir + '>' + mdInline(b.text) + '</h1>';
    if (b.t === 'h2') return '<h2' + dir + '>' + mdInline(b.text) + '</h2>';
    /* v32: h3 anchors feed the nested contents (nav + NCX). */
    if (b.t === 'h3') return '<h3' + (b.anchorId ? ' id="' + b.anchorId + '"' : '') + dir + '>' + mdInline(b.text) + '</h3>';
    if (b.t === 'hr') return '<hr/>';
    if (b.t === 'quote') return '<blockquote><p' + dir + '>' + mdInline(b.text) + '</p></blockquote>';
    if (b.t === 'ul') return '<ul>' + b.items.map(function (it) { var id = paraDir(it) === 'rtl' ? ' dir="rtl"' : ''; return '<li' + id + '>' + mdInline(it) + '</li>'; }).join('') + '</ul>';
    /* v32: real tables — first row is the header when there are 2+ rows. */
    if (b.t === 'table') {
      return '<table>' + b.rows.map(function (cells, ri) {
        var tag = (ri === 0 && b.rows.length >= 2) ? 'th' : 'td';
        return '<tr>' + cells.map(function (c) {
          var cd = paraDir(c) === 'rtl' ? ' dir="rtl"' : '';
          return '<' + tag + cd + '>' + mdInline(c) + '</' + tag + '>';
        }).join('') + '</tr>';
      }).join('') + '</table>';
    }
    return '<p' + (b.centered ? ' class="c"' : '') + dir + '>' + mdInline(b.text) + '</p>';
  }
  /* v16: shared chapter split. (1) The book's printed contents
     section is dropped — the digital linked headings are the
     navigation, per the standing rule. (2) A book whose sections
     are all Heading 2 (no Heading 1 chapters at all) gets those
     sections promoted to chapters, so it no longer lands in one
     giant chapter file. */
  function splitChapters(blocks, title) {
    var normHead = function (t) { return (t || '').replace(/\s+/g, ' ').trim().replace(/[:\u0964.]$/, '').toLowerCase(); };
    var isContents = function (t) {
      var n = normHead(t);
      return n === 'সূচিপত্র' || n === 'সূচীপত্র' || n === 'সূচি পত্র' || n === 'contents' || n === 'table of contents';
    };
    var cleaned = [];
    var dropping = false;
    blocks.forEach(function (b) {
      if (b.t === 'h1' || b.t === 'h2' || b.t === 'h3') {
        dropping = isContents(b.text);
        if (dropping) return;
      }
      if (!dropping) cleaned.push(b);
    });
    blocks = cleaned;
    var chapters = [{ title: title, blocks: [] }];
    blocks.forEach(function (b) {
      if (b.t === 'h2') chapters.push({ title: b.text, blocks: [], heading: true });
      else if (b.t === 'h1' && chapters.length === 1 && !chapters[0].blocks.length) { /* title goes to the title page */ }
      else chapters[chapters.length - 1].blocks.push(b);
    });
    chapters = chapters.filter(function (c, i) { return i === 0 || c.blocks.length; });
    var norm = function (t) { return (t || '').replace(/\s+/g, ' ').trim().toLowerCase(); };
    for (var i = 1; i < chapters.length; i++) {
      if (chapters[i].heading && norm(chapters[i].title) === norm(title)) {
        chapters[0].blocks = chapters[0].blocks.concat(chapters[i].blocks);
        chapters.splice(i, 1);
        break;
      }
    }
    var hasHeaded = chapters.some(function (c) { return c.heading; });
    if (!hasHeaded) {
      var promoted = [{ title: title, blocks: [] }];
      var cur = promoted[0];
      chapters[0].blocks.forEach(function (b) {
        if (b.t === 'h3') { cur = { title: b.text, blocks: [], heading: true }; promoted.push(cur); }
        else cur.blocks.push(b);
      });
      chapters = promoted.filter(function (c, i) { return i === 0 || c.blocks.length; });
    }
    return chapters;
  }
  async function buildEpub(md, title, author) {
    if (typeof JSZip === 'undefined') throw new Error('The EPUB library did not load — check connection and try again.');
    var blocks = mdToBlocks(md);
    var chapters = splitChapters(blocks, title);
    /* v30: an empty front-matter chapter used to be filled with a
       repeat of the title page. Now it is dropped, unless the whole
       book is empty — then the title page content is the book. */
    if (chapters.length && !chapters[0].blocks.length && !chapters[0].heading) chapters.shift();
    if (!chapters.length) chapters.push({ title: title, blocks: [{ t: 'h1', text: title }].concat(author ? [{ t: 'p', text: author }] : []) });
    /* v30: real front matter (title repeat, translator, publication
       lines) keeps its content but gets its own index label, so the
       index no longer shows the book title twice in a row. */
    if (chapters.length > 1 && chapters[0].blocks.length && !chapters[0].heading) {
      chapters[0].navTitle = detectLang(title || '') === 'bn' ? 'প্রারম্ভিক অংশ' : 'Front matter';
    }
    /* Title page first, credit page last — like a real book.
       v36: a document that already carries its own title block
       (front matter) and credit end — our Hadithbd DOCXs do —
       keeps its own pages; the Maker's title/credit pages are
       added only when the document lacks them, so nothing
       duplicates. */
    var ownCredit = blocks.some(function (b) { return (b.t === 'h1' || b.t === 'h2' || b.t === 'h3') && /এই ইবুক সম্পর্কে|About this ebook/.test(b.text); });
    var hasFrontMatter = chapters.length > 1 && chapters[0].blocks.length && !chapters[0].heading;
    if (hasFrontMatter) {
      /* The document's title block opens the book: restore the
         dropped title heading above its author/credit lines. */
      chapters[0].blocks.unshift({ t: 'h1', text: title });
    } else {
      var titleDir = paraDir(title) === 'rtl' ? ' dir="rtl"' : '';
      var titleHtml = '<div style="text-align:center;margin-top:30%"' + titleDir + '><h1>' + escapeHtml(title) + '</h1>' + (author ? '<p>' + escapeHtml(author) + '</p>' : '') + '</div>';
      chapters.unshift({ title: title, html: titleHtml });
    }
    if (!ownCredit) chapters.push({ title: 'About this ebook', html: creditBlockHtml(title) });
    var lang = detectLang(md);
    var uid = 'urn:uuid:' + ((typeof crypto !== 'undefined' && crypto.randomUUID) ? crypto.randomUUID() : ('oem-' + Date.now() + '-' + Math.floor(Math.random() * 1e9)));
    state.coverFailed = false;
    var cover = null;
    if (state.coverBlob && state.coverBlob.size) {
      cover = { blob: state.coverBlob, ext: state.coverExt || 'png', type: state.coverBlob.type || 'image/png' };
    } else {
      try {
        if (coverImg && !coverImg.classList.contains('hidden') && coverImg.src) {
          var cres = await fetch(coverImg.src);
          if (cres.ok && typeof cres.blob === 'function') {
            var cblob = await cres.blob();
            if (cblob && cblob.size) cover = { blob: cblob, ext: (cblob.type || '').indexOf('jpeg') !== -1 ? 'jpg' : 'png', type: (cblob.type || 'image/png') };
            else state.coverFailed = true;
          } else state.coverFailed = true;
        }
      } catch (e) { cover = null; state.coverFailed = true; }
    }
    /* v33: last resort — the cover found inside the document. */
    if (!cover && state.docxCover && state.docxCover.blob) {
      cover = { blob: state.docxCover.blob, ext: state.docxCover.ext, type: state.docxCover.type };
      state.coverFailed = false;
    }
    /* v16: final guard — a huge cover photo must never bloat the
       EPUB again, whatever path the cover arrived by. */
    if (cover && cover.blob) {
      try {
        var cblob = await compressCover(cover.blob);
        cover.blob = cblob;
        cover.type = cblob.type || cover.type;
        cover.ext = (cblob.type || '').indexOf('jpeg') !== -1 ? 'jpg' : cover.ext;
      } catch (e) { /* keep the original cover */ }
    }
    /* v10: embed Hind Siliguri (open-licensed, shipped in this repo)
       so Bengali shapes correctly in readers whose default font cannot
       shape it (Google Play Books' default font is the reported case).
       Same-origin first, CDN fallback; without it the EPUB still builds
       and falls back to the reader's font. */
    var fontBuf = null;
    var fontUrls = ['HindSiliguri-Regular.ttf',
      'https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/hindsiliguri/HindSiliguri-Regular.ttf'];
    for (var fi = 0; fi < fontUrls.length && !fontBuf; fi++) {
      try {
        var fres = await fetch(fontUrls[fi]);
        if (fres && fres.ok) fontBuf = await fres.arrayBuffer();
      } catch (e) { fontBuf = null; }
    }
    /* v38: Arabic is set in Amiri Quran (shipped in this repo), a
       mushaf face. Noto Naskh Arabic positions the ayah-end mark
       ۝ (a combining enclosing circle) onto the previous letter,
       so ayah endings overlapped the last word; Amiri Quran
       places the circle and its number correctly. Same fetch
       pattern as Hind Siliguri. */
    var naskhBuf = null;
    var naskhUrls = ['AmiriQuran-Regular.ttf',
      'https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/amiriquran/AmiriQuran-Regular.ttf'];
    for (var ni = 0; ni < naskhUrls.length && !naskhBuf; ni++) {
      try {
        var nres = await fetch(naskhUrls[ni]);
        if (nres && nres.ok) naskhBuf = await nres.arrayBuffer();
      } catch (e) { naskhBuf = null; }
    }
    /* v19: the cover used to live only in the metadata (the shelf
       thumbnail) — the reading order had no cover page, so opening
       the book jumped straight to the title page. Now the cover gets
       its own first page when one is set. */
    if (cover) {
      var coverHtml = '<div style="text-align:center;margin:0;padding:0"><img src="cover.' + cover.ext + '" alt="Cover" style="max-width:100%"/></div>';
      chapters.unshift({ title: (detectLang(title || '') === 'bn' ? 'প্রচ্ছদ' : 'Cover'), html: coverHtml });
    }
    /* v32: Calibre-grade rendering. Footnote markers [[FN:id]] become
       popup footnotes — a noteref link where the marker sits and a
       footnote aside right after its block — numbered in document
       order, the same pattern Calibre + our finisher produces.
       Markers with no known text (pasted Markdown) drop cleanly.
       Chapters gain h3 anchors and split into parts under ~150 KB,
       breaking before an h3 where possible; the contents (nav + NCX)
       nest each chapter's h3s under it. */
    var fnTexts = state.footnotes || {};
    var fnSeq = 0;
    function renderBlock(b) {
      var html = blockToXhtml(b);
      var asides = '';
      html = html.replace(/\[\[FN:(\d+)\]\]/g, function (m, id) {
        if (!Object.prototype.hasOwnProperty.call(fnTexts, id)) return '';
        fnSeq += 1;
        var n = fnSeq;
        asides += '<aside epub:type="footnote" id="fn' + n + '"><p>' + mdInline(cleanFnText(fnTexts[id])) + '</p></aside>';
        return '<a epub:type="noteref" href="#fn' + n + '" id="fnref' + n + '"><sup>' + n + '</sup></a>';
      });
      return html + asides;
    }
    var SPLIT_LIMIT = 150 * 1024;
    function estBytes(s) { return s.length * 2; }
    var files = [];
    chapters.forEach(function (ch) {
      if (ch.html || !ch.blocks) {
        files.push({ title: ch.navTitle || ch.title, body: ch.html || '', tocTitle: ch.navTitle || ch.title, subs: [] });
        return;
      }
      var anchorSeq = 0;
      ch.blocks.forEach(function (b) { if (b.t === 'h3') { anchorSeq += 1; b.anchorId = 's' + anchorSeq; } });
      var rendered = ch.blocks.map(function (b) {
        return { html: renderBlock(b), h3: b.t === 'h3' ? { id: b.anchorId, text: b.text } : null };
      });
      var chDir = (ch.heading && paraDir(ch.title) === 'rtl') ? ' dir="rtl"' : '';
      var headHtml = ch.heading ? '<h2' + chDir + '>' + escapeHtml(ch.title) + '</h2>\n' : '';
      var parts = [], cur = null;
      rendered.forEach(function (r) {
        if (!cur) cur = { items: [], size: estBytes(headHtml), h3s: [] };
        var sz = estBytes(r.html);
        if (cur.items.length && cur.size + sz > SPLIT_LIMIT && (r.h3 || cur.size > SPLIT_LIMIT)) {
          parts.push(cur);
          cur = { items: [], size: 0, h3s: [] };
        }
        cur.items.push(r.html);
        cur.size += sz;
        if (r.h3) cur.h3s.push(r.h3);
      });
      if (cur && cur.items.length) parts.push(cur);
      if (!parts.length) parts.push({ items: [], size: 0, h3s: [] });
      var firstIdx = files.length;
      var subs = [];
      parts.forEach(function (p, pi) {
        p.h3s.forEach(function (h) { subs.push({ text: h.text, href: 'chap' + (firstIdx + pi + 1) + '.xhtml#' + h.id }); });
      });
      parts.forEach(function (p, pi) {
        files.push({
          title: ch.navTitle || ch.title,
          body: (pi === 0 ? headHtml : '') + p.items.join('\n'),
          tocTitle: pi === 0 ? (ch.navTitle || ch.title) : null,
          subs: pi === 0 ? subs : []
        });
      });
    });
    files.forEach(function (f, i) { f.file = 'chap' + (i + 1) + '.xhtml'; });
    /* v34: CSS matched to how Calibre actually renders the same
       DOCX — book-like density (Calibre's per-paragraph classes
       run 1.15-1.2 line-height with 2-10pt paragraph spacing,
       overriding the pipeline's 1.9), Calibre's heading scale
       (1.83/1.5/1.25em) and centred paragraphs kept centred.
       Bengali conjuncts need a little more air than 1.2, so the
       body sits at 1.3. */
    var epubCss = (fontBuf ? "@font-face{font-family:'Hind Siliguri';src:url('fonts/HindSiliguri-Regular.ttf');}" : '')
      + (naskhBuf ? "@font-face{font-family:'Amiri Quran';src:url('fonts/AmiriQuran-Regular.ttf');}" : '')
      + "body{font-family:'Hind Siliguri','Amiri Quran',serif;line-height:1.3;text-align:justify}"
      + "h1{font-size:1.83em;text-align:center;line-height:1.2;margin:0 0 12pt}h2{font-size:1.5em;text-align:center;line-height:1.2;margin:0 0 8pt}h3{font-size:1.25em;text-align:center;line-height:1.2;margin:0 0 6pt}"
      + "p{margin:0 0 6pt}p.c{text-align:center}"
      + "[dir=rtl]{text-align:right;font-family:'Amiri Quran','Hind Siliguri',serif;line-height:1.9}"
      + ".ayah{unicode-bidi:isolate;white-space:nowrap}"
      + "p[dir=\"rtl\"]{text-align:right}li[dir=\"rtl\"]{text-align:right}"
      + "sup{font-size:.75em}aside[epub|type=\"footnote\"]{font-size:.9em}"
      + "table{border-collapse:collapse;width:100%}td,th{border:1px solid #999;padding:.3em .5em;text-align:left}th{background:#eee}"
      + "blockquote{margin:1em 0 1em 1em;padding-left:1em;border-left:3px solid #ccc}";
    var zip = new JSZip();
    zip.file('mimetype', 'application/epub', { compression: 'STORE' });
    zip.file('META-INF/container.xml', '<?xml version="1.0" encoding="UTF-8"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>');
    var manifest = '<item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/><item id="css" href="stylesheet.css" media-type="text/css"/>';
    /* v33: one shared stylesheet (like Calibre) instead of an inline
       <style> repeated in every chapter file. */
    zip.file('OEBPS/stylesheet.css', epubCss);
    var spine = '';
    files.forEach(function (f, i) {
      manifest += '<item id="chap' + (i + 1) + '" href="' + f.file + '" media-type="application/xhtml+xml"/>';
      spine += '<itemref idref="chap' + (i + 1) + '"/>';
      /* v34 polish: declare the book language on every page (readers
         use it for hyphenation/TTS); Calibre writes lang="en" here. */
      zip.file('OEBPS/' + f.file, '<?xml version="1.0" encoding="utf-8"?><!DOCTYPE html><html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="' + lang + '" xml:lang="' + lang + '"><head><title>' + escapeHtml(f.title) + '</title><link rel="stylesheet" type="text/css" href="stylesheet.css"/></head><body>' + f.body + '</body></html>');
    });
    if (cover) {
      manifest += '<item id="cover" href="cover.' + cover.ext + '" media-type="' + cover.type + '" properties="cover-image"/>';
      zip.file('OEBPS/cover.' + cover.ext, cover.blob);
    }
    if (fontBuf) {
      manifest += '<item id="font-bn" href="fonts/HindSiliguri-Regular.ttf" media-type="application/x-font-ttf"/>';
      zip.file('OEBPS/fonts/HindSiliguri-Regular.ttf', fontBuf);
    }
    if (naskhBuf) {
      manifest += '<item id="font-ar" href="fonts/AmiriQuran-Regular.ttf" media-type="application/x-font-ttf"/>';
      zip.file('OEBPS/fonts/AmiriQuran-Regular.ttf', naskhBuf);
    }
    var modified = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
    zip.file('OEBPS/content.opf', '<?xml version="1.0" encoding="UTF-8"?><package xmlns="http://www.idpf.org/2007/opf" unique-identifier="bookid" version="3.0"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:opf="http://www.idpf.org/2007/opf"><dc:title>' + escapeXml(title) + '</dc:title><dc:creator>' + escapeXml(author || creditName()) + '</dc:creator><dc:publisher>Our Boighar</dc:publisher><dc:language>' + lang + '</dc:language><dc:identifier id="bookid">' + uid + '</dc:identifier><meta property="dcterms:modified">' + modified + '</meta>' + (cover ? '<meta name="cover" content="cover"/>' : '') + '</metadata><manifest>' + manifest + '</manifest><spine toc="ncx">' + spine + '</spine></package>');
    var tocFiles = files.filter(function (f) { return f.tocTitle; });
    var playOrder = 0, anySubs = false;
    var nav = tocFiles.map(function (f) {
      var myOrder = ++playOrder;
      var subs = '';
      if (f.subs && f.subs.length) {
        anySubs = true;
        subs = f.subs.map(function (s) {
          var o = ++playOrder;
          return '<navPoint id="nav' + o + '" playOrder="' + o + '"><navLabel><text>' + escapeXml(s.text) + '</text></navLabel><content src="' + s.href + '"/></navPoint>';
        }).join('');
      }
      return '<navPoint id="nav' + myOrder + '" playOrder="' + myOrder + '"><navLabel><text>' + escapeXml(f.tocTitle) + '</text></navLabel><content src="' + f.file + '"/>' + subs + '</navPoint>';
    }).join('');
    var navLabel = detectLang(title || '') === 'bn' ? 'সূচিপত্র' : 'Contents';
    var navDoc = tocFiles.map(function (f) {
      var subs = (f.subs && f.subs.length)
        ? '<ol>' + f.subs.map(function (s) { return '<li><a href="' + s.href + '">' + escapeHtml(s.text) + '</a></li>'; }).join('') + '</ol>'
        : '';
      return '<li><a href="' + f.file + '">' + escapeHtml(f.tocTitle) + '</a>' + subs + '</li>';
    }).join('');
    zip.file('OEBPS/nav.xhtml', '<?xml version="1.0" encoding="utf-8"?><!DOCTYPE html><html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="' + lang + '" xml:lang="' + lang + '"><head><title>' + escapeHtml(title) + '</title></head><body><nav epub:type="toc"><h2>' + navLabel + '</h2><ol>' + navDoc + '</ol></nav></body></html>');
    zip.file('OEBPS/toc.ncx', '<?xml version="1.0" encoding="UTF-8"?><ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1"><head><meta name="dtb:uid" content="' + uid + '"/><meta name="dtb:depth" content="' + (anySubs ? '2' : '1') + '"/><meta name="dtb:totalPageCount" content="0"/><meta name="dtb:maxPageNumber" content="0"/></head><docTitle><text>' + escapeXml(title) + '</text></docTitle><navMap>' + nav + '</navMap></ncx>');
    /* v33: DEFLATE everything except the mimetype (which stays
       stored, first, per the EPUB spec). v32 stored every file
       uncompressed, which made Maker EPUBs ~3x Calibre's size for
       the same book. */
    return zip.generateAsync({ type: 'blob', mimeType: 'application/epub+zip', compression: 'DEFLATE', compressionOptions: { level: 9 } });
  }
  if (proofEpubBtn) proofEpubBtn.addEventListener('click', async function () {
    if (!state.proofText) return;
    proofEpubBtn.disabled = true;
    finalStatusEl.textContent = L('Building your EPUB…', 'EPUB বানানো হচ্ছে…');
    try {
      var blob = await buildEpub(state.proofText, (titleEl.value || 'book').trim(), (authorEl.value || '').trim());
      download(blob, safeName((titleEl.value || 'book').trim()) + '.epub');
      finalStatusEl.textContent = L('EPUB downloaded — finished, with your cover if you made one. No manual steps left.',
        'EPUB ডাউনলোড হয়েছে — প্রচ্ছদসহ তৈরি। আর হাতে কিছু করতে হবে না।');
      if (state.coverFailed) finalStatusEl.textContent += ' ' + L('But the cover could not be fetched, so this EPUB has no cover page.',
        'তবে প্রচ্ছদ আনা যায়নি, তাই এই EPUB-এ প্রচ্ছদ পেজ নেই।');
    } catch (e) {
      finalStatusEl.textContent = L('EPUB build failed: ' + e.message, 'EPUB বানানো ব্যর্থ: ' + e.message);
    }
    proofEpubBtn.disabled = false;
  });
  /* v13 one-click PDF: the book page is rendered in a hidden iframe
     and rasterised to a real PDF with html2canvas + jsPDF — one tap,
     no print dialog. Honest trade-off, stated in the guide: the PDF
     pages are images, so the text is not selectable. Rasterising
     (not a script text layout) is what keeps Bengali/Arabic shaping
     correct, which text-based PDF libraries break. */
  function buildBookHtml(md, title, author) {
    var blocks = mdToBlocks(md);
    var chapters = splitChapters(blocks, title);
    var sections = ['<section class="titlepage"><h1>' + escapeHtml(title) + '</h1>' + (author ? '<p>' + escapeHtml(author) + '</p>' : '') + '</section>'];
    /* v11: the first, heading-less section is the book's front matter
       (title repeat, মূল / অনুবাদ / প্রকাশনা lines) — centre it like
       the title page, but only when real chapters follow it. */
    var hasHeaded = chapters.some(function (c) { return c.heading; });
    chapters.forEach(function (ch, ci) {
      var cls = (hasHeaded && ci === 0 && !ch.heading) ? 'chapter frontmatter' : 'chapter';
      /* v32: the PDF path has no popups — footnote markers become
         inline bracketed references, as before. */
      var bodyHtml = ch.blocks.map(function (b) {
        return blockToXhtml(b).replace(/\[\[FN:(\d+)\]\]/g, function (m, id) {
          var t = (state.footnotes || {})[id];
          return t ? ' [' + escapeHtml(cleanFnText(t)) + ']' : '';
        });
      }).join('\n');
      sections.push('<section class="' + cls + '">' + (ch.heading ? '<h2>' + escapeHtml(ch.title) + '</h2>' : '') + bodyHtml + '</section>');
    });
    sections.push('<section class="chapter">' + creditBlockHtml(title) + '</section>');
    return '<!DOCTYPE html><html><head><meta charset="utf-8"><title>' + escapeHtml(title) + '</title><link href="https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;700&family=Noto+Serif+Bengali:wght@500;700&display=swap" rel="stylesheet"><style>'
      + 'body{font-family:"Hind Siliguri","Noto Serif Bengali",serif;line-height:1.7;max-width:700px;margin:0 auto;padding:24px}'
      + 'h1,h2,h3{text-align:center}p{text-align:justify;margin:0 0 1em 0}'
      + '.titlepage{text-align:center;margin-top:30%}.titlepage p{text-align:center}.frontmatter p{text-align:center}.chapter{page-break-before:always}.titlepage{page-break-before:auto}'
      + '</style></head><body>'
      + sections.join('\n') + '</body></html>';
  }
  /* v14: paginate BEFORE rasterising. A browser canvas caps at
     16,384 px tall — a long chapter rendered as one canvas silently
     comes back blank, which is why v13 PDFs had a good first/last
     page and blank pages between. Each page-group below is one A4
     page tall (~990 px), so no canvas ever nears the cap, and a
     paragraph is never cut in half across pages. */
  var pdfRasterCode = [
  "(function () {",
  "  function fail() { try { window.parent.postMessage('oem-pdf-error', '*'); } catch (e) {} }",
  "  function makePage(sec, w) {",
  "    var d = document.createElement('div');",
  "    d.className = sec.className;",
  "    d.style.width = w + 'px';",
  "    document.body.appendChild(d);",
  "    return d;",
  "  }",
  "  function paginate() {",
  "    var pages = [];",
  "    var sections = document.querySelectorAll('section');",
  "    var pagePx = 0;",
  "    for (var si = 0; si < sections.length; si++) {",
  "      var sec = sections[si];",
  "      var w = sec.clientWidth || 700;",
  "      if (!pagePx) pagePx = Math.round(w * 297 / 210);",
  "      var pageDiv = makePage(sec, w);",
  "      var kids = Array.prototype.slice.call(sec.children);",
  "      for (var ki = 0; ki < kids.length; ki++) {",
  "        var kid = kids[ki];",
  "        var tag = kid.tagName;",
  "        if ((tag === 'H2' || tag === 'H3') && pageDiv.children.length > 0 && pageDiv.offsetHeight > pagePx * 0.85) {",
  "          pages.push(pageDiv); pageDiv = makePage(sec, w);",
  "        }",
  "        pageDiv.appendChild(kid);",
  "        if (pageDiv.offsetHeight > pagePx && pageDiv.children.length > 1) {",
  "          var last = pageDiv.lastChild;",
  "          pages.push(pageDiv);",
  "          pageDiv = makePage(sec, w);",
  "          pageDiv.appendChild(last);",
  "        }",
  "      }",
  "      if (pageDiv.children.length) pages.push(pageDiv);",
  "    }",
  "    return pages;",
  "  }",
  "  function start() {",
  "    try {",
  "      var pages = paginate();",
  "      var pdf = new jspdf.jsPDF('p', 'mm', 'a4');",
  "      var firstPage = true;",
  "      var idx = 0;",
  "      function next() {",
  "        if (idx >= pages.length) {",
  "          try { pdf.save(document.title + '.pdf'); } catch (e) { fail(); return; }",
  "          try { window.parent.postMessage('oem-pdf-done', '*'); } catch (e) {}",
  "          return;",
  "        }",
  "        try { window.parent.postMessage({ type: 'oem-pdf-progress', page: idx + 1, total: pages.length }, '*'); } catch (e) {}",
  "        html2canvas(pages[idx], { scale: 1.5, backgroundColor: '#ffffff' }).then(function (canvas) {",
  "          var pxPerMm = canvas.width / 210;",
  "          var imgHmm = canvas.height / pxPerMm;",
  "          var y = 0;",
  "          while (y < imgHmm) {",
  "            var sliceHmm = Math.min(297, imgHmm - y);",
  "            var slicePx = Math.max(1, Math.round(sliceHmm * pxPerMm));",
  "            var sc = document.createElement('canvas');",
  "            sc.width = canvas.width; sc.height = slicePx;",
  "            var ctx = sc.getContext('2d');",
  "            ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, sc.width, sc.height);",
  "            ctx.drawImage(canvas, 0, -Math.round(y * pxPerMm));",
  "            if (!firstPage) pdf.addPage(); else firstPage = false;",
  "            pdf.addImage(sc.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 210, sliceHmm);",
  "            y += sliceHmm;",
  "          }",
  "          idx++; next();",
  "        }).catch(fail);",
  "      }",
  "      next();",
  "    } catch (e) { fail(); }",
  "  }",
  "  if (document.fonts && document.fonts.ready) { document.fonts.ready.then(function () { setTimeout(start, 300); }); }",
  "  else { setTimeout(start, 800); }",
  "})();"
  ].join("\n");
  function makePdfDownload(md, title, author) {
    finalStatusEl.textContent = L('Making the PDF… (one click — no print dialog. Long books can take a while.)',
      'PDF বানানো হচ্ছে… (এক ক্লিকেই — কোনো প্রিন্ট ডায়ালগ নয়। বড় বইয়ে কিছুটা সময় লাগতে পারে।)');
    var html = buildBookHtml(md, title, author);
    var frame = document.createElement('iframe');
    frame.style.position = 'fixed'; frame.style.left = '-12000px'; frame.style.top = '0';
    frame.style.width = '794px'; frame.style.border = '0';
    document.body.appendChild(frame);
    var fdoc = frame.contentDocument || (frame.contentWindow && frame.contentWindow.document);
    function cleanup() { if (frame.remove) frame.remove(); window.removeEventListener('message', onMsg); }
    function fail() {
      finalStatusEl.textContent = L('PDF could not be made — check your connection and try again.',
        'PDF বানানো যায়নি — সংযোগ দেখে আবার চেষ্টা করুন।');
      cleanup();
    }
    function onMsg(e) {
      if (e.source !== frame.contentWindow) return;
      if (e.data && e.data.type === 'oem-pdf-progress') {
        finalStatusEl.textContent = L('Making the PDF… page ' + e.data.page + ' of ' + e.data.total + '.',
          'PDF বানানো হচ্ছে… ' + e.data.total + ' পৃষ্ঠার মধ্যে ' + e.data.page + ' নম্বর।');
        return;
      }
      if (e.data === 'oem-pdf-done') {
        finalStatusEl.textContent = L('PDF downloaded.', 'PDF ডাউনলোড হয়েছে।');
        cleanup();
      } else if (e.data === 'oem-pdf-error') { fail(); }
    }
    window.addEventListener('message', onMsg);
    try {
      fdoc.open(); fdoc.write(html); fdoc.close();
      if (fdoc.body && fdoc.body.scrollHeight) { try { frame.style.height = fdoc.body.scrollHeight + 'px'; } catch (e) {} }
    } catch (e) { fail(); return; }
    var s1 = fdoc.createElement('script');
    s1.onerror = fail;
    s1.onload = function () {
      var s2 = fdoc.createElement('script');
      s2.onerror = fail;
      s2.onload = function () {
        var s3 = fdoc.createElement('script');
        s3.textContent = pdfRasterCode;
        fdoc.body.appendChild(s3);
      };
      s2.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
      fdoc.body.appendChild(s2);
    };
    s1.src = 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js';
    fdoc.body.appendChild(s1);
  }

  /* ---- Step 3: Google Doc .docx in, EPUB/PDF out ---- */
  if (docFileEl) docFileEl.addEventListener('change', async function () {
    var f = docFileEl.files[0];
    if (!f) return;
    try {
      state.proofText = await parseDocxToMd(f);
      if (!titleEl.value) titleEl.value = f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
      docFileStatusEl.textContent = '✓ ' + L('Document loaded: ', 'ডকুমেন্ট লোড হয়েছে: ') + f.name
        + L(' — EPUB below is ready.', ' — নিচে EPUB তৈরি।');
      if (proofEpubBtn) proofEpubBtn.disabled = false;
      finalStatusEl.textContent = L('Document loaded — pick a format below.',
        'ডকুমেন্ট লোড হয়েছে — নিচে ফরম্যাট বাছুন।');
    } catch (e) {
      state.proofText = '';
      state.footnotes = {};
      if (proofEpubBtn) proofEpubBtn.disabled = true;
      docFileStatusEl.textContent = L('Could not read that .docx: ', 'এই .docx পড়া যায়নি: ') + e.message;
    }
  });
})(); 
