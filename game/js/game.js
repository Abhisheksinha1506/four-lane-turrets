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
    return [(e.clientX - r.left) * (W / r.width), (e.clientY - r.top) * (H / r.height)];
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
  function title() {
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#050510'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(5,8,20,0.85)'; ctx.fillRect(0, H / 2 - 120, W, 240);
    ctx.fillStyle = '#40c4ff'; ctx.font = 'bold 36px monospace'; ctx.textAlign = 'center';
    ctx.fillText('FOUR LANE', W / 2, H / 2 - 60);
    ctx.fillStyle = '#ff7043'; ctx.font = 'bold 24px monospace';
    ctx.fillText('TURRETS', W / 2, H / 2 - 28);
    ctx.fillStyle = '#b0bec5'; ctx.font = '12px monospace';
    ctx.fillText('Four lanes. Eight waves. No gaps.', W / 2, H / 2 + 4);
    ctx.fillStyle = '#eceff1'; ctx.font = '12px monospace';
    ['enemies cross the lanes toward your BASE', 'click build zone to place turrets', '1/2/3 or top buttons: laser/cannon/frost', 'click a placed turret is not supported — plan ahead', 'survive 8 waves · ENTER start'].forEach((l, i) => ctx.fillText(l, W / 2, H / 2 + 40 + i * 24));
  }
  function overlay(t, sub, color) {
    const ctx = cv.getContext('2d');
    ctx.fillStyle = 'rgba(5,8,20,0.85)'; ctx.fillRect(140, 140, 360, 140);
    ctx.fillStyle = color; ctx.font = 'bold 26px monospace'; ctx.textAlign = 'center';
    ctx.fillText(t, W / 2, 195); ctx.fillStyle = '#eceff1'; ctx.font = '14px monospace';
    ctx.fillText(sub, W / 2, 228); ctx.fillStyle = '#ffd54f'; ctx.font = '12px monospace';
    ctx.fillText('ENTER', W / 2, 262);
  }
  let last = performance.now();
  function frame(now) {
    const dt = (now - last) / 1000; last = now;
    if (s.phase === 'title') title();
    else {
      SIM.step(s, inp, dt); RENDER.draw(s, dt);
      if (s.phase === 'win') overlay('INVASION REPELLED', `SCORE ${s.score}`, '#66bb6a');
      if (s.phase === 'lose') overlay('BASE DESTROYED', `WAVE ${s.s ? s.s.wave : 0}`, '#ef5350');
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
