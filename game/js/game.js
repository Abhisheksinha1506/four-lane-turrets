'use strict';
(function () {
  const cv = document.getElementById('game');
  RENDER.init(cv);
  const s = SIM.create();
  const W = DATA.WORLD.w, H = DATA.WORLD.h;
  const inp = { selectType: null, placeX: null, placeY: null, mouseX: 0, mouseY: 0 };
  const KEYS = { Digit1: 'laser', Digit2: 'cannon', Digit3: 'frost' };
  function toGame(e) {
    const r = cv.getBoundingClientRect();
    const scale = Math.min(r.width / W, r.height / H);
    const ox = (r.width - W * scale) / 2, oy = (r.height - H * scale) / 2;
    return [(e.clientX - r.left - ox) / scale, (e.clientY - r.top - oy) / scale];
  }
  window.addEventListener('keydown', (e) => {
    if (KEYS[e.code]) inp.selectType = KEYS[e.code];
    if (e.code === 'Enter' && (s.phase === 'title' || s.phase === 'win' || s.phase === 'lose')) SIM.start(s);
  });
  cv.addEventListener('mousemove', (e) => { const [x, y] = toGame(e); inp.mouseX = x; inp.mouseY = y; if (s.s) { s.s.mouseX = x; s.s.mouseY = y; } });
  cv.addEventListener('click', (e) => {
    if (s.phase !== 'play') return;
    const [x, y] = toGame(e);
    // HUD turret buttons (top-right)
    if (y < 44) {
      let bx = W - 10;
      for (const key of ['laser', 'cannon', 'frost']) {
        bx -= 90;
        if (x > bx && x < bx + 84) { inp.selectType = key; return; }
      }
      return;
    }
    inp.placeX = x; inp.placeY = y;
  });
  let last = performance.now();
  function frame(now) {
    const dt = (now - last) / 1000; last = now;
    if (s.phase === 'title') RENDER.drawTitle();
    else {
      SIM.step(s, inp, dt); RENDER.draw(s, dt);
      if (s.phase === 'win') RENDER.drawOverlay('INVASION REPELLED', `SCORE ${s.score}`, '#66bb6a');
      if (s.phase === 'lose') RENDER.drawOverlay('BASE DESTROYED', `WAVE ${s.s ? s.s.wave : 0}`, '#ef5350');
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
