/* =====================================================================
   PARACHUTE CLUB D'AIX — interactions communes à toutes les pages
   GSAP 3.13 (ScrollTrigger + SplitText) · Lenis · WebGL (gl.js)
   ===================================================================== */
(function () {
  'use strict';

  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var root = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var isEntering = root.classList.contains('is-entering');
  var intros = [];
  // Mobile : version simple — pas de sections épinglées, pas de WebGL, pas de 3D, pas d'effets au survol
  var mobileMq = window.matchMedia('(max-width: 820px)'), mobile = mobileMq.matches;
  if (mobile) root.classList.add('is-mobile');
  // fenêtre redimensionnée ou tablette tournée d'un côté à l'autre de la limite : on recharge pour
  // repartir proprement dans la bonne version (les deux versions n'ont pas les mêmes animations)
  (function () {
    function onChange() { if (mobileMq.matches !== mobile) window.location.reload(); }
    if (mobileMq.addEventListener) mobileMq.addEventListener('change', onChange); else if (mobileMq.addListener) mobileMq.addListener(onChange);
  })();

  /* ------------------------------------------------------------------
     Qualité adaptative : le site se règle seul sur la puissance de l'ordinateur
     2 = complet · 1 = allégé (nuages en basse définition, 30 i/s) · 0 = minimal
     (pas de nuages WebGL, défilement natif)
     ------------------------------------------------------------------ */
  var perf = { tier: 2, subs: [] };
  (function () {
    var n = navigator, t = 2, s = root.getAttribute('data-perf');
    if (s !== null && !isNaN(+s)) t = +s;
    if ((n.deviceMemory && n.deviceMemory <= 2) || (n.hardwareConcurrency && n.hardwareConcurrency <= 2)) t = 0;
    else if ((n.deviceMemory && n.deviceMemory <= 4) || (n.hardwareConcurrency && n.hardwareConcurrency <= 4)) t = Math.min(t, 1);
    try {
      var g = document.createElement('canvas').getContext('webgl'), ext = g && g.getExtension('WEBGL_debug_renderer_info');
      var r = ext ? String(g.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
      if (!g || /swiftshader|llvmpipe|software|basic render/i.test(r)) t = 0;
      if (g && g.getExtension('WEBGL_lose_context')) g.getExtension('WEBGL_lose_context').loseContext();
    } catch (e) {}
    perf.tier = t; root.setAttribute('data-perf', t);
  })();
  function setTier(t) {
    if (t >= perf.tier || t < 0) return;
    perf.tier = t; root.setAttribute('data-perf', t);
    try { sessionStorage.setItem('pca-perf', String(t)); } catch (e) {}
    perf.subs.forEach(function (f) { f(t); });
  }
  function onTier(f) { perf.subs.push(f); f(perf.tier); }

  gsap.registerPlugin(ScrollTrigger, SplitText);
  ScrollTrigger.config({ ignoreMobileResize: true });
  try { sessionStorage.removeItem('pca-veil'); } catch (e) {}

  /* ------------------------------------------------------------------
     Défilement fluide
     ------------------------------------------------------------------ */
  var lenis = new Lenis({ lerp: reduce ? 1 : 0.085, smoothWheel: !reduce, wheelMultiplier: 0.95 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
  // si une image met trop de temps (machine chargée), GSAP ralentit au lieu de sauter à la fin :
  // les éléments n'apparaissent jamais « tous d'un coup »
  gsap.ticker.lagSmoothing(1000, 80);
  lenis.stop();
  // sur une machine modeste, défilement natif : il reste fluide même quand le processeur est occupé
  onTier(function (t) { if (t <= 1) { lenis.options.smoothWheel = false; lenis.options.lerp = 1; } });
  // si l'ordinateur peine durablement (moins de ~38 images/s pendant ~4 s), on allège
  (function () {
    var acc = 0, n = 0, slow = 0, armed = false;
    setTimeout(function () { armed = true; }, 2500);
    gsap.ticker.add(function (time, dt) {
      if (!armed || document.hidden || perf.tier === 0 || dt > 250) return;
      acc += dt; n++;
      if (n < 50) return;
      var avg = acc / n; acc = 0; n = 0;
      if (avg > 26) { if (++slow >= 3) { slow = 0; setTier(perf.tier - 1); } } else slow = 0;
    });
  })();
  window.scrollTo(0, 0);
  $$('[data-year]').forEach(function (e) { e.textContent = new Date().getFullYear(); });

  /* ------------------------------------------------------------------
     Couche de nuages WebGL réutilisable
     ------------------------------------------------------------------ */
  var glQueue = [];
  function cloudLayer(canvas, init, eager) {
    var st = { density: 0.4, edge: 0, prog: 0, warm: 0, flat: 0, drift: 0, mx: 0, my: 0, active: false };
    for (var k in init) st[k] = init[k];
    var api = { st: st, ok: false, gl: null }, every = 1, frame = 0, cleared = true;
    var dead = !canvas || mobile || perf.tier === 0 || !window.PCA_GL;
    function kill() { dead = true; if (canvas) canvas.style.display = 'none'; }
    function create() {
      if (api.gl || dead) return;
      var gl = new PCA_GL.Quad(canvas, PCA_GL.CLOUDS, { scale: 0.5, maxDpr: 1 });
      if (!gl.ok) return kill();
      api.gl = gl; api.ok = true;
      window.addEventListener('resize', function () { if (!dead) gl.resize(); });
      onTier(function (t) { if (t === 0) return kill(); gl.scale = [0.25, 0.36, 0.5][t]; every = [4, 2, 1][t]; gl.resize(); });
    }
    if (dead) kill();
    else if (eager) create();
    else glQueue.push(create);
    gsap.ticker.add(function (t) {
      if (dead || !st.active) return;
      if (!api.gl) create();
      if (!api.gl || ++frame % every) return;
      var gl = api.gl;
      if (st.density < 0.003) { if (!cleared) { gl.clear(); cleared = true; } return; }
      cleared = false;
      gl.f1('uTime', t).f1('uProg', st.prog + t * st.drift).f1('uDensity', st.density).f1('uEdge', st.edge)
        .f1('uWarm', st.warm).f1('uFlat', st.flat).f2('uMouse', st.mx, st.my);
      gl.draw();
    });
    return api;
  }
  // compile les effets WebGL restants un par un, sans gêner l'arrivée sur la page
  function drainGL() {
    var f = glQueue.shift(); if (!f) return;
    f();
    if (window.requestIdleCallback) window.requestIdleCallback(drainGL, { timeout: 1500 }); else setTimeout(drainGL, 200);
  }
  function watch(el, layer) {
    ScrollTrigger.create({ trigger: el, start: 'top bottom', end: 'bottom top', onToggle: function (s) { layer.st.active = s.isActive; } });
  }

  /* ------------------------------------------------------------------
     Couleurs de l'interface : menu > en-tête animé > section
     ------------------------------------------------------------------ */
  var theme = { bar: 'dark', hud: 'dark', local: null, force: null };
  function applyTheme() {
    var b = theme.force || theme.local || theme.bar, h = theme.local || theme.hud;
    if (root.dataset.ui !== b) root.dataset.ui = b;
    if (root.dataset.hud !== h) root.dataset.hud = h;
  }
  function setLocal(v) { if (theme.local !== v) { theme.local = v; applyTheme(); } }
  function buildThemes() {
    $$('main [data-theme]').forEach(function (sec) {
      var trg = sec.parentElement && sec.parentElement.classList.contains('pin-spacer') ? sec.parentElement : sec;
      ScrollTrigger.create({ trigger: trg, start: 'top 50px', end: 'bottom 50px', onToggle: function (s) { if (s.isActive) { theme.bar = sec.dataset.theme; applyTheme(); } } });
      ScrollTrigger.create({ trigger: trg, start: 'top 50%', end: 'bottom 50%', onToggle: function (s) { if (s.isActive) { theme.hud = sec.dataset.theme; applyTheme(); } } });
    });
    ScrollTrigger.create({ trigger: 'main', start: 'bottom 50px', end: 'max', onToggle: function (s) { if (s.isActive) { theme.bar = 'dark'; applyTheme(); } } });
    ScrollTrigger.create({ trigger: 'main', start: 'bottom 50%', end: 'max', onToggle: function (s) { if (s.isActive) { theme.hud = 'dark'; applyTheme(); } } });
    var first = $('main [data-theme]');
    if (first) { theme.bar = theme.hud = first.dataset.theme; applyTheme(); }
  }

  /* ------------------------------------------------------------------
     Transitions entre pages : on traverse les nuages
     ------------------------------------------------------------------ */
  var veil = $('.veil'), veilSky = $('.veil__sky');
  function veilOut() {
    return gsap.timeline({ onComplete: function () { veil.classList.remove('is-on'); root.classList.remove('is-entering'); } })
      .to(veilSky, { opacity: 0, duration: 0.45, ease: 'power1.out' }, 0);
  }
  function veilIn(href) {
    veil.classList.add('is-on');
    gsap.fromTo(veilSky, { opacity: 0 }, { opacity: 1, duration: 0.2, ease: 'power1.in', onComplete: function () {
      try { sessionStorage.setItem('pca-veil', '1'); } catch (e) {}
      window.location.href = href;
    } });
  }
  ['pagereveal', 'pageswap'].forEach(function (type) {
    window.addEventListener(type, function (e) {
      var vt = e.viewTransition; if (!vt) return;
      ['ready', 'finished', 'updateCallbackDone'].forEach(function (k) { if (vt[k] && vt[k].catch) vt[k].catch(function () {}); });
    });
  });
  window.addEventListener('pageshow', function (e) {
    if (!e.persisted) return;
    veil.classList.remove('is-on'); gsap.set(veilSky, { opacity: 0 }); root.classList.remove('is-entering'); lenis.start();
  });
  function internalUrl(a) {
    if (!a || a.target === '_blank' || a.hasAttribute('download') || a.hasAttribute('data-scroll')) return null;
    var href = a.getAttribute('href') || '';
    if (!href || href.charAt(0) === '#' || /^(mailto|tel):/i.test(href)) return null;
    var url = new URL(a.href, window.location.href);
    if (url.origin !== window.location.origin || !/(\.html|\/)$/.test(url.pathname)) return null;
    return url;
  }
  var prefetched = {};
  function prefetch(url) {
    if (!url || prefetched[url.pathname] || url.pathname === window.location.pathname) return;
    prefetched[url.pathname] = 1;
    var l = document.createElement('link'); l.rel = 'prefetch'; l.href = url.href; document.head.appendChild(l);
  }
  document.addEventListener('pointerover', function (e) { var a = e.target.closest && e.target.closest('a'); if (a) prefetch(internalUrl(a)); }, { passive: true });
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a');
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var url = internalUrl(a); if (!url) return;
    e.preventDefault();
    if (url.pathname === window.location.pathname) { if (menu.open) menu.close(); lenis.scrollTo(0, { duration: 1.6 }); return; }
    if (reduce) { window.location.href = url.href; return; }
    veilIn(url.href);
  });

  /* ------------------------------------------------------------------
     Barre + menu (rideau de ciel)
     ------------------------------------------------------------------ */
  var menu = { open: false, close: function () {} };
  function buildBar() {
    var bar = $('.bar');
    lenis.on('scroll', function (e) { bar.classList.toggle('is-compact', e.scroll > 120); });
  }
  function buildMenu() {
    var btn = $('.bar__menu'), el = $('#menu'), panel = $('.menu__panel', el), inner = $('.menu__inner', el), bar = $('.bar');
    var spans = $$('.menu__nav a span', el), foot = $('.menu__foot', el), photos = $$('.menu__photos img', el);
    var layer = null, cur = -1, busy = null, shape = { h: 0, b: 0 }, loaded = false;
    gsap.set(spans, { yPercent: 110 });

    function clip() {
      var W = window.innerWidth, H = window.innerHeight, h = shape.h * H, b = shape.b * H;
      panel.style.clipPath = 'path("M0 0 H' + W + ' V' + h.toFixed(1) + ' Q' + (W / 2) + ' ' + (h + b).toFixed(1) + ' 0 ' + h.toFixed(1) + ' Z")';
    }
    function loadPhotos() {
      if (loaded || mobile) return; loaded = true;
      photos.forEach(function (p) { p.src = p.dataset.src; });
      $$('.menu__nav a', el).forEach(function (a) { prefetch(internalUrl(a)); });
    }
    function showPhoto(i) {
      if (i === cur) return;
      cur = i;
      photos.forEach(function (p, k) {
        if (k === i) {
          gsap.to(p, { opacity: 1, duration: 0.7, ease: 'power2.out', overwrite: 'auto' });
          gsap.fromTo(p, { scale: 1.14 }, { scale: 1.03, duration: 2, ease: 'expo.out', overwrite: false });
        } else gsap.to(p, { opacity: 0, duration: 0.6, ease: 'power2.out', overwrite: 'auto' });
      });
      el.classList.toggle('has-photo', i >= 0);
      if (layer) gsap.to(layer.st, { edge: i >= 0 ? 1 : 0, density: i >= 0 ? 0.55 : 0.42, duration: 0.9, ease: 'power2.out', overwrite: 'auto' });
      theme.force = i >= 0 ? 'dark' : 'light'; applyTheme();
    }
    if (!mobile) {
      $$('.menu__nav a', el).forEach(function (a) { a.addEventListener('mouseenter', function () { showPhoto(+a.dataset.img); }); });
      $('.menu__nav', el).addEventListener('mouseleave', function () { showPhoto(-1); });
    }
    window.addEventListener('resize', function () { if (menu.open) clip(); });

    function open() {
      if (menu.open) return;
      menu.open = true; loadPhotos();
      if (!layer) layer = cloudLayer($('.menu__clouds', el), { density: 0.9, drift: 0.012 }, true);
      else if (layer.ok) layer.gl.resize();
      layer.st.active = true; layer.st.density = 0.9; layer.st.edge = 0;
      if (busy) busy.kill();
      cur = -2; showPhoto(-1);
      btn.setAttribute('aria-expanded', 'true'); el.setAttribute('aria-hidden', 'false'); el.classList.add('is-open');
      bar.classList.add('is-menu'); theme.force = 'light'; applyTheme(); lenis.stop();
      gsap.set(inner, { y: 0, opacity: 1 });
      if (mobile) {
        busy = gsap.timeline()
          .set(el, { visibility: 'visible' })
          .fromTo(panel, { yPercent: -100 }, { yPercent: 0, duration: 0.65, ease: 'expo.out' }, 0)
          .fromTo(spans, { yPercent: 110 }, { yPercent: 0, duration: 0.8, ease: 'expo.out', stagger: 0.035 }, 0.15)
          .fromTo(foot, { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.7, ease: 'expo.out' }, 0.3);
        return;
      }
      shape.h = 0; shape.b = 0; clip();
      busy = gsap.timeline()
        .set(el, { visibility: 'visible' })
        .to(shape, { h: 1, duration: 1.05, ease: 'expo.inOut', onUpdate: clip }, 0)
        .to(shape, { keyframes: [{ b: 0.2, duration: 0.5, ease: 'power2.out' }, { b: 0, duration: 0.55, ease: 'power2.inOut' }], onUpdate: clip }, 0)
        .to(layer.st, { density: 0.42, duration: 1.6, ease: 'power2.out' }, 0.15)
        .fromTo(spans, { yPercent: 110 }, { yPercent: 0, duration: 1, ease: 'expo.out', stagger: 0.045 }, 0.42)
        .fromTo(foot, { opacity: 0, y: 26 }, { opacity: 1, y: 0, duration: 0.9, ease: 'expo.out' }, 0.62);
    }
    function close() {
      if (!menu.open) return;
      menu.open = false;
      if (busy) busy.kill();
      btn.setAttribute('aria-expanded', 'false'); el.setAttribute('aria-hidden', 'true'); el.classList.remove('is-open');
      busy = gsap.timeline({
        onComplete: function () {
          gsap.set(el, { visibility: 'hidden' }); if (layer) layer.st.active = false;
          gsap.set(spans, { yPercent: 110 }); cur = -2; showPhoto(-1); theme.force = null; applyTheme();
          lenis.start();
        }
      })
        .to(inner, { y: -60, opacity: 0, duration: mobile ? 0.3 : 0.55, ease: 'power2.in' }, 0);
      if (mobile) {
        busy.to(panel, { yPercent: -100, duration: 0.5, ease: 'power3.in' }, 0.1)
          .call(function () { bar.classList.remove('is-menu'); theme.force = null; applyTheme(); }, null, 0.4);
        return;
      }
      busy.to(shape, { h: 0, duration: 0.95, ease: 'expo.inOut', onUpdate: clip }, 0.05)
        .to(shape, { keyframes: [{ b: -0.16, duration: 0.45, ease: 'power2.out' }, { b: 0, duration: 0.5, ease: 'power2.inOut' }], onUpdate: clip }, 0.05)
        .call(function () { bar.classList.remove('is-menu'); theme.force = null; applyTheme(); }, null, 0.78);
    }
    menu.close = close;
    btn.addEventListener('pointerenter', loadPhotos, { once: true });
    btn.addEventListener('click', function () { if (menu.open) close(); else open(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && menu.open) close(); });
  }

  var hud = { jump: null };

  function fitText() {
    $$('[data-fit]').forEach(function (el) {
      var par = el.parentElement, cs = getComputedStyle(par);
      var w = par.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      el.style.fontSize = '100px';
      var r = el.getBoundingClientRect().width;
      if (r) el.style.fontSize = (100 * w / r).toFixed(2) + 'px';
    });
  }

  /* ------------------------------------------------------------------
     Voile SVG (repli de la scène 3D, et en-tête « traditionnelle »)
     ------------------------------------------------------------------ */
  function buildCanopyInto(svg, opts) {
    opts = opts || {};
    var NS = 'http://www.w3.org/2000/svg', out = { strokes: [], fill: null, ribs: [] };
    function q(a, b, c, t) { var u = 1 - t; return [u * u * a[0] + 2 * u * t * b[0] + t * t * c[0], u * u * a[1] + 2 * u * t * b[1] + t * t * c[1]]; }
    function pt(p) { return p[0].toFixed(1) + ' ' + p[1].toFixed(1); }
    function path(d, cls) {
      var p = document.createElementNS(NS, 'path');
      p.setAttribute('d', d); p.setAttribute('class', 'cp ' + cls);
      if (cls !== 'cp--fill') { p.setAttribute('pathLength', '1'); out.strokes.push(p); } else out.fill = p;
      if (cls === 'cp--rib') out.ribs.push(p);
      svg.appendChild(p); return p;
    }
    var P0 = [110, 220], P1 = [400, 28], P2 = [690, 220], L0 = [140, 252], L1 = [400, 100], L2 = [660, 252];
    var cells = 9, C = [400, 340], i, gid = 'cpGrad' + Math.random().toString(36).slice(2, 7);
    var defs = document.createElementNS(NS, 'defs');
    defs.innerHTML = '<linearGradient id="' + gid + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8cc6f2"/><stop offset=".5" stop-color="#54a8e8"/><stop offset="1" stop-color="#009dd7"/></linearGradient>';
    svg.appendChild(defs);
    var top = 'M' + pt(P0);
    for (i = 0; i < cells; i++) {
      var b = q(P0, P1, P2, (i + 1) / cells), m = q(P0, P1, P2, (i + 0.5) / cells);
      var nx = m[0] - C[0], ny = m[1] - C[1], len = Math.hypot(nx, ny);
      top += ' Q' + pt([m[0] + nx / len * 16, m[1] + ny / len * 16]) + ' ' + pt(b);
    }
    path(top + ' L' + pt(L2) + ' Q' + pt(L1) + ' ' + pt(L0) + ' Z', 'cp--fill').setAttribute('style', 'fill:url(#' + gid + ')');
    path(top, 'cp--top');
    path('M' + pt(L0) + ' Q' + pt(L1) + ' ' + pt(L2), 'cp--bot');
    path('M' + pt(P0) + ' L' + pt(L0), 'cp--end');
    path('M' + pt(P2) + ' L' + pt(L2), 'cp--end');
    for (i = 1; i < cells; i++) path('M' + pt(q(P0, P1, P2, i / cells)) + ' L' + pt(q(L0, L1, L2, i / cells)), 'cp--rib');
    var RL = opts.body === false ? [400, 620] : [384, 486], RR = opts.body === false ? [400, 620] : [416, 486];
    for (i = 0; i <= cells; i++) path('M' + pt(q(L0, L1, L2, i / cells)) + ' L' + pt(i < cells / 2 ? RL : RR), 'cp--line');
    if (opts.body !== false) {
      path('M 400 497 m -9 0 a 9 9 0 1 0 18 0 a 9 9 0 1 0 -18 0', 'cp--body');
      path('M 400 506 L 400 552', 'cp--body');
      path('M 400 516 L 384 486 M 400 516 L 416 486', 'cp--body');
      path('M 400 552 L 388 596 M 400 552 L 413 594', 'cp--body');
    }
    return out;
  }

  /* ==================================================================
     ACCUEIL
     ================================================================== */
  var heroChars = [];
  function buildJumpMobile() {
    fitText(); window.addEventListener('resize', fitText);
    heroChars = SplitText.create('.hero__big', { type: 'chars', mask: 'chars', charsClass: 'ch' }).chars;
    gsap.set(heroChars, { yPercent: 110 });
    gsap.set('.hero__top', { opacity: 0, y: 20 });
    intros.push(function () {
      return gsap.timeline()
        .from('.saut__exit img', { scale: 1.12, duration: 1.8, ease: 'expo.out' }, 0)
        .to(heroChars, { yPercent: 0, duration: 1.1, ease: 'expo.out', stagger: 0.035 }, 0.15)
        .to('.hero__top', { opacity: 1, y: 0, duration: 1, ease: 'expo.out' }, 0.5);
    });
    var digits = $('.free__digits'), o = { v: 0 };
    digits.textContent = '00';
    gsap.set('.free__p span', { opacity: 0, y: 16 });
    ScrollTrigger.create({ trigger: '.saut__free', start: 'top 70%', once: true, onEnter: function () {
      gsap.to(o, { v: 50, duration: 1.8, ease: 'power2.out', onUpdate: function () { digits.textContent = String(Math.round(o.v)).padStart(2, '0'); } });
      gsap.to('.free__p span', { opacity: 1, y: 0, duration: 1, ease: 'power3.out', delay: 0.4 });
    } });
  }
  function buildJump() {
    if (mobile) return buildJumpMobile();
    var layer = cloudLayer($('#clouds'), { density: 0.42, edge: 1, active: true }, true);
    var cloud = layer.st, fog = null, pointer = { tx: 0, ty: 0 };
    if (!layer.ok) { fog = document.createElement('div'); fog.className = 'saut__fog'; $('#clouds').parentNode.insertBefore(fog, $('#clouds')); }

    fitText();
    heroChars = SplitText.create('.hero__big', { type: 'chars', mask: 'chars', charsClass: 'ch' }).chars;
    gsap.set(heroChars, { yPercent: 110 });
    gsap.set('.hero__top', { opacity: 0, y: 30 });
    gsap.set('.saut__free', { autoAlpha: 0 });
    gsap.set('.count span', { opacity: 0, scale: 0.6 });

    var digits = $('.free__digits'), n50 = { v: 0 };
    var jump = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: { trigger: '#saut', start: 'top top', end: '+=400%', pin: true, scrub: 1, anticipatePin: 1,
        onToggle: function (self) { cloud.active = self.isActive || self.progress < 0.01; } }
    });
    hud.jump = jump.scrollTrigger;
    jump
      .fromTo('.hero', { y: 0, opacity: 1 }, { y: -120, opacity: 0, duration: 1.4, ease: 'power2.in' }, 0)
      .to('.saut__exit img', { scale: 1.65, duration: 4.6, ease: 'power1.in' }, 0)
      .to(cloud, { density: 1, duration: 3.3, ease: 'power2.in' }, 0.3)
      .to(cloud, { edge: 0, duration: 2.6, ease: 'power1.inOut' }, 0.3)
      .to(cloud, { prog: 1, duration: 9.6, ease: 'none' }, 0)
      .to(cloud, { warm: 1, duration: 2.6 }, 3.6);
    $$('.count span').forEach(function (n, i) {
      var t = 3.25 + i * 0.55;
      jump.to(n, { opacity: 1, scale: 1, duration: 0.22, ease: 'power2.out' }, t)
          .to(n, { opacity: 0, scale: 1.5, duration: 0.22, ease: 'power2.in' }, t + 0.3);
    });
    jump
      .set('.saut__exit', { autoAlpha: 0 }, 4.75)
      .set('.saut__free', { autoAlpha: 1 }, 4.75)
      .set('.free', { opacity: 1 }, 4.75)
      .fromTo('.saut__free img', { scale: 1.75, rotate: -4 }, { scale: 1.3, rotate: 0, duration: 4.4, ease: 'power2.out' }, 4.75)
      .fromTo('.free', { scale: 1.14 }, { scale: 1, duration: 3.2, ease: 'power2.out' }, 4.75)
      .to(cloud, { density: 0, duration: 2.5, ease: 'power2.out' }, 5.0)
      .fromTo(n50, { v: 0 }, { v: 50, duration: 2.6, ease: 'power1.out', onUpdate: function () { digits.textContent = String(Math.round(n50.v)).padStart(2, '0'); } }, 4.9)
      .fromTo('.free__p', { '--l': 0 }, { '--l': 1, duration: 0.8, ease: 'power2.out' }, 6.7)
      .fromTo('.free__p span', { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.8, ease: 'power2.out' }, 6.95)
      .to({}, { duration: 1.6 }, 8.0);

    $('.saut__stage').addEventListener('mousemove', function (e) {
      pointer.tx = (e.clientX / window.innerWidth - 0.5) * 2; pointer.ty = (e.clientY / window.innerHeight - 0.5) * -2;
    });
    window.addEventListener('resize', fitText);
    gsap.ticker.add(function () {
      setLocal(cloud.active && cloud.density > 0.8 && hud.jump.isActive ? 'light' : null);
      cloud.mx += (pointer.tx - cloud.mx) * 0.04; cloud.my += (pointer.ty - cloud.my) * 0.04;
      if (fog) fog.style.opacity = Math.min(1, Math.max(0, (cloud.density - 0.45) / 0.5));
    });
    intros.push(function () {
      return gsap.timeline()
        .from('.saut__exit', { scale: 1.25, duration: 2.2, ease: 'expo.out' }, 0)
        .to(heroChars, { yPercent: 0, duration: 1.3, ease: 'expo.out', stagger: 0.04 }, 0.25)
        .to('.hero__top', { opacity: 1, y: 0, duration: 1.2, ease: 'expo.out' }, 0.75);
    });
  }




  function buildManifesto() {
    var el = $('[data-manifesto]'); if (!el) return;
    var s = SplitText.create(el, { type: 'words' });
    gsap.fromTo(s.words, { opacity: 0.13 }, { opacity: 1, stagger: 0.1, ease: 'none', scrollTrigger: { trigger: el, start: 'top 78%', end: 'bottom 45%', scrub: true } });
  }
  function buildCounters() {
    $$('[data-count]').forEach(function (el) {
      var target = +el.dataset.count, o = { v: 0 };
      ScrollTrigger.create({ trigger: el, start: 'top 92%', once: true, onEnter: function () {
        gsap.to(o, { v: target, duration: 2.2, ease: 'power3.out', onUpdate: function () { el.textContent = Math.round(o.v); } });
      } });
    });
  }
  function buildMarquee() {
    var row = $('.marquee__row'); if (!row) return;
    var inner = $('.marquee__inner', row);
    row.appendChild(inner.cloneNode(true));
    var iw = inner.offsetWidth, x = 0, skew = 0, visible = false, dir = 1;
    window.addEventListener('resize', function () { iw = inner.offsetWidth; });
    ScrollTrigger.create({ trigger: '.marquee', start: 'top bottom', end: 'bottom top', onToggle: function (s) { visible = s.isActive; } });
    gsap.ticker.add(function (t, dt) {
      if (!visible) return;
      var v = lenis.velocity || 0;
      if (v > 0.5) dir = 1; else if (v < -0.5) dir = -1;
      x -= (1.1 + Math.min(Math.abs(v) * 0.45, 40)) * dir * (dt / 16.67);
      if (x <= -iw) x += iw;
      if (x > 0) x -= iw;
      skew += (gsap.utils.clamp(-10, 10, -v * 0.35) - skew) * 0.12;
      row.style.transform = 'translate3d(' + x.toFixed(2) + 'px,0,0) skewX(' + skew.toFixed(2) + 'deg)';
    });
  }
  function buildDoors() {
    var doors = $$('.door'); if (!doors.length) return;
    // hauteur du texte caché : le titre remonte exactement de cette valeur au survol
    function measure() { doors.forEach(function (d) { var m = $('.door__more', d); d.style.setProperty('--mh', m.offsetHeight + 'px'); }); }
    measure(); window.addEventListener('resize', measure);
    gsap.set(doors, { clipPath: 'inset(100% 0% 0% 0% round 16px)' });
    ScrollTrigger.create({ trigger: '.doors__row', start: 'top 85%', once: true, onEnter: function () {
      gsap.to(doors, { clipPath: 'inset(0% 0% 0% 0% round 16px)', duration: 1.3, ease: 'expo.inOut', stagger: 0.09, clearProps: 'clipPath' });
    } });
  }

  /* ==================================================================
     EN-TÊTES DES SOUS-PAGES
     ================================================================== */
  // Tandem : le mot « TANDEM » s'ouvre sur la photo
  function buildTandemHero() {
    var sec = $('.thero'); if (!sec) return;
    if (mobile) {
      var mLines = SplitText.create($$('.thero__title .d, .thero__title .s', sec), { type: 'lines', mask: 'lines', linesClass: 'ln' }).lines;
      var mp = $('.thero__p', sec);
      gsap.set(mLines, { yPercent: 115 }); gsap.set(mp, { opacity: 0, y: 16 });
      intros.push(function () {
        return gsap.timeline()
          .from($('.thero__photo img', sec), { scale: 1.12, duration: 1.8, ease: 'expo.out' }, 0)
          .to(mLines, { yPercent: 0, duration: 1.1, ease: 'expo.out', stagger: 0.08 }, 0.15)
          .to(mp, { opacity: 1, y: 0, duration: 0.9, ease: 'expo.out' }, 0.45);
      });
      return;
    }
    var cv = $('.thero__mwrap', sec), ctx = cv.getContext('2d'), photo = $('.thero__photo img', sec);
    var shade = $('.thero__shade', sec), p = $('.thero__p', sec);
    var layer = cloudLayer($('.thero__clouds', sec), { density: 0.42, edge: 0.15, drift: 0.01, active: true }, true);
    watch(sec, layer);
    var lines = SplitText.create($$('.thero__title .d, .thero__title .s', sec), { type: 'lines', mask: 'lines', linesClass: 'ln' }).lines;
    gsap.set(lines, { yPercent: 115 }); gsap.set(p, { opacity: 0, y: 20 });
    // voile nuage percé du mot TANDEM : redessiné à chaque image, rien n'est jamais caché d'un coup
    var VEIL = '#eef4f9', INK = '#061325', g = {}, m = { zoom: 0, open: 0, kick: 0 };
    function layout() {
      var W = window.innerWidth, H = window.innerHeight, dpr = Math.min(window.devicePixelRatio || 1, perf.tier > 1 ? 1.5 : 1);
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      ctx.font = '900 100px "Big Shoulders Display"';
      var tw = ctx.measureText('TANDEM').width || 300, fs = 100 * W * 0.86 / tw, k = fs / 100, left = W / 2 - tw * k / 2;
      var base = H * 0.57 + fs * 0.34, kfs = Math.max(40, Math.min(92, W * 0.046, H * 0.086));
      g = { W: W, H: H, dpr: dpr, fs: fs, base: base, kfs: kfs, kx: left + fs * 0.02, ky: base - fs * 0.72 - kfs * 0.8,
            ox: left + ctx.measureText('TAN').width * k + ctx.measureText('D').width * k * 0.2, oy: base - fs * 0.34 };
      draw();
    }
    function draw() {
      var d = g.dpr, W = g.W, H = g.H;
      ctx.setTransform(d, 0, 0, d, 0, 0);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, W, H);
      if (m.zoom >= 0.999) return;
      ctx.fillStyle = VEIL; ctx.fillRect(0, 0, W, H);
      var s = (1 + 59 * m.zoom) * (1 + 0.05 * (1 - m.open));
      ctx.setTransform(d * s, 0, 0, d * s, d * g.ox * (1 - s), d * g.oy * (1 - s));
      ctx.globalCompositeOperation = 'destination-out'; ctx.globalAlpha = m.open;
      ctx.font = '900 ' + g.fs.toFixed(1) + 'px "Big Shoulders Display"'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      ctx.fillText('TANDEM', W / 2, g.base);
      ctx.globalCompositeOperation = 'source-over';
      if (m.kick > 0.01) {
        ctx.globalAlpha = m.kick; ctx.fillStyle = INK; ctx.textAlign = 'left';
        ctx.font = 'italic 400 ' + g.kfs.toFixed(1) + 'px "Instrument Serif"';
        ctx.fillText('Sautez en', g.kx, g.ky + (1 - m.kick) * 30);
      }
      ctx.globalAlpha = 1;
    }
    layout();
    window.addEventListener('resize', function () { layout(); ScrollTrigger.refresh(); });
    var tl = gsap.timeline({
      scrollTrigger: { trigger: sec, start: 'top top', end: '+=180%', pin: true, scrub: 1, anticipatePin: 1,
        onUpdate: function (s) { setLocal(s.progress < 0.4 ? 'light' : null); }, onLeave: function () { setLocal(null); } }
    });
    tl.to(m, { zoom: 1, duration: 0.6, ease: 'power3.in', onUpdate: draw }, 0)
      .fromTo(photo, { scale: 1.35 }, { scale: 1, duration: 0.75, ease: 'power2.out' }, 0)
      .to(layer.st, { density: 0.32, edge: 1, duration: 0.5 }, 0.25)
      .to(shade, { opacity: 1, duration: 0.2 }, 0.55)
      .to(lines, { yPercent: 0, duration: 0.22, stagger: 0.05, ease: 'power3.out' }, 0.62)
      .to(p, { opacity: 1, y: 0, duration: 0.15 }, 0.74)
      .to({}, { duration: 0.14 }, 0.86);
    setLocal('light');
    intros.push(function () {
      return gsap.timeline()
        .to(m, { open: 1, duration: 1.4, ease: 'expo.out', onUpdate: draw }, 0)
        .to(m, { kick: 1, duration: 1.1, ease: 'expo.out', onUpdate: draw }, 0.35);
    });
  }

  // PAC : l'acronyme se déplie
  function buildAcro() {
    var sec = $('.acro'); if (!sec) return;
    var layer = cloudLayer($('.acro__clouds', sec), { density: 0.3, edge: 0.4, drift: 0.01, active: true }, true);
    watch(sec, layer);
    var inits = $$('.acro__i', sec), rests = $$('.acro__rest', sec), pre = $('.acro__pre', sec), line = $('.acro__line', sec);
    var kick = $('.acro__kicker', sec), dim = $('.acro__dim', sec), img = $('.acro__media img', sec);
    gsap.set(rests, { clipPath: 'inset(-30% 100% -30% 0%)', x: -24 });
    gsap.set([pre, line], { opacity: 0, y: 22 });
    // « Formation PAC » : d'abord centré sur une ligne, puis chaque lettre part à sa place dans l'acronyme
    function centerRow() {
      gsap.set(inits.concat(kick), { x: 0, y: 0, scale: 1 });
      var W = window.innerWidth, H = window.innerHeight, S = 1.18;
      var rk = kick.getBoundingClientRect(), r = inits.map(function (el) { return el.getBoundingClientRect(); });
      var gap = r[0].height * 0.16, lw = r.reduce(function (t, x) { return t + x.width * S; }, 0);
      var total = rk.width + gap + lw, x = (W - total) / 2, base = H * 0.5 + r[0].height * 0.36;
      var kx = x, ky = base - rk.height * 0.82;
      gsap.set(kick, { x: kx - rk.left, y: ky - rk.top });
      x += rk.width + gap;
      inits.forEach(function (el, i) {
        gsap.set(el, { x: x - r[i].left + (r[i].width * (S - 1)) / 2, y: base - r[i].height * 0.84 - r[i].top, scale: S, transformOrigin: '50% 60%' });
        x += r[i].width * S;
      });
    }
    centerRow();
    gsap.set(inits.concat(kick), { opacity: 0 });
    intros.push(function () {
      var tl = gsap.timeline();
      tl.fromTo(img, { scale: 1.04 }, { scale: 1, duration: 2.4, ease: 'power2.out' }, 0)
        .to(kick, { opacity: 1, duration: 0.8, ease: 'power2.out' }, 0.1)
        .fromTo(inits, { opacity: 0, yPercent: 40 }, { opacity: 1, yPercent: 0, duration: 0.9, ease: 'expo.out', stagger: 0.08 }, 0.15)
        // boum : l'acronyme se déplie tout seul
        .to(inits.concat(kick), { x: 0, y: 0, scale: 1, duration: 1.25, ease: 'expo.inOut', stagger: 0.05 }, 1.35)
        .to(dim, { opacity: 0, duration: 1.4, ease: 'power2.inOut' }, 1.4)
        .to(rests, { clipPath: 'inset(-30% 0% -30% 0%)', x: 0, duration: 1.1, ease: 'expo.out', stagger: 0.1 }, 2.3)
        .to(pre, { opacity: 1, y: 0, duration: 0.9, ease: 'expo.out' }, 2.45)
        .to(line, { opacity: 1, y: 0, duration: 1, ease: 'expo.out' }, 2.6);
      return tl;
    });
    window.addEventListener('resize', function () { if (gsap.getProperty(dim, 'opacity') > 0.5) centerRow(); });
    gsap.to('.acro__block', { yPercent: -16, ease: 'none', scrollTrigger: { trigger: sec, start: 'top top', end: 'bottom top', scrub: true } });
    gsap.to('.acro__media', { yPercent: 8, ease: 'none', scrollTrigger: { trigger: sec, start: 'top top', end: 'bottom top', scrub: true } });
  }


  // Traditionnelle : la sangle reliée à l'avion ouvre la voile
  // Traditionnelle : tout se joue seul, sans scroll — chute, la sangle se rompt, la voile éclate
  function buildStrap() {
    var sec = $('.shero'); if (!sec) return;
    var stage = $('.shero__stage', sec), jumper = $('.shero__jumper', sec), svgLine = $('.shero__strap', sec), line = $('line', svgLine);
    var canopy = $('.shero__canopy', sec), chute = $('.shero__chute', sec), p = $('.shero__p', sec);
    var title = $('.shero__title', sec), rings = $$('.shero__burst i', sec), snap = $$('.shero__snap line', sec);
    var layer = cloudLayer($('.shero__clouds', sec), { density: 0.38, edge: 0.1, drift: 0.006, active: true }, true);
    watch(sec, layer);
    var parts = buildCanopyInto(canopy, { body: false });
    gsap.set(jumper, { xPercent: -50, y: '-34vh' });
    gsap.set(chute, { scaleX: 0.06, scaleY: 0.2, opacity: 0, transformOrigin: '50% 100%' });
    gsap.set([p, title], { opacity: 0 });
    var st = { top: 0 };
    // la sangle est mesurée sur la position réelle du titre : elle reste accrochée et tombe avec lui
    function draw() {
      var W = stage.clientWidth, H = stage.clientHeight, sr = stage.getBoundingClientRect(), tr = title.getBoundingClientRect();
      svgLine.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
      var x = tr.left + tr.width / 2 - sr.left, y = tr.top - sr.top + 2;
      line.setAttribute('x1', x.toFixed(1)); line.setAttribute('x2', x.toFixed(1));
      line.setAttribute('y1', 0); line.setAttribute('y2', Math.max(0, y * (1 - st.top)).toFixed(1));
    }
    draw();
    window.addEventListener('resize', draw);

    var show = gsap.timeline({ paused: true, onUpdate: draw });
    // 1. la chute : le titre tombe au bout de la sangle, qui se déroule avec lui
    show.to(jumper, { y: '5vh', duration: 1.55, ease: 'power2.in', onUpdate: draw }, 0)
      .to(layer.st, { prog: 0.5, duration: 1.6, ease: 'power1.in' }, 0);
    // 2. clac : la sangle se rompt et remonte vers l'avion
    show.to(snap, { strokeDashoffset: 0, duration: 0.14, ease: 'power2.out' }, 1.55)
      .to(snap, { strokeDashoffset: -1, duration: 0.3, ease: 'power2.in' }, 1.7)
      .to(st, { top: 1, duration: 0.5, ease: 'power3.in' }, 1.56)
      .fromTo(stage, { x: 0 }, { keyframes: { x: [0, -7, 6, -4, 3, -1, 0] }, duration: 0.42, ease: 'none' }, 1.56)
      // 3. boum : la voile éclate, dépasse, puis se pose
      .set(chute, { opacity: 1 }, 1.6)
      .to(chute, { scaleX: 1.14, scaleY: 0.86, duration: 0.3, ease: 'power3.out' }, 1.6)
      .to(chute, { scaleX: 0.97, scaleY: 1.05, duration: 0.24, ease: 'sine.inOut' }, 1.9)
      .to(chute, { scaleX: 1, scaleY: 1, duration: 0.5, ease: 'sine.out' }, 2.14)
      .to(parts.strokes, { strokeDashoffset: 0, duration: 0.5, stagger: 0.008, ease: 'power2.out' }, 1.6)
      .to(parts.fill, { opacity: 1, duration: 0.35 }, 1.7)
      .to(parts.ribs, { stroke: 'rgba(11,39,70,.35)', duration: 0.4 }, 1.9)
      .fromTo(rings, { scale: 0.25, opacity: 0.85 }, { scale: function (i) { return 1.5 + i * 0.45; }, opacity: 0, duration: 1.3, ease: 'expo.out', stagger: 0.09 }, 1.62)
      // le parachutiste est freiné d'un coup, puis se balance
      .to(jumper, { y: 0, duration: 1.1, ease: 'expo.out' }, 1.62)
      .to(layer.st, { prog: 0.62, duration: 1.4, ease: 'power2.out' }, 1.6)
      .fromTo(p, { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 1, ease: 'expo.out' }, 2.2)
      .call(function () {
        gsap.to(jumper, { rotation: 1.4, duration: 2.8, ease: 'sine.inOut', yoyo: true, repeat: -1, transformOrigin: '50% -55%' });
        gsap.to(jumper, { y: 8, duration: 3.4, ease: 'sine.inOut', yoyo: true, repeat: -1 });
      }, null, 2.7);

    intros.push(function () {
      return gsap.timeline()
        .to(title, { opacity: 1, duration: 0.6, ease: 'power2.out' }, 0)
        .fromTo(line, { opacity: 0 }, { opacity: 1, duration: 0.4 }, 0)
        .call(function () { show.play(); }, null, 0.05);
    });
    // en quittant l'écran, le titre s'éloigne légèrement (parallaxe douce)
    gsap.to('.shero__stage > .shero__jumper, .shero__p', { yPercent: -10, ease: 'none', scrollTrigger: { trigger: sec, start: 'top top', end: 'bottom top', scrub: true } });
  }


  // Pro-flyers : tableau d'affichage à palettes
  // Pro-flyers : on arrive directement sur la photo
  function buildBoard() {
    var sec = $('.pro'); if (!sec) return;
    var img = $('.pro__photo img', sec), side = $('.pro__side', sec);
    var lines = SplitText.create($$('.pro .h1 .d, .pro .h1 .s', sec), { type: 'lines', mask: 'lines', linesClass: 'ln' }).lines;
    gsap.set(lines, { yPercent: 115 }); gsap.set(side, { opacity: 0, y: 20 });
    intros.push(function () {
      return gsap.timeline()
        .fromTo(img, { scale: 1.06 }, { scale: 1, duration: 1.8, ease: 'power2.out' }, 0)
        .to(lines, { yPercent: 0, duration: 1.1, ease: 'expo.out', stagger: 0.1 }, 0.1)
        .to(side, { opacity: 1, y: 0, duration: 1, ease: 'expo.out' }, 0.4);
    });
    gsap.to(img, { yPercent: 10, ease: 'none', scrollTrigger: { trigger: sec, start: 'top top', end: 'bottom top', scrub: true } });
  }



  /* ==================================================================
     SECTIONS COMMUNES
     ================================================================== */
  function buildSteps() {
    var steps = $('.steps'); if (!steps || mobile) return;
    var track = $('.steps__track'), bar = $('.steps__progress span');
    function dist() { return Math.max(0, track.scrollWidth - window.innerWidth); }
    var hz = gsap.to(track, {
      x: function () { return -dist(); }, ease: 'none',
      scrollTrigger: { trigger: steps, start: 'top top', end: function () { return '+=' + dist(); }, pin: true, scrub: 1, invalidateOnRefresh: true, anticipatePin: 1,
        onUpdate: function (self) { bar.style.transform = 'scaleX(' + self.progress.toFixed(4) + ')'; } }
    });
    $$('.step__media img').forEach(function (img) {
      gsap.fromTo(img, { xPercent: -7 }, { xPercent: 7, ease: 'none', scrollTrigger: { trigger: img.parentElement, containerAnimation: hz, start: 'left right', end: 'right left', scrub: true } });
    });
    $$('.step').forEach(function (st) {
      gsap.from(st.querySelector('.step__num'), { yPercent: 35, opacity: 0, ease: 'power2.out', scrollTrigger: { trigger: st, containerAnimation: hz, start: 'left 90%', end: 'left 45%', scrub: true } });
      gsap.from(st.querySelector('.step__body'), { y: 50, opacity: 0, ease: 'power2.out', scrollTrigger: { trigger: st, containerAnimation: hz, start: 'left 80%', end: 'left 40%', scrub: true } });
    });
  }

  function buildZones() {
    var canvas = $('#topo'); if (!canvas || mobile) return;
    var map = $('.map'), zones = $('#zones');
    var topo = null, flat = 'radial-gradient(60% 60% at 70% 50%, #17406f, #0b2746)';
    function make() {
      if (topo) return;
      if (perf.tier === 0) { topo = { ok: false }; canvas.style.background = flat; return; }
      topo = new PCA_GL.Quad(canvas, PCA_GL.TOPO, { derivatives: true, maxDpr: perf.tier > 1 ? 1.5 : 1, alpha: false });
      if (!topo.ok) canvas.style.background = flat;
      measure();
    }
    glQueue.push(make);
    onTier(function (t) { if (t === 0 && topo && topo.ok) { topo.ok = false; canvas.style.background = flat; } });
    var active = false, pinned = false, lens = { x: 0, y: 0, tx: 0, ty: 0, a: 0, ta: 0 };
    function measure() {
      if (!topo || !topo.ok) return;
      topo.resize();
      var r = canvas.getBoundingClientRect(), rr = $('#ridge').getBoundingClientRect();
      topo.f2('uRidge', (rr.left + rr.width / 2 - r.left) * topo.dpr, (r.height - (rr.top + rr.height / 2 - r.top)) * topo.dpr);
    }
    function aim(x, y) { var r = canvas.getBoundingClientRect(); lens.tx = x - r.left; lens.ty = y - r.top; lens.ta = 1; }
    ScrollTrigger.create({ trigger: zones, start: 'top bottom', end: 'bottom top', onToggle: function (s) { active = s.isActive; if (active) measure(); } });
    window.addEventListener('resize', measure);
    zones.addEventListener('mousemove', function (e) { if (!pinned) aim(e.clientX, e.clientY); });
    zones.addEventListener('mouseleave', function () { lens.ta = 0; });
    $$('.zone').forEach(function (z) {
      var pin = $('.map__pin[data-pin="' + z.dataset.zone + '"]');
      z.addEventListener('mouseenter', function () { pinned = true; pin.classList.add('is-hot'); var r = pin.getBoundingClientRect(); aim(r.left, r.top); });
      z.addEventListener('mouseleave', function () { pinned = false; pin.classList.remove('is-hot'); });
    });
    gsap.fromTo(map, { y: '-4vh' }, { y: '4vh', ease: 'none', scrollTrigger: { trigger: zones, start: 'top bottom', end: 'bottom top', scrub: true } });
    gsap.ticker.add(function (time) {
      if (!active) return;
      if (!topo) make();
      if (!topo.ok) return;
      lens.x += (lens.tx - lens.x) * 0.08; lens.y += (lens.ty - lens.y) * 0.08; lens.a += (lens.ta - lens.a) * 0.05;
      topo.f1('uTime', time).f1('uLens', lens.a).f2('uMouse', lens.x * topo.dpr, (canvas.clientHeight - lens.y) * topo.dpr);
      topo.draw();
    });
  }

  function buildJumps() {
    var list = $('[data-jumps]'); if (!list) return;
    var items = $$('.pj', list);
    gsap.set(items, { opacity: 0, y: 24 });
    items.forEach(function (it) {
      var l = $('.pj__mon--l', it), r = $('.pj__mon--r', it);
      if (l) gsap.set(l, { x: -26, opacity: 0 });
      if (r) gsap.set(r, { x: 26, opacity: 0 });
    });
    ScrollTrigger.create({ trigger: list, start: 'top 82%', once: true, onEnter: function () {
      items.forEach(function (it, i) {
        var at = i * 0.16, mons = $$('.pj__mon', it);
        gsap.to(it, { opacity: 1, y: 0, duration: 0.9, ease: 'expo.out', delay: at });
        if (mons.length) gsap.to(mons, { x: 0, opacity: 1, duration: 1.1, ease: 'expo.out', delay: at + 0.25 });
        var halo = $('.pj__halo', it);
        if (halo) gsap.fromTo(halo, { scale: 0.4, opacity: 0, transformOrigin: '50% 50%' }, { scale: 1, opacity: 0.45, duration: 1.4, ease: 'expo.out', delay: at + 0.3 });
      });
    } });
  }

  function buildLadder() {
    var rungs = $$('[data-ladder] .rung'); if (!rungs.length) return;
    var inner = $$('[data-ladder] .rung > *');
    gsap.set(rungs, { scaleY: 0 }); gsap.set(inner, { opacity: 0, y: 20 });
    ScrollTrigger.create({ trigger: '[data-ladder]', start: 'top 78%', once: true, onEnter: function () {
      gsap.to(rungs, { scaleY: 1, duration: 1.4, ease: 'expo.out', stagger: 0.22 });
      gsap.to(inner, { opacity: 1, y: 0, duration: 0.9, ease: 'power3.out', stagger: 0.06, delay: 0.6 });
    } });
  }
  function buildTeam() {
    var hov = $('.hover-img'); if (!hov || mobile) return;
    var img = $('img', hov);
    gsap.set(hov, { xPercent: -50, yPercent: -50, scale: 0.6, opacity: 0 });
    var xTo = gsap.quickTo(hov, 'x', { duration: 0.65, ease: 'power3' }), yTo = gsap.quickTo(hov, 'y', { duration: 0.65, ease: 'power3' });
    window.addEventListener('mousemove', function (e) { xTo(e.clientX + 170); yTo(e.clientY); }, { passive: true });
    $$('.person').forEach(function (p) { var i = new Image(); i.src = p.dataset.img; });
    $$('.person').forEach(function (p) {
      p.addEventListener('mouseenter', function (e) {
        if (img.getAttribute('src') !== p.dataset.img) img.src = p.dataset.img;
        if (gsap.getProperty(hov, 'opacity') < 0.05) gsap.set(hov, { x: e.clientX + 170, y: e.clientY });
        gsap.to(hov, { opacity: 1, scale: 1, rotate: gsap.utils.random(-5, 5), duration: 0.55, ease: 'expo.out', overwrite: 'auto' });
      });
      p.addEventListener('mouseleave', function () { gsap.to(hov, { opacity: 0, scale: 0.7, duration: 0.4, ease: 'power2.out', overwrite: 'auto' }); });
    });
  }
  function buildMachine() {
    var reg = $('.machine__reg span'); if (!reg) return;
    gsap.fromTo(reg, { xPercent: 8 }, { xPercent: -42, ease: 'none', scrollTrigger: { trigger: '.machine', start: 'top bottom', end: 'bottom top', scrub: true } });
    gsap.fromTo('.machine__pic--a img', { scale: 1.2 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: '.machine', start: 'top bottom', end: 'bottom top', scrub: true } });
  }
  function buildEvents() {
    var imgs = $$('.ev__img'), items = $$('.ev__item'); if (!items.length) return;
    if (mobile) {
      items.forEach(function (it, i) {
        var src = imgs[i] && $('img', imgs[i]); if (!src) return;
        var fig = document.createElement('figure'); fig.className = 'ev__pic';
        var im = src.cloneNode(true); im.loading = 'lazy'; fig.appendChild(im);
        it.insertBefore(fig, it.firstChild);
      });
      return;
    }
    var idx = 0, z = 5;
    items[0].classList.add('is-active'); imgs[0].style.zIndex = z;
    function setEv(i) {
      if (i === idx) return;
      var prev = idx; idx = i;
      items.forEach(function (it, j) { it.classList.toggle('is-active', j === i); });
      var fig = imgs[i]; z++; fig.style.zIndex = z;
      gsap.fromTo(fig, { clipPath: i > prev ? 'inset(100% 0% 0% 0%)' : 'inset(0% 0% 100% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.15, ease: 'expo.inOut', overwrite: true });
      gsap.fromTo(fig.querySelector('img'), { scale: 1.28 }, { scale: 1, duration: 1.6, ease: 'expo.out', overwrite: true });
    }
    items.forEach(function (it, i) { ScrollTrigger.create({ trigger: it, start: 'top 55%', end: 'bottom 55%', onToggle: function (s) { if (s.isActive) setEv(i); } }); });
  }
  function buildFaq() {
    var t;
    $$('.acc__q').forEach(function (q) {
      q.addEventListener('click', function () {
        var item = q.parentElement, open = !item.classList.contains('is-open');
        $$('.acc__item.is-open', item.parentElement).forEach(function (o) { if (o !== item) { o.classList.remove('is-open'); $('.acc__q', o).setAttribute('aria-expanded', 'false'); } });
        item.classList.toggle('is-open', open); q.setAttribute('aria-expanded', String(open));
        clearTimeout(t); t = setTimeout(function () { ScrollTrigger.refresh(); }, 700);
      });
    });
  }


  function buildPlanning() {
    var sec = $('.plan'); if (!sec || !$('.plan__track', sec)) return;
    var pill = $('.seg__pill', sec), btns = $$('.seg__b', sec), track = $('.plan__track', sec), frame = $('.plan__frame', sec);
    var slides = $$('.plan__slide', sec), IW = 1214, IH = 812, cur = -1;
    function fit() {
      if (mobile) { frame.style.height = Math.round(IH * 0.6) + 14 + 'px'; return; }
      var w = frame.clientWidth, sc = Math.min(w / IW, 1.18);
      frame.style.height = Math.round(IH * sc) + 'px';
      slides.forEach(function (sl) { var f = $('iframe', sl); f.style.transform = 'translate3d(' + ((w - IW * sc) / 2).toFixed(1) + 'px,0,0) scale(' + sc.toFixed(4) + ')'; });
    }
    function pillTo(i, d) { var b = btns[i]; gsap.to(pill, { x: b.offsetLeft - 5, width: b.offsetWidth, duration: d, ease: 'expo.out' }); }
    function set(i, instant) {
      if (i === cur) return;
      var from = cur; cur = i;
      btns.forEach(function (b, k) { b.classList.toggle('is-on', k === i); b.setAttribute('aria-selected', String(k === i)); });
      pillTo(i, instant ? 0 : 0.7);
      var f = $('iframe', slides[i]); if (!f.src) f.src = f.dataset.src;
      var full = $('.plan__full', sec); if (full) full.href = f.dataset.src.replace('&widget=true', '').replace('&chrome=false', '');
      if (instant) { gsap.set(track, { xPercent: -50 * i }); return; }
      gsap.to(track, { xPercent: -50 * i, duration: 1.05, ease: 'expo.inOut' });
      if (from > -1) {
        gsap.fromTo(slides[from], { opacity: 1, scale: 1 }, { opacity: 0.35, scale: 0.94, duration: 0.6, ease: 'power2.in', transformOrigin: '50% 50%' });
        gsap.fromTo(slides[i], { opacity: 0.35, scale: 0.94 }, { opacity: 1, scale: 1, duration: 0.8, ease: 'expo.out', delay: 0.4, transformOrigin: '50% 50%' });
      }
    }
    btns.forEach(function (b, k) { b.addEventListener('click', function () { set(k); }); });
    fit(); window.addEventListener('resize', function () { fit(); pillTo(cur, 0); ScrollTrigger.refresh(); });
    var y = String(new Date().getFullYear()), start = 0;
    btns.forEach(function (b, k) { if (b.dataset.y === y) start = k; });
    set(start, true);
    // l'autre année se charge en arrière-plan : le changement est instantané
    setTimeout(function () { slides.forEach(function (sl) { var f = $('iframe', sl); if (!f.src) f.src = f.dataset.src; }); }, 1500);
  }

  function buildLightbox() {
    var dlg = $('.lightbox'); if (!dlg || !dlg.showModal) return;
    var img = $('img', dlg);
    dlg.setAttribute('data-lenis-prevent', '');
    $$('.dcard button').forEach(function (b) { b.addEventListener('click', function () { var s = $('img', b); img.src = s.src; img.alt = s.alt; dlg.showModal(); lenis.stop(); }); });
    $('.lightbox__close', dlg).addEventListener('click', function () { dlg.close(); });
    dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
    dlg.addEventListener('close', function () { lenis.start(); });
  }
  function buildCta() {
    var sec = $('.leap'); if (!sec) return;
    var layer = cloudLayer($('.leap__clouds', sec), { density: 0.4, edge: 0.3, drift: 0.008 });
    watch(sec, layer);
    var btn = $('.leap__btn', sec), ring = $('.leap__ring', sec), tp = $('textPath', ring);
    var label = $('.leap__label', sec), nums = $$('.leap__n', sec), go = $('.leap__go', sec);
    gsap.fromTo(btn, { scale: 0.6, rotation: -30, opacity: 0 }, { scale: 1, rotation: 0, opacity: 1, duration: 1.4, ease: 'expo.out', scrollTrigger: { trigger: sec, start: 'top 70%', once: true } });

    // texte de l'anneau : répété puis espacé pour boucler exactement le cercle
    var phrase = tp.getAttribute('data-ring'), L = 2 * Math.PI * 84;
    tp.textContent = phrase;
    var one = tp.getComputedTextLength() || 1, reps = Math.max(1, Math.round(L / one));
    var txt = new Array(reps + 1).join(phrase);
    tp.textContent = txt;
    var base = tp.getComputedTextLength();
    tp.setAttribute('letter-spacing', ((L - base) / txt.length).toFixed(3));

    // rotation pilotée en JS : la vitesse glisse, jamais de saut
    var rot = { a: 0, v: 15, target: 15 }, vis = false;
    ScrollTrigger.create({ trigger: sec, start: 'top bottom', end: 'bottom top', onToggle: function (s) { vis = s.isActive; } });
    gsap.ticker.add(function (t, dt) {
      if (!vis) return;
      var k = Math.min(1, dt / 1000);
      rot.v += (rot.target - rot.v) * Math.min(1, k * 2.2);
      rot.a = (rot.a + rot.v * k) % 360;
      ring.style.transform = 'rotate(' + rot.a.toFixed(2) + 'deg)';
    });

    // décompte 3-2-1 puis « Réserver » : plus posé (≈ 1,5 s)
    gsap.set(nums, { scale: 0.5, opacity: 0 }); gsap.set(go, { opacity: 0, y: 14 });
    var tl = gsap.timeline({ paused: true });
    tl.to(label, { opacity: 0, scale: 0.7, duration: 0.3, ease: 'power2.in' }, 0);
    nums.forEach(function (n, i) {
      var at = 0.2 + i * 0.45;
      tl.to(n, { opacity: 1, scale: 1, duration: 0.22, ease: 'back.out(2)' }, at)
        .to(n, { opacity: 0, scale: 1.45, duration: 0.24, ease: 'power2.in' }, at + 0.24);
    });
    tl.to(go, { opacity: 1, y: 0, duration: 0.6, ease: 'expo.out' }, 1.55);
    btn.addEventListener('mouseenter', function () { rot.target = 60; tl.timeScale(1).play(); });
    btn.addEventListener('mouseleave', function () { rot.target = 15; tl.timeScale(2.6).reverse(); });
  }

  /* ------------------------------------------------------------------
     Pied de page révélé : le parachutiste du logo atterrit
     ------------------------------------------------------------------ */
  function buildFooter() {
    var foot = $('.foot'); if (!foot || mobile) return;
    var tl = gsap.timeline({ scrollTrigger: { trigger: 'main', start: 'bottom bottom', end: 'max', scrub: 0.8 } });
    tl.fromTo('.foot__inner', { yPercent: -22 }, { yPercent: 0, ease: 'none', duration: 1 }, 0)
      .fromTo('.foot__chute', { x: 260, y: -330, rotation: -16 }, { x: 0, y: 0, rotation: 0, ease: 'power2.out', duration: 0.95 }, 0)
      .fromTo('.foot__arcs', { opacity: 0, rotation: -10, transformOrigin: '50% 100%' }, { opacity: 1, rotation: 0, ease: 'power2.out', duration: 0.6 }, 0.1)
      .fromTo('.foot__word', { opacity: 0, y: 40 }, { opacity: 1, y: 0, ease: 'power2.out', duration: 0.5 }, 0.3)
      .fromTo('.foot__rays', { scaleY: 0, opacity: 0, transformOrigin: '50% 0%' }, { scaleY: 1, opacity: 1, ease: 'power2.out', duration: 0.45 }, 0.55)
      .fromTo('.foot__cols', { opacity: 0, y: 30 }, { opacity: 1, y: 0, ease: 'power2.out', duration: 0.4 }, 0.45);
  }

  /* ------------------------------------------------------------------
     Révélations génériques
     ------------------------------------------------------------------ */
  var introUntil = 0;
  function introDelay() { return Math.max(0, introUntil - performance.now() / 1000); }
  function buildReveals() {
    introUntil = performance.now() / 1000 + (isEntering ? 0.55 : 0.2);
    $$('[data-reveal="lines"]').forEach(function (el) {
      var s = SplitText.create(el, { type: 'lines', mask: 'lines', linesClass: 'ln' });
      gsap.set(s.lines, { yPercent: 115 });
      ScrollTrigger.create({ trigger: el, start: 'top 92%', once: true, onEnter: function () {
        gsap.to(s.lines, { yPercent: 0, duration: 1.25, ease: 'expo.out', stagger: 0.08, delay: introDelay() + (el.classList.contains('s') ? 0.12 : 0) });
      } });
    });
    $$('[data-reveal="fade"]').forEach(function (el) {
      gsap.set(el, { y: 36, opacity: 0 });
      ScrollTrigger.create({ trigger: el, start: 'top 94%', once: true, onEnter: function () { gsap.to(el, { y: 0, opacity: 1, duration: 1.2, ease: 'power3.out', delay: introDelay() + 0.15 }); } });
    });
    var cards = $$('[data-reveal="card"]');
    if (cards.length) {
      gsap.set(cards, { y: 60, opacity: 0 });
      ScrollTrigger.batch(cards, { start: 'top 94%', once: true, onEnter: function (b) { gsap.to(b, { y: 0, opacity: 1, duration: 1.2, ease: 'expo.out', stagger: 0.1, delay: introDelay() }); } });
    }
    var rows = $$('[data-reveal="row"]');
    if (rows.length) {
      gsap.set(rows, { x: 36, opacity: 0 });
      ScrollTrigger.batch(rows, { start: 'top 94%', once: true, onEnter: function (b) { gsap.to(b, { x: 0, opacity: 1, duration: 1.1, ease: 'expo.out', stagger: 0.07, delay: introDelay() }); } });
    }
    $$('.reveal-img').forEach(function (el) {
      var img = $('img', el);
      gsap.set(el, { clipPath: 'inset(100% 0% 0% 0% round 18px)' });
      ScrollTrigger.create({ trigger: el, start: 'top 88%', once: true, onEnter: function () {
        var d = introDelay();
        gsap.to(el, { clipPath: 'inset(0% 0% 0% 0% round 18px)', duration: 1.5, ease: 'expo.inOut', delay: d });
        if (img) gsap.fromTo(img, { scale: 1.35 }, { scale: 1, duration: 2, ease: 'expo.out', delay: d + 0.15 });
      } });
    });
    $$('[data-parallax]').forEach(function (el) {
      gsap.fromTo($('img', el), { yPercent: -6 }, { yPercent: 6, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true } });
    });
  }
  function buildAnchors() {
    $$('[data-scroll]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        var id = a.getAttribute('href'); var t = id && id.charAt(0) === '#' ? $(id) : null;
        if (!t) return;
        e.preventDefault(); lenis.scrollTo(t, { duration: 1.8, easing: function (x) { return 1 - Math.pow(1 - x, 4); } });
      });
    });
    $$('[data-top]').forEach(function (a) {
      a.addEventListener('click', function (e) { e.preventDefault(); lenis.scrollTo(0, { duration: 2.4, easing: function (x) { return 1 - Math.pow(1 - x, 4); } }); });
    });
  }

  /* ==================================================================
     DÉMARRAGE
     ================================================================== */
  if (isEntering) veil.classList.add('is-on');
  // retour / avance du navigateur : on revient à l'endroit exact où l'on était
  var navEntry = performance.getEntriesByType ? performance.getEntriesByType('navigation')[0] : null, restoreY = 0;
  try { if (navEntry && navEntry.type === 'back_forward') restoreY = +sessionStorage.getItem('pca-y:' + location.pathname) || 0; } catch (e) {}
  window.addEventListener('pagehide', function () { try { sessionStorage.setItem('pca-y:' + location.pathname, String(Math.round(window.scrollY))); } catch (e) {} });
  var fontsReady = document.fonts && document.fonts.load ? Promise.all([
    document.fonts.load('900 100px "Big Shoulders Display"', 'LE GRAND SAUT'),
    document.fonts.load('800 100px "Big Shoulders Display"', 'A'),
    document.fonts.load('italic 400 60px "Instrument Serif"', 'au-dessus'),
    document.fonts.load('400 60px "Instrument Serif"', 'Le'),
    document.fonts.load('400 16px "Geist"', 'a'),
    document.fonts.load('600 13px "Geist"', 'A'),
    document.fonts.load('500 14px "Geist Mono"', '4')
  ]).then(function () { return document.fonts.ready; }).catch(function () {}) : Promise.resolve();
  // on n'attend plus l'image de l'en-tête : son aperçu flou est déjà affiché
  var ready = Promise.race([fontsReady, new Promise(function (r) { setTimeout(r, isEntering ? 450 : 700); })]);

  ready.then(function () {
    buildBar();
    buildMenu();
    if ($('#saut')) buildJump();
    buildTandemHero();
    buildStrap();
    buildAcro();
    buildBoard();
    buildSteps();
    buildThemes();
    buildManifesto();
    buildCounters();
    buildMarquee();
    buildDoors();
    buildZones();
    buildJumps();
    buildLadder();
    buildTeam();
    buildMachine();
    buildEvents();
    buildFaq();
    buildPlanning();
    buildLightbox();
    buildCta();
    buildFooter();
    buildAnchors();
    buildReveals();
    ScrollTrigger.refresh();
    if (restoreY) {
      if (lenis.resize) lenis.resize();   // hauteur à jour (sections épinglées comprises) avant de revenir
      window.scrollTo(0, restoreY);
      lenis.scrollTo(restoreY, { immediate: true, force: true });
      ScrollTrigger.update();
    }
    gsap.set('.bar > *', { y: -24, opacity: 0 });
    root.classList.add('is-ready');
    // deux images d'attente : la première animation ne tombe jamais sur l'image lourde de mise en place
    return new Promise(function (r) { requestAnimationFrame(function () { requestAnimationFrame(r); }); });
  }).then(function () {
    var tl = gsap.timeline(), at = 0;
    if (isEntering) { tl.add(veilOut(), 0); at = 0.1; }
    intros.forEach(function (f) { var t = f(); if (t) tl.add(t, at); });
    tl.to('.bar > *', { y: 0, opacity: 1, duration: 0.9, ease: 'expo.out', stagger: 0.06, clearProps: 'transform,opacity' }, 0.1);
    // on peut défiler tout de suite : les intros ne bloquent jamais la page
    gsap.delayedCall(0.35, function () { lenis.start(); });
    // les effets WebGL restants se préparent ensuite, quand le navigateur est libre
    gsap.delayedCall(1.2, drainGL);
  });
})();
