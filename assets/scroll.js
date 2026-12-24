/* 速喜官網：捲動效果。手寫檔，build_site.py 不會覆蓋。
   一個捲動迴圈帶動每頁的主效果；每段效果用「捲動進度的區間」寫成。 */
(() => {
  const root = document.documentElement;
  root.classList.add('sx');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const range = (v, a, b) => clamp((v - a) / (b - a));
  const ease = (t) => 1 - (1 - t) ** 3;
  const smooth = (t) => t * t * (3 - 2 * t);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const NS = 'http://www.w3.org/2000/svg';

  /* ---------- 捲動迴圈 ---------- */
  const subs = [];
  let queued = false, force = true;
  const tick = () => { queued = false; subs.forEach((f) => f(force)); force = false; };
  const kick = () => { if (!queued) { queued = true; requestAnimationFrame(tick); } };
  addEventListener('scroll', kick, { passive: true });
  const onResize = () => { force = true; kick(); };
  addEventListener('resize', onResize);
  /** 一段會停住的區塊：0＝區塊頂碰到畫面頂，1＝停住的內容要離開 */
  const drive = (section, render) => {
    let last = -1;
    subs.push((f) => {
      const r = section.getBoundingClientRect(), vh = innerHeight;
      if (!f && (r.bottom < 0 || r.top > vh)) return;
      const p = clamp(-r.top / Math.max(1, r.height - vh));
      if (!f && Math.abs(p - last) < 0.00005) return;
      last = p; render(p);
    });
    return subs[subs.length - 1];
  };
  const svg = (tag, attrs, parent) => {
    const el = document.createElementNS(NS, tag);
    Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
    if (parent) parent.appendChild(el);
    return el;
  };

  /* ---------- 首頁首屏：散落的痛點收攏成 S ----------
     0.02–0.55  痛點往中間收攏、淡出
     0.05–0.55  S 的兩半合起來
     0.50–0.72  下方說明和按鈕出現
     0.88–1.00  整段往上離開                                  */
  $$('[data-stage="hero"]').forEach((hero) => {
    const art = hero.querySelector('.gather');
    if (!art) return;
    const pains = $$('.gather-pains li', art);
    const a = art.querySelector('.half-a'), b = art.querySelector('.half-b');
    const text = hero.querySelector('.hero-text'), h1 = hero.querySelector('h1');
    const read = art.querySelector('.gather-read span');
    const spots = pains.map((_, i) => { const t = i * 2.39996, r = 0.62 + (i % 3) * 0.12; return [Math.cos(t) * r, Math.sin(t) * r * 0.9]; });
    let lastLeft = -1;
    drive(hero, (p) => {
      const w = art.clientWidth * (innerWidth < 600 ? 0.8 : 1), h = art.clientHeight;
      const g = smooth(range(p, 0.02, 0.55));
      pains.forEach((li, i) => {
        const k = clamp(g * 1.25 - i * 0.025);
        const [sx, sy] = spots[i];
        li.style.transform = `translate(-50%, -50%) translate3d(${sx * w * 0.5 * (1 - k)}px, ${sy * h * 0.5 * (1 - k)}px, 0) scale(${1 - 0.5 * k})`;
        li.style.opacity = String(1 - smooth(range(k, 0.55, 1)));
      });
      const left = Math.round(pains.length * (1 - range(g, 0.15, 0.95)));
      if (left !== lastLeft && read) { lastLeft = left; read.textContent = left; }
      const j = ease(range(p, 0.05, 0.55));
      a.setAttribute('transform', `translate(${-70 * (1 - j)} ${-60 * (1 - j)}) rotate(${-14 * (1 - j)} 128 128)`);
      b.setAttribute('transform', `translate(${70 * (1 - j)} ${60 * (1 - j)}) rotate(${14 * (1 - j)} 128 128)`);
      const s = ease(range(p, 0.5, 0.72));
      text.style.opacity = String(s);
      text.style.transform = `translate3d(0, ${(1 - s) * 24}px, 0)`;
      text.style.visibility = s > 0.01 ? 'visible' : 'hidden';
      const out = smooth(range(p, 0.88, 1));
      [h1, text, art].forEach((el) => { el.style.translate = `0 ${-out * 6}vh`; });
      hero.firstElementChild.style.opacity = String(1 - out * 0.9);
    });
  });

  /* ---------- KT 五步：路線自己畫出來 ----------
     0.06–0.86  四段路線依序畫出，小點到哪一站，那站就亮
     0.86–0.96  結論句出現                                      */
  $$('[data-stage="kt"]').forEach((sect) => {
    const ol = sect.querySelector('.kt-steps');
    if (!ol) return;
    const steps = $$('li', ol).map((li) => ({ no: li.querySelector('.no').textContent, t: li.querySelector('b').textContent, d: li.querySelector('span:last-child').textContent }));
    ol.classList.add('sr');
    const track = document.createElement('div');
    track.className = 'kt-track';
    track.setAttribute('aria-hidden', 'true');
    const pin = document.createElement('div');
    pin.className = 'kt-route';
    track.appendChild(pin);
    ol.after(track);
    const rt = document.createElement('div');
    rt.className = 'rt';
    pin.appendChild(rt);
    const LAYOUTS = [
      { cls: 'rt-h', vb: '0 0 1100 300', pts: [[110, 90], [330, 210], [550, 90], [770, 210], [990, 90]], box: [164, 68], route: (a, b) => `M${a[0]} ${a[1]} H${b[0]} V${b[1]}` },
      { cls: 'rt-v', vb: '0 0 320 560', pts: [[90, 40], [230, 150], [90, 260], [230, 370], [230, 480]], box: [150, 52], route: (a, b) => `M${a[0]} ${a[1]} V${b[1]} H${b[0]}` },
    ];
    const views = LAYOUTS.map((L) => {
      const el = svg('svg', { class: L.cls, viewBox: L.vb, preserveAspectRatio: 'xMidYMid meet' }, rt);
      const ghost = svg('g', { class: 'ghost' }, el), legsG = svg('g', { class: 'legs' }, el);
      const legs = [];
      for (let i = 0; i < L.pts.length - 1; i++) {
        const d = L.route(L.pts[i], L.pts[i + 1]);
        svg('path', { d }, ghost);
        legs.push(svg('path', { d, pathLength: 1 }, legsG));
      }
      const rider = svg('g', { class: 'rider' }, el);
      svg('circle', { r: 11 }, rider); svg('circle', { r: 5.5 }, rider);
      const sts = L.pts.map(([x, y], i) => {
        const g = svg('g', { class: 'st', transform: `translate(${x} ${y})` }, el);
        const w = L.box[0] + (i === 4 ? 20 : 0), h = L.box[1];
        svg('rect', { x: -w / 2, y: -h / 2, width: w, height: h }, g);
        svg('text', { class: 'n', x: -w / 2 + 14, y: 6 }, g).textContent = steps[i].no;
        svg('text', { x: -w / 2 + 44, y: 7 }, g).textContent = steps[i].t;
        return g;
      });
      return { el, legs, rider, sts };
    });
    const cap = document.createElement('div');
    cap.className = 'kt-cap';
    cap.innerHTML = '<div class="big"><span></span><small> / 05</small></div><div><b></b><p></p></div><div class="bars"><i></i><i></i><i></i><i></i><i></i></div>';
    pin.appendChild(cap);
    const [nEl, tEl, dEl] = [cap.querySelector('.big span'), cap.querySelector('b'), cap.querySelector('p')];
    const bars = $$('.bars i', cap);
    let cur = -1;
    drive(track, (p) => {
      const v = views.find((x) => x.el.getBoundingClientRect().width > 0) || views[0];
      const u = range(p, 0.06, 0.86) * v.legs.length;
      const active = clamp(Math.floor(u), 0, v.legs.length - 1);
      v.legs.forEach((path, i) => {
        const k = smooth(clamp(u - i));
        path.style.strokeDashoffset = String(1 - k);
        if (i === active) {
          const pt = path.getPointAtLength(path.getTotalLength() * k);
          v.rider.setAttribute('transform', `translate(${pt.x} ${pt.y})`);
        }
      });
      const step = clamp(Math.floor(u + 0.03), 0, 4);
      v.sts.forEach((st, i) => st.classList.toggle('on', i <= step));
      if (step !== cur) {
        cur = step;
        nEl.textContent = steps[step].no; tEl.textContent = steps[step].t; dEl.textContent = steps[step].d;
        bars.forEach((x, i) => x.classList.toggle('on', i <= step));
      }
    });
  });

  /* ---------- 痛點頁：一張張停住，從「現在」翻到「可以做」 ----------
     每張卡有自己的一段：前 15% 進場，20–60%「可以做」由左往右展開，最後 12% 離場 */
  /* 畫面放不下一整張卡時（寬 ≤360 且高 <700，或高 <600）不固定，維持一般往下捲的列表。
     載入時判斷一次；之後只在寬度改變（轉向、拉窄視窗）時再判斷，而且只會從固定變成列表 */
  const tight = matchMedia('(max-height: 599px), (max-width: 360px) and (max-height: 699px)');
  const pins = [];
  $$('main[data-ind] .pains').forEach((ol) => {
    const items = $$(':scope > .pain', ol);
    if (items.length < 2 || tight.matches) return;
    const PER = 85;
    const track = document.createElement('div');
    track.className = 'ptrack';
    track.style.height = `${items.length * PER + 100}svh`;
    const pin = document.createElement('div');
    pin.className = 'ppin';
    ol.before(track);
    track.appendChild(pin);
    pin.appendChild(ol);
    const meter = document.createElement('div');
    meter.className = 'pmeter';
    meter.setAttribute('aria-hidden', 'true');
    meter.innerHTML = `<span>往下捲，看下一個痛點</span><span class="bars">${items.map(() => '<i></i>').join('')}</span>`;
    pin.appendChild(meter);
    const bars = $$('.bars i', meter);
    const parts = items.map((li) => ({ li, now: li.querySelector('.now'), d: li.querySelector('.do') }));
    pins.push({ ol, track, parts, sub: drive(track, (p) => {
      const u = range(p, 0.02, 0.96) * items.length;
      const idx = clamp(Math.floor(u), 0, items.length - 1);
      parts.forEach(({ li, now, d }, i) => {
        const t = u - i;
        const on = i === idx;
        li.classList.toggle('cur', on);
        if (!on) return;
        const first = i === 0, last = i === items.length - 1;
        const enter = first ? 1 : ease(range(t, 0, 0.15));
        const exit = last ? 0 : smooth(range(t, 0.88, 1));
        li.style.opacity = String(enter * (1 - exit));
        li.style.transform = `translate3d(0, ${(1 - enter) * 40 - exit * 40}px, 0)`;
        const r = ease(range(t, first ? 0.12 : 0.2, 0.6));
        d.style.clipPath = `inset(0 0 ${(1 - r) * 100}% 0)`;
        now.style.opacity = String(1 - 0.45 * r);
      });
      bars.forEach((x, i) => x.classList.toggle('on', i <= idx));
    }) });
  });
  if (pins.length) {
    /* 底部勾選列的實際高度 → --tally-h，讓停住的卡片預留同樣的空間 */
    const tally = document.querySelector('main[data-ind] .tally');
    const ro = tally && 'ResizeObserver' in window ? new ResizeObserver(() => root.style.setProperty('--tally-h', `${tally.offsetHeight}px`)) : null;
    if (ro) ro.observe(tally);
    let lastW = innerWidth;
    const unpin = () => {
      if (innerWidth === lastW) return;
      lastW = innerWidth;
      if (!tight.matches) return;
      removeEventListener('resize', unpin);
      /* 記下正在看的卡（或畫面中間的元素），解除後捲回同一處 */
      const seen = pins.find(({ track }) => { const r = track.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; });
      const card = seen && (seen.track.querySelector('.pain.cur') || seen.parts[0].li);
      const anchor = card || document.elementFromPoint(innerWidth / 2, innerHeight / 2);
      const before = anchor && anchor.getBoundingClientRect().top;
      pins.forEach(({ ol, track, parts, sub }) => {
        subs.splice(subs.indexOf(sub), 1);
        track.before(ol);
        track.remove();
        /* 先讀一次 style 讓瀏覽器同步，再移除；不然 Chrome 會留下空的 style="" */
        parts.forEach(({ li, now, d }) => { li.classList.remove('cur'); [li, now, d].forEach((el) => { el.getAttribute('style'); el.removeAttribute('style'); }); });
      });
      if (ro) ro.disconnect();
      root.style.removeProperty('--tally-h');
      if (!root.getAttribute('style')) root.removeAttribute('style');
      if (!subs.length) { removeEventListener('scroll', kick); removeEventListener('resize', onResize); }
      if (card) card.scrollIntoView({ block: 'start', behavior: 'instant' });
      else if (anchor) scrollBy({ top: anchor.getBoundingClientRect().top - before, behavior: 'instant' });
    };
    addEventListener('resize', unpin);
  }

  /* ---------- 服務頁：三條線接進 AI，長出日報 ----------
     0.06–0.50  三條線依序接進中間，來源方塊依序亮
     0.50       AI 方塊亮
     0.55–0.75  往日報的線畫出
     0.75       日報方塊亮                                      */
  $$('[data-stage="hub"]').forEach((fig) => {
    const views = $$('svg', fig).map((el) => ({ el, legs: $$('.legs path', el), src: $$('.src', el), mid: el.querySelector('.mid'), dst: el.querySelector('.dst') }));
    const count = fig.querySelector('.hub-read b');
    drive(fig, (p) => {
      const v = views.find((x) => x.el.getBoundingClientRect().width > 0) || views[0];
      let n = 0;
      v.legs.slice(0, 3).forEach((path, i) => {
        const k = smooth(range(p, 0.06 + i * 0.13, 0.2 + i * 0.13));
        path.style.strokeDashoffset = String(1 - k);
        v.src[i].classList.toggle('on', k > 0.02);
        if (k > 0.98) n++;
      });
      v.mid.classList.toggle('on', p >= 0.5);
      v.legs[3].style.strokeDashoffset = String(1 - smooth(range(p, 0.55, 0.75)));
      v.dst.classList.toggle('on', p >= 0.75);
      count.textContent = n;
    });
  });

  /* ---------- 關於頁：時間線跟著捲動畫出來 ---------- */
  $$('[data-stage="timeline"]').forEach((ol) => {
    const items = $$('li', ol);
    subs.push(() => {
      const r = ol.getBoundingClientRect(), vh = innerHeight;
      const k = clamp((vh * 0.7 - r.top) / Math.max(1, r.height));
      ol.style.setProperty('--tl', k.toFixed(4));
      items.forEach((li) => li.classList.toggle('on', li.offsetTop + 12 <= k * r.height));
    });
  });

  /* ---------- 共用：結尾大字（量寬度後撐滿） ---------- */
  $$('.closing .plate').forEach((plate) => {
    const wm = document.createElement('p');
    wm.className = 'wm';
    wm.setAttribute('aria-hidden', 'true');
    wm.innerHTML = '<span>速喜 SUXI AI</span>';
    plate.appendChild(wm);
    const span = wm.firstChild;
    const fit = () => {
      span.style.fontSize = '100px';
      if (span.offsetWidth) span.style.fontSize = `${(100 * wm.clientWidth) / span.offsetWidth}px`;
    };
    fit();
    document.fonts?.ready.then(fit);
    new ResizeObserver(fit).observe(wm);
  });

  /* ---------- 共用：往下捲才淡入（只處理一開始在畫面外的） ---------- */
  if (!reduce && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    }), { rootMargin: '0px 0px -10% 0px' });
    const sel = '.head, .plates > li, .directory > li, .route > li, .rows > li, .systems > li, .partner, .about-prose > *, .kt-note, .kt-link, .closing .plate, .mock, .split > .body, .note, .group-label, .pain-group';
    const groups = new Map();
    $$(sel).forEach((el) => {
      if (el.closest('.ppin, .kt-route, .hub-pin')) return;
      if (el.getBoundingClientRect().top < innerHeight) return;
      const parent = el.parentElement, i = groups.get(parent) || 0;
      groups.set(parent, i + 1);
      el.style.setProperty('--i', Math.min(i, 4));
      el.classList.add('rv');
      io.observe(el);
    });
    setTimeout(() => $$('.rv:not(.in)').forEach((el) => { if (el.getBoundingClientRect().top < innerHeight) el.classList.add('in'); }), 2500);
  }

  kick();
})();
