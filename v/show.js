// Один фильм за раз: видео создаётся по нажатию, цвет возвращается, свет в зале гаснет.
(() => {
  const root = document.documentElement, body = document.body;
  root.classList.add('js');
  const mmss = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const icon = {
    play: '<svg viewBox="0 0 24 24"><path d="M7 4.5v15L19.5 12z"/></svg>',
    pause: '<svg viewBox="0 0 24 24"><path d="M8 4.5v15M16 4.5v15"/></svg>',
    sound: '<svg viewBox="0 0 24 24"><path d="M4 9.5v5h3.5L12 19V5L7.5 9.5zM15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/></svg>',
    mute: '<svg viewBox="0 0 24 24"><path d="M4 9.5v5h3.5L12 19V5L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5"/></svg>',
    full: '<svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>'
  };
  let now = null, muted = false;

  const lights = () => body.classList.toggle('dark', !!now && now.playing && now.seen >= .5);

  class Show {
    constructor(box) {
      this.box = box;
      this.screen = box.querySelector('.screen');
      this.poster = box.querySelector('.poster');
      this.still = this.poster.querySelector('img');
      this.marks = [...box.querySelectorAll('.strip a')];
      this.seen = 0;
      this.playing = false;
      this.poster.addEventListener('click', e => { e.preventDefault(); this.play(0, true); });
      const home = this.still.getAttribute('src');
      let want = home;
      const look = src => {
        want = src;
        const i = new Image();
        i.onload = () => { if (want === src) this.still.src = src; };
        i.src = src;
      };
      this.marks.forEach(a => {
        a.addEventListener('click', e => { e.preventDefault(); this.play(+a.dataset.t); });
        a.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') look(a.dataset.big); });
        a.addEventListener('focus', () => { if (a.matches(':focus-visible')) look(a.dataset.big); });
        a.addEventListener('blur', () => look(home));
      });
      box.querySelector('.strip')?.addEventListener('pointerleave', () => look(home));
      new IntersectionObserver(es => {
        this.seen = es[es.length - 1].intersectionRatio;
        if (this.seen >= .5) this.shown = true;
        if (this.seen < .12 && this.shown && this.playing && !document.fullscreenElement) this.v.pause();
        lights();
      }, { threshold: [0, .12, .5, .8] }).observe(this.screen);
    }

    build() {
      const s = this.screen, name = s.dataset.name;
      const v = this.v = document.createElement('video');
      v.playsInline = true;
      v.preload = 'auto';
      v.muted = muted;
      v.tabIndex = -1;
      v.setAttribute('aria-label', name);
      const wide = this.poster.dataset.wide;
      const full = wide && matchMedia('(min-width:760px)').matches ? wide : this.poster.getAttribute('href');
      // Лёгкая копия: сразу на телефоне, на компьютере только если фильм запинается
      const lite = this.poster.dataset.lite;
      const small = lite && (matchMedia('(max-width:759px),(max-height:500px)').matches || navigator.connection?.saveData);
      v.src = small ? lite : full;
      if (lite && !small) {
        let wait = 0;
        const swap = () => {
          if (this.v !== v || v.readyState > 2 || v.dataset.lite) return;
          const at = v.currentTime || this.want || 0, go = !v.paused;
          v.dataset.lite = 1;
          v.src = lite;
          v.addEventListener('loadedmetadata', () => { v.currentTime = at; }, { once: true });
          if (go) v.play().catch(() => {});
        };
        const watch = ms => { clearTimeout(wait); wait = setTimeout(swap, ms); };
        v.addEventListener('waiting', () => watch(v.currentTime > .3 ? 900 : 3000));
        v.addEventListener('playing', () => clearTimeout(wait));
        watch(3000);
      }
      const b = this.bar = document.createElement('div');
      b.className = 'bar';
      b.innerHTML = `<button type="button" class="pp"></button><input type="range" min="0" max="100" step="0.1" value="0" aria-label="Перемотка" disabled><output aria-hidden="true"></output><button type="button" class="snd"></button><button type="button" class="fs" aria-label="На весь экран">${icon.full}</button>`;
      if (!document.fullscreenEnabled && !v.webkitEnterFullscreen) b.querySelector('.fs').hidden = true;
      this.range = b.querySelector('input');
      this.time = b.querySelector('output');
      s.append(v, b);
      this.box.classList.add('open');
      const me = v, mine = f => () => { if (this.v === me) f(); };
      v.addEventListener('loadedmetadata', mine(() => { this.range.max = v.duration; this.range.disabled = false; this.paint(); }));
      v.addEventListener('timeupdate', mine(() => this.paint()));
      v.addEventListener('seeked', mine(() => this.paint()));
      v.addEventListener('play', mine(() => this.state()));
      v.addEventListener('pause', mine(() => this.state()));
      v.addEventListener('ended', mine(() => this.close(true)));
      v.addEventListener('error', mine(() => this.oops()));
      v.addEventListener('click', () => {
        const hidden = s.classList.contains('idle');
        this.wake();
        if (this.touch && hidden) return;
        this.toggle();
      });
      s.onpointermove = s.onpointerdown = e => { this.touch = e.pointerType === 'touch'; if (e.type === 'pointermove') this.wake(); };
      b.addEventListener('pointerdown', () => this.wake());
      b.addEventListener('focusin', () => this.wake());
      b.querySelector('.pp').onclick = () => this.toggle();
      b.querySelector('.snd').onclick = () => { muted = v.muted = !v.muted; this.state(); };
      b.querySelector('.fs').onclick = () => {
        const ios = () => v.webkitEnterFullscreen?.();
        if (document.fullscreenElement) document.exitFullscreen();
        else if (document.fullscreenEnabled && s.requestFullscreen) s.requestFullscreen().catch(ios);
        else ios();
      };
      this.range.addEventListener('input', () => { this.seek(+this.range.value); this.wake(); });
      this.state();
      this.paint();
    }

    seek(t) {
      const v = this.v;
      this.want = t;
      if (v.readyState) v.currentTime = t;
      else v.addEventListener('loadedmetadata', () => { if (this.v === v) v.currentTime = this.want; }, { once: true });
    }

    play(t, focus) {
      if (now && now !== this) now.close();
      now = this;
      this.shown = this.seen >= .5;
      if (!this.v) this.build();
      if (t || this.v.currentTime) this.seek(t);
      this.v.play().catch(() => {});
      this.wake();
      if (focus) this.bar.querySelector('.pp').focus({ preventScroll: true });
      const r = this.screen.getBoundingClientRect();
      if (!this.box.closest('dialog') && (r.top < 56 || r.bottom > innerHeight + 8)) this.screen.scrollIntoView({ block: r.height < innerHeight - 8 ? 'center' : 'start', behavior: calm ? 'auto' : 'smooth' });
    }

    toggle() { this.v.paused ? this.v.play().catch(() => {}) : this.v.pause(); }

    state() {
      const v = this.v, pp = this.bar.querySelector('.pp'), snd = this.bar.querySelector('.snd');
      this.playing = !v.paused && !v.ended;
      pp.innerHTML = this.playing ? icon.pause : icon.play;
      pp.setAttribute('aria-label', this.playing ? 'Пауза' : 'Продолжить');
      snd.innerHTML = v.muted ? icon.mute : icon.sound;
      snd.setAttribute('aria-label', v.muted ? 'Включить звук' : 'Выключить звук');
      this.box.classList.toggle('on', this.playing);
      this.wake();
      lights();
    }

    paint() {
      const v = this.v, d = v.duration || 0, t = v.currentTime;
      this.time.textContent = d ? `${mmss(t)} / ${mmss(d)}` : 'Загрузка';
      this.range.value = t;
      this.range.style.setProperty('--p', d ? t / d * 100 + '%' : '0%');
      this.range.setAttribute('aria-valuetext', d ? `${mmss(t)} из ${mmss(d)}` : 'Загрузка');
      let cur = null;
      this.marks.forEach(a => { if (+a.dataset.t <= t + .05) cur = a; });
      this.marks.forEach(a => a === cur ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
    }

    wake() {
      clearTimeout(this.nap);
      this.screen.classList.remove('idle');
      if (this.playing) this.nap = setTimeout(() => this.screen.classList.add('idle'), 2600);
    }

    oops() {
      this.playing = false;
      this.box.classList.remove('on');
      lights();
      if (this.err) return;
      const at = this.want || 0, e = this.err = document.createElement('div');
      e.className = 'oops';
      e.setAttribute('role', 'alert');
      e.innerHTML = '<p>Видео не загрузилось.</p><button type="button">Попробовать ещё раз</button>';
      e.querySelector('button').onclick = () => { this.close(); this.play(at, true); };
      this.screen.append(e);
    }

    close(focus) {
      const v = this.v;
      if (!v) return;
      const had = this.screen.contains(document.activeElement);
      if (document.fullscreenElement === this.screen) document.exitFullscreen();
      this.v = null;
      v.pause();
      v.removeAttribute('src');
      v.load();
      v.remove();
      this.bar.remove();
      this.err?.remove();
      this.err = null;
      clearTimeout(this.nap);
      this.want = 0;
      this.playing = false;
      this.screen.classList.remove('idle');
      this.box.classList.remove('on', 'open');
      this.marks.forEach(a => a.removeAttribute('aria-current'));
      if (now === this) now = null;
      if (focus && had) this.poster.focus({ preventScroll: true });
      lights();
    }
  }

  window.Show = Show;
  document.querySelectorAll('.film,.shot').forEach(b => new Show(b));
  addEventListener('keydown', e => { if (e.key === 'Escape' && now && !document.fullscreenElement && !now.box.closest('dialog')) now.close(true); });
})();
