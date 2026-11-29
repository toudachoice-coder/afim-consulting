/* AFIM Consulting — mouvement « Forest Green & Gold »
   GSAP + ScrollTrigger + SplitText (auto-hébergés, licence GSAP standard gratuite) et Lenis (MIT).
   Tout est progressif : sans JavaScript ou avec « réduire les animations », le contenu reste complet et lisible. */
(function () {
  'use strict';
  var d = document, w = window, root = d.documentElement;
  var $ = function (s, c) { return (c || d).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || d).querySelectorAll(s)); };
  var mq = function (q) { return w.matchMedia(q).matches; };
  var reduce = mq('(prefers-reduced-motion: reduce)');
  var finePointer = mq('(hover: hover) and (pointer: fine)');

  /* ---------- Éclairage des cartes au survol (aucun mouvement : actif même en mouvement réduit) ---------- */
  if (finePointer) {
    $$('.bc, .enjeu-card, .blog-card').forEach(function (card) {
      card.addEventListener('pointermove', function (e) {
        var r = card.getBoundingClientRect();
        card.style.setProperty('--mx', (e.clientX - r.left) + 'px');
        card.style.setProperty('--my', (e.clientY - r.top) + 'px');
      });
    });
  }

  /* ---------- Étincelles du hero (générées pour garder le HTML léger) ---------- */
  $$('.fg-sparks').forEach(function (box) {
    if (reduce) return;
    var n = mq('(min-width: 768px)') ? 14 : 7;
    for (var i = 0; i < n; i++) {
      var s = d.createElement('span');
      s.style.left = (8 + Math.random() * 88).toFixed(1) + '%';
      s.style.top = (10 + Math.random() * 80).toFixed(1) + '%';
      s.style.animationDelay = (-Math.random() * 7).toFixed(2) + 's';
      s.style.animationDuration = (5 + Math.random() * 5).toFixed(2) + 's';
      box.appendChild(s);
    }
  });

  if (reduce || !w.gsap || !w.ScrollTrigger) return;
  var gsap = w.gsap, ST = w.ScrollTrigger;
  gsap.registerPlugin(ST);
  if (w.SplitText) gsap.registerPlugin(w.SplitText);
  root.classList.add('fg-motion');

  /* ---------- Défilement fluide (bureau, souris) ---------- */
  var lenis = null;
  if (w.Lenis && finePointer && mq('(min-width: 1024px)')) {
    lenis = new w.Lenis({ lerp: 0.1, smoothWheel: true, anchors: { offset: -((($('.hdr') || {}).offsetHeight || 80) + 16) } });
    lenis.on('scroll', ST.update);
    gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
    gsap.ticker.lagSmoothing(0);
    root.classList.add('fg-lenis');
    var mo = new MutationObserver(function () { d.body.classList.contains('locked') ? lenis.stop() : lenis.start(); });
    mo.observe(d.body, { attributes: true, attributeFilter: ['class'] });
  }

  /* ---------- Header : se retire en descendant, revient en remontant ---------- */
  var hdr = $('.hdr');
  if (hdr) {
    var lastY = 0;
    ST.create({
      start: 0, end: 'max',
      onUpdate: function (self) {
        var y = self.scroll();
        var open = $('.has-mega.open') || d.body.classList.contains('locked');
        if (!open && y > 420 && y > lastY + 4) hdr.classList.add('fg-hide');
        else if (y < lastY - 4 || y < 420) hdr.classList.remove('fg-hide');
        lastY = y;
      }
    });
  }

  /* ---------- Hero d'accueil : profondeur, cachet et sortie au défilement ---------- */
  var hero = $('.hero');
  if (hero) {
    var seal = $('.fg-seal', hero), orbits = $('.fg-orbits', hero), aurora = $('.fg-aurora', hero);
    var intro = gsap.timeline({ defaults: { ease: 'expo.out' } });
    if (orbits) intro.from(orbits, { opacity: 0, scale: 0.86, duration: 2.4 }, 0.1);
    if (seal) intro.from(seal, { opacity: 0, scale: 0.6, rotate: -90, duration: 1.8 }, 0.9);
    if (aurora) intro.from(aurora, { opacity: 0, duration: 2.2, ease: 'power2.out' }, 0);

    // Parallaxe au pointeur
    if (finePointer) {
      var qx = [], qy = [];
      [[aurora, 30], [orbits, -18], [seal, 14], [$('.map-canvas', hero), -10]].forEach(function (p) {
        if (!p[0]) return;
        qx.push([gsap.quickTo(p[0], 'x', { duration: 1.2, ease: 'power3.out' }), p[1]]);
        qy.push([gsap.quickTo(p[0], 'y', { duration: 1.2, ease: 'power3.out' }), p[1]]);
      });
      hero.addEventListener('pointermove', function (e) {
        var r = hero.getBoundingClientRect();
        var nx = (e.clientX - r.left) / r.width - 0.5, ny = (e.clientY - r.top) / r.height - 0.5;
        qx.forEach(function (q) { q[0](nx * q[1]); }); qy.forEach(function (q) { q[0](ny * q[1]); });
      });
    }
    // Sortie : le contenu remonte, la carte s'éloigne
    var tl = gsap.timeline({ scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } });
    tl.to($('.hero-copy', hero), { yPercent: -18, opacity: 0.25, ease: 'none' }, 0)
      .to($('.map-stage', hero), { scale: 1.12, yPercent: 8, ease: 'none' }, 0);
    if (orbits) tl.to(orbits, { rotate: 40, ease: 'none' }, 0);
  }

  /* ---------- Cachets : rotation supplémentaire liée au défilement ---------- */
  $$('.fg-seal').forEach(function (s) {
    gsap.to(s, { rotate: 220, ease: 'none', scrollTrigger: { trigger: d.body, start: 0, end: 'max', scrub: 0.6 } });
  });

  /* ---------- Hero des pages internes ---------- */
  $$('.sector-hero').forEach(function (sh) {
    var inner = $('.sector-hero-inner', sh);
    if (inner) gsap.to(inner, { yPercent: -10, opacity: 0.4, ease: 'none', scrollTrigger: { trigger: sh, start: 'top top', end: 'bottom top', scrub: true } });
    var au = $('.fg-aurora', sh);
    if (au) gsap.to(au, { yPercent: 18, ease: 'none', scrollTrigger: { trigger: sh, start: 'top top', end: 'bottom top', scrub: true } });
  });

  /* ---------- Titres : apparition ligne par ligne, mot par mot ---------- */
  if (w.SplitText) {
    var titles = $$('.sec-head h2, .comp-text > h2, .method-h, .section-title, .sector-bottom-cta h2, .ct-card h2, .blog-prose h2, .fg-foot-word');
    titles.forEach(function (el) {
      w.SplitText.create(el, {
        type: 'lines,words', mask: 'lines', autoSplit: true, linesClass: 'fg-line',
        onSplit: function (self) {
          return gsap.from(self.words, {
            yPercent: 115, opacity: 0, duration: 1.1, ease: 'expo.out', stagger: 0.045,
            scrollTrigger: { trigger: el, start: 'top 88%', once: true }
          });
        }
      });
    });
  }

  /* ---------- Images : parallaxe douce dans leur cadre ---------- */
  $$('.bento .ph, .comp .ph-big, .fm-photos .ph, .sc-tile .ph, .bl-hero-art, .blog-cover').forEach(function (fig) {
    var img = $('img, svg', fig); if (!img) return;
    fig.classList.add('fg-par');
    gsap.fromTo(img, { yPercent: -6 }, { yPercent: 6, ease: 'none', scrollTrigger: { trigger: fig, start: 'top bottom', end: 'bottom top', scrub: true } });
  });

  /* ---------- Sections forêt : la feuille s'élargit en entrant ---------- */
  $$('.sec-forest, .sector-bottom-cta').forEach(function (sec) {
    gsap.fromTo(sec, { scaleX: 0.94, transformOrigin: '50% 0%' }, { scaleX: 1, ease: 'none', scrollTrigger: { trigger: sec, start: 'top bottom', end: 'top 35%', scrub: true } });
  });
  var foot = $('.site-foot');
  if (foot) gsap.from($('.fg-foot-mark', foot) || foot, { y: 60, opacity: 0, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: foot, start: 'top 80%', once: true } });

  /* ---------- Cartes : entrée en cascade ---------- */
  [['.bento', '.bc'], ['.bl-row', '.bl-row > *'], ['.enjeux-grid', '.enjeu-card'], ['.method-grid', '.method-step'], ['.gains-grid', '.gain-item'], ['.blog-grid', '.blog-card:not([hidden])']].forEach(function (pair) {
    $$(pair[0]).forEach(function (grid) {
      var items = $$(pair[1], grid); if (!items.length) return;
      gsap.from(items, { y: 46, opacity: 0, duration: 1, ease: 'expo.out', stagger: 0.08, scrollTrigger: { trigger: grid, start: 'top 85%', once: true }, clearProps: 'transform,opacity' });
    });
  });

  /* ---------- Bandeaux défilants : vitesse et sens suivent le défilement ---------- */
  $$('.fg-track').forEach(function (track) {
    var rev = track.classList.contains('rev');
    track.style.animation = 'none';
    var tw = gsap.to(track, { xPercent: rev ? 0 : -50, startAt: { xPercent: rev ? -50 : 0 }, duration: rev ? 56 : 42, ease: 'none', repeat: -1 });
    var host = track.closest('.fg-marquee');
    if (host) { host.addEventListener('mouseenter', function () { gsap.to(tw, { timeScale: 0.15, duration: 0.6 }); }); host.addEventListener('mouseleave', function () { gsap.to(tw, { timeScale: 1, duration: 0.6 }); }); }
    ST.create({
      trigger: track, start: 'top bottom', end: 'bottom top',
      onUpdate: function (self) {
        var v = Math.min(Math.abs(self.getVelocity()) / 300, 5);
        gsap.to(tw, { timeScale: (1 + v) * (self.direction < 0 ? -1 : 1), duration: 0.3, overwrite: true });
        gsap.to(tw, { timeScale: self.direction < 0 ? -1 : 1, duration: 1.2, delay: 0.3, overwrite: false });
      }
    });
  });

  /* ---------- Boutons magnétiques (souris) ---------- */
  if (finePointer) {
    $$('.btn-lg, .hdr-actions .btn, .sector-hero .btn, .sector-bottom-cta .btn').forEach(function (b) {
      var xT = gsap.quickTo(b, 'x', { duration: 0.6, ease: 'elastic.out(1,0.45)' });
      var yT = gsap.quickTo(b, 'y', { duration: 0.6, ease: 'elastic.out(1,0.45)' });
      b.addEventListener('pointermove', function (e) { var r = b.getBoundingClientRect(); xT((e.clientX - r.left - r.width / 2) * 0.22); yT((e.clientY - r.top - r.height / 2) * 0.3); });
      b.addEventListener('pointerleave', function () { xT(0); yT(0); });
    });
  }

  /* ---------- Progression de lecture (articles du blog) ---------- */
  var prose = $('.blog-prose');
  if (prose) {
    var bar = d.createElement('div'); bar.className = 'fg-progress'; bar.setAttribute('aria-hidden', 'true'); d.body.appendChild(bar);
    gsap.to(bar, { scaleX: 1, ease: 'none', scrollTrigger: { trigger: prose, start: 'top 20%', end: 'bottom bottom', scrub: true } });
  }

  /* ---------- Recalcul après chargement des polices et des images ---------- */
  if (d.fonts && d.fonts.ready) d.fonts.ready.then(function () { ST.refresh(); });
  w.addEventListener('load', function () { ST.refresh(); });
})();
