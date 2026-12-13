'use strict';
// Four Lane Turrets — canvas renderer.
// Space-lane tower defense: nebula backdrop, 4 lanes, enemy ships,
// turret emplacements (laser/cannon/frost), tracers, build grid, HUD.
const RENDER = (() => {
  const D = DATA, W = D.WORLD.w, H = D.WORLD.h;
  const FX = (typeof window !== 'undefined' ? window.FX : require('./fx.js'));
  let cv, ctx, scroll = 0, T = 0;
  function init(c) { cv = c; ctx = cv.getContext('2d'); }

  function fit() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cw = Math.max(320, cv.clientWidth || window.innerWidth), ch = Math.max(240, cv.clientHeight || window.innerHeight);
    const pw = Math.round(cw * dpr), ph = Math.round(ch * dpr);
    if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; }
    const scale = Math.min(pw / W, ph / H);
    const ox = (pw - W * scale) / 2, oy = (ph - H * scale) / 2;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#02020a'; ctx.fillRect(0, 0, pw, ph);
    ctx.setTransform(scale, 0, 0, scale, ox, oy);
    // crisp edges on the letterboxed game area
    ctx.imageSmoothingEnabled = true;
  }

  function space(dt) {
    T += dt;
    scroll += dt * 14;
    // deep space gradient
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#050514'); g.addColorStop(0.6, '#0b1030'); g.addColorStop(1, '#140a30');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // nebula blobs
    for (let i = 0; i < 4; i++) {
      const nx = (i * 197 + 60) % W, ny = 60 + (i * 97) % (H - 120);
      const ng = ctx.createRadialGradient(nx, ny, 5, nx, ny, 90 + i * 30);
      ng.addColorStop(0, ['rgba(120,60,200,0.14)', 'rgba(30,120,200,0.12)', 'rgba(200,60,140,0.10)', 'rgba(60,200,160,0.10)'][i]);
      ng.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = ng; ctx.fillRect(nx - 140, ny - 140, 280, 280);
    }
    // stars with parallax
    for (let i = 0; i < 90; i++) {
      const depth = 0.3 + (i % 4) * 0.25;
      const x = (i * 89 + scroll * depth * 40) % (W + 20) - 10;
      const y = (i * 57) % H;
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(T * 1.7 + i * 1.3));
      ctx.globalAlpha = tw * 0.9;
      const sz = i % 5 === 0 ? 2 : 1;
      ctx.fillStyle = i % 7 === 0 ? '#a0d8ff' : '#fff';
      ctx.fillRect(x, y, sz, sz);
    }
    ctx.globalAlpha = 1;
    // distant planet limb bottom-right
    ctx.fillStyle = 'rgba(80,60,160,0.18)';
    ctx.beginPath(); ctx.arc(W + 80, H + 120, 190, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(140,120,255,0.15)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(W + 80, H + 120, 190, Math.PI * 1.2, Math.PI * 1.8); ctx.stroke();

    // lanes: energy guides
    for (const y of D.LANES) {
      // lane glow band
      const lg = ctx.createLinearGradient(0, y - 13, 0, y + 13);
      lg.addColorStop(0, 'rgba(64,196,255,0)');
      lg.addColorStop(0.5, 'rgba(64,196,255,0.10)');
      lg.addColorStop(1, 'rgba(64,196,255,0)');
      ctx.fillStyle = lg; ctx.fillRect(0, y - 13, W, 26);
      // moving dashes
      ctx.strokeStyle = 'rgba(64,196,255,0.3)'; ctx.lineWidth = 1;
      ctx.setLineDash([10, 14]);
      ctx.lineDashOffset = -scroll * 60;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
      ctx.setLineDash([]);
    }
    // build zone grid
    ctx.strokeStyle = 'rgba(255,213,79,0.10)'; ctx.lineWidth = 1;
    for (let x = D.BUILD.minX; x <= D.BUILD.maxX; x += D.BUILD.spacing) {
      ctx.beginPath(); ctx.moveTo(x, D.BUILD.minY); ctx.lineTo(x, D.BUILD.maxY); ctx.stroke();
    }
    for (let y = D.BUILD.minY; y <= D.BUILD.maxY; y += D.BUILD.spacing) {
      ctx.beginPath(); ctx.moveTo(D.BUILD.minX, y); ctx.lineTo(D.BUILD.maxX, y); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255,213,79,0.18)'; ctx.setLineDash([4, 6]);
    ctx.strokeRect(D.BUILD.minX, D.BUILD.minY, D.BUILD.maxX - D.BUILD.minX, D.BUILD.maxY - D.BUILD.minY);
    ctx.setLineDash([]);
  }

  // ---------- ships ----------
  function enemyShip(ctx, e) {
    const t = D.ENEMIES[e.type];
    const blink = e.hitT > 0 && Math.floor(e.hitT * 18) % 2 === 0;
    const col = blink ? '#fff' : t.color;
    const slow = e.slow > 0;
    ctx.save(); ctx.translate(e.x, e.y);
    // engine glow
    const fl = 0.6 + 0.4 * Math.sin(T * 20 + e.x);
    FX.glow(ctx, -t.r * 1.2, 0, t.r * 0.9, '#66ccff', 0.35 * fl);
    ctx.fillStyle = '#9fd8ff';
    ctx.beginPath(); ctx.ellipse(-t.r * 1.2, 0, t.r * 0.45, t.r * 0.28, 0, 0, 7); ctx.fill();

    if (e.type === 'drone') {
      // quad drone
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(t.r, 0); ctx.lineTo(0, -t.r * 0.7); ctx.lineTo(-t.r * 0.8, 0); ctx.lineTo(0, t.r * 0.7);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(t.r * 0.3, 0, 2, 0, 7); ctx.fill();
    } else if (e.type === 'fighter') {
      // swept-wing fighter
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(t.r * 1.2, 0); ctx.lineTo(-t.r * 0.6, -t.r * 0.9); ctx.lineTo(-t.r * 0.3, 0); ctx.lineTo(-t.r * 0.6, t.r * 0.9);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = shade(col, -0.3);
      ctx.beginPath(); ctx.moveTo(t.r * 0.6, 0); ctx.lineTo(-t.r * 0.4, -t.r * 0.4); ctx.lineTo(-t.r * 0.4, t.r * 0.4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd54f'; ctx.beginPath(); ctx.arc(t.r * 0.4, 0, 2.2, 0, 7); ctx.fill();
    } else if (e.type === 'capital') {
      // bulky capital ship
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.ellipse(0, 0, t.r * 1.3, t.r * 0.8, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = shade(col, -0.3);
      ctx.beginPath(); ctx.ellipse(-t.r * 0.2, 0, t.r * 0.8, t.r * 0.5, 0, 0, 7); ctx.fill();
      // turrets
      ctx.fillStyle = '#263238';
      ctx.fillRect(-t.r * 0.3, -t.r * 0.5, 3, t.r); ctx.fillRect(t.r * 0.3, -t.r * 0.5, 3, t.r);
      // lights
      ctx.fillStyle = '#ff5252'; ctx.beginPath(); ctx.arc(t.r * 1.1, -t.r * 0.3, 2.4, 0, 7); ctx.fill();
      ctx.fillStyle = '#66bb6a'; ctx.beginPath(); ctx.arc(t.r * 1.1, t.r * 0.3, 2.4, 0, 7); ctx.fill();
    } else { // swarm — tiny dart
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(t.r * 1.4, 0); ctx.lineTo(-t.r, -t.r * 0.5); ctx.lineTo(-t.r * 0.5, 0); ctx.lineTo(-t.r, t.r * 0.5);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    if (slow) {
      // frost tint
      ctx.fillStyle = 'rgba(160,220,255,0.4)';
      ctx.beginPath(); ctx.arc(0, 0, t.r * 1.15, 0, 7); ctx.fill();
      ctx.strokeStyle = '#b3e5fc'; ctx.lineWidth = 1.5; ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.arc(0, 0, t.r * 1.25, 0, 7); ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.restore();
    // hp bar
    if (e.hp < e.maxHp) {
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(e.x - 14, e.y - t.r - 9, 28, 3.5);
      ctx.fillStyle = e.hp / e.maxHp > 0.35 ? '#66bb6a' : '#ef5350';
      ctx.fillRect(e.x - 14, e.y - t.r - 9, 28 * Math.max(0, e.hp / e.maxHp), 3.5);
    }
  }

  function turret(ctx, t) {
    const col = t.color;
    // pad
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath(); ctx.ellipse(t.x, t.y + 10, 14, 5, 0, 0, 7); ctx.fill();
    // base dome
    const g = ctx.createRadialGradient(t.x - 4, t.y - 5, 2, t.x, t.y, 13);
    g.addColorStop(0, '#8a97a8'); g.addColorStop(1, '#4a5568');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(t.x, t.y, 11, 0, 7); ctx.fill();
    ctx.strokeStyle = '#2a3448'; ctx.lineWidth = 2; ctx.stroke();
    // rotating head
    ctx.save(); ctx.translate(t.x, t.y); ctx.rotate(t.angle);
    ctx.fillStyle = col;
    if (t.type === 'cannon') {
      ctx.fillRect(0, -4, 16, 8);
      ctx.fillStyle = '#37474f'; ctx.fillRect(14, -5, 5, 10);
    } else if (t.type === 'frost') {
      ctx.beginPath(); ctx.moveTo(0, -5); ctx.lineTo(15, 0); ctx.lineTo(0, 5); ctx.closePath(); ctx.fill();
    } else {
      ctx.fillRect(0, -2.5, 15, 5);
      FX.glow(ctx, 15, 0, 8, col, 0.8);
    }
    ctx.restore();
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(t.x, t.y, 4, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(t.x, t.y, 4, 0, 7); ctx.stroke();
  }

  // ---------- base ----------
  function base(ctx, st) {
    const bx = D.BASE.x;
    // command spire
    const g = ctx.createLinearGradient(bx - 16, 0, bx + 16, 0);
    g.addColorStop(0, '#4a5568'); g.addColorStop(0.5, '#7a8ba0'); g.addColorStop(1, '#3a4458');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(bx - 8, 30); ctx.lineTo(bx - 16, H - 100); ctx.lineTo(bx + 16, H - 100); ctx.lineTo(bx + 8, 30);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#26303e'; ctx.lineWidth = 2; ctx.stroke();
    // windows
    for (let y = 60; y < H - 110; y += 22) {
      ctx.fillStyle = 'rgba(255,220,120,0.5)';
      ctx.fillRect(bx - 6, y, 5, 10); ctx.fillRect(bx + 1, y, 5, 10);
    }
    // beacon
    const blink = Math.sin(T * 4) > 0;
    if (blink) FX.glow(ctx, bx, 24, 20, '#66bb6a', 0.7);
    ctx.fillStyle = blink ? '#7CFC9A' : '#2a5a35';
    ctx.beginPath(); ctx.arc(bx, 26, 5, 0, 7); ctx.fill();
    // shield hp arc
    const pct = st.baseHp / D.BASE.maxHp;
    ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.arc(bx, H / 2, 34, -Math.PI / 2, Math.PI * 1.5); ctx.stroke();
    ctx.strokeStyle = pct > 0.4 ? '#66bb6a' : '#ef5350';
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(bx, H / 2, 34, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct); ctx.stroke();
    FX.text(ctx, 'BASE', bx, H / 2 + 50, 10, '#ffd54f', { bold: true });
  }

  // ---------- draw ----------
  function draw(s, dt) {
    fit();
    space(dt || 1 / 60);
    const st = s.s; if (!st) return;
    ctx.save();
    if (st.shake) ctx.translate((Math.random() - 0.5) * st.shake, 0);

    base(ctx, st);

    // build-zone ghost + range preview
    if (st.selected && st.phase === 'play' && st.mouseX != null) {
      const t = D.TURRETS[st.selected];
      // snap ghost to grid
      const gx = Math.round((st.mouseX - D.BUILD.minX) / D.BUILD.spacing) * D.BUILD.spacing + D.BUILD.minX;
      const gy = Math.round((st.mouseY - D.BUILD.minY) / D.BUILD.spacing) * D.BUILD.spacing + D.BUILD.minY;
      const inZone = gx >= D.BUILD.minX && gx <= D.BUILD.maxX && gy >= D.BUILD.minY && gy <= D.BUILD.maxY;
      const nearLane = D.LANES.some(y => Math.abs(gy - y) < 16);
      ctx.strokeStyle = inZone && !nearLane && st.credits >= t.cost ? 'rgba(126,232,138,0.7)' : 'rgba(239,83,80,0.7)';
      ctx.setLineDash([4, 4]); ctx.lineWidth = 1.5;
      ctx.strokeRect(gx - 12, gy - 12, 24, 24); ctx.setLineDash([]);
      ctx.strokeStyle = inZone ? 'rgba(64,196,255,0.25)' : 'rgba(239,83,80,0.15)';
      ctx.beginPath(); ctx.arc(gx, gy, t.range, 0, 7); ctx.stroke();
    }

    // turrets
    for (const t of st.turrets) turret(ctx, t);

    // enemies sorted by y
    for (const e of [...st.enemies].sort((a, b) => a.y - b.y)) {
      if (!e.dead) enemyShip(ctx, e);
    }

    // projectiles
    for (const p of st.projs) {
      FX.glow(ctx, p.x, p.y, 8, p.color || '#ffd54f', 0.6);
      ctx.strokeStyle = p.color || '#ffd54f'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.025, p.y - p.vy * 0.025); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(p.x, p.y, 2, 0, 7); ctx.fill();
    }
    // particles
    for (const pt of st.parts) {
      ctx.globalAlpha = Math.max(0, pt.t * 2); ctx.fillStyle = pt.color;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r || 2, 0, 7); ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    hud(s);
    FX.vignette(ctx, W, H, 0.4);
  }

  function hud(s) {
    const st = s.s;
    FX.panel(ctx, 6, 5, W - 12, 40, { radius: 10, fill: 'rgba(6,10,24,0.9)', border: 'rgba(64,196,255,0.3)' });
    FX.text(ctx, `WAVE ${st.wave}/${D.WAVES}`, 14, 17, 12, '#40c4ff', { align: 'left', bold: true });
    FX.text(ctx, `KILLS ${st.kills}   SCORE ${st.score}`, 14, 33, 11, '#c8d4e8', { align: 'left' });
    // credits big
    FX.text(ctx, `$${st.credits}`, 120, 25, 17, '#ffd54f', { align: 'left', bold: true });
    // turret select buttons right — positions match game.js hit zones
    // laser [W-100,W-16], cannon [W-190,W-106], frost [W-280,W-196], y<44
    for (const key of ['laser', 'cannon', 'frost']) {
      const t = D.TURRETS[key];
      const bx = { laser: W - 100, cannon: W - 190, frost: W - 280 }[key];
      const sel = st.selected === key;
      FX.panel(ctx, bx, 9, 84, 28, { radius: 7, fill: sel ? t.color + '33' : 'rgba(16,24,44,0.9)', border: sel ? t.color : 'rgba(255,255,255,0.12)' });
      ctx.fillStyle = t.color; ctx.beginPath(); ctx.arc(bx + 13, 23, 4, 0, 7); ctx.fill();
      FX.text(ctx, { laser: '1', cannon: '2', frost: '3' }[key] + ' ' + t.name, bx + 24, 20, 10, '#fff', { align: 'left', bold: sel });
      FX.text(ctx, '$' + t.cost, bx + 24, 31, 8, sel ? t.color : '#7a8aa0', { align: 'left' });
    }
    // base hp bar bottom-left
    FX.text(ctx, 'BASE', 14, H - 14, 9, '#ffd54f', { align: 'left', bold: true });
    FX.bar(ctx, 52, H - 20, 130, 9, st.baseHp / D.BASE.maxHp, { fg: st.baseHp / D.BASE.maxHp > 0.4 ? '#66bb6a' : '#ef5350', fg2: '#9ccc65', bg: 'rgba(120,30,30,0.5)' });
    if (s.msg && s.msgT > 0) {
      FX.panel(ctx, W / 2 - 200, H - 42, 400, 26, { radius: 8, fill: 'rgba(6,10,24,0.9)', border: '#ffd54f' });
      FX.text(ctx, s.msg, W / 2, H - 29, 12, '#ffd54f', { bold: true });
    }
  }

  function drawTitle(ctx) {
    fit();
    space(1 / 60);
    FX.text(ctx, 'FOUR LANE', W / 2, H * 0.3, 44, '#40c4ff', { bold: true, stroke: true, strokeColor: 'rgba(0,0,0,0.8)', shadow: true });
    FX.text(ctx, 'TURRETS', W / 2, H * 0.3 + 40, 30, '#ff7043', { bold: true, stroke: true, strokeColor: 'rgba(0,0,0,0.8)', shadow: true });
    FX.text(ctx, 'Four lanes. Eight waves. No gaps.', W / 2, H * 0.3 + 78, 14, '#b0bec5');
    FX.panel(ctx, W / 2 - 230, H * 0.52, 460, 150, { radius: 14, fill: 'rgba(5,8,20,0.85)', border: 'rgba(64,196,255,0.25)' });
    ['Enemies cross the lanes toward your BASE', 'Click the build zone to place turrets', '1 / 2 / 3 or top buttons: laser / cannon / frost', 'Survive all 8 waves'].forEach((l, i) => {
      FX.text(ctx, l, W / 2, H * 0.52 + 32 + i * 26, 13, '#cfd8dc', {});
    });
    FX.text(ctx, 'ENTER — start', W / 2, H * 0.52 + 138, 14, '#ffd54f', { bold: true });
    FX.vignette(ctx, W, H, 0.5);
  }

  function drawOverlay(ctx, title, sub, color) {
    fit();
    space(1 / 60);
    FX.panel(ctx, W / 2 - 190, H / 2 - 80, 380, 160, { radius: 18, fill: 'rgba(5,8,20,0.92)', border: color });
    FX.text(ctx, title, W / 2, H / 2 - 34, 30, color, { bold: true, stroke: true, strokeColor: 'rgba(0,0,0,0.8)' });
    FX.text(ctx, sub, W / 2, H / 2 + 6, 15, '#eceff1');
    FX.text(ctx, 'ENTER — title', W / 2, H / 2 + 52, 14, '#ffd54f', { bold: true });
    FX.vignette(ctx, W, H, 0.5);
  }

  return { init, draw, drawTitle, drawOverlay };
})();
if (typeof module !== 'undefined') module.exports = RENDER;
