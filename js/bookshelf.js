/* ══════════════════════════════════════════════════
   ACADEMICS — COURSE REVIEW BOOKCASE
   One bookcase, four stacked shelves (Year 1 to 4).
   A shelf that holds more books than fit scrolls on
   its own: mouse wheel, drag, chevrons, scroll rail,
   keyboard arrows, and native touch swipe.
   Each book opens as a big two page spread.
   Without this script the plain year cards stay.
   ══════════════════════════════════════════════════ */
(function () {
  'use strict';

  var doc = document;
  var host = doc.getElementById('year-1');
  if (!host) return;
  var container = host.querySelector('.container') || host;
  var RM = window.matchMedia('(prefers-reduced-motion: reduce)');

  var TITLES = { 1: 'First Year', 2: 'Second Year', 3: 'Third Year', 4: 'Fourth Year' };
  var shelves = [];
  var books = [];
  var current = null;
  var modal = null;
  var lastFocus = null;
  var token = 0;
  var openTimer = 0, closeTimerA = 0, closeTimerB = 0, stepTimer = 0;
  var isRM = false;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function hasClass(el, name) { return !!(el && el.classList && el.classList.contains(name)); }

  var ICON_PREV = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>';
  var ICON_NEXT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>';
  var ICON_CLOSE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="6" y1="6" x2="18" y2="18"/><line x1="18" y1="6" x2="6" y2="18"/></svg>';

  /* ══════════ BUILD THE BOOKCASE ══════════ */
  var rack = doc.createElement('div');
  rack.className = 'rack';
  rack.setAttribute('role', 'region');
  rack.setAttribute('aria-label', 'Course review bookcase, one shelf per year');

  [1, 2, 3, 4].forEach(function (year) {
    var sec = doc.getElementById('year-' + year);
    if (!sec) return;
    var cards = Array.prototype.slice.call(sec.querySelectorAll('.course-card'));
    if (!cards.length) return;

    var h2 = sec.querySelector('.year-title-block h2');
    var p = sec.querySelector('.year-title-block p');
    var title = h2 ? h2.textContent.trim().toLowerCase().replace(/\b\w/g, function (m) { return m.toUpperCase(); }) : TITLES[year];
    if (!h2) title = TITLES[year];

    var shelf = doc.createElement('div');
    shelf.className = 'shelf';
    shelf.dataset.year = String(year);
    shelf.innerHTML =
      '<div class="shelf-side">' +
        '<div class="shelf-row"><span class="shelf-led" aria-hidden="true"></span><span class="shelf-year">Year ' + year + '</span><span class="shelf-rule" aria-hidden="true"></span></div>' +
        '<h2 class="shelf-title">' + esc(title) + '</h2>' +
        (p ? '<p class="shelf-desc">' + esc(p.textContent) + '</p>' : '') +
        '<span class="shelf-count"></span>' +
        '<span class="shelf-more" hidden>Scrolls sideways</span>' +
      '</div>' +
      '<div class="shelf-main">' +
        '<div class="shelf-view">' +
          '<div class="shelf-books" tabindex="0" role="group" aria-label="Year ' + year + ' books. This shelf scrolls sideways."></div>' +
          '<button type="button" class="shelf-nav prev" aria-label="Scroll Year ' + year + ' shelf left">' + ICON_PREV + '</button>' +
          '<button type="button" class="shelf-nav next" aria-label="Scroll Year ' + year + ' shelf right">' + ICON_NEXT + '</button>' +
          '<span class="shelf-hint" aria-hidden="true">Wheel or drag sideways ↔</span>' +
        '</div>' +
        '<div class="shelf-plank" aria-hidden="true"></div>' +
        '<div class="shelf-rail" aria-hidden="true"><span class="shelf-thumb"></span></div>' +
      '</div>';

    var booksEl = shelf.querySelector('.shelf-books');
    shelf._books = [];
    var reviewed = 0;

    cards.forEach(function (card, i) {
      var codeEl = card.querySelector('.course-code');
      var nameEl = card.querySelector('.course-name');
      var metaEl = card.querySelector('.course-meta');
      var code = codeEl ? codeEl.textContent.trim() : '';
      var name = nameEl ? nameEl.textContent.trim() : '';
      var meta = metaEl ? metaEl.textContent.trim() : '';
      var soon = !card.querySelector('.review-block');
      if (!soon) reviewed++;

      var b = doc.createElement('button');
      b.type = 'button';
      b.className = 'bs-book' + (soon ? ' is-soon' : '');
      if (code.length > 6) b.classList.add('code-long');
      if (name.length > 30) b.classList.add('name-xl');
      else if (name.length > 20) b.classList.add('name-lg');
      b.dataset.course = card.id.replace('course-', '');
      b.setAttribute('aria-label', code + ' ' + name + (soon ? '. Review coming soon.' : '. Open the book.'));
      b.title = code + ' · ' + name;
      b.innerHTML =
        '<span class="bs-chapter" aria-hidden="true">CH ' + (i + 1 < 10 ? '0' : '') + (i + 1) + '</span>' +
        '<span class="bs-band">' + esc(code) + '</span>' +
        '<span class="bs-name">' + esc(name) + '</span>' +
        (soon ? '<span class="bs-soontag" aria-hidden="true">Soon</span>' : '');

      var rec = { el: b, card: card, code: code, name: name, meta: meta, year: year, soon: soon, num: i + 1, view: booksEl, shelfEl: shelf };
      b._rec = rec;
      books.push(rec);
      shelf._books.push(rec);
      b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); openBook(rec); });
      booksEl.appendChild(b);
    });

    var countEl = shelf.querySelector('.shelf-count');
    if (countEl) countEl.textContent = cards.length + ' courses · ' + reviewed + ' with reviews';

    rack.appendChild(shelf);
    wireShelf(shelf);
  });

  if (!shelves.length) return;

  /* bolts + readout bar at the foot of the bookcase */
  ['b-tl', 'b-tr', 'b-bl', 'b-br'].forEach(function (c) {
    var bolt = doc.createElement('span');
    bolt.className = 'rack-bolt ' + c;
    bolt.setAttribute('aria-hidden', 'true');
    rack.appendChild(bolt);
  });
  var readout = doc.createElement('div');
  readout.className = 'rack-readout';
  readout.innerHTML =
    '<span class="rd-led" aria-hidden="true"></span>' +
    '<span class="rd-year" id="rd-year">Year 1</span>' +
    '<span class="rd-sep" aria-hidden="true">/</span>' +
    '<span class="rd-count" id="rd-count"></span>' +
    '<span class="rd-rule" aria-hidden="true"></span>' +
    '<span class="rd-hint">Wheel or drag a shelf to pan it</span>';
  rack.appendChild(readout);
  var rdYear = readout.querySelector('#rd-year');
  var rdCount = readout.querySelector('#rd-count');

  /* the contribute strips from each year move under the bookcase */
  var foot = doc.createElement('div');
  foot.className = 'rack-foot';
  Array.prototype.forEach.call(doc.querySelectorAll('.year-section .contribute-strip'), function (s) { foot.appendChild(s); });

  container.insertBefore(rack, container.firstChild);
  container.insertBefore(foot, rack.nextSibling);
  host.classList.add('rack-host');
  doc.body.classList.add('shelf-on');

  /* ══════════ SHELF INTERACTION ══════════ */
  function wireShelf(shelf) {
    var view = shelf.querySelector('.shelf-books');
    var prev = shelf.querySelector('.shelf-nav.prev');
    var next = shelf.querySelector('.shelf-nav.next');
    var rail = shelf.querySelector('.shelf-rail');
    var thumb = shelf.querySelector('.shelf-thumb');
    var more = shelf.querySelector('.shelf-more');

    var state = { shelf: shelf, view: view, year: +shelf.dataset.year, raf: 0 };
    shelves.push(state);

    function update() {
      var max = view.scrollWidth - view.clientWidth;
      var scrollable = max > 4;
      var x = view.scrollLeft;
      if (x > max) x = max;
      shelf.classList.toggle('is-scroll', scrollable);
      shelf.classList.toggle('at-start', x <= 2);
      shelf.classList.toggle('at-end', x >= max - 2);
      shelf.classList.toggle('has-prev', scrollable && x > 2);
      shelf.classList.toggle('has-next', scrollable && x < max - 2);
      if (more) more.hidden = !scrollable;
      var track = rail.clientWidth;
      var tw = scrollable ? Math.max(26, Math.round(track * view.clientWidth / view.scrollWidth)) : track;
      thumb.style.width = tw + 'px';
      thumb.style.transform = 'translateX(' + (scrollable && max > 0 ? Math.round((track - tw) * (x / max)) : 0) + 'px)';
      view.setAttribute('aria-label', 'Year ' + state.year + ' books' + (scrollable ? '. This shelf scrolls sideways. Use the arrow keys.' : '.'));
    }
    state.update = update;

    view.addEventListener('scroll', function () {
      if (state.raf) return;
      state.raf = requestAnimationFrame(function () { state.raf = 0; update(); });
    }, { passive: true });

    function scrollBy(dx, smooth) {
      var max = view.scrollWidth - view.clientWidth;
      var target = Math.max(0, Math.min(max, view.scrollLeft + dx));
      view.scrollTo({ left: target, behavior: smooth && !RM.matches ? 'smooth' : 'auto' });
    }

    /* mouse wheel over this shelf moves it sideways; at either end (or when it fits)
       the event is left alone so the page scrolls on */
    shelf.addEventListener('wheel', function (e) {
      if (!shelf.classList.contains('is-scroll')) return;
      var d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (e.deltaMode === 1) d *= 18;
      else if (e.deltaMode === 2) d *= view.clientWidth;
      if (!d) return;
      var max = view.scrollWidth - view.clientWidth;
      var x = view.scrollLeft;
      if ((d > 0 && x >= max - 1) || (d < 0 && x <= 1)) return;
      e.preventDefault();
      view.scrollLeft = Math.max(0, Math.min(max, x + d));
    }, { passive: false });

    /* mouse drag (touch uses the browser's own horizontal swipe) */
    var drag = null, justDragged = 0;
    view.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'touch' || e.button !== 0) return;
      if (!shelf.classList.contains('is-scroll')) return;
      drag = { id: e.pointerId, x: e.clientX, left: view.scrollLeft, moved: false };
    });
    view.addEventListener('pointermove', function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      var dx = e.clientX - drag.x;
      if (!drag.moved && Math.abs(dx) > 5) {
        drag.moved = true;
        view.classList.add('is-drag');
        try { view.setPointerCapture(drag.id); } catch (err) {}
      }
      if (drag.moved) {
        e.preventDefault();
        view.scrollLeft = drag.left - dx;
      }
    });
    function endDrag(e) {
      if (!drag || (e && e.pointerId !== undefined && e.pointerId !== drag.id)) return;
      if (drag.moved) justDragged = Date.now();
      view.classList.remove('is-drag');
      try { view.releasePointerCapture(drag.id); } catch (err) {}
      drag = null;
    }
    view.addEventListener('pointerup', endDrag);
    view.addEventListener('pointercancel', endDrag);
    view.addEventListener('click', function (e) {
      if (justDragged && Date.now() - justDragged < 400) {
        e.preventDefault(); e.stopPropagation(); justDragged = 0;
      }
    }, true);

    /* chevrons */
    prev.addEventListener('click', function () { scrollBy(-Math.max(200, view.clientWidth * 0.72), true); });
    next.addEventListener('click', function () { scrollBy(Math.max(200, view.clientWidth * 0.72), true); });

    /* scroll rail: click or drag the thumb area to pan */
    function railSeek(clientX, smooth) {
      var r = rail.getBoundingClientRect();
      var max = view.scrollWidth - view.clientWidth;
      if (max <= 0 || !r.width) return;
      var frac = Math.max(0, Math.min(1, (clientX - r.left) / r.width));
      view.scrollTo({ left: frac * max, behavior: smooth && !RM.matches ? 'smooth' : 'auto' });
    }
    rail.addEventListener('pointerdown', function (e) {
      if (!shelf.classList.contains('is-scroll')) return;
      e.preventDefault();
      var id = e.pointerId;
      try { rail.setPointerCapture(id); } catch (err) {}
      railSeek(e.clientX, true);
      function mv(ev) { if (ev.pointerId === id) railSeek(ev.clientX, false); }
      function up(ev) {
        if (ev.pointerId !== id) return;
        rail.removeEventListener('pointermove', mv);
        rail.removeEventListener('pointerup', up);
        rail.removeEventListener('pointercancel', up);
        try { rail.releasePointerCapture(id); } catch (err) {}
      }
      rail.addEventListener('pointermove', mv);
      rail.addEventListener('pointerup', up);
      rail.addEventListener('pointercancel', up);
    });

    /* keyboard when the shelf or a book has focus */
    view.addEventListener('keydown', function (e) {
      if (!shelf.classList.contains('is-scroll')) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); scrollBy(102, false); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); scrollBy(-102, false); }
      else if (e.key === 'Home') { e.preventDefault(); view.scrollLeft = 0; }
      else if (e.key === 'End') { e.preventDefault(); view.scrollLeft = view.scrollWidth; }
    });

    if (window.ResizeObserver) {
      try { new ResizeObserver(function () { update(); }).observe(view); } catch (err) {}
    }
    update();
  }

  /* ══════════ YEAR READOUT, TABS, JUMP ══════════ */
  function sync() {
    if (!shelves.length) return true;
    var nav = doc.getElementById('nav');
    var bar = doc.getElementById('year-tab-bar');
    var navH = nav ? nav.offsetHeight : 0;
    var barH = bar ? bar.offsetHeight : 0;
    var off = navH + barH;
    var shown = shelves.filter(function (s) { return !s.shelf.hidden; });
    if (!shown.length) {
      if (bar) bar.classList.add('is-hidden');
      return true;
    }
    var last = shown[shown.length - 1].shelf;
    if (bar) bar.classList.toggle('is-hidden', last.getBoundingClientRect().bottom < off - 8);

    var line = off + 100;
    var active = shown[0];
    for (var i = 0; i < shown.length; i++) {
      if (shown[i].shelf.getBoundingClientRect().top <= line) active = shown[i];
    }
    var y = String(active.year);
    var countText = active.shelf.querySelector('.shelf-count');
    if (rdYear.textContent !== 'Year ' + y) {
      rdYear.textContent = 'Year ' + y;
      rdCount.textContent = countText ? countText.textContent : '';
    }
    if (rdCount.textContent !== (countText ? countText.textContent : '')) {
      rdCount.textContent = countText ? countText.textContent : '';
    }
    Array.prototype.forEach.call(doc.querySelectorAll('.yr-tab'), function (tab) {
      var on = tab.dataset.year === y;
      tab.classList.toggle('active', on);
      if (on && bar && bar.scrollWidth > bar.clientWidth) {
        try { bar.scrollTo({ left: tab.offsetLeft - (bar.clientWidth - tab.offsetWidth) / 2, behavior: RM.matches ? 'auto' : 'smooth' }); } catch (err) {}
      }
    });
    return true;
  }

  function goYear(year) {
    var n = +year;
    var target = null;
    for (var i = 0; i < shelves.length; i++) if (shelves[i].year === n) target = shelves[i];
    if (!target) return false;
    var nav = doc.getElementById('nav');
    var bar = doc.getElementById('year-tab-bar');
    var off = (nav ? nav.offsetHeight : 0) + (bar ? bar.offsetHeight : 0);
    var top = target.shelf.getBoundingClientRect().top + (window.pageYOffset || window.scrollY || 0) - off - 12;
    window.scrollTo({ top: Math.max(0, top), behavior: RM.matches ? 'auto' : 'smooth' });
    return true;
  }

  /* ══════════ OPEN BOOK ══════════ */
  function buildModal() {
    modal = doc.createElement('div');
    modal.className = 'bs-modal';
    modal.id = 'bs-modal';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'bs-title');
    modal.setAttribute('aria-hidden', 'true');
    modal.innerHTML =
      '<div class="bs-backdrop" data-bs-close="1"></div>' +
      '<div class="bs-tome" id="bs-tome" tabindex="-1">' +
        '<div class="bs-pages" id="bs-pages">' +
          '<div class="bs-page bs-left" id="bs-left"></div>' +
          '<div class="bs-page bs-right" id="bs-right"></div>' +
          '<div class="bs-gutter" aria-hidden="true"></div>' +
        '</div>' +
        '<div class="bs-curl" aria-hidden="true"></div>' +
        '<div class="bs-cover" aria-hidden="true">' +
          '<div class="bs-cover-brand">TMU Mechatronics · Course Review</div>' +
          '<div class="bs-cover-code" id="bs-cover-code"></div>' +
          '<div class="bs-cover-name" id="bs-cover-name"></div>' +
        '</div>' +
        '<div class="bs-tools"><button type="button" id="bs-close" aria-label="Close book">' + ICON_CLOSE + '</button></div>' +
        '<div class="bs-navs">' +
          '<button type="button" id="bs-prev" aria-label="Previous course">' + ICON_PREV + '</button>' +
          '<button type="button" id="bs-next" aria-label="Next course">' + ICON_NEXT + '</button>' +
        '</div>' +
      '</div>';
    doc.body.appendChild(modal);

    modal.querySelector('#bs-close').addEventListener('click', function () { closeBook(); });
    modal.querySelector('.bs-backdrop').addEventListener('click', function () { closeBook(); });
    modal.querySelector('#bs-prev').addEventListener('click', function () { step(-1); });
    modal.querySelector('#bs-next').addEventListener('click', function () { step(1); });

    doc.addEventListener('keydown', function (e) {
      if (!modal || !modal.classList.contains('is-on')) return;
      var t = e.target;
      var typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT');
      if (e.key === 'Escape') { e.preventDefault(); closeBook(); return; }
      if (typing) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
      else if (e.key === 'Tab') {
        // keep focus inside the open book
        var f = modal.querySelectorAll('button:not([disabled]), a[href], [tabindex="0"]');
        if (!f.length) return;
        var first = f[0], last = f[f.length - 1];
        if (e.shiftKey && (t === first || !modal.contains(t))) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && t === last) { e.preventDefault(); first.focus(); }
      }
    });
  }

  function visibleBooks() {
    return books.filter(function (b) { return !b.el.hidden && !b.card.hidden; });
  }

  function updateNavs() {
    if (!modal || !current) return;
    var vis = visibleBooks();
    var idx = vis.indexOf(current);
    var prev = modal.querySelector('#bs-prev'), next = modal.querySelector('#bs-next');
    prev.disabled = idx <= 0;
    next.disabled = idx < 0 || idx >= vis.length - 1;
  }

  function renderBook(rec) {
    current = rec;
    var left = modal.querySelector('#bs-left');
    var right = modal.querySelector('#bs-right');
    var pages = modal.querySelector('#bs-pages');
    left.innerHTML = '';
    right.innerHTML = '';
    left.scrollTop = 0; right.scrollTop = 0; pages.scrollTop = 0;
    pages.classList.remove('is-turn');

    modal.querySelector('#bs-cover-code').textContent = rec.code;
    modal.querySelector('#bs-cover-name').textContent = rec.name;

    var head = doc.createElement('div');
    head.className = 'bs-head';
    head.innerHTML =
      '<div class="bs-eyebrow">' + esc(rec.meta || ('Year ' + rec.year)) + '</div>' +
      '<h2 class="bs-title" id="bs-title">' + esc(rec.name) + '</h2>' +
      '<div class="bs-meta">' + esc(rec.code) + ' · Year ' + rec.year + '</div>';
    left.appendChild(head);

    var body = rec.card.querySelector('.course-body-inner');
    var nodes = body ? Array.prototype.slice.call(body.children) : [];
    var seenReview = false;
    nodes.forEach(function (node) {
      var clone = node.cloneNode(true);
      clone.hidden = false;
      if (clone.classList) clone.classList.remove('open');
      Array.prototype.forEach.call(clone.querySelectorAll ? clone.querySelectorAll('.open') : [], function (n) { n.classList.remove('open'); });
      if (hasClass(node, 'prof-chip') || hasClass(node, 'course-overview') || hasClass(node, 'course-links')) {
        left.appendChild(clone);
        return;
      }
      if (hasClass(node, 'review-block')) {
        seenReview = true;
        right.appendChild(clone);
        return;
      }
      if (!seenReview && hasClass(node, 'review-section')) {
        left.appendChild(clone);
        return;
      }
      right.appendChild(clone);
    });

    var hasRight = right.children.length > 0;
    if (!hasRight) {
      var note = doc.createElement('div');
      note.className = 'coming-soon-card';
      note.innerHTML = '<p>No review yet. Taken this one?</p><a href="contact.html" class="course-link-btn">Add yours →</a>';
      right.appendChild(note);
    }
    updateNavs();
  }

  /* start pose: the spine on the shelf, scaled to the book's real size */
  function prepGeometry(rec) {
    var tome = modal.querySelector('.bs-tome');
    var r = rec.el.getBoundingClientRect();
    var vw = window.innerWidth, vh = window.innerHeight;
    var tw = Math.min(vw * 0.92, 1480);
    var th = vh * 0.88;
    var cx = vw / 2, cy = vh / 2;
    var bx = r.left + r.width / 2, by = r.top + r.height / 2;
    tome.style.setProperty('--dx', Math.round(bx - cx) + 'px');
    tome.style.setProperty('--dy', Math.round(by - cy) + 'px');
    tome.style.setProperty('--sx', Math.max(0.1, r.width / tw).toFixed(3));
    tome.style.setProperty('--sy', Math.max(0.1, r.height / th).toFixed(3));
    var ry = '0deg';
    if (vw > 760) ry = (r.left < vw * 0.5 ? '-12deg' : '12deg');
    tome.style.setProperty('--ry', ry);
  }

  function focusClose() {
    if (!modal) return;
    var c = modal.querySelector('#bs-close');
    if (!c) return;
    try { c.focus({ preventScroll: true }); } catch (err) { try { c.focus(); } catch (e2) {} }
  }

  function openBook(rec) {
    if (!modal) buildModal();
    lastFocus = doc.activeElement;
    token++;
    var my = token;
    clearTimeout(openTimer); clearTimeout(closeTimerA); clearTimeout(closeTimerB); clearTimeout(stepTimer);
    isRM = RM.matches;

    var tome = modal.querySelector('.bs-tome');
    modal.classList.remove('is-open', 'is-rise');
    modal.classList.toggle('is-rm', isRM);
    modal.setAttribute('aria-hidden', 'false');
    doc.documentElement.classList.add('bs-lock');

    renderBook(rec);
    prepGeometry(rec);

    modal.classList.add('is-on');
    void tome.offsetWidth; /* commit the spine pose before the lift */

    requestAnimationFrame(function () {
      if (my !== token) return;
      modal.classList.add('is-rise');
      if (isRM) {
        modal.classList.add('is-open');
        focusClose();
        return;
      }
      openTimer = setTimeout(function () {
        if (my !== token) return;
        modal.classList.add('is-open');
        focusClose();
      }, 170);
    });
  }

  function finishClose() {
    if (!modal) return;
    modal.classList.remove('is-on', 'is-rise', 'is-open');
    modal.setAttribute('aria-hidden', 'true');
    doc.documentElement.classList.remove('bs-lock');
    current = null;
    if (lastFocus && lastFocus.focus) { try { lastFocus.focus({ preventScroll: true }); } catch (err) {} }
  }

  function closeBook() {
    if (!modal || !modal.classList.contains('is-on')) return;
    token++;
    var my = token;
    clearTimeout(openTimer); clearTimeout(closeTimerA); clearTimeout(closeTimerB);
    modal.classList.remove('is-open');
    if (isRM) { finishClose(); return; }
    closeTimerA = setTimeout(function () { if (my === token) modal.classList.remove('is-rise'); }, 190);
    closeTimerB = setTimeout(function () { if (my === token) finishClose(); }, 870);
  }

  function step(dir) {
    if (!current) return;
    var vis = visibleBooks();
    var idx = vis.indexOf(current);
    if (idx < 0) return;
    var next = vis[idx + dir];
    if (!next && next !== vis[0]) return;
    if (!next) return;
    clearTimeout(stepTimer);
    var pages = modal.querySelector('#bs-pages');
    if (isRM) {
      var left = modal.querySelector('#bs-left'), right = modal.querySelector('#bs-right');
      renderBook(next); left.scrollTop = 0; right.scrollTop = 0;
      return;
    }
    pages.classList.add('is-turn');
    stepTimer = setTimeout(function () {
      var l = modal.querySelector('#bs-left'), r = modal.querySelector('#bs-right');
      renderBook(next);
      l.scrollTop = 0; r.scrollTop = 0;
    }, 140);
  }

  function openCourseById(id) {
    var key = String(id).replace(/^#/, '').replace(/^course-/, '');
    var rec = null;
    for (var i = 0; i < books.length; i++) {
      if (books[i].el.dataset.course === key) { rec = books[i]; break; }
    }
    if (!rec) return false;
    if (rec.card.hidden) { rec.card.hidden = false; rec.el.hidden = false; rec.shelfEl.hidden = false; }
    /* bring the shelf to that book first, so the book lifts off from a visible spine */
    var view = rec.view;
    var br = rec.el.getBoundingClientRect();
    var vr = view.getBoundingClientRect();
    var delta = (br.left + br.width / 2) - (vr.left + vr.width / 2);
    if (Math.abs(delta) > 8) {
      var max = view.scrollWidth - view.clientWidth;
      view.scrollLeft = Math.max(0, Math.min(max, view.scrollLeft + delta));
    }
    if (rec.shelfEl.hidden) rec.shelfEl.hidden = false;
    openBook(rec);
    return true;
  }

  /* ══════════ SEARCH SYNC ══════════ */
  function syncFilter() {
    shelves.forEach(function (s) {
      var any = false;
      s.shelf._books.forEach(function (b) {
        var hidden = !!b.card.hidden;
        b.el.hidden = hidden;
        if (!hidden) any = true;
      });
      s.shelf.hidden = !any;
      s.update();
    });
    if (current) updateNavs();
    sync();
  }
  var search = doc.getElementById('course-search');
  if (search) search.addEventListener('input', syncFilter);
  syncFilter();

  window.addEventListener('resize', function () {
    shelves.forEach(function (s) { s.update(); });
    sync();
  });

  window.mcuRack = {
    isOn: function () { return true; },
    goYear: goYear,
    sync: sync,
    openCourseById: openCourseById
  };

  sync();
})();
