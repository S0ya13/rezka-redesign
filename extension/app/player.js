// Runs in the page's own JS world (loader.js adds it as a <script>) so it can drive Rezka's Playerjs via CDNPlayer.api.
// Design: canvas «Раунд 4» M-Player. Playerjs keeps the video, subtitles and its resize logic; the controls are ours.
(() => {
  const holder = document.getElementById('cdnplayer-container');
  if (!holder || holder.dataset.rzBar) return;
  holder.dataset.rzBar = '1';

  const api = (...a) => { try { return window.CDNPlayer && window.CDNPlayer.api(...a); } catch { return undefined; } };
  const $ = (s, r = document) => r.querySelector(s);
  let pipVideo = null; // the <video> while it sits in the picture-in-picture window
  const video = () => pipVideo || $('#cdnplayer video');
  const clean = (s) => String(s ?? '').replace(/<[^>]*>/g, '').trim();
  const fmt = (s) => {
    s = Math.max(0, Math.floor(+s || 0));
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
    return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0');
  };
  const svg = (d, fill, size = 22) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" ${fill ? 'fill="currentColor"' : 'fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"'} aria-hidden="true">${d}</svg>`;
  const I = {
    play: svg('<path d="M7 4.5v15l12.5-7.5z"/>', 1),
    pause: svg('<rect x="6" y="4.5" width="4" height="15" rx="1"/><rect x="14" y="4.5" width="4" height="15" rx="1"/>', 1),
    back: svg('<path d="M4 12a8 8 0 1 0 2.3-5.6M4 4v4h4"/><text x="12" y="15.2" text-anchor="middle" font-size="7.5" font-weight="700" fill="currentColor" stroke="none" font-family="sans-serif">10</text>'),
    fwd: svg('<path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v4h-4"/><text x="12" y="15.2" text-anchor="middle" font-size="7.5" font-weight="700" fill="currentColor" stroke="none" font-family="sans-serif">10</text>'),
    next: svg('<path d="M5 5v14l10-7z"/><rect x="16" y="5" width="3" height="14" rx="1"/>', 1),
    vol: svg('<path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z"/><path d="M15.5 9a4.5 4.5 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>'),
    mute: svg('<path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z"/><path d="m16 9.5 5 5M21 9.5l-5 5"/>'),
    cc: svg('<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="M7 13.5h4M13 13.5h4M7 10h10"/>'),
    gear: svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
    theater: svg('<rect x="2.5" y="6" width="19" height="12" rx="2"/>'),
    pip: svg('<rect x="2.5" y="5" width="19" height="14" rx="2"/><rect x="12" y="11" width="7" height="5.5" rx="1" fill="currentColor" stroke="none"/>'),
    full: svg('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
    fast: svg('<path d="M3.5 6v12l8.5-6zM12.5 6v12l8.5-6z"/>', 1),
    warn: svg('<path d="M12 3.5 2.5 20h19z"/><path d="M12 10v4.5M12 17.2v.3"/>', 0, 40),
    retry: svg('<path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v4h-4"/>', 0, 20),
  };

  // ---------- hide Playerjs's own UI, keep video + subtitles ----------
  const isSubs = (el) => { const st = el.getAttribute('style') || ''; return /padding-left:\s*10%/.test(st) && /text-align:\s*center/.test(st); };
  const hideNative = () => {
    const o = document.getElementById('oframecdnplayer');
    if (!o) return;
    for (const el of o.children) {
      const keep = el.tagName !== 'PJSDIV' || !!el.querySelector('video') || isSubs(el);
      el.toggleAttribute('data-rz-hidden', !keep);
      el.toggleAttribute('data-rz-subs', el.tagName === 'PJSDIV' && isSubs(el));
    }
  };
  let frameObs;
  const watchFrame = () => {
    const o = document.getElementById('oframecdnplayer');
    if (!o || o === watchFrame.o) return;
    watchFrame.o = o;
    frameObs?.disconnect();
    frameObs = new MutationObserver(hideNative);
    frameObs.observe(o, { childList: true });
    hideNative();
  };
  new MutationObserver(watchFrame).observe(holder, { childList: true, subtree: true });
  watchFrame();

  // ---------- our UI ----------
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const btn = (cls, label, icon, on) => {
    const b = el('button', 'rz-pb ' + cls, icon); b.type = 'button'; b.setAttribute('aria-label', label); b.title = label;
    // a mouse click (detail > 0) lets go of focus, so Space keeps meaning play/pause; Tab users keep it
    b.addEventListener('click', (e) => { e.stopPropagation(); on(e); if (e.detail) b.blur(); }); return b;
  };

  const ui = el('div', 'rz-pui');
  const plate = el('div', 'rz-pplate');
  const big = btn('rz-pbig', 'Смотреть', svg('<path d="M7 4.5v15l12.5-7.5z"/>', 1, 40), () => toggle());
  const spin = el('div', 'rz-pspin'); spin.setAttribute('role', 'status'); spin.setAttribute('aria-label', 'Загрузка видео'); spin.hidden = true;
  const ctl = el('div', 'rz-pctl');
  const seek = el('div', 'rz-pseek');
  const line = el('div', 'rz-pline', '<span class="rz-pbuf"></span><span class="rz-pdone"></span><span class="rz-pknob"></span><span class="rz-phov"></span><span class="rz-ptip"><i class="rz-pthumb" hidden></i><b></b></span>');
  line.setAttribute('role', 'slider'); line.setAttribute('aria-label', 'Перемотка'); line.setAttribute('aria-valuemin', '0'); line.tabIndex = 0;
  seek.append(line);
  const bar = el('div', 'rz-pbar');
  const bPlay = btn('', 'Смотреть', I.play, () => toggle());
  const bBack = btn('', 'Назад на 10 секунд', I.back, () => skip(-10));
  const bFwd = btn('', 'Вперёд на 10 секунд', I.fwd, () => skip(10));
  const bNext = btn('', 'Следующая серия', I.next, () => goNext());
  const bVol = btn('', 'Звук', I.vol, () => api(api('muted') ? 'unmute' : 'mute'));
  const vol = el('input', 'rz-pvol'); vol.type = 'range'; vol.min = 0; vol.max = 1; vol.step = 0.05; vol.setAttribute('aria-label', 'Громкость');
  vol.addEventListener('input', () => { api('unmute'); api('volume', +vol.value); });
  vol.addEventListener('click', (e) => e.stopPropagation());
  const time = el('span', 'rz-ptime');
  const grow = el('span', 'rz-pgrow');
  // YouTube-style switch: go to the next episode by itself (credits or the end); remembered in the site's localStorage
  let autoNext = true; try { autoNext = localStorage.getItem('rz-autonext') !== '0'; } catch {}
  const bAuto = btn('rz-pauto', '', '<span class="rz-psw"><i></i></span>', () => {
    autoNext = !autoNext; try { localStorage.setItem('rz-autonext', autoNext ? '1' : '0'); } catch {}
    if (!autoNext) hideNext();
    paintAuto(); flash('next', null, autoNext ? 'Автопереход вкл' : 'Автопереход выкл');
  });
  const paintAuto = () => { const t = 'Автопереход к следующей серии: ' + (autoNext ? 'вкл' : 'выкл'); bAuto.setAttribute('aria-pressed', String(autoNext)); bAuto.setAttribute('aria-label', t); bAuto.title = t; };
  paintAuto();
  const bCC = btn('rz-pcc', 'Субтитры', I.cc, () => { if (bCC.getAttribute('aria-disabled') === 'true') { flashTip(); return; } menu('cc'); });
  const ccTip = el('span', 'rz-ptipc', 'Для этой озвучки субтитров нет'); ccTip.hidden = true;
  const bGear = btn('', 'Качество, субтитры и скорость', I.gear, () => menu('all'));
  const bQual = btn('rz-pql', 'Качество', '', () => menu('q'));
  const bTheater = btn('', 'Кинотеатр (T)', I.theater, () => $('.rz-theater-btn')?.click());
  const bPip = btn('', 'Картинка в картинке', I.pip, () => pip());
  bPip.hidden = !window.documentPictureInPicture;
  const bFull = btn('', 'Полный экран (F)', I.full, () => fullscreen());
  const pop = el('div', 'rz-pm'); pop.inert = true; pop.setAttribute('role', 'dialog');
  const osd = el('div', 'rz-posd', '<span class="rz-posd-i"></span><span class="rz-posd-l"><span></span></span><b></b>'); osd.setAttribute('aria-hidden', 'true');
  const nextCard = el('div', 'rz-pnext'); nextCard.hidden = true; nextCard.setAttribute('role', 'dialog'); nextCard.setAttribute('aria-label', 'Следующая серия');
  const skipBtn = el('button', 'rz-pbtn rz-o rz-pskip'); skipBtn.type = 'button'; skipBtn.hidden = true;
  const msg = el('div', 'rz-pmsg'); msg.hidden = true; msg.setAttribute('role', 'alert');
  const fsx = el('span', 'rz-pfsx', 'Esc — выйти из полноэкранного режима'); fsx.hidden = true;
  bar.append(bPlay, bBack, bFwd, bNext, bVol, vol, time, grow, bAuto, bCC, bGear, bQual, bPip, bTheater, bFull);
  ctl.append(seek, bar);
  ui.append(el('div', 'rz-pscrim'), el('div', 'rz-pscrim rz-ptop'), plate, big, spin, osd, ccTip, pop, skipBtn, nextCard, msg, fsx, ctl);
  holder.append(ui);

  const episodes = () => [...document.querySelectorAll('.b-simple_episode__item:not(.disabled)')];
  const nextEpisode = () => { const all = episodes(), cur = $('.b-simple_episode__item.active'); const i = all.indexOf(cur); return i >= 0 ? all[i + 1] : null; };
  const toggle = () => { closeMenu(); autoplay = 0; api(api('playing') ? 'pause' : 'play'); }; // a user's own pause wins over the post-switch autoplay
  // an unknown duration (new source still loading) must not clamp the target to 0:00
  const skip = (s) => { const d = +api('duration') || 0; const to = Math.max(0, Math.min(d ? d - 1 : Infinity, (+api('time') || 0) + s)); api('seek', to); return to; };
  const fullscreen = () => (document.fullscreenElement ? document.exitFullscreen() : holder.requestFullscreen?.());

  // next episode, also across seasons (Rezka's own tabs are clicked, so its handlers do the loading)
  let autoplay = 0, loaded = false;
  // the new episode counts as started only once its own source has begun loading
  document.addEventListener('loadstart', (e) => { if (e.target === video()) loaded = true; }, true);
  // Rezka has its own switch at the very end; ours replaces it (its «finish» event is what starts it)
  if (typeof window.PlayerjsEvents === 'function') { const pe = window.PlayerjsEvents; window.PlayerjsEvents = function (ev) { if (ev !== 'finish') return pe.apply(this, arguments); }; }
  const goNext = () => {
    const nx = nextEpisode(), cur = $('.b-simple_episode__item.active');
    hideNext();
    if (!nx) return;
    if (cur && nx.dataset.season_id !== cur.dataset.season_id) $(`.b-simple_season__item[data-tab_id="${nx.dataset.season_id}"]`)?.click();
    nx.click();
    autoplay = Date.now(); loaded = false;
  };

  // ---------- menus: quality (premium options left out), subtitles, speed ----------
  const RATES = [0.5, 0.75, 1, 1.25, 1.5, 2];
  // the chosen speed carries over to the next episode and the next visit (the tick puts it back on every new video)
  let rate = 1; try { const r = +localStorage.getItem('rz-rate'); if (RATES.includes(r)) rate = r; } catch {}
  // labels with Playerjs's own track index: empty entries are left out without shifting the rest
  const subTracks = () => (api('subtitles') || []).map((s, i) => [clean(s), i]).filter(([s]) => s);
  const subs = () => subTracks().map(([s]) => s);
  const column = (title, items) => {
    const col = el('div', 'rz-pcol', `<h4>${title}</h4>`);
    for (const [label, on, act, dis] of items) {
      const b = el('button', on ? 'on' : ''); b.textContent = label; b.type = 'button'; // labels come from the player config: text, never markup
      if (on) b.setAttribute('aria-pressed', 'true');
      if (dis) { b.disabled = true; b.className = 'dis'; }
      // the subtitles menu stays open (track and look are picked together), the others close on a pick
      b.addEventListener('click', (e) => { e.stopPropagation(); act(); if (menuKind === 'cc') render(); else closeMenu(!e.detail); });
      col.append(b);
    }
    return col;
  };

  // subtitles look: size and position follow the player's height; kept in the site's localStorage
  const LOOK = {
    size: [['Мелкий', 0.034], ['Средний', 0.043], ['Крупный', 0.054], ['Очень крупный', 0.068]],
    color: [['Белый', '#FFFFFF'], ['Жёлтый', '#FFE14D']],
    bg: [['Без фона', 'none'], ['Полупрозрачный', 'semi'], ['Сплошной', 'solid']],
    pos: [['Ниже', 0.045], ['Обычно', 0], ['Выше', -0.11]],
  };
  const look = { size: 1, color: 0, bg: 1, pos: 1 };
  try { for (const [k, v] of Object.entries(JSON.parse(localStorage.getItem('rz-subs')) || {})) if (LOOK[k]?.[v]) look[k] = v; } catch {}
  const applyLook = () => {
    holder.style.setProperty('--rz-sc', LOOK.color[look.color][1]);
    holder.dataset.rzSbg = LOOK.bg[look.bg][1];
    lookKey = '';
  };
  let lookKey = '';
  const sizeLook = () => { // tick: font size and offset in px of the current player height
    const hgt = holder.clientHeight, key = hgt + '|' + look.size + '|' + look.pos;
    if (key === lookKey) return;
    lookKey = key;
    holder.style.setProperty('--rz-sfs', Math.max(16, Math.round(hgt * LOOK.size[look.size][1])) + 'px');
    holder.style.setProperty('--rz-sy', Math.round(hgt * LOOK.pos[look.pos][1]) + 'px');
  };
  const lookColumn = () => {
    const col = el('div', 'rz-pcol rz-plook', '<h4>Вид</h4>');
    for (const [key, title] of [['size', 'Размер'], ['color', 'Цвет'], ['bg', 'Фон'], ['pos', 'Положение']]) {
      const row = el('div', 'rz-plk', `<span>${title}</span>`), opts = el('div', 'rz-plk-o');
      row.setAttribute('role', 'group'); row.setAttribute('aria-label', title);
      LOOK[key].forEach(([label, val], i) => {
        const b = el('button', 'rz-ps-' + key + (i === look[key] ? ' on' : ''), key === 'size' ? 'Аа' : key === 'color' ? `<i style="background:${val}"></i>${label}` : label);
        b.type = 'button'; b.setAttribute('aria-pressed', String(i === look[key]));
        if (key === 'size') { b.setAttribute('aria-label', label); b.title = label; b.style.fontSize = 12 + i * 3 + 'px'; }
        b.addEventListener('click', (e) => {
          e.stopPropagation(); look[key] = i;
          try { localStorage.setItem('rz-subs', JSON.stringify(look)); } catch {}
          applyLook(); sizeLook();
          for (const x of opts.children) { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); }
        });
        opts.append(b);
      });
      row.append(opts); col.append(row);
    }
    return col;
  };
  applyLook();
  const cols = {
    q: () => {
      const cur = clean(api('quality'));
      return column('Качество', (api('qualities') || []).map((q, i) => [clean(q), clean(q) === cur, () => api('quality', i), false, q]).filter((x) => !/prem/i.test(x[4])));
    },
    cc: () => {
      const list = subs(), cur = clean(api('subtitle'));
      if (!list.length) return column('Субтитры', [['Нет субтитров', false, () => {}, true]]);
      return column('Субтитры', [['Выключены', !list.includes(cur), () => api('subtitle', -1)], ...subTracks().map(([s, i]) => [s, s === cur, () => api('subtitle', i)])]);
    },
    sp: () => {
      const r = video()?.playbackRate || 1;
      return column('Скорость', RATES.map((x) => [String(x).replace('.', ',') + '×', x === r, () => { rate = x; try { localStorage.setItem('rz-rate', String(x)); } catch {} if (video()) video().playbackRate = x; }]));
    },
  };
  let menuKind = null;
  // keyboard users get focus back on the menu's button; after a mouse pick focus is let go, so Space stays play/pause
  const closeMenu = (refocus = true) => {
    if (pop.contains(document.activeElement)) { if (refocus) ({ all: bGear, q: bQual, cc: bCC })[menuKind]?.focus({ preventScroll: true }); else document.activeElement.blur(); }
    pop.classList.remove('rz-open'); pop.inert = true; menuKind = null;
    for (const b of [bCC, bGear, bQual]) b.classList.remove('on');
  };
  const render = () => {
    const kind = menuKind;
    pop.replaceChildren(...(kind === 'all' ? [cols.q(), cols.cc(), cols.sp()] : kind === 'cc' && subs().length ? [cols.cc(), lookColumn()] : [cols[kind]()]));
    pop.classList.toggle('rz-one', kind === 'q' || (kind === 'cc' && !subs().length));
    pop.classList.toggle('rz-two', kind === 'cc' && subs().length > 0);
  };
  const menu = (kind) => {
    if (menuKind === kind) { closeMenu(); return; }
    closeMenu();
    menuKind = kind;
    render();
    pop.setAttribute('aria-label', { all: 'Качество, субтитры и скорость', q: 'Качество', cc: 'Субтитры' }[kind]);
    pop.classList.add('rz-open'); pop.inert = false;
    ({ all: bGear, q: bQual, cc: bCC })[kind].classList.add('on');
    pop.querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
    wake();
  };
  let tipTimer;
  const flashTip = () => { ccTip.hidden = false; clearTimeout(tipTimer); tipTimer = setTimeout(() => { ccTip.hidden = true; }, 2500); };
  bCC.addEventListener('mouseenter', () => { if (bCC.getAttribute('aria-disabled') === 'true') ccTip.hidden = false; });
  bCC.addEventListener('mouseleave', () => { ccTip.hidden = true; });

  // ---------- seek bar: drag, hover time, keyboard ----------
  const seekAt = (x) => {
    const r = line.getBoundingClientRect(), d = +api('duration') || 0;
    const f = Math.min(1, Math.max(0, (x - r.left) / r.width));
    return [f, f * d];
  };
  let dragging = false;
  line.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    if (!(+api('duration'))) return;
    line.setPointerCapture(e.pointerId);
    const move = (ev) => line.style.setProperty('--p', seekAt(ev.clientX)[0]);
    const end = (ev) => {
      for (const [t, f] of [['pointermove', move], ['pointerup', end], ['pointercancel', end]]) line.removeEventListener(t, f);
      if (ev.type === 'pointerup') api('seek', seekAt(ev.clientX)[1]); // a cancelled drag (system gesture, lost capture) seeks nowhere
      dragging = false; line.blur();
    };
    dragging = true; move(e);
    line.addEventListener('pointermove', move); line.addEventListener('pointerup', end); line.addEventListener('pointercancel', end);
  });
  const tip = line.querySelector('.rz-ptip'), thumb = tip.querySelector('.rz-pthumb'), tipTime = tip.querySelector('b');
  line.addEventListener('pointerenter', () => { for (const u of new Set(thumbs.map((c) => c.url))) new Image().src = u; });
  line.addEventListener('pointermove', (e) => {
    const [f, s] = seekAt(e.clientX), d = +api('duration');
    line.style.setProperty('--h', f);
    tip.classList.toggle('rz-has', !!d);
    tipTime.textContent = d ? fmt(s) : '';
    const c = d ? thumbs.find((x) => s >= x.s && s < x.e) : null;
    thumb.hidden = !c;
    if (c) {
      const k = 224 / c.w, [sw, sh] = sheets.get(c.url);
      Object.assign(thumb.style, { width: c.w * k + 'px', height: c.h * k + 'px', backgroundImage: `url("${c.url}")`,
        backgroundSize: `${sw * k}px ${sh * k}px`, backgroundPosition: `${-c.x * k}px ${-c.y * k}px` });
    }
    const w = line.clientWidth, half = tip.offsetWidth / 2;
    tip.style.left = Math.min(w - half, Math.max(half, f * w)) + 'px';
  });
  line.addEventListener('click', (e) => e.stopPropagation());
  line.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); skip(e.key === 'ArrowLeft' ? -10 : 10); }
    else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); api('seek', e.key === 'Home' ? 0 : Math.max(0, (+api('duration') || 0) - 1)); }
  });

  // ---------- frame previews: Rezka's WebVTT of sprite tiles (time range → image#xywh) ----------
  let thumbs = [], thumbSrc = null;
  const sheets = new Map(); // sprite url → [width, height]
  const parseTiles = (text, base) => {
    const sec = (t) => t.split(':').reduce((a, x) => a * 60 + parseFloat(x), 0);
    const out = [];
    for (const m of text.matchAll(/([\d:.]+)\s*-->\s*([\d:.]+)[^\n]*\n\s*(\S+?)#xywh=(\d+),(\d+),(\d+),(\d+)/g)) {
      const c = { s: sec(m[1]), e: sec(m[2]), url: new URL(m[3], base).href, x: +m[4], y: +m[5], w: +m[6], h: +m[7] };
      const [sw, sh] = sheets.get(c.url) || [0, 0];
      sheets.set(c.url, [Math.max(sw, c.x + c.w), Math.max(sh, c.y + c.h)]);
      out.push(c);
    }
    return out;
  };
  const loadThumbs = async (src) => {
    if (src === thumbSrc) return;
    thumbSrc = src; thumbs = [];
    if (!src) return;
    try {
      const base = new URL(src, location.href), list = parseTiles(await (await fetch(base, { credentials: 'include' })).text(), base);
      if (thumbSrc === src) thumbs = list;
    } catch { /* no previews for this stream: the tip shows the time only */ }
  };
  {
    const init = [...document.scripts].map((x) => x.textContent).find((x) => /initCDN\w+Events\(/.test(x));
    const m = init && init.match(/"thumbnails":"((?:[^"\\]|\\.)*)"/);
    try { loadThumbs(m ? JSON.parse('"' + m[1] + '"') : ''); } catch { loadThumbs(''); }
    window.jQuery?.(document).ajaxSuccess((e, xhr, o) => {
      if (!/\/ajax\/get_cdn_series\//.test(o?.url || '')) return;
      let j = xhr.responseJSON;
      if (!j) try { j = JSON.parse(xhr.responseText); } catch { return; }
      if (j?.success && 'thumbnails' in j) loadThumbs(j.thumbnails || '');
    });
  }

  // click on the picture toggles (or closes an open menu), double click goes full screen
  ui.addEventListener('click', (e) => {
    if (e.target !== ui && !e.target.classList.contains('rz-pscrim')) return;
    if (menuKind) { closeMenu(); return; }
    toggle();
  });
  // a click elsewhere on the page closes an open menu too (inside the player the click handler above does it)
  document.addEventListener('pointerdown', (e) => { if (menuKind && !holder.contains(e.target)) closeMenu(false); }, true);
  ui.addEventListener('dblclick', (e) => { if (e.target === ui || e.target.classList.contains('rz-pscrim')) fullscreen(); });

  // ---------- panel visibility; subtitles move up while the panel is shown ----------
  let idle;
  // a mouse click leaves focus on the button; only keyboard focus needs the panel to stay
  const hideLater = () => { clearTimeout(idle); idle = setTimeout(() => { if (api('playing') && !menuKind && !ui.querySelector(':focus-visible')) setAwake(false); }, 2600); };
  const setAwake = (on) => { ui.classList.toggle('rz-awake', on); };
  const wake = () => { setAwake(true); hideLater(); };
  // the left and right 15% of the picture (above the control bar) hide the panel at once instead of waking it
  holder.addEventListener('mousemove', (e) => {
    const r = holder.getBoundingClientRect(), x = (e.clientX - r.left) / r.width;
    const edge = (x < 0.15 || x > 0.85) && e.clientY < r.bottom - ctl.offsetHeight; // the hidden bar takes no events, so test by position
    if (edge && started() && !menuKind) { clearTimeout(idle); setAwake(false); } else wake();
  });
  // once the video has started, a pause alone doesn't bring the panel: only the pointer over the picture does
  const started = () => ui.classList.contains('rz-started');
  holder.addEventListener('mouseleave', () => { if (started() && !menuKind) setAwake(false); });
  ui.addEventListener('focusin', wake);

  // «Смотреть / Продолжить» on the page asks us to start playback
  document.addEventListener('rz-play', () => { if (!api('playing')) api('play'); wake(); });

  // hotkeys answer with a small plate that slides up from the bottom edge and back; the panel itself stays hidden
  let osdTimer;
  const [osdIcon, osdLine, osdText] = osd.children;
  const flash = (icon, part, text = '', ms = 900) => {
    if (osdIcon.dataset.k !== icon) { osdIcon.innerHTML = I[icon]; osdIcon.dataset.k = icon; }
    osdLine.hidden = part == null;
    if (part != null) osdLine.firstChild.style.transform = `scaleX(${Math.min(1, Math.max(0, part))})`;
    osdText.textContent = text;
    osd.classList.add('rz-show'); holder.classList.add('rz-osd-on');
    clearTimeout(osdTimer);
    if (ms) osdTimer = setTimeout(unflash, ms); // 0: stays until unflash()
  };
  const unflash = () => { clearTimeout(osdTimer); osd.classList.remove('rz-show'); holder.classList.remove('rz-osd-on'); };

  // a held Space plays at 2× until it is let go (YouTube-style); a short press still pauses, on release
  let holdTimer = null, holding = false;
  const holdStart = () => { holdTimer = null; holding = true; const v = video(); if (v) v.playbackRate = 2; flash('fast', null, '2×', 0); };
  const holdEnd = () => { holding = false; const v = video(); if (v) v.playbackRate = rate; unflash(); };
  addEventListener('blur', () => { clearTimeout(holdTimer); holdTimer = null; if (holding) holdEnd(); });
  document.addEventListener('keyup', (e) => {
    if (e.code !== 'Space') return;
    if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; e.preventDefault(); toggle(); flash('pause'); }
    else if (holding) { e.preventDefault(); holdEnd(); }
  });
  const showVolume = () => {
    const v = api('muted') ? 0 : Math.round((+api('volume') || 0) * 100);
    flash(v ? 'vol' : 'mute', v / 100, v + '%');
  };
  const nudgeVolume = (dv) => {
    const v = Math.round(Math.min(1, Math.max(0, (api('muted') ? 0 : +api('volume') || 0) + dv)) * 10) / 10;
    api('unmute'); api('volume', v); showVolume();
  };

  // ---------- hotkeys: Space, ← → ↑ ↓, F, M, S, N (not while typing; Space/arrows only when the player is on screen) ----------
  const onScreen = () => { const r = holder.getBoundingClientRect(); return r.bottom > innerHeight * 0.4 && r.top < innerHeight * 0.6; };
  document.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.target.closest?.('input, textarea, select, [contenteditable="true"], [contenteditable=""], #ps-overlay-wrap, .rz-modal')) return; // typing, Rezka's popups, our modals
    const k = e.code;
    if (e.repeat && !k.startsWith('Arrow')) { if (k === 'Space' && (holdTimer || holding)) e.preventDefault(); return; } // a held Space / F / M acts once (and doesn't scroll); held arrows keep seeking
    if (k === 'Space') {
      if (e.target.closest?.('button, a, [role="button"], [role="slider"]') || !onScreen()) return;
      e.preventDefault();
      if (api('playing')) { clearTimeout(holdTimer); holdTimer = setTimeout(holdStart, 300); return; } // tap or hold: decided on release
      toggle(); flash('play'); clearTimeout(idle); setAwake(false); // the panel shown during the pause leaves with it
    } else if (k === 'KeyS') {
      if (!segNow) return; // only while «Пропустить заставку / пересказ» is on screen
      e.preventDefault(); const done = /заставку/.test(segNow.label) ? 'Заставка пропущена' : 'Пересказ пропущен'; skipBtn.click(); flash('fwd', null, done);
    } else if (k === 'KeyN') {
      if (!nextEpisode()) return;
      e.preventDefault(); flash('next', null, 'Следующая серия'); goNext();
    } else if (k === 'ArrowLeft' || k === 'ArrowRight') {
      if (!onScreen()) return;
      e.preventDefault(); const to = skip(k === 'ArrowLeft' ? -10 : 10), d = +api('duration') || 0;
      flash(k === 'ArrowLeft' ? 'back' : 'fwd', d ? to / d : 0, fmt(to));
    } else if (k === 'ArrowUp' || k === 'ArrowDown') {
      if (!onScreen()) return;
      e.preventDefault(); nudgeVolume(k === 'ArrowUp' ? 0.1 : -0.1);
    } else if (k === 'KeyF') { e.preventDefault(); fullscreen(); }
    else if (k === 'KeyM') { e.preventDefault(); api(api('muted') ? 'unmute' : 'mute'); showVolume(); }
  });
  // Esc closes an open menu only (the page's own Esc would also leave the theater)
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && menuKind) { e.stopPropagation(); const b = ({ all: bGear, q: bQual, cc: bCC })[menuKind]; closeMenu(); b.focus({ preventScroll: true }); } }, true);
  document.addEventListener('fullscreenchange', () => {
    const on = document.fullscreenElement === holder;
    holder.classList.toggle('rz-fs', on);
    bFull.setAttribute('aria-label', on ? 'Выйти из полноэкранного режима (F)' : 'Полный экран (F)');
    fsx.hidden = !on;
    if (on) setTimeout(() => { fsx.hidden = true; }, 3000);
  });

  // ---------- end of an episode: «Следующая серия через 5 с» ----------
  let countdown, left = 0;
  const hideNext = () => { clearInterval(countdown); nextCard.hidden = true; };
  const showNext = (cancel = 'Отмена') => {
    const nx = nextEpisode();
    if (!nx || !nextCard.hidden) return;
    const name = nx.querySelector('.rz-et b')?.textContent || 'Серия ' + nx.dataset.episode_id;
    left = 5;
    nextCard.innerHTML = `<span class="rz-pcap">Следующая серия</span><div class="rz-pnx"><span class="rz-pring" style="--k:0"><b>5</b></span><span><span class="rz-pd">${nx.dataset.season_id}×${nx.dataset.episode_id} ${name.replace(/</g, '&lt;')}</span><small>начнётся через 5 с</small></span></div>`;
    const go = el('button', 'rz-pbtn rz-y', 'Смотреть'); go.type = 'button'; go.addEventListener('click', (e) => { e.stopPropagation(); goNext(); });
    const no = el('button', 'rz-pbtn rz-o', cancel); no.type = 'button'; no.addEventListener('click', (e) => { e.stopPropagation(); creditsOff = true; hideNext(); });
    const row = el('div', 'rz-pbtns'); row.append(go, no); nextCard.append(row);
    nextCard.hidden = false; setAwake(true);
    countdown = setInterval(() => {
      if (!api('playing') && !video()?.ended) return; // paused at the credits: the countdown waits too
      left -= 1;
      nextCard.querySelector('.rz-pring').style.setProperty('--k', (5 - left) / 5);
      nextCard.querySelector('.rz-pring b').textContent = String(Math.max(0, left));
      nextCard.querySelector('small').textContent = `начнётся через ${Math.max(0, left)} с`;
      if (left <= 0) goNext();
    }, 1000);
  };

  // ---------- end credits: a black picture with only light text, 3 s in a row within the last 4 minutes ----------
  const probe = Object.assign(document.createElement('canvas'), { width: 96, height: 54 }).getContext('2d', { willReadFrequently: true });
  const creditsFrame = () => {
    try {
      probe.drawImage(video(), 0, 0, 96, 54);
      const d = probe.getImageData(0, 0, 96, 54).data; let black = 0, mid = 0;
      for (let i = 0; i < d.length; i += 4) { const y = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]; if (y < 20) black++; else if (y <= 140) mid++; }
      // measured on Supernatural S9: credits are 95–100% black with under 2% mid-tones, dark scenes keep 9–25% mid-tones
      return black > 0.93 * 5184 && mid < 0.04 * 5184;
    } catch { return false; } // a cross-origin stream taints the canvas: then only the end of the video brings the card
  };
  let darkFrom = -1, creditsAt = -1, creditsOff = false;

  // ---------- skip the recap or intro: community timestamps from TheIntroDB by IMDb id, season and episode ----------
  const imdbId = (() => {
    const b64 = ($('.b-post__info_rates.imdb a')?.getAttribute('href') || '').match(/\/help\/([^/]+)/)?.[1];
    try { return b64 && decodeURIComponent(atob(b64)).match(/tt\d+/)?.[0]; } catch { return null; }
  })();
  let segKey = '', segs = [], segNow = null;
  const loadSegs = async (ep) => {
    const key = imdbId && ep ? `${imdbId}&season=${ep.dataset.season_id}&episode=${ep.dataset.episode_id}` : '';
    if (key === segKey) return;
    segKey = key; segs = [];
    if (!key) return;
    try {
      const j = await (await fetch('https://api.theintrodb.org/v4/media?imdb_id=' + key)).json();
      if (segKey !== key) return;
      segs = [['recap', 'Пропустить пересказ'], ['intro', 'Пропустить заставку']].flatMap(([k, label]) => (j[k] || [])
        .map((x) => ({ s: (x.start_ms || 0) / 1000, e: x.end_ms / 1000, label }))
        .filter((x) => x.e - x.s >= 5 && x.e - x.s <= 300)); // drops empty (0–0) and runaway submissions
    } catch { /* no data for this episode: no button */ }
  };
  skipBtn.addEventListener('click', (e) => { e.stopPropagation(); if (segNow) api('seek', segNow.e); skipBtn.hidden = true; });

  // ---------- video error: retry, change voice, report ----------
  let errTimer;
  const showError = () => {
    msg.innerHTML = `<span class="rz-pic">${I.warn}</span><h3>Не удалось загрузить видео</h3><p>Попробуйте ещё раз или выберите другую озвучку. Если не помогло — сообщите нам.</p>`;
    const row = el('div', 'rz-pbtns');
    const mk = (cls, html, act) => { const b = el('button', 'rz-pbtn ' + cls, html); b.type = 'button'; b.addEventListener('click', (e) => { e.stopPropagation(); act(); }); row.append(b); };
    mk('rz-y', I.retry + 'Повторить', () => { msg.hidden = true; ($('.b-simple_episode__item.active') || $('.b-translator__item.active'))?.click(); api('play'); });
    if ($('#translators-list')) mk('rz-o', 'Сменить озвучку', () => { msg.hidden = true; $('#rz-watch')?.scrollIntoView({ block: 'start', behavior: 'smooth' }); });
    if ($('.b-post__support_holder')) mk('rz-o', 'Сообщить', () => $('.b-post__support_holder').click());
    msg.append(row);
    msg.hidden = false;
  };
  document.addEventListener('error', (e) => {
    if (e.target?.tagName !== 'VIDEO' || !holder.contains(e.target)) return;
    clearTimeout(errTimer);
    // Playerjs swaps sources and retries on its own: only a lasting error is shown
    errTimer = setTimeout(() => { const v = video(); if (v?.error && !api('playing')) showError(); }, 4000);
  }, true);
  const onEnded = (e) => { if (autoNext && e.target === video()) showNext(); };
  document.addEventListener('ended', onEnded, true);

  // ---------- picture in picture: the video and a copy of the subtitles in an always-on-top window ----------
  // Chromium opens it by itself when the user switches to another tab (Media Session «enterpictureinpicture»)
  // and closes it on the way back. A video-only PiP would lose Playerjs's subtitles, which are page markup.
  const pip = async () => {
    const v = video();
    if (pipVideo || !v || !window.documentPictureInPicture || documentPictureInPicture.window) return;
    let w;
    try { w = await documentPictureInPicture.requestWindow({ width: 560, height: Math.round(560 * (v.videoHeight / v.videoWidth || 9 / 16)) }); }
    catch (e) { console.warn('[rezka-redesign] picture-in-picture', e); return; } // refused (no user gesture, another window open)
    if (pipVideo) { w.close(); return; } // a second call won the race
    const d = w.document, spot = document.createComment('rz-pip');
    const css = d.createElement('style');
    css.textContent = 'html,body{margin:0;height:100%;background:#000;overflow:hidden;cursor:pointer}'
      + 'video{position:fixed!important;inset:0!important;width:100%!important;height:100%!important;object-fit:contain;transform:none!important}'
      + '.s{position:fixed;left:5%;right:5%;bottom:4%;text-align:center;white-space:pre-line;font:500 max(14px,6.2vh)/1.3 system-ui,sans-serif;color:#fff;text-shadow:0 0 3px #000,0 1px 3px #000}';
    const subs = d.createElement('div'); subs.className = 's';
    // Chromium pauses a <video> that moves to another document; it goes on playing if it was
    const move = (place) => { const on = !v.paused; place(); if (on) v.play().catch(() => {}); };
    v.before(spot);
    pipVideo = v;
    move(() => d.body.append(css, v, subs));
    const copy = () => { subs.textContent = $('#oframecdnplayer > [data-rz-subs]')?.innerText.trim() || ''; };
    const subsObs = new MutationObserver(copy);
    w.addEventListener('pagehide', () => { subsObs.disconnect(); pipVideo = null; move(() => spot.replaceWith(v)); hideNative(); });
    const frame = $('#oframecdnplayer');
    if (frame) subsObs.observe(frame, { childList: true, subtree: true, characterData: true });
    copy();
    d.addEventListener('click', toggle);
    d.addEventListener('keydown', (e) => {
      if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) toggle(); } else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') skip(e.code === 'ArrowLeft' ? -10 : 10);
    });
    d.addEventListener('ended', onEnded, true);
  };
  try { navigator.mediaSession.setActionHandler('enterpictureinpicture', () => pip()); } catch { /* this browser has no automatic PiP */ }

  // ---------- state, 4 times a second ----------
  const plateText = () => {
    const ep = $('.b-simple_episode__item.active'), vo = $('.b-translator__item.active');
    const voice = vo ? (vo.getAttribute('title') || vo.textContent).trim() : '';
    const head = ep ? [`${ep.dataset.season_id} сезон`, `${ep.dataset.episode_id} серия`, voice] : [voice];
    const sub = ep ? ep.querySelector('.rz-et b')?.textContent || '' : ($('.b-post__title h1')?.textContent || '').trim();
    return [head.filter(Boolean).join(' · '), sub];
  };
  let lastPlate = '', lastEp = null, lastProbe = 0;
  // the tick runs 4×/s: markup is rewritten only when it actually changes
  const put = (node, html) => { if (node.rzHtml !== html) { node.rzHtml = html; node.innerHTML = html; } };
  const tick = () => {
    const t = +api('time') || 0, d = +api('duration') || 0, b = +api('buffered') || 0, playing = !!api('playing'), muted = !!api('muted');
    if (!dragging) line.style.setProperty('--p', d ? Math.min(1, t / d) : 0);
    line.style.setProperty('--b', d ? Math.min(1, b / d) : 0);
    line.setAttribute('aria-valuemax', String(Math.round(d)));
    line.setAttribute('aria-valuenow', String(Math.round(t)));
    line.setAttribute('aria-valuetext', d ? fmt(t) + ' из ' + fmt(d) : 'длительность неизвестна');
    put(time, d ? `${fmt(t)} <span>/ ${fmt(d)}</span>` : '— <span>/ —</span>');
    put(bPlay, playing ? I.pause : I.play);
    bPlay.setAttribute('aria-label', playing ? 'Пауза' : 'Смотреть'); bPlay.title = playing ? 'Пауза (пробел)' : 'Смотреть (пробел)';
    put(bVol, muted ? I.mute : I.vol);
    bVol.setAttribute('aria-label', muted ? 'Включить звук (M)' : 'Выключить звук (M)');
    if (document.activeElement !== vol) vol.value = muted ? 0 : (+api('volume') || 0);
    bQual.textContent = clean(api('quality')).replace(/\s.*/, '') || '—';
    const subList = subs(), hasSubs = subList.length > 0;
    bCC.setAttribute('aria-disabled', String(!hasSubs));
    bCC.classList.toggle('rz-off', !hasSubs);
    bCC.classList.toggle('rz-act', hasSubs && subList.includes(clean(api('subtitle'))));
    const eps = episodes(), active = $('.b-simple_episode__item.active'), ai = eps.indexOf(active), nx = ai >= 0 ? eps[ai + 1] || null : null;
    bNext.hidden = !nx; bAuto.hidden = !eps.length;
    // another episode (ours, Rezka's or the user's pick): the credits state and any countdown belong to the old one
    if (active !== lastEp) { if (lastEp) { hideNext(); creditsAt = darkFrom = -1; creditsOff = false; } lastEp = active; }
    bTheater.classList.toggle('on', document.documentElement.classList.contains('rz-theater'));
    ui.classList.toggle('rz-playing', playing);
    ui.classList.toggle('rz-started', playing || t > 0);
    const v0 = video(); if (v0 && !holding && v0.playbackRate !== rate) v0.playbackRate = rate; // Playerjs starts every new source at 1×
    const v = video();
    spin.hidden = !(playing && v && v.readyState < 3 && !v.paused) && !$('#cdnplayer-preloader.loading');
    if (creditsAt >= 0 && t < creditsAt - 3) { creditsAt = darkFrom = -1; creditsOff = false; } // sought back, or the next episode began
    // the frame is read back from the GPU, so once a second is enough for a 3-second rule
    if (autoNext && !autoplay && creditsAt < 0 && playing && d && t > d - 240 && nx && performance.now() - lastProbe >= 1000) { // !autoplay: right after a switch time and picture still belong to different episodes
      lastProbe = performance.now();
      if (t < darkFrom || !creditsFrame()) darkFrom = -1; else if (darkFrom < 0) darkFrom = t;
      if (darkFrom >= 0 && t - darkFrom >= 3) creditsAt = darkFrom;
    }
    if (autoNext && creditsAt >= 0 && playing && !creditsOff) showNext('Смотреть титры');
    if (playing) { msg.hidden = true; if (t < d - 2 && creditsAt < 0) hideNext(); }
    loadSegs(active);
    segNow = t > 0 ? segs.find((x) => t >= x.s - 1 && t < x.e - 1) : null;
    skipBtn.hidden = !segNow;
    if (segNow && skipBtn.textContent !== segNow.label) skipBtn.textContent = segNow.label;
    // after a switch Playerjs reports the old episode's state for a while, so the video element itself is asked
    if (autoplay && Date.now() - autoplay < 15000) { if (loaded && v && !v.paused && v.readyState > 2) autoplay = 0; else if (loaded && v?.paused) api('play'); }
    holder.classList.toggle('rz-ui-on', !(playing || t > 0) || ui.classList.contains('rz-awake'));
    const [head, sub] = plateText(), key = head + '|' + sub;
    if (key !== lastPlate) {
      lastPlate = key;
      plate.replaceChildren(...(head ? [el('span', 'rz-pd', ''), el('span', '', '')] : []));
      if (head) { plate.firstChild.textContent = head; plate.lastChild.textContent = sub; }
      plate.hidden = !head;
    }
    hideNative();
    sizeLook();
  };
  setInterval(tick, 250);
  tick(); wake();
})();
