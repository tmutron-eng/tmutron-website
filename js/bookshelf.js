/* ══════════════════════════════════════════════════
   ACADEMICS — COURSE REVIEWS BOOKSHELF
   Turns the year course cards into books on a shelf.
   Review text is cloned from the existing cards as is.
   If this script fails, the plain course cards stay visible.
   ══════════════════════════════════════════════════ */
(function () {
  'use strict';

  var docEl = document.documentElement;
  var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var mobileQuery = window.matchMedia ? window.matchMedia('(max-width: 760px)') : { matches: false };
  var sections = [].slice.call(document.querySelectorAll('.year-section'));
  if (!sections.length) return;

  var books = [];          // { btn, card, code, name, meta, full, year, text }
  var byId = {};           // card id -> index in books
  var modal, backdrop, tome, pagesEl, leftEl, rightEl, coverCode, coverName, prevBtn, nextBtn, closeBtn, liveEl;
  var current = -1, openTimer = null, closing = false;

  function txt(el, sel) { var n = el.querySelector(sel); return n ? n.textContent.replace(/\s+/g, ' ').trim() : ''; }

  /* ─── 1. build one shelf per year ─── */
  function buildShelves() {
    sections.forEach(function (sec) {
      var cards = [].slice.call(sec.querySelectorAll('.course-card'));
      if (!cards.length) return;
      var year = sec.getAttribute('data-year') || '';
      var reviewed = 0;

      var shelf = document.createElement('div');
      shelf.className = 'bs-shelf';
      var label = document.createElement('div');
      label.className = 'bs-label';
      var y = document.createElement('span'); y.className = 'bs-year'; y.textContent = 'Year ' + year;
      var meta = document.createElement('span'); meta.className = 'bs-meta';
      label.appendChild(y); label.appendChild(meta);

      var row = document.createElement('div');
      row.className = 'bs-row';
      row.setAttribute('role', 'group');
      row.setAttribute('aria-label', 'Year ' + year + ' course books');

      cards.forEach(function (card, i) {
        var code = txt(card, '.course-code');
        var name = txt(card, '.course-name');
        var metaText = txt(card, '.course-meta');
        var full = !card.querySelector('.coming-soon-card');
        if (full) reviewed++;

        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'bs-book' + (full ? '' : ' is-soon');
        b.setAttribute('aria-label', 'Open ' + code + ', ' + name + (full ? ' review' : ' review, coming soon'));
        b.setAttribute('aria-haspopup', 'dialog');
        b.title = code + ' — ' + name;
        if (code.length > 7) b.classList.add('code-long');
        if (name.length > 30) b.classList.add('name-xl');
        else if (name.length > 20) b.classList.add('name-lg');

        var ch = document.createElement('span'); ch.className = 'bs-chapter';
        ch.textContent = (i < 9 ? '0' : '') + (i + 1);
        var band = document.createElement('span'); band.className = 'bs-band'; band.textContent = code;
        var nm = document.createElement('span'); nm.className = 'bs-name'; nm.textContent = name;
        b.appendChild(ch); b.appendChild(band); b.appendChild(nm);
        if (!full) {
          var tag = document.createElement('span'); tag.className = 'bs-soontag'; tag.textContent = 'Coming soon';
          b.appendChild(tag);
        }

        var entry = { btn: b, card: card, code: code, name: name, meta: metaText, full: full, year: year, text: (code + ' ' + name).toLowerCase() };
        var idx = books.length;
        books.push(entry);
        if (card.id) byId[card.id] = idx;
        b.addEventListener('click', function () { openBook(idx); });
        row.appendChild(b);
      });

      meta.textContent = reviewed + ' of ' + cards.length + ' reviewed';

      var plank = document.createElement('div');
      plank.className = 'bs-plank';
      plank.setAttribute('aria-hidden', 'true');

      shelf.appendChild(label);
      shelf.appendChild(row);
      shelf.appendChild(plank);

      var header = sec.querySelector('.year-section-header');
      if (header && header.parentNode) header.parentNode.insertBefore(shelf, header.nextSibling);
      else sec.insertBefore(shelf, sec.firstChild);
    });
  }

  /* ─── 2. the open book (modal) ─── */
  function buildModal() {
    modal = document.createElement('div');
    modal.className = 'bs-modal';
    modal.id = 'bs-modal';
    modal.setAttribute('aria-hidden', 'true');
    if (reduce) modal.classList.add('is-rm');
    modal.innerHTML =
      '<div class="bs-backdrop" data-bs-close></div>' +
      '<div class="bs-tome" role="dialog" aria-modal="true" aria-label="Course review" tabindex="-1">' +
        '<div class="bs-pages">' +
          '<div class="bs-page bs-left"></div>' +
          '<div class="bs-page bs-right"></div>' +
        '</div>' +
        '<div class="bs-cover" aria-hidden="true">' +
          '<span class="bs-cover-brand">MCU · Course Reviews</span>' +
          '<span class="bs-cover-code"></span>' +
          '<span class="bs-cover-name"></span>' +
        '</div>' +
        '<div class="bs-tools">' +
          '<button type="button" class="bs-close" aria-label="Close review">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><line x1="6" y1="6" x2="18" y2="18"/><line x1="18" y1="6" x2="6" y2="18"/></svg>' +
          '</button>' +
        '</div>' +
        '<div class="bs-navs">' +
          '<button type="button" class="bs-prev" aria-label="Previous course">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>' +
          '</button>' +
          '<button type="button" class="bs-next" aria-label="Next course">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>' +
          '</button>' +
        '</div>' +
        '<span class="bs-sr" aria-live="polite"></span>' +
      '</div>';
    document.body.appendChild(modal);

    backdrop = modal.querySelector('.bs-backdrop');
    tome = modal.querySelector('.bs-tome');
    pagesEl = modal.querySelector('.bs-pages');
    leftEl = modal.querySelector('.bs-left');
    rightEl = modal.querySelector('.bs-right');
    coverCode = modal.querySelector('.bs-cover-code');
    coverName = modal.querySelector('.bs-cover-name');
    prevBtn = modal.querySelector('.bs-prev');
    nextBtn = modal.querySelector('.bs-next');
    closeBtn = modal.querySelector('.bs-close');
    liveEl = modal.querySelector('.bs-sr');

    backdrop.addEventListener('click', closeBook);
    closeBtn.addEventListener('click', closeBook);
    prevBtn.addEventListener('click', function () { stepBook(-1); });
    nextBtn.addEventListener('click', function () { stepBook(1); });

    document.addEventListener('keydown', function (e) {
      if (!modal.classList.contains('is-on')) return;
      if (e.key === 'Escape') { e.preventDefault(); closeBook(); return; }
      if (e.key === 'Tab') {
        var f = [].slice.call(tome.querySelectorAll('button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])')).filter(function (el) {
          return el.offsetParent !== null && !el.disabled;
        });
        if (!f.length) { e.preventDefault(); return; }
        var first = f[0], last = f[f.length - 1];
        if (e.shiftKey) {
          if (document.activeElement === first || document.activeElement === tome) { e.preventDefault(); last.focus(); }
        } else if (document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
  }

  function cleanClone(node) {
    var c = node.cloneNode(true);
    c.removeAttribute('id');
    [].slice.call(c.querySelectorAll('[id]')).forEach(function (el) { el.removeAttribute('id'); });
    return c;
  }

  /* Move the existing card content in, word for word. Left: code, name, meta, prof, overview.
     Right: everything else (review blocks, sections, tables), links at the bottom. */
  function renderBook(e) {
    var card = e.card;
    leftEl.innerHTML = '';
    rightEl.innerHTML = '';
    leftEl.scrollTop = 0; rightEl.scrollTop = 0; pagesEl.scrollTop = 0;

    var head = document.createElement('div');
    head.className = 'bs-head';
    var eye = document.createElement('div'); eye.className = 'bs-eyebrow'; eye.textContent = e.code;
    var h = document.createElement('h2'); h.className = 'bs-title'; h.textContent = e.name;
    head.appendChild(eye); head.appendChild(h);
    if (e.meta) { var mt = document.createElement('div'); mt.className = 'bs-meta'; mt.textContent = e.meta; head.appendChild(mt); }
    leftEl.appendChild(head);

    var inner = card.querySelector('.course-body-inner') || card.querySelector('.course-body') || card;
    var links = null;
    [].slice.call(inner.children).forEach(function (child) {
      var cl = child.classList;
      if (cl.contains('prof-chip') || cl.contains('course-overview')) leftEl.appendChild(cleanClone(child));
      else if (cl.contains('course-links')) links = cleanClone(child);
      else rightEl.appendChild(cleanClone(child));
    });
    if (links) rightEl.appendChild(links);

    tome.setAttribute('aria-label', e.code + ' ' + e.name + ' review');
    coverCode.textContent = e.code;
    coverName.textContent = e.name;
    prevBtn.disabled = current <= 0;
    nextBtn.disabled = current >= books.length - 1;
    liveEl.textContent = e.code + ' ' + e.name;
  }

  /* Start the closed book at the spine on the shelf, scaled to spine size */
  function prepGeometry(btn) {
    if (!btn) return;
    var r = btn.getBoundingClientRect();
    var bw = tome.offsetWidth, bh = tome.offsetHeight;
    if (!bw || !bh) return;
    var isMobile = mobileQuery.matches;
    var frac = isMobile ? 1 : 0.5;                 // desktop cover sits on the right half
    var sx = Math.max(0.05, Math.min(0.65, r.width / (bw * frac)));
    var sy = Math.max(0.08, Math.min(0.85, r.height / bh));
    var dx = (r.left + r.width / 2) - (window.innerWidth / 2) - (bw * frac / 2) * sx;
    var dy = (r.top + r.height / 2) - (window.innerHeight / 2);
    var maxX = window.innerWidth * 0.45, maxY = window.innerHeight * 0.45;
    dx = Math.max(-maxX, Math.min(maxX, dx));
    dy = Math.max(-maxY, Math.min(maxY, dy));
    tome.style.setProperty('--dx', dx.toFixed(1) + 'px');
    tome.style.setProperty('--dy', dy.toFixed(1) + 'px');
    tome.style.setProperty('--sx', sx.toFixed(3));
    tome.style.setProperty('--sy', sy.toFixed(3));
  }

  function openBook(i) {
    if (i < 0 || i >= books.length) return;
    if (closing) return;
    current = i;
    renderBook(books[i]);
    modal.classList.remove('is-rise', 'is-open');
    modal.classList.add('is-on');
    modal.setAttribute('aria-hidden', 'false');
    docEl.classList.add('bs-lock');
    tome.focus({ preventScroll: true });
    prepGeometry(books[i].btn);
    void tome.offsetWidth;

    if (reduce) {
      modal.classList.add('is-rise', 'is-open');
    } else {
      requestAnimationFrame(function () {
        if (current !== i) return;
        modal.classList.add('is-rise');
        openTimer = setTimeout(function () {
          openTimer = null;
          if (current === i && modal.classList.contains('is-on')) modal.classList.add('is-open');
        }, 300);
      });
    }
  }

  function finishClose(backBtn) {
    modal.classList.remove('is-on', 'is-rise', 'is-open');
    modal.setAttribute('aria-hidden', 'true');
    docEl.classList.remove('bs-lock');
    current = -1;
    if (backBtn && typeof backBtn.focus === 'function') backBtn.focus({ preventScroll: true });
  }

  function closeBook() {
    if (current < 0 || closing) return;
    var back = books[current].btn;
    if (openTimer) { clearTimeout(openTimer); openTimer = null; }
    if (reduce) { finishClose(back); return; }
    closing = true;
    prepGeometry(back);
    modal.classList.remove('is-open');
    setTimeout(function () { modal.classList.remove('is-rise'); }, 140);
    setTimeout(function () { closing = false; finishClose(back); }, 500);
  }

  function stepBook(delta) {
    if (current < 0 || closing) return;
    var ni = current + delta;
    if (ni < 0 || ni >= books.length) return;
    current = ni;
    var e = books[ni];
    var apply = function () {
      renderBook(e);
      prepGeometry(e.btn);
    };
    if (reduce) { apply(); return; }
    pagesEl.classList.add('is-turn');
    setTimeout(function () {
      apply();
      pagesEl.classList.remove('is-turn');
    }, 170);
  }

  /* ─── 3. search box and roadmap chips keep working with the shelf ─── */
  function filterBooks() {
    var search = document.getElementById('course-search');
    if (!search) return;
    var q = search.value.trim().toLowerCase();
    books.forEach(function (b) {
      var hit = !q || b.text.indexOf(q) > -1;
      b.btn.hidden = !hit;
    });
    [].slice.call(document.querySelectorAll('.bs-shelf')).forEach(function (sh) {
      var any = [].slice.call(sh.querySelectorAll('.bs-book')).some(function (b) { return !b.hidden; });
      sh.hidden = !!q && !any;
    });
    sections.forEach(function (sec) {
      var any = [].slice.call(sec.querySelectorAll('.bs-book')).some(function (b) { return !b.hidden; });
      sec.hidden = !!q && !any;
    });
  }

  function findById(id) {
    return Object.prototype.hasOwnProperty.call(byId, id) ? byId[id] : -1;
  }

  function wireAnchors() {
    window.addEventListener('click', function (e) {
      var a = e.target && e.target.closest ? e.target.closest('a[href^="#course-"]') : null;
      if (!a) return;
      var id = (a.getAttribute('href') || '').slice(1);
      var i = findById(id);
      if (i < 0) return;
      e.preventDefault();
      e.stopPropagation();
      openBook(i);
    }, true);

    function fromHash() {
      var id = (location.hash || '').slice(1);
      if (id.indexOf('course-') !== 0) return;
      try { id = decodeURIComponent(id); } catch (err) {}
      var i = findById(id);
      if (i > -1) openBook(i);
    }
    window.addEventListener('hashchange', fromHash);
    window.addEventListener('load', function () { setTimeout(fromHash, 220); });
  }

  /* ─── start ─── */
  var ok = false;
  try { buildShelves(); ok = books.length > 0; } catch (err) { ok = false; }
  if (!ok) return;                       // plain cards stay visible

  document.body.classList.add('shelf-on');
  buildModal();
  wireAnchors();

  var search = document.getElementById('course-search');
  if (search) {
    search.addEventListener('input', filterBooks);
    search.addEventListener('keydown', function (e) { if (e.key === 'Escape') setTimeout(filterBooks, 0); });
  }
})();
