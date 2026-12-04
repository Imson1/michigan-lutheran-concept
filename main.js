// Michigan Lutheran concept — motion layer.
// Kept deliberately calm: one page-load moment, scroll reveals that play once,
// and hover feedback. No scroll-jacking, no autoplay. Honors reduced motion.
(() => {
  const root = document.documentElement;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];

  /* ---------- Split helpers ---------- */
  // Wrap each word in a span, keeping inline elements (like <em>) intact.
  function splitWords(el, cls) {
    const walk = (node) => {
      [...node.childNodes].forEach((n) => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) frag.append(part);
            else {
              const s = document.createElement('span');
              s.className = cls;
              s.textContent = part;
              frag.append(s);
            }
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1) walk(n);
      });
    };
    walk(el);
    return $$('.' + cls, el);
  }

  $$('.reveal-words').forEach((el) => {
    splitWords(el, 'rw').forEach((w, i) => (w.style.transitionDelay = `${i * 18}ms`));
  });
  $$('.q-slide p').forEach((el) => {
    splitWords(el, 'qw').forEach((w, i) => (w.style.transitionDelay = `${i * 22}ms`));
  });
  const wordmark = $('.wordmark');
  [...'Michigan Lutheran'].forEach((ch, i) => {
    const s = document.createElement('span');
    s.className = 'ch';
    s.textContent = ch === ' ' ? ' ' : ch;
    s.style.transitionDelay = `${i * 28}ms`;
    s.setAttribute('aria-hidden', 'true');
    wordmark.append(s);
  });

  /* ---------- Loader → shutters → hero ----------
     The counter follows real progress (photos + web fonts), never runs ahead
     of it, takes at least MIN_MS so it doesn't flash, and gives up waiting
     after MAX_MS so a slow photo never holds the page hostage. */
  const MIN_MS = reduce ? 0 : 1400;
  const MAX_MS = 7000;
  const countEl = $('.ld-count b');
  const bar = $('.ld-bar');
  const words = $$('.ld-words span');
  const imgs = $$('img');
  const total = imgs.length + 1; // +1 for fonts
  let done = imgs.filter((i) => i.complete).length;
  const bump = () => { done++; };
  imgs.filter((i) => !i.complete).forEach((i) => {
    i.addEventListener('load', bump, { once: true });
    i.addEventListener('error', bump, { once: true });
  });
  document.fonts.ready.then(bump);

  const ready = () => {
    root.classList.remove('is-loading');
    root.classList.add('is-ready');
    setTimeout(() => root.classList.add('is-done'), reduce ? 0 : 1200);
  };
  const t0 = performance.now();
  let shown = 0;
  let wi = 0;
  const wordTimer = reduce ? 0 : setInterval(() => {
    const prev = words[wi];
    wi = (wi + 1) % words.length;
    words.forEach((w) => w.classList.remove('was-on'));
    prev.classList.replace('is-on', 'was-on');
    words[wi].classList.add('is-on');
  }, 650);
  const loadTimer = setInterval(() => {
    const elapsed = performance.now() - t0;
    const real = elapsed > MAX_MS ? 100 : (Math.min(done, total) / total) * 100;
    const pace = MIN_MS ? (elapsed / MIN_MS) * 100 : 100;
    const goal = Math.min(real, pace);
    shown = reduce ? goal : shown + (goal - shown) * 0.14;
    if (goal - shown < 0.4) shown = goal;
    countEl.textContent = String(Math.floor(shown)).padStart(3, '0');
    bar.style.setProperty('--p', (shown / 100).toFixed(3));
    if (shown >= 100) {
      clearInterval(loadTimer);
      clearInterval(wordTimer);
      root.classList.add('is-loaded');
      setTimeout(ready, reduce ? 0 : 380);
    }
  }, 16);

  /* ---------- Reveal on enter (plays once) ---------- */
  const revealTargets = $$('.reveal-words, .story-img, .plan-h, .news-head h2, .wordmark, [data-reveal]');
  if (reduce) revealTargets.forEach((el) => el.classList.add('in'));
  else {
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => {
        if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
      }),
      { threshold: 0.25 }
    );
    revealTargets.forEach((el) => io.observe(el));
  }

  /* ---------- Header: tuck away on scroll down, return on scroll up ---------- */
  const hd = $('.hd');
  const menu = $('#menu');
  const menuBtn = $('.menu-btn');
  let lastY = scrollY;

  /* ---------- Hero parallax (three cards drift at different speeds) ---------- */
  const hero = $('.hero');
  const cards = $$('.pcard');

  /* ---------- Statement: words light up as you read down ---------- */
  const statement = $('.statement');
  const sWords = $$('.big-statement .w');
  const pills = $$('.pill');
  if (!reduce) {
    sWords.forEach((w) => w.classList.add('is-dim'));
    pills.forEach((p) => p.classList.add('is-closed'));
  }

  function onScroll() {
    const y = scrollY;
    // header
    if (!menu.hidden) hd.classList.remove('is-hidden');
    else if (y > 240 && y > lastY + 4) hd.classList.add('is-hidden');
    else if (y < lastY - 4 || y < 240) hd.classList.remove('is-hidden');
    lastY = y;

    if (reduce) return;

    // parallax, only while the hero is on screen
    const hb = hero.getBoundingClientRect();
    if (hb.bottom > 0) cards.forEach((c) => (c.style.transform = `translateY(${-y * +c.dataset.speed}px)`));

    // statement progress: 0 when the block enters, 1 when its middle passes the upper third
    const sb = statement.getBoundingClientRect();
    const p = Math.min(1, Math.max(0, (innerHeight - sb.top) / (innerHeight * 0.55 + sb.height * 0.35)));
    const lit = Math.round(p * sWords.length);
    sWords.forEach((w, i) => w.classList.toggle('is-dim', i >= lit));
    pills.forEach((pl, i) => pl.classList.toggle('is-closed', p < 0.15 + i * 0.22));
  }
  let ticking = false;
  addEventListener('scroll', () => {
    if (!ticking) { ticking = true; requestAnimationFrame(() => { onScroll(); ticking = false; }); }
  }, { passive: true });
  onScroll();

  /* ---------- Menu ---------- */
  function setMenu(open) {
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    if (open) {
      menu.hidden = false;
      $$('.menu-grid a').forEach((a, i) => (a.style.transitionDelay = `${i * 35}ms`));
      requestAnimationFrame(() => menu.classList.add('is-open'));
      document.body.style.overflow = 'hidden';
      $('.menu-grid a').focus({ preventScroll: true });
    } else {
      menu.classList.remove('is-open');
      menu.hidden = true;
      document.body.style.overflow = '';
    }
  }
  menuBtn.addEventListener('click', () => setMenu(menu.hidden));
  menu.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) { setMenu(false); menuBtn.focus(); } });

  /* ---------- Count-up stats ---------- */
  const stats = $$('.stat b[data-count]');
  const countIO = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    countIO.unobserve(e.target);
    if (reduce) return;
    const el = e.target, end = +el.dataset.count, suf = el.dataset.suffix || '';
    const t0 = performance.now(), dur = 1100;
    const tick = (t) => {
      const k = Math.min(1, (t - t0) / dur);
      el.textContent = Math.round(end * (1 - Math.pow(1 - k, 3))) + suf;
      if (k < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }), { threshold: 0.5 });
  stats.forEach((s) => countIO.observe(s));

  /* ---------- Pillars: the photo card follows the row you're on ---------- */
  const pillars = $('.pillars');
  const pfloat = $('.pfloat');
  const pfImgs = $('.pf-imgs');
  const pfCap = $('.pfloat figcaption');
  let currentSrc = $('img', pfImgs).getAttribute('src');
  const placeFloat = (li, i) => {
    const top = li.offsetTop + li.offsetHeight / 2 - pfloat.offsetHeight / 2;
    const max = pillars.offsetHeight - pfloat.offsetHeight - 24;
    pfloat.style.setProperty('--fy', `${Math.max(24, Math.min(max, top))}px`);
    pfloat.style.setProperty('--fr', `${i % 2 ? 3 : -4}deg`);
  };
  const swapImg = (src, cap) => {
    if (src === currentSrc) return;
    currentSrc = src;
    pfCap.textContent = cap;
    const next = new Image();
    next.src = src; next.alt = '';
    next.classList.add('out');
    pfImgs.append(next);
    requestAnimationFrame(() => requestAnimationFrame(() => next.classList.remove('out')));
    const old = $$('img', pfImgs).slice(0, -1);
    setTimeout(() => old.forEach((o) => o.remove()), 600);
  };
  $$('.prows li').forEach((li, i) => {
    // preload so the swap never flashes
    new Image().src = li.dataset.img;
    const go = () => { placeFloat(li, i); swapImg(li.dataset.img, li.dataset.cap); };
    li.addEventListener('mouseenter', go);
    li.addEventListener('focusin', go);
  });
  // initial resting spot: beside row 03
  const restRow = $$('.prows li')[2];
  const rest = () => placeFloat(restRow, 0);
  rest();
  addEventListener('resize', rest);
  $$('.prows a').forEach((a) => a.addEventListener('click', (e) => e.preventDefault()));

  /* ---------- Quote slider (manual only) ---------- */
  const slides = $$('.q-slide');
  const count = $('.q-count b');
  let qi = 0;
  const qBody = $('.q-body');
  const showQuote = (n) => {
    slides[qi].classList.remove('is-on', 'in');
    qi = (n + slides.length) % slides.length;
    slides[qi].classList.add('is-on');
    count.textContent = String(qi + 1).padStart(2, '0');
    requestAnimationFrame(() => requestAnimationFrame(() => slides[qi].classList.add('in')));
  };
  $('.q-prev').addEventListener('click', () => showQuote(qi - 1));
  $('.q-next').addEventListener('click', () => showQuote(qi + 1));
  if (reduce) slides.forEach((s) => s.classList.add('in'));
  else {
    const qIO = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (e.isIntersecting) { slides[qi].classList.add('in'); qIO.disconnect(); }
    }), { threshold: 0.35 });
    qIO.observe(qBody);
  }

  /* ---------- Smooth scroll ----------
     Mouse wheel and trackpad scrolling glide to a stop instead of stepping.
     Only for mouse/trackpad devices: touch keeps native scrolling, and
     reduced-motion users get the browser's normal scroll. Keyboard, scrollbar
     dragging and find-in-page still work natively; we re-sync to them. */
  const smooth = !reduce && matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (smooth) {
    root.classList.add('has-smooth');
    const EASE = 0.09; // share of the remaining distance covered per 60fps frame
    let target = scrollY;
    let current = scrollY;
    let running = false;
    let last = 0;
    const maxScroll = () => document.documentElement.scrollHeight - innerHeight;
    const clamp = (v) => Math.max(0, Math.min(maxScroll(), v));

    const loop = (t) => {
      const dt = last ? Math.min(64, t - last) : 16.7;
      last = t;
      current += (target - current) * (1 - Math.pow(1 - EASE, dt / 16.7));
      if (Math.abs(target - current) < 0.5) current = target;
      scrollTo(0, current);
      if (current !== target) requestAnimationFrame(loop);
      else { running = false; last = 0; }
    };
    const start = () => {
      if (!running) { running = true; requestAnimationFrame(loop); }
    };

    addEventListener('wheel', (e) => {
      // leave pinch-zoom, sideways scrolling and the open menu to the browser
      if (e.ctrlKey || !menu.hidden || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      if (root.classList.contains('is-loading')) { e.preventDefault(); return; }
      e.preventDefault();
      if (!running) target = current = scrollY;
      const unit = e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? innerHeight : 1;
      target = clamp(target + e.deltaY * unit);
      start();
    }, { passive: false });

    // keyboard / scrollbar / browser scrolling: adopt its position
    addEventListener('scroll', () => {
      if (!running) target = current = scrollY;
    }, { passive: true });

    // in-page links glide too
    document.addEventListener('click', (e) => {
      const a = e.target.closest('a[href^="#"]');
      if (!a || e.defaultPrevented) return;
      const id = a.getAttribute('href');
      const el = id.length > 1 && document.getElementById(id.slice(1));
      if (!el) return;
      e.preventDefault();
      if (!running) current = scrollY;
      const dest = el.getBoundingClientRect().top + scrollY;
      // scrolling up brings the header back, so stop just below it
      target = clamp(dest < scrollY ? dest - hd.offsetHeight : dest);
      history.pushState(null, '', id);
      start();
      el.setAttribute('tabindex', '-1');
      el.focus({ preventScroll: true });
    });

    addEventListener('resize', () => { target = clamp(target); });
  }
})();
