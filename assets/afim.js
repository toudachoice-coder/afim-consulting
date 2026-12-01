/* AFIM Consulting — interactions « Routes d'or ».
   Base sans dépendance (navigation, onglets, formulaire…) + couche animée GSAP/ScrollTrigger
   si disponible et si l'utilisateur n'a pas demandé de réduire les animations. */
(function () {
  'use strict';
  var d = document, root = d.documentElement, w = window;
  root.classList.add('js');
  var $ = function (s, c) { return (c || d).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || d).querySelectorAll(s)); };
  var reduce = w.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = w.matchMedia('(pointer: fine)').matches && w.matchMedia('(hover: hover)').matches;
  var hasIO = 'IntersectionObserver' in w;
  var G = w.gsap, ST = w.ScrollTrigger;
  var motion = !!(G && ST && !reduce);
  if (motion) { G.registerPlugin(ST); root.classList.add('motion'); } else root.classList.remove('motion');
  root.classList.add('ready');
  var prefix = (function () { var s = $('script[src*="afim.js"]'); return s ? s.getAttribute('src').replace(/assets\/afim\.js.*$/, '') : ''; })();

  /* ================= Header ================= */
  var hdr = $('.hdr');
  if (hdr) {
    var lastY = w.scrollY, ticking = false;
    var onScroll = function () {
      var y = w.scrollY;
      hdr.classList.toggle('is-scrolled', y > 24);
      // Masqué en descendant (après le premier écran), réaffiché en remontant
      var menuOpen = $('.has-mega.open') || d.body.classList.contains('locked');
      if (!menuOpen && y > w.innerHeight * .9 && y > lastY + 6) hdr.classList.add('is-hidden');
      else if (y < lastY - 6 || y < w.innerHeight * .9) hdr.classList.remove('is-hidden');
      lastY = y; ticking = false;
    };
    w.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
    onScroll();
    // Navigation au clavier : le header masqué réapparaît avant le déplacement du focus
    d.addEventListener('keydown', function (e) { if (e.key === 'Tab') hdr.classList.remove('is-hidden'); });
  }
  // Libellés « roulants » (bureau)
  if (fine && !reduce) $$('.nav>ul>li>a').forEach(function (a) {
    var t = a.textContent.trim(); if (!t || a.querySelector('.roll')) return;
    a.innerHTML = '<span class="roll" aria-hidden="true"><span data-t="' + t.replace(/"/g, '&quot;') + '">' + t + '</span></span><span class="visually-hidden">' + t + '</span>';
  });

  /* ================= Méga-menus ================= */
  var megas = $$('.has-mega');
  function closeMegas(except) { megas.forEach(function (li) { if (li !== except) { li.classList.remove('open'); var b = $('.mega-btn', li); if (b) b.setAttribute('aria-expanded', 'false'); } }); }
  megas.forEach(function (li) {
    var btn = $('.mega-btn', li), timer, hoverAt = 0;
    function open() { clearTimeout(timer); closeMegas(li); li.classList.add('open'); btn.setAttribute('aria-expanded', 'true'); }
    function close() { li.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); }
    btn.addEventListener('click', function () { if (Date.now() - hoverAt < 450) return; li.classList.contains('open') ? close() : open(); });
    if (w.matchMedia('(hover: hover)').matches) {
      li.addEventListener('mouseenter', function () { hoverAt = Date.now(); open(); });
      li.addEventListener('mouseleave', function () { timer = setTimeout(close, 160); });
    }
    li.addEventListener('focusout', function (e) { if (!li.contains(e.relatedTarget)) close(); });
    li.addEventListener('keydown', function (e) { if (e.key === 'Escape' && li.classList.contains('open')) { close(); btn.focus(); } });
  });
  d.addEventListener('click', function (e) { if (!e.target.closest('.has-mega')) closeMegas(); });

  /* ================= Menu mobile ================= */
  var burger = $('.burger'), sheet = $('.sheet');
  if (burger && sheet) {
    $$('.sheet-list>li', sheet).forEach(function (li, i) { li.style.setProperty('--i', i); });
    var lastFocus, inertEls = $$('main, .site-foot, .bar, .skip');
    var focusables = function () { return $$('a[href], button:not([disabled]), summary', sheet).filter(function (el) { return el.offsetParent !== null; }); };
    var openSheet = function () {
      lastFocus = d.activeElement; sheet.classList.add('open'); burger.setAttribute('aria-expanded', 'true'); burger.setAttribute('aria-label', 'Fermer le menu');
      d.body.classList.add('locked'); inertEls.forEach(function (el) { el.setAttribute('inert', ''); });
      setTimeout(function () { var f = focusables(); if (f[0]) f[0].focus(); }, 80);
    };
    var closeSheet = function (restore) {
      sheet.classList.remove('open'); burger.setAttribute('aria-expanded', 'false'); burger.setAttribute('aria-label', 'Ouvrir le menu');
      d.body.classList.remove('locked'); inertEls.forEach(function (el) { el.removeAttribute('inert'); });
      if (restore !== false) (lastFocus || burger).focus();
    };
    burger.addEventListener('click', function () { sheet.classList.contains('open') ? closeSheet() : openSheet(); });
    $$('[data-close-sheet]', sheet).forEach(function (el) { el.addEventListener('click', function () { closeSheet(); }); });
    $$('a', sheet).forEach(function (a) { a.addEventListener('click', function () { closeSheet(false); }); });
    d.addEventListener('keydown', function (e) {
      if (!sheet.classList.contains('open')) return;
      if (e.key === 'Escape') { closeSheet(); return; }
      if (e.key === 'Tab') {
        var f = focusables(); if (!f.length) return; var first = f[0], last = f[f.length - 1];
        if (e.shiftKey && d.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && d.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
    w.matchMedia('(min-width: 1024px)').addEventListener('change', function (m) { if (m.matches && sheet.classList.contains('open')) closeSheet(false); });
  }

  /* ================= Onglets WAI-ARIA (+ carte des marchés) ================= */
  var mapApi = null, globeApi = null;
  $$('[role="tablist"]').forEach(function (list) {
    var tabs = $$('[role="tab"]', list);
    function select(tab, focus, silent) {
      tabs.forEach(function (t) {
        var on = t === tab; t.setAttribute('aria-selected', on ? 'true' : 'false'); t.tabIndex = on ? 0 : -1;
        var p = $('#' + t.getAttribute('aria-controls')); if (p) p.hidden = !on;
      });
      var p = $('#' + tab.getAttribute('aria-controls'));
      if (p && motion && !silent) G.fromTo(p.children, { y: 18, opacity: 0 }, { y: 0, opacity: 1, duration: .6, stagger: .06, ease: 'power3.out', overwrite: true });
      if (list.getAttribute('data-map-target') && mapApi) mapApi.select(tab.getAttribute('data-region'), !silent);
      if (focus) tab.focus();
    }
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { select(t); });
      t.addEventListener('keydown', function (e) {
        var n = null;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') n = tabs[(i + 1) % tabs.length]; else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') n = tabs[(i - 1 + tabs.length) % tabs.length];
        else if (e.key === 'Home') n = tabs[0]; else if (e.key === 'End') n = tabs[tabs.length - 1];
        if (n) { e.preventDefault(); select(n, true); }
      });
    });
    list.__select = select;
    var init = $('[aria-selected="true"]', list) || tabs[0];
    list.__init = function () { if (init) select(init, false, true); };
    list.__init();
  });

  /* ================= Carte interactive des marchés (SVG en points) ================= */
  var REG = {
    europe: { lat: 49, lon: 9, box: [-11, 35, 40, 71], label: 'Europe' },
    afrique: { lat: 4, lon: 19, box: [-18, -36, 52, 35], label: 'Afrique' },
    asie: { lat: 33, lon: 100, box: [40, -11, 146, 75], label: 'Asie' },
    usa: { lat: 39, lon: -98, box: [-125, 24, -66, 49.4], label: 'États-Unis' },
    canada: { lat: 57, lon: -104, box: [-141, 49.4, -52, 75], label: 'Canada' }
  };
  var HUB = { lat: 33.57, lon: -7.59 };
  (function buildMap() {
    var host = $('#mk-map'), svg = $('#mk-svg'); if (!host || !svg || !w.AFIM_LAND) return;
    var NS = 'http://www.w3.org/2000/svg', L = w.AFIM_LAND;
    var bin = atob(L.b), bytes = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    var isLand = function (lat, lon) { var x = Math.floor((lon + 180) / 360 * L.w), y = Math.floor((90 - lat) / 180 * L.h); var k = y * L.w + x; return (bytes[k >> 3] >> (k & 7)) & 1; };
    var LON0 = -140, LON1 = 150, LAT0 = 76, LAT1 = -42, K = 4, STEP = 1.5, R = 1.85;
    var W = (LON1 - LON0) * K, H = (LAT0 - LAT1) * K;
    var X = function (lon) { return (lon - LON0) * K; }, Y = function (lat) { return (LAT0 - lat) * K; };
    var paths = { base: '' }; Object.keys(REG).forEach(function (k) { paths[k] = ''; });
    var inBox = function (b, lon, lat) { return lon >= b[0] && lon <= b[2] && lat >= b[1] && lat <= b[3]; };
    for (var lat = LAT0 - STEP / 2; lat > LAT1; lat -= STEP) {
      for (var lon = LON0 + STEP / 2; lon < LON1; lon += STEP) {
        if (!isLand(lat, lon)) continue;
        var cx = X(lon).toFixed(1), cy = Y(lat).toFixed(1);
        var dot = 'M' + (cx - R).toFixed(1) + ' ' + cy + 'a' + R + ' ' + R + ' 0 1 0 ' + (2 * R) + ' 0a' + R + ' ' + R + ' 0 1 0 ' + (-2 * R) + ' 0';
        var key = 'base';
        for (var r in REG) { if (inBox(REG[r].box, lon, lat) && !(r === 'afrique' && lat > 27 && lon < -1 && lon > -14 && false)) { key = r; break; } }
        paths[key] += dot;
      }
    }
    var mk = function (tag, attrs) { var el = d.createElementNS(NS, tag); for (var a in attrs) el.setAttribute(a, attrs[a]); return el; };
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    var gLand = mk('g', {}); svg.appendChild(gLand);
    var regionPaths = {};
    Object.keys(paths).forEach(function (k) {
      var p = mk('path', { d: paths[k], class: 'land' + (k === 'base' ? '' : ' land-' + k) });
      if (k !== 'base') { p.style.transition = 'fill .6s'; regionPaths[k] = p; }
      gLand.appendChild(p);
    });
    var hx = X(HUB.lon), hy = Y(HUB.lat);
    var gRoutes = mk('g', {}); svg.appendChild(gRoutes);
    var routes = {}, pins = {};
    Object.keys(REG).forEach(function (k) {
      var r = REG[k], ex = X(r.lon), ey = Y(r.lat);
      var mxp = (hx + ex) / 2, myp = (hy + ey) / 2, dist = Math.hypot(ex - hx, ey - hy);
      var cxp = mxp, cyp = myp - dist * .32;
      var dd = 'M' + hx.toFixed(1) + ' ' + hy.toFixed(1) + ' Q' + cxp.toFixed(1) + ' ' + cyp.toFixed(1) + ' ' + ex.toFixed(1) + ' ' + ey.toFixed(1);
      var base = mk('path', { d: dd, class: 'mk-route' }), flow = mk('path', { d: dd, class: 'mk-flow' });
      gRoutes.appendChild(base); gRoutes.appendChild(flow);
      routes[k] = { base: base, flow: flow };
      var pin = mk('g', { class: 'mk-pin', 'data-region': k, transform: 'translate(' + ex.toFixed(1) + ' ' + ey.toFixed(1) + ')' });
      pin.appendChild(mk('circle', { r: 14, class: 'halo' }));
      pin.appendChild(mk('circle', { r: 6, class: 'core' }));
      var tx = mk('text', { x: 0, y: -22, 'text-anchor': 'middle' }); tx.textContent = r.label; pin.appendChild(tx);
      svg.appendChild(pin); pins[k] = pin;
      pin.addEventListener('mouseenter', function () { hover(k); });
      pin.addEventListener('mouseleave', function () { hover(null); });
      pin.addEventListener('click', function () { var t = $('[role="tab"][data-region="' + k + '"]'); if (t) t.click(); });
    });
    var hub = mk('g', { class: 'mk-hub', transform: 'translate(' + hx.toFixed(1) + ' ' + hy.toFixed(1) + ')' });
    hub.appendChild(mk('circle', { r: 7, class: 'pulse' })); hub.appendChild(mk('circle', { r: 5 }));
    var ht = mk('text', { x: 10, y: 20, 'text-anchor': 'start', style: 'font:700 10px Manrope,sans-serif;letter-spacing:.12em;fill:#C8A66A;text-transform:uppercase' }); ht.textContent = 'Casablanca';
    hub.appendChild(ht); svg.appendChild(hub);

    var current = null;
    function paint(k) {
      Object.keys(REG).forEach(function (r) {
        var on = r === k;
        routes[r].base.classList.toggle('on', on); routes[r].flow.classList.toggle('on', on);
        pins[r].classList.toggle('on', on);
        regionPaths[r].style.fill = on ? 'rgba(200,166,106,.75)' : '';
      });
    }
    function hover(k) { paint(k || current); }
    function view(k) {
      // Cadre englobant Casablanca + zone, adapté au ratio du conteneur
      var vb;
      var rw = host.clientWidth || 1, rh = host.clientHeight || 1, ar = rw / rh;
      if (!k) vb = [0, 0, W, H];
      else {
        var b = REG[k].box, x0 = Math.min(X(b[0]), hx), x1 = Math.max(X(b[2]), hx), y0 = Math.min(Y(b[3]), hy), y1 = Math.max(Y(b[1]), hy);
        var pad = 40; x0 -= pad; x1 += pad; y0 -= pad + 30; y1 += pad;
        var bw = x1 - x0, bh = y1 - y0;
        if (bw / bh < ar) { var nw = bh * ar; x0 -= (nw - bw) / 2; bw = nw; } else { var nh = bw / ar; y0 -= (nh - bh) / 2; bh = nh; }
        // ne jamais zoomer au-delà d'un facteur 2,2
        var minW = W / 2.2; if (bw < minW) { var s = minW / bw; x0 -= (bw * s - bw) / 2; y0 -= (bh * s - bh) / 2; bw *= s; bh *= s; }
        vb = [x0, y0, bw, bh];
      }
      return vb.map(function (v) { return v.toFixed(1); }).join(' ');
    }
    mapApi = {
      select: function (k, animate) {
        current = k; paint(k);
        var vb = view(k);
        if (motion && animate) G.to(svg, { attr: { viewBox: vb }, duration: 1.4, ease: 'power3.inOut', overwrite: true });
        else svg.setAttribute('viewBox', vb);
        if (motion && animate) {
          var fl = routes[k].base, len = fl.getTotalLength();
          G.fromTo(fl, { strokeDasharray: len, strokeDashoffset: len }, { strokeDashoffset: 0, duration: 1.2, ease: 'power2.inOut', delay: .3, onComplete: function () { fl.style.strokeDasharray = ''; fl.style.strokeDashoffset = ''; } });
        }
      }
    };
    var mapList = $('[data-map-target="mk-map"]'); if (mapList && mapList.__init) mapList.__init();
    var rz; w.addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(function () { if (current) svg.setAttribute('viewBox', view(current)); }, 200); });
    if (motion) {
      // Entrée : les routes se dessinent l'une après l'autre
      var all = Object.keys(routes).map(function (k) { return routes[k].base; });
      all.forEach(function (p) { var l = p.getTotalLength(); p.style.strokeDasharray = l; p.style.strokeDashoffset = l; });
      G.set([hub].concat(Object.keys(pins).map(function (k) { return pins[k]; })), { opacity: 0 });
      ST.create({ trigger: host, start: 'top 75%', once: true, onEnter: function () {
        G.to(gLand, { opacity: 1, duration: 1.2, ease: 'power2.out' });
        G.to(hub, { opacity: 1, duration: .6 });
        G.to(all, { strokeDashoffset: 0, duration: 1.4, stagger: .12, ease: 'power2.inOut', delay: .3, onComplete: function () { all.forEach(function (p) { p.style.strokeDasharray = ''; p.style.strokeDashoffset = ''; }); } });
        G.to(Object.keys(pins).map(function (k) { return pins[k]; }), { opacity: 1, duration: .6, stagger: .12, delay: .9 });
      } });
      G.set(gLand, { opacity: 0 });
    }
  })();

  /* ================= Globe 3D (chargement différé, appareils compatibles) ================= */
  (function loadGlobe() {
    var wrap = $('#globe'); if (!wrap) return;
    var canvas = $('.globe-canvas', wrap), hero = $('#hero-section');
    var routesNav = $$('.route-i');
    routesNav.forEach(function (a) {
      var k = a.getAttribute('data-region');
      var on = function () { if (globeApi) globeApi.focus(k); routesNav.forEach(function (b) { b.classList.toggle('is-active', b === a); }); };
      var off = function () { if (globeApi) globeApi.focus(null); a.classList.remove('is-active'); };
      a.addEventListener('mouseenter', on); a.addEventListener('focus', on);
      a.addEventListener('mouseleave', off); a.addEventListener('blur', off);
    });
    var conn = navigator.connection || {};
    var weak = reduce || conn.saveData || (navigator.deviceMemory && navigator.deviceMemory < 3) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency < 3) || /2g/.test(conn.effectiveType || '');
    // WebGL matériel uniquement : un moteur logiciel (SwiftShader, llvmpipe…) signale un appareil sans GPU exploitable
    var gl = (function () {
      try {
        var c = d.createElement('canvas'), ctx = c.getContext('webgl2') || c.getContext('webgl'); if (!ctx) return false;
        var info = ctx.getExtension('WEBGL_debug_renderer_info');
        var r = info ? String(ctx.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
        var lose = ctx.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();
        return !/swiftshader|llvmpipe|software|basic render/i.test(r);
      } catch (e) { return false; }
    })();
    if (weak || !gl || !w.AFIM_LAND || !canvas) { wrap.classList.add('globe-lite'); return; }
    var go = function () {
      import(new URL(prefix + 'assets/js/globe.js', d.baseURI).href).then(function (m) {
        globeApi = m.createGlobe(canvas, wrap, { land: w.AFIM_LAND, reduced: reduce, hero: hero });
      }).catch(function () { wrap.classList.add('globe-lite'); });
    };
    var idle = w.requestIdleCallback || function (f) { return setTimeout(f, 200); };
    if (d.readyState === 'complete') idle(go, { timeout: 1500 }); else w.addEventListener('load', function () { idle(go, { timeout: 1500 }); });
  })();

  /* ================= Barre d'actions mobile ================= */
  var heroEl = $('.hero, .sector-hero'), contact = $('#contact-section');
  function barState() { d.body.classList.toggle('bar-hide', !!(d.body.__inContact || d.body.__typing)); }
  if (heroEl && hasIO) new IntersectionObserver(function (es) { es.forEach(function (e) { d.body.classList.toggle('past-hero', !e.isIntersecting); }); }, { threshold: 0, rootMargin: '-80px 0px 0px 0px' }).observe(heroEl);
  else d.body.classList.add('past-hero');
  if (contact && hasIO) new IntersectionObserver(function (es) { es.forEach(function (e) { d.body.__inContact = e.isIntersecting; barState(); }); }, { threshold: .15 }).observe(contact);
  d.addEventListener('focusin', function (e) { if (e.target.matches('input, textarea, select')) { d.body.__typing = true; barState(); } });
  d.addEventListener('focusout', function (e) { if (e.target.matches('input, textarea, select')) { d.body.__typing = false; barState(); } });

  /* ================= Haut de page ================= */
  $$('[data-to-top]').forEach(function (b) { b.addEventListener('click', function () { w.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' }); var s = $('.skip'); if (s) s.focus({ preventScroll: true }); }); });

  /* ================= FAQ des articles du blog ================= */
  var faqItems = $$('.faq-item');
  faqItems.forEach(function (item) {
    var btn = $('.faq-question', item); if (!btn) return;
    btn.addEventListener('click', function () {
      var wasActive = item.classList.contains('active');
      faqItems.forEach(function (i) { i.classList.remove('active'); var q = $('.faq-question', i); if (q) q.setAttribute('aria-expanded', 'false'); });
      if (!wasActive) { item.classList.add('active'); btn.setAttribute('aria-expanded', 'true'); }
    });
  });

  /* ================= Formulaire de contact : envoi JSON vers le webhook n8n de production ================= */
  var CONTACT_WEBHOOK_URL = 'https://n8n.srv1431621.hstgr.cloud/webhook/afim-contact';
  var FORM_TIMEOUT_MS = 15000;   // au-delà, la requête est abandonnée et un message d'erreur est affiché
  var FORM_MIN_FILL_MS = 3000;   // anti-robot : un envoi moins de 3 s après l'affichage est ignoré
  var FORM_COOLDOWN_MS = 60000;  // anti-abus : un seul envoi réussi par minute depuis la même page
  (function initContactForm() {
    var form = d.getElementById('contact-form'); if (!form) return;
    var shownAt = Date.now(), lastSentAt = 0, sending = false;
    var feedback = d.getElementById('form-feedback');
    var submitBtn = $('.btn-submit', form);
    $$('input, select, textarea', form).forEach(function (field) {
      field.addEventListener('blur', function () { validateField(field); });
      field.addEventListener('input', function () { if (field.classList.contains('invalid')) validateField(field); });
    });
    function validateField(field) {
      if (field.name === 'bot-field') return true;
      var valid = true, val = (field.value || '').trim();
      if (field.required && !val) valid = false;
      if (field.type === 'email' && val && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(val)) valid = false;
      if (field.minLength > 0 && val && val.length < field.minLength) valid = false;
      if (field.maxLength > 0 && val.length > field.maxLength) valid = false;
      if (field.type === 'tel' && val && (!/^[+\d\s().-]+$/.test(val) || val.replace(/\D/g, '').length < 8 || val.replace(/\D/g, '').length > 15)) valid = false;
      field.classList.toggle('invalid', !valid);
      field.setAttribute('aria-invalid', valid ? 'false' : 'true');
      return valid;
    }
    function validateAll() {
      var ok = true, first = null;
      $$('input[required], select[required], textarea[required]', form).forEach(function (f) { if (!validateField(f)) { ok = false; if (!first) first = f; } });
      return { ok: ok, first: first };
    }
    function showFeedback(type, message) {
      if (!feedback) return;
      feedback.className = 'form-feedback ' + type;
      feedback.textContent = message;
      if (type === 'success') setTimeout(function () { feedback.className = 'form-feedback'; feedback.textContent = ''; }, 10000);
    }
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var v = validateAll();
      if (!v.ok) { showFeedback('error', "Veuillez vérifier les champs en rouge avant d'envoyer votre demande."); if (v.first) v.first.focus(); return; }
      if (sending) return; // double clic : un seul envoi
      var bot = $('[name="bot-field"]', form);
      if ((bot && bot.value) || Date.now() - shownAt < FORM_MIN_FILL_MS) { form.reset(); showFeedback('success', 'Merci ! Votre demande a bien été envoyée.'); return; } // anti-spam : ignoré sans envoi
      if (lastSentAt && Date.now() - lastSentAt < FORM_COOLDOWN_MS) { showFeedback('error', 'Votre demande vient d’être envoyée. Merci de patienter une minute avant un nouvel envoi.'); return; }
      var originalHtml = submitBtn ? submitBtn.innerHTML : '';
      sending = true; form.setAttribute('aria-busy', 'true');
      if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Envoi en cours…'; }
      var payload = {
        name: ($('[name="name"]', form).value || '').trim(),
        phone: ($('[name="phone"]', form).value || '').trim(),
        email: ($('[name="email"]', form).value || '').trim(),
        service: ($('[name="service"]', form).value || '').trim(),
        message: ($('[name="message"]', form).value || '').trim()
      };
      var ctrl = 'AbortController' in w ? new AbortController() : null;
      var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, FORM_TIMEOUT_MS);
      fetch(CONTACT_WEBHOOK_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), signal: ctrl ? ctrl.signal : undefined })
        .then(function (response) {
          if (!response.ok) throw new Error('HTTP ' + response.status);
          lastSentAt = Date.now();
          showFeedback('success', 'Merci ! Votre demande a bien été envoyée. Notre équipe AFIM Consulting vous contactera dans les plus brefs délais.');
          form.reset();
          $$('.invalid', form).forEach(function (el) { el.classList.remove('invalid'); el.setAttribute('aria-invalid', 'false'); });
        })
        .catch(function () { showFeedback('error', 'Une erreur est survenue. Veuillez réessayer ou nous contacter directement par téléphone ou WhatsApp.'); })
        .finally(function () { clearTimeout(timer); sending = false; form.removeAttribute('aria-busy'); if (submitBtn) { submitBtn.disabled = false; submitBtn.innerHTML = originalHtml; } });
    });
  })();

  /* ================= Méthode : état sans animation ================= */
  var steps = $$('.steps li');
  if (!motion) steps.forEach(function (li) { li.classList.add('on'); });

  if (!motion) return;
  /* =====================================================================
     Couche animée (GSAP + ScrollTrigger)
     ===================================================================== */
  G.defaults({ ease: 'power3.out' });

  /* --- Découpe de titres en lignes (révélation par masque), restaurée après l'animation --- */
  // Traitement groupé : toutes les écritures, puis toutes les lectures (une seule mise en page), puis les écritures finales.
  // (Auparavant, chaque titre forçait sa propre mise en page : temps de blocage élevé sur mobile.)
  function splitLinesAll(els) {
    var jobs = els.map(function (el) {
      var words = [];
      var walk = function (node, wrapTag) {
        Array.prototype.slice.call(node.childNodes).forEach(function (n) {
          if (n.nodeType === 3) {
            n.textContent.split(/(\s+)/).forEach(function (part) {
              if (!part) return;
              if (/^\s+$/.test(part)) { words.push({ space: true }); return; }
              words.push({ text: part, wrap: wrapTag });
            });
          } else if (n.nodeType === 1) walk(n, n.tagName.toLowerCase());
        });
      };
      walk(el, null);
      return { el: el, html: el.innerHTML, words: words };
    });
    jobs.forEach(function (j) { j.el.innerHTML = j.words.map(function (wd) { return wd.space ? ' ' : '<span class="sw" style="display:inline-block">' + (wd.wrap ? '<' + wd.wrap + '>' + wd.text + '</' + wd.wrap + '>' : wd.text) + '</span>'; }).join(''); });
    jobs.forEach(function (j) { j.spans = $$('.sw', j.el).map(function (s) { return [s.offsetTop, s.outerHTML]; }); });
    jobs.forEach(function (j) {
      var lines = [], top = null;
      j.spans.forEach(function (s) { if (top === null || Math.abs(s[0] - top) > 4) { lines.push([]); top = s[0]; } lines[lines.length - 1].push(s[1]); });
      j.el.innerHTML = lines.map(function (l) { return '<span class="split-line"><span>' + l.join(' ') + '</span></span>'; }).join('');
      j.lines = $$('.split-line>span', j.el);
      j.revert = function () { j.el.innerHTML = j.html; };
    });
    return jobs;
  }
  function splitLines(el) { return splitLinesAll([el])[0]; }
  function whenFonts(cb) { if (d.fonts && d.fonts.ready) d.fonts.ready.then(cb); else cb(); }

  /* --- Hero --- */
  var hero = $('.hero');
  if (hero) {
    // L'intro est jouée en CSS ; ici seulement le défilement : la copie s'éloigne, le globe avance
    G.to('.hero-copy', { yPercent: -18, opacity: .1, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } });
    G.to('.hero-stage', { scale: 1.3, yPercent: 12, opacity: .35, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: .6 } });
  }


  whenFonts(function () {
    /* --- Titres en lignes --- */
    splitLinesAll($$('[data-split], .sector-detail-section .section-title, .sector-bottom-cta h2')).forEach(function (sp) {
      G.from(sp.lines, { yPercent: 110, duration: 1.15, stagger: .1, ease: 'expo.out', scrollTrigger: { trigger: sp.el, start: 'top 85%', once: true }, onComplete: sp.revert });
    });

    /* --- Révélations génériques (par lots) --- */
    var rev = $$('[data-reveal], .sector-lead, .section-tag, .section-divider, .blog-card, .enjeu-card, .method-step, .gain-item, .acc-item, .blog-featured, .blog-widget');
    G.set(rev, { opacity: 0, y: 28 });
    rev.forEach(function (el) { if (el.getBoundingClientRect().bottom < 0) G.set(el, { opacity: 1, y: 0 }); });
    ST.batch(rev, { start: 'top 88%', once: true, onEnter: function (b) { G.to(b, { opacity: 1, y: 0, duration: 1, stagger: .08, overwrite: true }); } });
    $$('[data-stagger]').forEach(function (list) {
      G.from(list.children, { y: 30, opacity: 0, duration: .9, stagger: .08, scrollTrigger: { trigger: list, start: 'top 85%', once: true } });
    });

    /* --- Bento : entrée en profondeur + inclinaison au survol --- */
    var cards = $$('.bc');
    if (cards.length) {
      G.from(cards, { y: 60, opacity: 0, duration: 1.1, stagger: { each: .08, from: 'start' }, ease: 'expo.out', clearProps: 'transform,opacity', scrollTrigger: { trigger: '.bento', start: 'top 85%', once: true } }); // sans rotation 3D : évite un débordement horizontal transitoire sur tablette
      $$('.bc .ph img').forEach(function (img) { G.fromTo(img, { scale: 1.18 }, { scale: 1, duration: 1.8, ease: 'expo.out', scrollTrigger: { trigger: img, start: 'top 90%', once: true } }); });
    }
    if (fine) $$('[data-tilt]').forEach(function (c) {
      var qx = G.quickTo(c, 'rotationY', { duration: .8, ease: 'power3' }), qy = G.quickTo(c, 'rotationX', { duration: .8, ease: 'power3' });
      c.addEventListener('pointermove', function (e) {
        var r = c.getBoundingClientRect(), px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
        qx((px - .5) * 5); qy((.5 - py) * 5);
        c.style.setProperty('--mx', (px * 100).toFixed(1) + '%'); c.style.setProperty('--my', (py * 100).toFixed(1) + '%');
        c.style.setProperty('--ang', (Math.atan2(py - .5, px - .5) * 180 / Math.PI + 90).toFixed(0) + 'deg');
      });
      c.addEventListener('pointerleave', function () { qx(0); qy(0); });
    });

    /* --- Bandeau cinétique : vitesse liée au défilement --- */
    var track = $('.ticker-track');
    if (track) {
      var x = 0, dir = -1, boost = 0, gw = 0;
      var measure = function () { gw = track.firstElementChild.offsetWidth; };
      measure(); w.addEventListener('resize', measure);
      ST.create({ trigger: '.ticker', start: 'top bottom', end: 'bottom top', onUpdate: function (s) { boost = Math.min(10, Math.abs(s.getVelocity()) / 220); dir = s.direction === 1 ? -1 : 1; } });
      G.ticker.add(function (t, dt) {
        boost *= .92; x += dir * (0.6 + boost) * (dt / 16.7);
        if (gw) { if (x <= -gw) x += gw; if (x > 0) x -= gw; }
        track.style.transform = 'translate3d(' + x.toFixed(2) + 'px,0,0)';
      });
    }

    /* --- Compteurs (chiffres issus du contenu du site) --- */
    $$('[data-count]').forEach(function (el) {
      var to = +el.getAttribute('data-count'), o = { v: 0 };
      el.textContent = '0';
      G.to(o, { v: to, duration: 2, ease: 'power2.out', scrollTrigger: { trigger: el, start: 'top 88%', once: true }, onUpdate: function () { el.textContent = Math.round(o.v); } });
    });
    var stats = $('.stats'); if (stats) G.from('.stat', { borderTopColor: 'transparent', y: 20, opacity: 0, duration: 1, stagger: .1, scrollTrigger: { trigger: stats, start: 'top 85%', once: true } });

    /* --- Méthode : scrollytelling (étapes, anneau, chiffres, icônes) --- */
    var stepsList = $('.steps');
    if (stepsList) {
      var digits = $('[data-ms-digits]'), cur = $('[data-ms-cur]'), ring = $('.ms-prog'), icons = $$('.ms-icon');
      var setStep = function (i) {
        steps.forEach(function (li, k) { li.classList.toggle('on', k === i); });
        if (digits) digits.style.transform = 'translateY(' + (-i) + 'em)';
        if (cur) cur.textContent = '0' + (i + 1);
        icons.forEach(function (ic, k) { ic.classList.toggle('on', k <= i); });
      };
      setStep(0);
      steps.forEach(function (li, i) {
        ST.create({ trigger: li, start: 'top 55%', end: 'bottom 55%', onToggle: function (s) { if (s.isActive) setStep(i); } });
      });
      ST.create({ trigger: stepsList, start: 'top 60%', end: 'bottom 60%', scrub: true, onUpdate: function (s) {
        stepsList.style.setProperty('--p', s.progress.toFixed(3));
        if (ring) ring.style.strokeDashoffset = (1 - (.25 + s.progress * .75)).toFixed(3);
      } });
      stepsList.style.setProperty('--p', 0);
      G.from('.method-stage', { scale: .85, opacity: 0, rotate: -30, duration: 1.6, ease: 'expo.out', scrollTrigger: { trigger: '.method', start: 'top 70%', once: true } });
    }

    /* --- Parallaxe photos --- */
    $$('[data-parallax] img, .about-art svg').forEach(function (img) {
      G.fromTo(img, { yPercent: -6, scale: 1.12 }, { yPercent: 6, scale: 1.12, ease: 'none', scrollTrigger: { trigger: img.closest('figure, .ph') || img, start: 'top bottom', end: 'bottom top', scrub: true } });
    });
    var rose = $('.ab-rose'); if (rose) G.to(rose, { rotation: 90, svgOrigin: '200 210', ease: 'none', scrollTrigger: { trigger: '.about', start: 'top bottom', end: 'bottom top', scrub: 1 } });
    $$('.sc-tile .ph img').forEach(function (img) { G.fromTo(img, { yPercent: -5, scale: 1.12 }, { yPercent: 5, scale: 1.12, ease: 'none', scrollTrigger: { trigger: img.closest('.sc-tile'), start: 'top bottom', end: 'bottom top', scrub: true } }); });

    /* --- Footer : appel à l'action et signature --- */
    var fcta = $('.foot-cta-h');
    if (fcta) { var fs = splitLines(fcta); G.from(fs.lines, { yPercent: 110, duration: 1.3, stagger: .12, ease: 'expo.out', scrollTrigger: { trigger: fcta, start: 'top 88%', once: true }, onComplete: fs.revert }); }
    var mark = $('.foot-mark span');
    if (mark) G.fromTo(mark, { yPercent: 70 }, { yPercent: 0, ease: 'none', scrollTrigger: { trigger: '.foot-mark', start: 'top bottom', end: 'bottom bottom', scrub: true } });
    $$('.site-foot .foot-grid>*').forEach(function (col, i) { G.from(col, { y: 30, opacity: 0, duration: .9, delay: i * .08, scrollTrigger: { trigger: '.foot-grid', start: 'top 92%', once: true } }); });

    /* --- Boutons magnétiques --- */
    if (fine) $$('[data-magnetic], .hdr .btn-mj').forEach(function (b) {
      var qx = G.quickTo(b, 'x', { duration: .6, ease: 'elastic.out(1,.4)' }), qy = G.quickTo(b, 'y', { duration: .6, ease: 'elastic.out(1,.4)' });
      b.addEventListener('pointermove', function (e) { var r = b.getBoundingClientRect(); qx((e.clientX - r.left - r.width / 2) * .25); qy((e.clientY - r.top - r.height / 2) * .35); });
      b.addEventListener('pointerleave', function () { qx(0); qy(0); });
    });

    /* --- Curseur discret --- */
    if (fine) {
      var cur2 = d.createElement('div'); cur2.className = 'cursor'; cur2.setAttribute('aria-hidden', 'true'); d.body.appendChild(cur2);
      var cx = G.quickTo(cur2, 'x', { duration: .25, ease: 'power3' }), cy = G.quickTo(cur2, 'y', { duration: .25, ease: 'power3' });
      w.addEventListener('pointermove', function (e) { cx(e.clientX); cy(e.clientY); cur2.classList.add('on'); }, { passive: true });
      d.addEventListener('pointerleave', function () { cur2.classList.remove('on'); });
      $$('.bc, .sc-tile, .bl-hero-art, .mk-pin').forEach(function (el) {
        el.addEventListener('pointerenter', function () { cur2.classList.add('big'); });
        el.addEventListener('pointerleave', function () { cur2.classList.remove('big'); });
      });
    }

    /* --- Ancres internes : défilement doux natif, rafraîchissement des déclencheurs --- */
    w.addEventListener('load', function () { ST.refresh(); });
  });
})();
