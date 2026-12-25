/* ══════════════════════════════════════════════════
   MCU — TEAM PAGE
   Reads window.MCU_TEAM and window.MCU_SECTIONS (team.html).

   Each team is its own section, with its members in a centred row
   of cards. A card shows only the person: their photo (or initials)
   and their name and role. Clicking a card opens the profile overlay.

   The overlay is a native <dialog>: Escape closes it, the backdrop
   closes it, and the two arrows (or the arrow keys) step through the
   whole team in page order. No canvas, no scroll pinning, no drag.
   ══════════════════════════════════════════════════ */
(function () {
  'use strict';

  var TEAM = (window.MCU_TEAM || []).slice();
  var SECTIONS = (window.MCU_SECTIONS || []).slice();
  if (!TEAM.length || !SECTIONS.length) return;

  var IMG = 'assets/images/';
  var doc = document;

  function $(s, r) { return (r || doc).querySelector(s); }
  function pad(n) { n = String(n); return n.length < 2 ? '0' + n : n; }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function initials(n) {
    var p = String(n).trim().split(/\s+/);
    return (p[0].charAt(0) + (p.length > 1 ? p[p.length - 1].charAt(0) : '')).toUpperCase();
  }

  /* ───────── one accent per team ─────────
     [ lit edge and dot, lighter label text, deeper glow ].
     The plate stays dark metal: the colour is only the accent. */
  var PALETTE = {
    execs:      ['#c9a227', '#f2d98a', '#8a6b12'],  /* gold */
    operations: ['#1fbf7a', '#8ff0c0', '#0c7d4e'],  /* emerald */
    events:     ['#c8622a', '#f5a877', '#8f3f16'],  /* copper */
    comms:      ['#2f7df6', '#9cc2ff', '#1b4fb0'],  /* electric blue */
    academics:  ['#8b5cf6', '#cbb2ff', '#5b32c0'],  /* violet */
    corporate:  ['#b9c0cc', '#eef2f7', '#767d8a'],  /* platinum */
    finance:    ['#12a8a8', '#7fe6e6', '#0a6e6e'],  /* teal */
    fyr:        ['#f0827d', '#ffc0bc', '#b8504c'],  /* rose */
    webmaster:  ['#e31b23', '#ff6b71', '#a01218']   /* the existing red */
  };
  function palVars(pal) {
    return pal ? ' style="--tm-ac:' + pal[0] + ';--tm-tx:' + pal[1] + ';--tm-glow:' + pal[2] + '"' : '';
  }

  /* ───────── who is in which team ───────── */
  var GROUPS = SECTIONS.map(function (c) {
    return {
      id: c.id,
      label: c.label,
      sub: c.sub || '',
      pal: PALETTE[c.id] || PALETTE.webmaster,
      members: TEAM.filter(function (p) {
        return (c.g && c.g.indexOf(p.g) > -1) ||
               (c.port && p.port && c.port.indexOf(p.port) > -1);
      })
    };
  }).filter(function (c) { return c.members.length; });

  if (!GROUPS.length) return;

  /* one flat list in page order: the overlay arrows walk this.
     A member can sit in more than one team, so each card is its own
     entry: the entry knows the team it was clicked from. */
  var ORDER = [];
  GROUPS.forEach(function (c) {
    c.members = c.members.map(function (p) {
      var e = { p: p, team: c.label, pal: c.pal, i: ORDER.length };
      ORDER.push(e);
      return e;
    });
  });

  /* ───────── cards ─────────
     Every portrait sits on a real placeholder: the member's initials on the
     MCU dark/red gradient, same box as the photo. It shows whenever a member
     has no file or the file fails to load, so the team always looks complete. */
  function ph(p) {
    return '<span class="tm-ph" aria-hidden="true"><span>' + esc(initials(p.n)) + '</span></span>';
  }
  function pic(p, cls) {
    if (!p.p) return '';
    return '<img' + (cls ? ' class="' + cls + '"' : '') + ' src="' + IMG + esc(p.p) + '" alt="" loading="lazy" decoding="async" onerror="this.remove()">';
  }
  /* the photo file name is our own data, but keep the style attribute clean */
  function safeSrc(p) { return String(p.p || '').replace(/[^A-Za-z0-9._\/-]/g, ''); }
  /* a soft, blurred copy of the same photo fills the window behind the
     uncropped picture, so the frame is never empty and nothing is cut */
  function matte(p) {
    if (!p.p) return '';
    /* an absolute URL: a path in a custom property resolves against the
       stylesheet, not the page */
    var src = new URL(IMG + safeSrc(p), document.baseURI).href;
    return '<span class="tm-matte" aria-hidden="true" style="--photo:url(\'' + src + '\')"></span>';
  }

  /* the current that runs along the traces: one path per trace, dashed, with
     the dash moving. pathLength 100 makes one dash cycle one pass on any
     trace, so every path takes the same time to light up end to end. */
  function runSVG(w, h, paths) {
    return '<svg class="tm-run" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none" aria-hidden="true">' +
      paths.map(function (d) { return '<path pathLength="100" d="' + d + '"/>'; }).join('') +
      '</svg>';
  }
  var RUN_CARD = runSVG(264, 96, ['M264 60H240V84H208', 'M168 90H226V82H252']);
  var RUN_SECTION = runSVG(1200, 420, ['M0 66H320V108H640', 'M1200 362H940V310H720', 'M1200 92H920V148H700']);
  var RUN_MODAL = runSVG(1000, 600, ['M0 30H340V56H620', 'M1000 30H740V56H660']);

  function cardHTML(e, idx) {
    var p = e.p;
    return '<button class="tm-card p3-rev" style="--p3i:' + ((idx || 0) % 4) + '" type="button" data-i="' + e.i + '" aria-haspopup="dialog">' +
      '<span class="tm-card-photo">' + ph(p) + matte(p) + pic(p, 'tm-card-img') + '</span>' +
      '<span class="tm-card-body">' +
        '<span class="tm-card-name">' + esc(p.n) + '</span>' +
        '<span class="tm-card-role">' + esc(p.r || 'Member') + '</span>' +
        RUN_CARD +
      '</span>' +
      '<span class="tm-card-shine" aria-hidden="true"></span>' +
    '</button>';
  }

  /* robot bay behind the cards: thin frame, LED strip, connector ports and
     wiring that lights while a card is hovered or focused */
  var BAY = '<div class="tm-bay" aria-hidden="true">' +
    '<span class="tm-bay-leds"><i></i><i></i><i></i></span>' +
    '<svg class="tm-bay-wire" viewBox="0 0 1200 300" preserveAspectRatio="none">' +
      '<path d="M10 34H190V92H330"/><path d="M1190 50H1010V18H860"/>' +
      '<path d="M10 246H240V206H470"/><path d="M1190 232H950V262H740"/>' +
      '<circle cx="190" cy="34" r="2.4"/><circle cx="330" cy="92" r="2.4"/>' +
      '<circle cx="1010" cy="50" r="2.4"/><circle cx="860" cy="18" r="2.4"/>' +
      '<circle cx="240" cy="246" r="2.4"/><circle cx="470" cy="206" r="2.4"/>' +
      '<circle cx="950" cy="232" r="2.4"/><circle cx="740" cy="262" r="2.4"/>' +
    '</svg>' +
    '<span class="tm-bay-ports"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span>' +
  '</div>';

  function sectionHTML(c) {
    var headId = 'tm-team-' + c.id + '-h';
    return '<section class="tm-block p3-rev" id="tm-team-' + esc(c.id) + '"' + palVars(c.pal) + ' aria-labelledby="' + headId + '">' +
      '<div class="tm-block-head">' +
        '<h2 id="' + headId + '">' + esc(c.label) + '</h2>' +
        '<span class="mono">' +
          (c.sub ? esc(c.sub) + ' · ' : '') +
          c.members.length + (c.members.length === 1 ? ' member' : ' members') +
        '</span>' +
      '</div>' +
      '<div class="tm-cards"><i class="tm-fx" aria-hidden="true">' + RUN_SECTION + '</i>' + BAY + c.members.map(cardHTML).join('') + '</div>' +
    '</section>';
  }

  /* ───────── build the page ───────── */
  var body = $('#tm-roster-body');
  if (body) body.innerHTML = GROUPS.map(sectionHTML).join('');

  /* the light pass and the sparkles pause on the sections you cannot see */
  if (body && 'IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    var fxio = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { en.target.classList.toggle('tm-off', !en.isIntersecting); });
    }, { rootMargin: '160px' });
    [].forEach.call(body.querySelectorAll('.tm-block'), function (b) { fxio.observe(b); });
  }

  var jump = $('#tm-jump');
  if (jump) {
    jump.innerHTML = GROUPS.map(function (c) {
      return '<a href="#tm-team-' + esc(c.id) + '">' + esc(c.label) + '</a>';
    }).join('');
  }

  [].forEach.call(doc.querySelectorAll('[data-team-count]'), function (el) {
    el.textContent = TEAM.length;
  });
  [].forEach.call(doc.querySelectorAll('[data-section-count]'), function (el) {
    el.textContent = pad(GROUPS.length);
  });

  /* ══════════════ PROFILE OVERLAY ══════════════ */
  var X = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  var AL = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
  var AR = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';

  var modal = doc.createElement('dialog');
  modal.className = 'tm-modal';
  modal.setAttribute('aria-labelledby', 'tm-modal-name');
  modal.innerHTML =
    '<div class="tm-modal-shell">' +
      '<div class="tm-modal-card"><i class="tm-fx" aria-hidden="true">' + RUN_MODAL + '</i>' +
        '<button class="tm-modal-x" type="button" aria-label="Close">' + X + '</button>' +
        '<div class="tm-modal-photo"></div>' +
        '<div class="tm-modal-info">' +
          '<p class="tm-modal-team"></p>' +
          '<h2 class="tm-modal-name" id="tm-modal-name"></h2>' +
          '<p class="tm-modal-role"></p>' +
          '<p class="tm-modal-bio"></p>' +
        '</div>' +
      '</div>' +
      '<button class="tm-modal-nav tm-modal-prev" type="button" aria-label="Previous person">' + AL + '</button>' +
      '<button class="tm-modal-nav tm-modal-next" type="button" aria-label="Next person">' + AR + '</button>' +
    '</div>';
  doc.body.appendChild(modal);

  var mCard = $('.tm-modal-card', modal);
  var mPhoto = $('.tm-modal-photo', modal);
  var mTeam = $('.tm-modal-team', modal);
  var mName = $('.tm-modal-name', modal);
  var mRole = $('.tm-modal-role', modal);
  var mBio = $('.tm-modal-bio', modal);
  var cur = 0, opener = null;

  function render(i, dx) {
    cur = (i + ORDER.length) % ORDER.length;
    var e = ORDER[cur], p = e.p;
    mPhoto.innerHTML = ph(p) + matte(p) + (p.p ? '<img src="' + IMG + esc(p.p) + '" alt="' + esc(p.n) + '" decoding="async" onerror="this.remove()">' : '');
    /* the window takes the photo's own shape, so the enlarged picture fills
       its frame with nothing cut and nothing left empty */
    var mi = mPhoto.querySelector('img');
    if (mi) {
      var fit = function () {
        if (!mi.naturalWidth) return;
        mPhoto.style.setProperty('--ar', mi.naturalWidth + ' / ' + mi.naturalHeight);
        mPhoto.style.setProperty('--arw', (mi.naturalWidth / mi.naturalHeight).toFixed(4));
      };
      mi.addEventListener('load', fit, { once: true });
      if (mi.complete) fit();
    } else {
      mPhoto.style.removeProperty('--ar');
    }
    mTeam.textContent = e.team;
    if (e.pal) {
      mCard.style.setProperty('--tm-ac', e.pal[0]);
      mCard.style.setProperty('--tm-tx', e.pal[1]);
      mCard.style.setProperty('--tm-glow', e.pal[2]);
    }
    mName.textContent = p.n;
    mRole.textContent = p.r || 'Member';
    mBio.textContent = p.b || '';
    mBio.hidden = !p.b;
    mCard.style.setProperty('--dx', (dx || 0) + 'px');
    mCard.style.animation = 'none';
    void mCard.offsetWidth;
    mCard.style.animation = '';
  }

  function openModal(i, from) {
    opener = from || null;
    render(i, 0);
    if (!modal.open) modal.showModal();
    doc.documentElement.classList.add('tm-lock');
    $('.tm-modal-x', modal).focus({ preventScroll: true });
  }

  function closeModal() { if (modal.open) modal.close(); }
  function step(d) { render(cur + d, d > 0 ? 30 : -30); }

  modal.addEventListener('click', function (e) {
    if (e.target.closest('.tm-modal-next')) { step(1); return; }
    if (e.target.closest('.tm-modal-prev')) { step(-1); return; }
    if (e.target.closest('.tm-modal-x')) { closeModal(); return; }
    if (!e.target.closest('.tm-modal-card')) closeModal();  /* backdrop click */
  });

  modal.addEventListener('close', function () {
    doc.documentElement.classList.remove('tm-lock');
    if (opener) opener.focus({ preventScroll: true });
  });

  doc.addEventListener('keydown', function (e) {
    if (!modal.open) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
  });

  if (body) {
    body.addEventListener('click', function (e) {
      var b = e.target.closest('.tm-card');
      if (!b) return;
      openModal(parseInt(b.getAttribute('data-i'), 10) || 0, b);
    });
  }
})();
