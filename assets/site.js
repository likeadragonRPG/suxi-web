(() => {
  'use strict';
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- 點陣看板：跑馬燈輪播痛點句，最後停在主標語 ---------- */
  const board = (() => {
    const canvas = document.getElementById('board');
    if (!canvas) return { init: async () => {}, restyle() {}, mount() {} };
    const ctx = canvas.getContext('2d');
    const countEl = document.getElementById('board-count');
    const ROWS = 40, FONT = 16;
    let LINES = ['報表每天人手抄'];
    const box = document.getElementById('board-box');
    const FINAL = ['進現場，', '把問題做完。'];
    let COLS = 128, pitch = 4, colors = {}, bitmaps = [], finalMaps = [], ready = false;
    let phase = 0, x = 0, hold = 0, last = 0, raf = 0, visible = true;

    /* 把一行字畫成 16 點高的點陣 */
    function rasterize(text, accentLast) {
      const c = document.createElement('canvas');
      c.width = FONT * (text.length + 1); c.height = FONT;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.font = `700 ${FONT}px "Noto Sans TC", "PingFang TC", sans-serif`;
      g.textBaseline = 'middle'; g.fillStyle = '#000';
      g.fillText(text, 0, FONT / 2 + 1);
      const w = Math.ceil(g.measureText(text).width);
      const d = g.getImageData(0, 0, c.width, FONT).data;
      const accentFrom = accentLast ? Math.ceil(g.measureText(text.slice(0, -1)).width) : Infinity;
      const pts = [];
      for (let y = 0; y < FONT; y++) for (let xx = 0; xx < w; xx++) {
        if (d[(y * c.width + xx) * 4 + 3] > 110) pts.push([xx, y, xx >= accentFrom ? 2 : 1]);
      }
      return { w, pts };
    }

    function size() {
      const wpx = canvas.parentElement.clientWidth - parseFloat(getComputedStyle(canvas.parentElement).paddingLeft) * 2;
      if (!(wpx > 0)) return false;                       /* 看板不在畫面上（服務頁） */
      COLS = wpx < 460 ? 100 : 128;
      pitch = wpx / COLS;
      const dpr = Math.min(devicePixelRatio || 1, 2);
      canvas.width = Math.round(wpx * dpr); canvas.height = Math.round(ROWS * pitch * dpr);
      canvas.style.height = (ROWS * pitch) + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return true;
    }

    function restyle() {
      const cs = getComputedStyle(root);
      colors = { off: cs.getPropertyValue('--dot-off').trim(), 1: cs.getPropertyValue('--dot-on').trim(), 2: cs.getPropertyValue('--dot-accent').trim(), bg: cs.getPropertyValue('--board-bg').trim() };
      if (ready && size()) draw();
    }

    function frame() {
      const lit = new Uint8Array(COLS * ROWS);
      const put = (map, ox, oy) => { for (const [px, py, k] of map.pts) { const cx = px + ox, cy = py + oy; if (cx >= 0 && cx < COLS) lit[cy * COLS + cx] = k; } };
      if (phase < LINES.length) put(bitmaps[phase], Math.round(x), 12);
      else { put(finalMaps[0], Math.round((COLS - finalMaps[0].w) / 2), 3); put(finalMaps[1], Math.round((COLS - finalMaps[1].w) / 2), 21); }
      return lit;
    }

    function draw() {
      if (!(pitch > 0) || !canvas.parentElement.clientWidth) return;
      const lit = frame();
      ctx.fillStyle = colors.bg; ctx.fillRect(0, 0, COLS * pitch, ROWS * pitch);
      const r = pitch * 0.36;
      for (const k of ['off', 1, 2]) {
        ctx.fillStyle = colors[k]; ctx.beginPath();
        for (let i = 0; i < lit.length; i++) {
          const on = lit[i]; if ((k === 'off' && on) || (k !== 'off' && on !== k)) continue;
          const cx = (i % COLS + 0.5) * pitch, cy = ((i / COLS | 0) + 0.5) * pitch;
          ctx.moveTo(cx + r, cy); ctx.arc(cx, cy, r, 0, Math.PI * 2);
        }
        ctx.fill();
      }
      countEl.textContent = phase < LINES.length ? `${phase + 1}／${LINES.length}` : '速喜科技';
    }

    function step(now) {
      raf = 0;
      const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
      if (phase < LINES.length) {
        x -= dt * 34;                                     /* 每秒 34 點 */
        if (x < -bitmaps[phase].w) { phase++; x = COLS; if (phase === LINES.length) hold = 0; }
      } else {
        hold += dt;
        if (hold > 5) { phase = 0; x = COLS; }
      }
      draw();
      if (visible && !document.hidden) raf = requestAnimationFrame(step);
    }
    function play() { if (!raf && !reduce && visible && !document.hidden) { last = 0; raf = requestAnimationFrame(step); } }

    async function init() {
      const all = [...document.querySelectorAll('[data-board-slot]')].map(e => e.dataset.lines).join('') + '進現場，把問題做完。';
      try { await document.fonts.load('700 16px "Noto Sans TC"', all); } catch (e) {}
      bitmaps = LINES.map(t => rasterize(t, false));
      finalMaps = FINAL.map((t, i) => rasterize(t, i === 1));
      size(); ready = true; restyle();
      x = COLS;
      if (reduce) { phase = LINES.length; draw(); return; }
      new IntersectionObserver(es => { visible = es[0].isIntersecting; play(); }).observe(canvas);
      document.addEventListener('visibilitychange', play);
      addEventListener('resize', () => { if (size()) draw(); });
      play();
    }
    function mount(slot) {
      if (!slot) { box.hidden = true; return; }
      box.hidden = false;
      const lines = slot.dataset.lines.split('|');
      const changed = lines.join('|') !== LINES.join('|');
      if (box.parentElement !== slot) slot.appendChild(box);
      LINES = lines;
      if (ready && changed) { bitmaps = LINES.map(t => rasterize(t, false)); phase = reduce ? LINES.length : 0; x = COLS; hold = 0; }
      restyle(); if (ready) { size(); draw(); play(); }
    }
    return { init, restyle, mount };
  })();

  /* ---------- 產業頁：我也是 ---------- */
  document.querySelectorAll('main[data-ind]').forEach(m => {
    const ind = m.dataset.ind, $ = c => m.querySelector(c);
    let text = '';
    function update() {
      const picked = [...m.querySelectorAll('.me input:checked')].map(i => i.dataset.pain);
      $('.tally-text').textContent = picked.length ? `你勾了 ${picked.length} 項。` : '看到像你的，按「我也是」。';
      text = [`你好，我在官網「${ind}」頁勾了這些痛點：`, ...(picked.length ? picked.map(p => '・' + p) : ['（還沒勾）']), '', '我們是＿＿＿＿，大約＿＿人。', '想先聊的是：＿＿＿＿。'].join('\n');
      $('.tally-mail').href = 'mailto:chiefu0810@gmail.com?subject=' + encodeURIComponent(`【官網】${ind}想聊聊`) + '&body=' + encodeURIComponent(text);
      $('.tally-msg').textContent = '';
    }
    m.addEventListener('change', update);
    $('.tally-copy').addEventListener('click', async () => {
      try { await navigator.clipboard.writeText('收件人：chiefu0810@gmail.com\n\n' + text); $('.tally-msg').textContent = '已複製，貼到你的信箱寄給 chiefu0810@gmail.com。'; }
      catch (e) { $('.tally-msg').textContent = '沒辦法自動複製，請手動寄到 chiefu0810@gmail.com。'; }
    });
    update();
  });

  /* ---------- 主選單「痛點」下拉 ---------- */
  document.querySelectorAll('.nav-drop').forEach(d => {
    const b = d.querySelector('.nav-drop-btn');
    const set = on => { d.classList.toggle('open', on); b.setAttribute('aria-expanded', on); };
    b.addEventListener('click', e => { e.stopPropagation(); set(!d.classList.contains('open')); });
    d.querySelectorAll('.nav-menu a').forEach(a => a.addEventListener('click', () => { set(false); a.blur(); }));
    document.addEventListener('click', e => { if (!d.contains(e.target)) set(false); });
    d.addEventListener('keydown', e => { if (e.key === 'Escape') { set(false); b.focus(); } });
  });

  const slot = document.querySelector('[data-board-slot]');
  if (slot) { board.mount(slot); board.init().then(() => board.mount(slot)); }
})();
