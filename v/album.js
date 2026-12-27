(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, light = calm || navigator.connection?.saveData;
  const pic = { go: '<svg viewBox="0 0 18 18"><path d="M4 2v14l12-7z"/></svg>', stop: '<svg viewBox="0 0 18 18"><path d="M4 2h3.5v14H4zM10.5 2H14v14h-3.5z"/></svg>' };
  const plain = s => s.replace(/&nbsp;/g, '\u00a0');
  const clip = (src, box) => {
    const c = document.createElement('video');
    c.muted = c.defaultMuted = c.loop = c.playsInline = true; c.tabIndex = -1; c.setAttribute('aria-hidden', 'true'); c.src = src;
    c.addEventListener('playing', () => c.classList.add('live'), { once: true });
    box.append(c); c.play().catch(() => {});
    return c;
  };

  // Видео первого экрана: три части, каждая подсвечивает свою дверь
  let hero = null, user = false, seen = true;
  const box = $('.cinema'), hall = $('.hall'), hold = $('.hold'), doors = $$('.doors a');
  if (!light) {
    const tall = matchMedia('(max-aspect-ratio:4/5)').matches, at = DOORS[tall ? 'm' : 'w'];
    hero = document.createElement('video');
    hero.className = 'back'; hero.muted = hero.defaultMuted = hero.loop = hero.playsInline = hero.autoplay = true; hero.tabIndex = -1; hero.setAttribute('aria-hidden', 'true');
    hero.src = tall ? 'v/a/hero-m.mp4' : 'v/a/hero.mp4';
    $('.hero picture').after(hero);
    hero.addEventListener('playing', () => { hero.classList.add('live'); hold.hidden = false; }, { once: true });
    const face = () => { hold.innerHTML = hero.paused ? pic.go : pic.stop; hold.setAttribute('aria-label', hero.paused ? 'Продолжить видео' : 'Остановить видео'); };
    hero.addEventListener('play', face); hero.addEventListener('pause', face);
    hold.onclick = () => { user = !hero.paused; hero.paused ? hero.play().catch(() => {}) : hero.pause(); };
    const tick = () => {
      if (seen && !hero.paused) {
        const t = hero.currentTime;
        doors.forEach((d, i) => {
          const p = Math.max(0, Math.min(1, (t - at[i]) / (at[i + 1] - at[i])));
          d.style.setProperty('--p', p * 100 + '%');
          d.toggleAttribute('data-on', p > 0 && p < 1);
        });
      }
      requestAnimationFrame(tick);
    };
    tick();
    new IntersectionObserver(e => { seen = e[0].isIntersecting; if (!seen) hero.pause(); else if (!user && !box.open) hero.play().catch(() => {}); }).observe($('.hero'));
  }

  // Рамка фокуса нужна только тем, кто управляет с клавиатуры
  let keys = false;
  addEventListener('keydown', () => { keys = true; }, true);
  addEventListener('pointerdown', () => { keys = false; }, true);

  // Просмотр работы. У каждой свой адрес (#ache), «Назад» в браузере возвращает к списку
  let show = null, now = null, from = null;
  const next = $('.next');
  const open = (id, start) => {
    show?.close();
    const f = FILMS[id], a = document.createElement('article');
    a.className = 'film' + (f.wide ? ' w' : '');
    a.innerHTML = f.html;
    hall.replaceChildren(a);
    now = id;
    next.dataset.id = ORDER[(ORDER.indexOf(id) + 1) % ORDER.length];
    next.textContent = plain(FILMS[next.dataset.id].n) + ' →';
    next.setAttribute('aria-label', 'Следующая работа: ' + plain(FILMS[next.dataset.id].n));
    hero?.pause(); stop();
    if (!box.open) { box.tabIndex = -1; box.showModal(); if (!keys) box.focus({ preventScroll: true }); }
    box.scrollTop = 0;
    document.documentElement.style.overflow = 'hidden';
    show = new Show(a);
    if (start) show.play(0, keys);
  };
  const shut = () => {
    if (!box.open) return;
    show?.close(); show = null; now = null;
    box.close(); hall.replaceChildren();
    document.documentElement.style.overflow = '';
    from?.focus({ preventScroll: true });
    if (hero && !user && seen) hero.play().catch(() => {});
  };
  const sync = start => { const id = location.hash.slice(1); if (FILMS[id]) { if (id !== now) open(id, start); } else shut(); };
  const leave = () => { if (history.state?.film) history.back(); else { history.replaceState(null, '', location.pathname + location.search); sync(); } };
  $('.x').onclick = leave;
  box.addEventListener('cancel', e => { e.preventDefault(); leave(); });
  next.onclick = () => { history.replaceState(history.state, '', '#' + next.dataset.id); sync(true); };
  addEventListener('popstate', () => sync(false));

  // Список: под курсором (а на телефоне в центре экрана) кадр оживает и возвращает цвет
  let live = null;
  function stop(el) { if (!live || (el && live.el !== el)) return; const c = live.c; live = null; c.classList.remove('live'); setTimeout(() => c.remove(), 450); }
  const start = (el, src) => { if (light || live?.el === el) return; stop(); live = { el, c: clip(src, $('picture', el)) }; };
  const phone = matchMedia('(max-width:759px)').matches, mouse = matchMedia('(hover:hover)').matches;
  $$('.work').forEach(w => {
    const id = w.dataset.id; let wait = 0;
    w.addEventListener('click', e => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); from = w; history.scrollRestoration = 'manual'; history.pushState({ film: 1 }, '', '#' + id); sync(true); });
    if (mouse) {
      w.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') wait = setTimeout(() => start(w, `v/a/c-${id}.mp4`), 90); });
      w.addEventListener('pointerleave', () => { clearTimeout(wait); stop(w); });
    } else if (!w.closest('.half')) {
      new IntersectionObserver(e => { if (e[0].isIntersecting && !box.open) start(w, `v/a/c-${id}${phone ? '-m' : ''}.mp4`); else stop(w); }, { rootMargin: '-49% 0px -49% 0px' }).observe(w);
    }
  });

  // Шапка уходит при прокрутке вниз и возвращается при прокрутке вверх
  let y0 = 0;
  addEventListener('scroll', () => { const y = scrollY, c = document.body.classList; c.toggle('past', y > innerHeight - 80); if (Math.abs(y - y0) > 6) { c.toggle('off', y > y0 && y > innerHeight * .6); y0 = y; } }, { passive: true });
  if (FILMS[location.hash.slice(1)]) sync(false);
})();
