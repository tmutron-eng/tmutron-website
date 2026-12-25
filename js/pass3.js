/* PASS 3 — reveal + robot bay wiring (events, team, contact, calendar).
   Adds .p3-in once when an element scrolls in. No-op without JS class or
   with reduced motion: CSS already shows the content for html:not(.js). */
(function () {
  'use strict';
  var d = document;

  /* reveal: fade + small rise, once, short stagger from --p3i */
  var els = [].slice.call(d.querySelectorAll('.p3-rev'));
  if (els.length) {
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || !('IntersectionObserver' in window)) {
      els.forEach(function (el) { el.classList.add('p3-in'); });
    } else {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) { en.target.classList.add('p3-in'); io.unobserve(en.target); }
        });
      }, { threshold: 0.1, rootMargin: '0px 0px -40px 0px' });
      els.forEach(function (el) { io.observe(el); });
    }
  }

  /* team: light the bay wiring while a card is hovered or focused */
  [].slice.call(d.querySelectorAll('.tm-cards')).forEach(function (cards) {
    cards.addEventListener('pointerover', function (e) {
      if (e.target && e.target.closest && e.target.closest('.tm-card')) cards.classList.add('bay-lit');
    });
    cards.addEventListener('pointerout', function (e) {
      var to = e.relatedTarget;
      if (to && to.closest && to.closest('.tm-card')) return;
      cards.classList.remove('bay-lit');
    });
    cards.addEventListener('focusin', function () { cards.classList.add('bay-lit'); });
    cards.addEventListener('focusout', function () { cards.classList.remove('bay-lit'); });
  });
})();
