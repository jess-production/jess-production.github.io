(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, light = calm || navigator.connection?.saveData;
  const pic = { go: '<svg viewBox="0 0 18 18"><path d="M4 2v14l12-7z"/></svg>', stop: '<svg viewBox="0 0 18 18"><path d="M4 2h3.5v14H4zM10.5 2H14v14h-3.5z"/></svg>' };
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
    next.textContent = 'Следующее видео →';
    next.setAttribute('aria-label', 'Следующее видео: ' + FILMS[next.dataset.id].n);
    hero?.pause(); stop(); roller(false);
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
    if (near && !halt) roller(true);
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
  $$('a[data-id]').forEach(w => {
    const id = w.dataset.id, live = w.closest('.films') ? `v/a/f-${id}${phone ? '-m' : ''}.mp4` : `v/a/c-${id}.mp4`; let wait = 0;
    w.addEventListener('click', e => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); from = w; history.scrollRestoration = 'manual'; history.pushState({ film: 1 }, '', '#' + id); sync(true); });
    if (mouse) {
      w.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') wait = setTimeout(() => start(w, live), 90); });
      w.addEventListener('pointerleave', () => { clearTimeout(wait); stop(w); });
    } else if (w.closest('.films')) {
      new IntersectionObserver(e => { if (e[0].isIntersecting && !box.open) start(w, live); else stop(w); }, { rootMargin: '-49% 0px -49% 0px' }).observe(w);
    }
  });

  // Монтажный стол: фильм идёт без звука, пока его видно, отметка едет по ленте. Нажатие на ленту перематывает
  const desk = $('.desk'), LEN = +desk.dataset.len, view = $('.view', desk), roll = $('.roll', desk), tracks = $('.tracks', desk), line = $('.head-line', desk), ruler = $('.ruler', desk);
  const dplay = $('.dplay', desk), dsound = $('.dsound', desk), knobs = [...desk.querySelectorAll('.tune li')].map(e => ({ e, a: e.dataset.in.split(','), b: (e.dataset.out || '99').split(',') }));
  const wave = { on: '<svg viewBox="0 0 24 24"><path d="M4 9.5v5h3.5L12 19V5L7.5 9.5zM15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/></svg>', off: '<svg viewBox="0 0 24 24"><path d="M4 9.5v5h3.5L12 19V5L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5"/></svg>' };
  let reel = null, halt = light, near = false, held = 0;
  const paint = () => { const p = !!reel && !reel.paused; dplay.innerHTML = p ? pic.stop : pic.go; dplay.setAttribute('aria-label', p ? 'Остановить монтаж' : 'Смотреть монтаж'); const s = !!reel && !reel.muted; dsound.innerHTML = s ? wave.on : wave.off; dsound.setAttribute('aria-label', s ? 'Выключить звук' : 'Включить звук'); };
  const place = t => {
    const w = tracks.clientWidth, x = t / LEN * w;
    line.style.transform = `translateX(${x}px)`; ruler.value = t; ruler.setAttribute('aria-valuetext', `${Math.floor(t)} секунд`);
    $('.clock', desk).textContent = `0:${String(Math.floor(t)).padStart(2, '0')} / 0:34`;
    knobs.forEach(({ e, a, b }) => e.classList.toggle('on', a.some((v, i) => t >= +v && t < +b[i])));
    if (w > roll.clientWidth && performance.now() - held > 2500) roll.scrollLeft = x - roll.clientWidth / 2;
  };
  const make = () => {
    if (reel) return reel;
    reel = document.createElement('video');
    reel.muted = reel.loop = reel.playsInline = true; reel.tabIndex = -1; reel.setAttribute('aria-hidden', 'true'); reel.src = 'v/k/desk.mp4';
    ['play', 'pause', 'volumechange'].forEach(n => reel.addEventListener(n, paint)); reel.addEventListener('seeked', () => place(reel.currentTime));
    const step = () => { if (!reel.paused) place(reel.currentTime); requestAnimationFrame(step); };
    $('img', view).after(reel); requestAnimationFrame(step);
    return reel;
  };
  const roller = on => on ? make().play().catch(() => {}) : reel?.pause();
  const seek = t => { const v = make(), go = () => { v.currentTime = Math.max(0, Math.min(LEN - .1, t)); }; place(t); v.readyState ? go() : v.addEventListener('loadedmetadata', go, { once: true }); };
  dplay.onclick = () => { halt = !!reel && !reel.paused; roller(!halt); };
  dsound.onclick = () => { const v = make(); v.muted = !v.muted; if (v.paused) { halt = false; roller(true); } paint(); };
  roll.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') held = performance.now(); }); roll.addEventListener('scroll', () => { if (held) held = Math.max(held, performance.now() - 2400); }, { passive: true });
  tracks.addEventListener('click', e => { if (e.target !== ruler) seek((e.clientX - tracks.getBoundingClientRect().left) / tracks.clientWidth * LEN); });
  ruler.addEventListener('input', () => seek(+ruler.value));
  new IntersectionObserver(e => { near = e[0].isIntersecting; if (!near) roller(false); else if (!halt && !box.open) roller(true); }, { threshold: .3 }).observe($('.desktop', desk));
  addEventListener('resize', () => place(reel ? reel.currentTime : 0));
  paint(); place(0);

  // Виды анимации и съёмки: строка закреплена сверху, текущий вид подчёркнут. Пока страница едет к выбранному виду, отмечен сразу он
  let jump = 0;
  const rows = $$('.kinds').map(bar => {
    const tabs = [...bar.children], parts = tabs.map(t => $(t.getAttribute('href')));
    let here = -1, slide = 0;
    // строку двигаем сами: встроенная плавная прокрутка строки сбивала бы прокрутку страницы при быстрых нажатиях
    const glide = to => {
      cancelAnimationFrame(slide);
      const x = bar.scrollLeft, d = Math.max(0, Math.min(to, bar.scrollWidth - bar.clientWidth)) - x, t0 = performance.now();
      if (Math.abs(d) < 1) return;
      const step = t => { const p = calm ? 1 : Math.min(1, Math.max(0, (t - t0) / 280)); bar.scrollLeft = x + d * (1 - (1 - p) ** 3); if (p < 1) slide = requestAnimationFrame(step); };
      slide = requestAnimationFrame(step);
    };
    bar.addEventListener('pointerdown', () => cancelAnimationFrame(slide));
    const mark = i => {
      if (i === here) return;
      here = i;
      tabs.forEach((t, k) => k === i ? t.setAttribute('aria-current', 'true') : t.removeAttribute('aria-current'));
      glide(tabs[i].offsetLeft - (bar.clientWidth - tabs[i].offsetWidth) / 2);
    };
    // к виду едем сами: переход по якорю браузер пропускает, если страница ещё едет к предыдущему
    tabs.forEach((t, i) => t.addEventListener('click', e => {
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      land(600); document.body.classList.add('off'); mark(i);
      history.replaceState(history.state, '', t.getAttribute('href'));
      scrollTo({ top: parts[i].getBoundingClientRect().top + scrollY - parseFloat(getComputedStyle(parts[i]).scrollMarginTop) });
      if (keys) { parts[i].tabIndex = -1; parts[i].focus({ preventScroll: true }); }
    }));
    return () => { const line = bar.getBoundingClientRect().bottom + 120; mark(Math.max(0, parts.findLastIndex(p => p.getBoundingClientRect().top < line))); };
  });
  const spot = () => rows.forEach(f => f());
  function land(ms) { clearTimeout(jump); jump = setTimeout(() => { jump = 0; spot(); }, ms); }
  spot();

  // Шапка уходит при прокрутке вниз и возвращается при прокрутке вверх
  let y0 = 0;
  addEventListener('scroll', () => {
    const y = scrollY, c = document.body.classList;
    c.toggle('past', y > innerHeight - 80);
    if (jump) { land(160); y0 = y; return; }
    if (Math.abs(y - y0) > 6) { c.toggle('off', y > y0 && y > innerHeight * .6); y0 = y; }
    spot();
  }, { passive: true });
  if (FILMS[location.hash.slice(1)]) sync(false);
})();
