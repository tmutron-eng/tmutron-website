/* ══════════════════════════════════════════════════
   ACADEMICS — COURSE REVIEWS RACK
   Puts every year on one robot-lab rack as a bay.
   A book pulls out and opens into a two page spread.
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
  var host = document.getElementById('year-1') || sections[0];

  var books = [];          // { btn, card, code, name, meta, full, year, text }
  var byId = {};           // card id -> index in books
  var bays = [];           // one per year
  var bayByYear = {};      // year -> bay element
  var rack, baysEl, readoutYear, readoutCount, foot;
  var yearTabs = [].slice.call(document.querySelectorAll('.yr-tab'));
  var chipRow = document.querySelector('.ac-yearchips');
  var modal, backdrop, tome, pagesEl, leftEl, rightEl, coverCode, coverName, prevBtn, nextBtn, closeBtn, liveEl;
  var current = -1, openTimer = null, closing = false;
  var activeYear = null, lockUntil = 0, tickQueued = false;

  function txt(el, sel) { var n = el.querySelector(sel); return n ? n.textContent.replace(/\s+/g, ' ').trim() : ''; }

  /* ─── 1. build the rack: one bay per year, all on one shelf ─── */
  function buildRack() {
    var built = [];

    sections.forEach(function (sec) {
      var cards = [].slice.call(sec.querySelectorAll('.course-card'));
      if (!cards.length) return;
      var year = sec.getAttribute('data-year') || '';
      var header = sec.querySelector('.year-section-header');
      var yearTitle = header ? txt(header, 'h2') : '';
      var yearDesc = header ? txt(header, 'p') : '';
      var reviewed = 0;

      var bay = document.createElement('div');
      bay.className = 'bay';
      bay.setAttribute('data-year', year);
      bay.setAttribute('role', 'group');
      bay.setAttribute('aria-label', 'Year ' + year + ' course books');

      var head = document.createElement('div');
      head.className = 'bay-head';
      var row = document.createElement('div');
      row.className = 'bay-row';
      var led = document.createElement('span'); led.className = 'bay-led'; led.setAttribute('aria-hidden', 'true');
      var id = document.createElement('span'); id.className = 'bay-id'; id.textContent = 'Year ' + year;
      var bar = document.createElement('span'); bar.className = 'bay-bar'; bar.setAttribute('aria-hidden', 'true');
      var cnt = document.createElement('span'); cnt.className = 'bay-count';
      row.appendChild(led); row.appendChild(id); row.appendChild(bar); row.appendChild(cnt);
      head.appendChild(row);
      if (yearTitle) {
        var h3 = document.createElement('h3'); h3.className = 'bay-title'; h3.textContent = yearTitle;
        head.appendChild(h3);
      }
      if (yearDesc) {
        var desc = document.createElement('p'); desc.className = 'bay-desc'; desc.textContent = yearDesc;
        head.appendChild(desc);
      }

      var rowBooks = document.createElement('div');
      rowBooks.className = 'bay-books';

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
        rowBooks.appendChild(b);
      });

      cnt.textContent = reviewed + ' of ' + cards.length + ' reviewed';

      var plank = document.createElement('div');
      plank.className = 'bay-plank';
      plank.setAttribute('aria-hidden', 'true');

      bay.appendChild(head);
      bay.appendChild(rowBooks);
      bay.appendChild(plank);
      bay._year = year;
      bay._reviewed = reviewed;
      bay._total = cards.length;
      bays.push(bay);
      bayByYear[year] = bay;
      built.push(bay);
    });

    if (!built.length) return false;

    rack = document.createElement('div');
    rack.className = 'rack';
    rack.innerHTML =
      '<span class="rack-bolt b-tl" aria-hidden="true"></span>' +
      '<span class="rack-bolt b-tr" aria-hidden="true"></span>' +
      '<span class="rack-bolt b-bl" aria-hidden="true"></span>' +
      '<span class="rack-bolt b-br" aria-hidden="true"></span>' +
      '<div class="rack-view">' +
        '<div class="rack-bays" role="region" aria-label="Course review shelf, all years" tabindex="0"></div>' +
      '</div>' +
      '<div class="rack-readout" aria-hidden="true">' +
        '<span class="rd-led"></span>' +
        '<span class="rd-year"></span>' +
        '<span class="rd-rule"></span>' +
        '<span class="rd-count"></span>' +
      '</div>';
    baysEl = rack.querySelector('.rack-bays');
    readoutYear = rack.querySelector('.rd-year');
    readoutCount = rack.querySelector('.rd-count');
    built.forEach(function (bay) { baysEl.appendChild(bay); });

    /* the contribute strips move out of the old year blocks into a tidy foot */
    foot = document.createElement('div');
    foot.className = 'rack-foot';
    sections.forEach(function (sec) {
      var strip = sec.querySelector('.contribute-strip');
      if (strip) foot.appendChild(strip);
    });

    var container = host.querySelector('.container') || host;
    var header = host.querySelector('.year-section-header');
    container.insertBefore(rack, header || container.firstChild);
    if (foot.children.length) container.insertBefore(foot, rack.nextSibling);
    host.classList.add('rack-host');
    return true;
  }

  /* ─── 2. readout, year chips and the toolbar hide ─── */
  function activeBay() {
    if (!baysEl) return null;
    var left = baysEl.getBoundingClientRect().left;
    var right = left + baysEl.clientWidth;
    var probe = left + Math.min(90, baysEl.clientWidth * 0.3);
    var first = null;
    for (var i = 0; i < bays.length; i++) {
      var bay = bays[i];
      if (bay.hidden) continue;
      var r = bay.getBoundingClientRect();
      if (!first && r.right > left + 2 && r.left < right) first = bay;
      if (r.left <= probe && r.right > probe) return bay;
    }
    return first;
  }

  function updateReadout(bay) {
    if (!readoutYear) return;
    if (!bay) { readoutYear.textContent = 'Shelf'; readoutCount.textContent = 'No courses match'; return; }
    readoutYear.textContent = 'Year ' + bay._year;
    var search = document.getElementById('course-search');
    var q = search ? search.value.trim() : '';
    if (q) {
      var vis = [].slice.call(bay.querySelectorAll('.bs-book')).filter(function (b) { return !b.hidden; }).length;
      readoutCount.textContent = vis + ' shown';
    } else {
      readoutCount.textContent = bay._reviewed + ' of ' + bay._total + ' reviewed';
    }
  }

  function setActiveYear(year) {
    if (year === activeYear) return;
    activeYear = year;
    var activeTab = null;
    yearTabs.forEach(function (tab) {
      var on = tab.dataset.year === String(year);
      tab.classList.toggle('active', on);
      if (on) { tab.setAttribute('aria-current', 'true'); activeTab = tab; }
      else tab.removeAttribute('aria-current');
    });
    if (activeTab && chipRow && chipRow.scrollWidth > chipRow.clientWidth) {
      var tr = activeTab.getBoundingClientRect(), cr = chipRow.getBoundingClientRect();
      if (tr.left < cr.left + 6) chipRow.scrollLeft += tr.left - cr.left - 6;
      else if (tr.right > cr.right - 6) chipRow.scrollLeft += tr.right - cr.right + 6;
    }
  }

  function updateBar() {
    var bar = document.getElementById('year-tab-bar');
    if (!bar || !host) return;
    var nav = document.getElementById('nav');
    var navH = nav ? nav.offsetHeight : 0;
    var barH = bar.offsetHeight || 0;
    bar.classList.toggle('is-hidden', host.getBoundingClientRect().bottom < navH + barH - 8);
  }

  function sync() {
    if (!rack) return;
    var bay = activeBay();
    if (Date.now() > lockUntil) {
      if (bay) setActiveYear(bay._year);
      updateReadout(bay);
    }
    updateBar();
  }

  function queueSync() {
    if (tickQueued) return;
    tickQueued = true;
    requestAnimationFrame(function () { tickQueued = false; sync(); });
  }

  function goYear(year) {
    if (!rack || !baysEl) return false;
    var bay = bayByYear[String(year)];
    if (!bay) return false;
    if (bay.hidden) return true;
    var nav = document.getElementById('nav');
    var bar = document.getElementById('year-tab-bar');
    var stickTop = (nav ? nav.offsetHeight : 0) + (bar ? bar.offsetHeight : 0);
    var rr = rack.getBoundingClientRect();
    if (rr.top < stickTop + 10 || rr.top > window.innerHeight - 120) {
      var top = rr.top + window.scrollY - stickTop - 10;
      window.scrollTo({ top: top, behavior: reduce ? 'auto' : 'smooth' });
    }
    lockUntil = Date.now() + (reduce ? 0 : 520);
    setActiveYear(String(year));
    updateReadout(bay);
    baysEl.scrollTo({ left: Math.max(0, bay.offsetLeft), behavior: reduce ? 'auto' : 'smooth' });
    return true;
  }

  /* ─── 3. the open book (modal) ─── */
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
          '<div class="bs-gutter" aria-hidden="true"></div>' +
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
     Right: everything else (review blocks, sections, tables), then the links, then any note
     that sits beside them (e.g. "Also recommended"). */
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
    var links = null, notes = [];
    [].slice.call(inner.children).forEach(function (child) {
      var cl = child.classList;
      if (cl.contains('prof-chip') || cl.contains('course-overview')) leftEl.appendChild(cleanClone(child));
      else if (cl.contains('course-links')) links = cleanClone(child);
      else if (cl.contains('review-text')) notes.push(cleanClone(child));
      else rightEl.appendChild(cleanClone(child));
    });
    if (links) rightEl.appendChild(links);
    notes.forEach(function (n) { rightEl.appendChild(n); });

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
    setActiveYear(books[i].year);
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

  /* if the open book came from another bay, bring that spine back into the rack view */
  function revealInRack(btn) {
    if (!btn || !baysEl || !rack || !rack.contains(btn)) return;
    var b = btn.getBoundingClientRect(), r = baysEl.getBoundingClientRect();
    if (b.left >= r.left + 20 && b.right <= r.right - 20) return;
    var left = baysEl.scrollLeft + (b.left - r.left) - (r.width - b.width) / 2;
    baysEl.scrollTo({ left: Math.max(0, left), behavior: reduce ? 'auto' : 'smooth' });
  }

  function finishClose(backBtn) {
    modal.classList.remove('is-on', 'is-rise', 'is-open');
    modal.setAttribute('aria-hidden', 'true');
    docEl.classList.remove('bs-lock');
    current = -1;
    if (backBtn && typeof backBtn.focus === 'function') {
      backBtn.focus({ preventScroll: true });
      revealInRack(backBtn);
    }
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
      setActiveYear(e.year);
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

  /* ─── 4. search box keeps working with the rack ─── */
  function filterBooks() {
    var search = document.getElementById('course-search');
    if (!search || !rack) return;
    var q = search.value.trim().toLowerCase();
    books.forEach(function (b) {
      var hit = !q || b.text.indexOf(q) > -1;
      b.btn.hidden = !hit;
    });
    bays.forEach(function (bay) {
      var any = [].slice.call(bay.querySelectorAll('.bs-book')).some(function (b) { return !b.hidden; });
      bay.hidden = !!q && !any;
    });
    rack.classList.toggle('is-filtered', !!q);
    lockUntil = 0;
    sync();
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
  try { ok = buildRack(); } catch (err) { ok = false; }
  if (!ok) return;                       // plain cards stay visible

  document.body.classList.add('shelf-on');
  buildModal();
  wireAnchors();

  var search = document.getElementById('course-search');
  if (search) {
    search.addEventListener('input', filterBooks);
    search.addEventListener('keydown', function (e) { if (e.key === 'Escape') setTimeout(filterBooks, 0); });
  }

  if (baysEl) baysEl.addEventListener('scroll', queueSync, { passive: true });
  window.addEventListener('scroll', queueSync, { passive: true });
  window.addEventListener('resize', queueSync);
  window.addEventListener('load', queueSync);

  /* the year chips and the page helpers hand over to the rack */
  window.mcuRack = {
    isOn: function () { return true; },
    goYear: goYear,
    sync: sync
  };

  sync();
})();
