/* ══════════════════════════════════════════════════
   MCU — TEAM PAGE
   Reads window.MCU_TEAM and window.MCU_SECTIONS (team.html).

   One plain page: a heading, then each team as its own section
   with its members in a grid. Name and role are always on screen.
   Native <details> holds the bio, so nothing needs JavaScript
   to read a person's name or role.

   No canvas, no scroll pinning, no drag, no overlays.
   ══════════════════════════════════════════════════ */
(function () {
  'use strict';

  var TEAM = (window.MCU_TEAM || []).slice();
  var SECTIONS = (window.MCU_SECTIONS || []).slice();
  if (!TEAM.length || !SECTIONS.length) return;

  var IMG = 'assets/images/';
  var $ = function (s, r) { return (r || document).querySelector(s); };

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

  /* ───────── who is in which team ───────── */
  var GROUPS = SECTIONS.map(function (c) {
    return {
      id: c.id,
      label: c.label,
      sub: c.sub || '',
      royal: !!c.royal,
      members: TEAM.filter(function (p) {
        return (c.g && c.g.indexOf(p.g) > -1) ||
               (c.port && p.port && c.port.indexOf(p.port) > -1);
      })
    };
  }).filter(function (c) { return c.members.length; });

  if (!GROUPS.length) return;

  /* ───────── cards ─────────
     Every portrait sits on a real placeholder: the member's initials on the
     MCU dark/red gradient, same box as the photo. It shows whenever a member
     has no file or the file fails to load, so the team always looks complete. */
  function ph(p) {
    return '<span class="tm-ph" aria-hidden="true"><span>' + esc(initials(p.n)) + '</span></span>';
  }

  function photo(p) {
    if (!p.p) return '';
    return '<img src="' + IMG + esc(p.p) + '" alt="' + esc(p.n) + '" loading="lazy" decoding="async" onerror="this.remove()">';
  }

  function cardHTML(p) {
    return '<article class="tm-card">' +
      '<div class="tm-card-photo">' + ph(p) + photo(p) + '</div>' +
      '<div class="tm-card-body">' +
        '<p class="tm-card-role">' + esc(p.r || 'Member') + '</p>' +
        '<h3 class="tm-card-name">' + esc(p.n) + '</h3>' +
        (p.b ? '<details class="tm-card-bio"><summary>Bio</summary><p>' + esc(p.b) + '</p></details>' : '') +
      '</div>' +
    '</article>';
  }

  function sectionHTML(c) {
    var headId = 'tm-team-' + c.id + '-h';
    return '<section class="tm-block" id="tm-team-' + esc(c.id) + '" aria-labelledby="' + headId + '">' +
      '<div class="tm-block-head">' +
        '<h2 id="' + headId + '">' + esc(c.label) + '</h2>' +
        '<span class="mono">' +
          (c.sub ? esc(c.sub) + ' · ' : '') +
          c.members.length + (c.members.length === 1 ? ' member' : ' members') +
        '</span>' +
      '</div>' +
      '<div class="tm-cards">' + c.members.map(cardHTML).join('') + '</div>' +
    '</section>';
  }

  /* ───────── build the page ───────── */
  var body = $('#tm-roster-body');
  if (body) body.innerHTML = GROUPS.map(sectionHTML).join('');

  var jump = $('#tm-jump');
  if (jump) {
    jump.innerHTML = GROUPS.map(function (c) {
      return '<a href="#tm-team-' + esc(c.id) + '">' + esc(c.label) + '</a>';
    }).join('');
  }

  [].forEach.call(document.querySelectorAll('[data-team-count]'), function (el) {
    el.textContent = TEAM.length;
  });
  [].forEach.call(document.querySelectorAll('[data-section-count]'), function (el) {
    el.textContent = pad(GROUPS.length);
  });
})();
