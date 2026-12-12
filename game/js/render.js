'use strict';
const RENDER = (() => {
  const D = DATA, W = D.WORLD.w, H = D.WORLD.h;
  let ctx;
  function init(cv) { ctx = cv.getContext('2d'); }
  let scroll = 0;
  function space(dt) {
    scroll += dt * 12;
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#050510'); g.addColorStop(1, '#0d1030');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // stars
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 60; i++) {
      const x = (i * 97 + scroll * (0.2 + (i % 3) * 0.15)) % W;
      const y = (i * 61) % H;
      const tw = 0.4 + 0.6 * Math.abs(Math.sin(scroll * 0.05 + i));
      ctx.globalAlpha = tw * 0.8;
      ctx.fillRect(x, y, i % 4 === 0 ? 2 : 1, i % 4 === 0 ? 2 : 1);
    }
    ctx.globalAlpha = 1;
    // lanes
    for (const y of D.LANES) {
      ctx.strokeStyle = 'rgba(64,196,255,0.12)'; ctx.lineWidth = 26;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
      ctx.strokeStyle = 'rgba(64,196,255,0.25)'; ctx.lineWidth = 1; ctx.setLineDash([8, 10]);
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); ctx.setLineDash([]);
    }
    // build zone hint
    ctx.strokeStyle = 'rgba(255,213,79,0.15)'; ctx.setLineDash([4, 6]); ctx.lineWidth = 1;
    ctx.strokeRect(D.BUILD.minX, D.BUILD.minY, D.BUILD.maxX - D.BUILD.minX, D.BUILD.maxY - D.BUILD.minY);
    ctx.setLineDash([]);
  }
  function draw(s, dt) {
    space(dt);
    const st = s.s; if (!st) return;
    const shx = st.shake ? (Math.random() - 0.5) * st.shake : 0;
    ctx.save(); ctx.translate(shx, 0);
    // base
    ctx.fillStyle = '#78909c'; ctx.fillRect(D.BASE.x - 14, 60, 14, H - 120);
    ctx.fillStyle = st.baseHp / D.BASE.maxHp > 0.4 ? '#66bb6a' : '#ef5350';
    ctx.fillRect(D.BASE.x - 10, 60, 6, (H - 120) * (st.baseHp / D.BASE.maxHp));
    ctx.fillStyle = '#ffd54f'; ctx.font = 'bold 10px monospace'; ctx.textAlign = 'center';
    ctx.fillText('BASE', D.BASE.x - 7, 52);
    // turret ghosts for selected type
    if (st.selected && st.phase === 'play') {
      const t = D.TURRETS[st.selected];
      ctx.strokeStyle = t.color + '55'; ctx.setLineDash([3, 4]); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(st.mouseX || 0, st.mouseY || 0, t.range, 0, 7); ctx.stroke(); ctx.setLineDash([]);
    }
    // turrets
    for (const t of st.turrets) {
      ctx.fillStyle = t.color;
      ctx.beginPath(); ctx.arc(t.x, t.y, 10, 0, 7); ctx.fill();
      ctx.strokeStyle = '#0d1117'; ctx.lineWidth = 2; ctx.stroke();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(t.x, t.y); ctx.lineTo(t.x + Math.cos(t.angle) * 14, t.y + Math.sin(t.angle) * 14); ctx.stroke();
    }
    // enemies
    for (const e of st.enemies) {
      const t = D.ENEMIES[e.type];
      const blink = e.hitT > 0 && Math.floor(e.hitT * 18) % 2 === 0;
      ctx.fillStyle = blink ? '#fff' : t.color;
      ctx.beginPath(); ctx.arc(e.x, e.y, t.r, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 1.5; ctx.stroke();
      // hp bar
      ctx.fillStyle = '#000'; ctx.fillRect(e.x - 12, e.y - t.r - 8, 24, 3);
      ctx.fillStyle = e.hp / e.maxHp > 0.35 ? '#66bb6a' : '#ef5350';
      ctx.fillRect(e.x - 12, e.y - t.r - 8, 24 * (e.hp / e.maxHp), 3);
    }
    // projectiles
    for (const p of st.projs) {
      ctx.strokeStyle = p.color || '#ffd54f'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.02, p.y - p.vy * 0.02); ctx.stroke();
    }
    for (const pt of st.parts) {
      ctx.globalAlpha = Math.max(0, pt.t * 2); ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - 1.5, pt.y - 1.5, 3, 3);
    }
    ctx.globalAlpha = 1; ctx.restore();
    hud(s);
    if (s.msg && s.msgT > 0) {
      ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(0, H - 38, W, 28);
      ctx.fillStyle = '#ffd54f'; ctx.font = 'bold 14px monospace'; ctx.textAlign = 'center';
      ctx.fillText(s.msg, W / 2, H - 19);
    }
  }
  function hud(s) {
    const st = s.s;
    ctx.fillStyle = 'rgba(5,8,20,0.9)'; ctx.fillRect(0, 0, W, 40);
    ctx.fillStyle = '#40c4ff'; ctx.font = 'bold 13px monospace'; ctx.textAlign = 'left';
    ctx.fillText(`FOUR LANE TURRETS  WAVE ${st.wave}/${D.WAVES}`, 10, 15);
    ctx.fillText(`CREDITS ${st.credits}  KILLS ${st.kills}  SCORE ${st.score}`, 10, 31);
    // turret select buttons
    let bx = W - 10;
    for (const key of ['laser', 'cannon', 'frost']) {
      const t = D.TURRETS[key];
      bx -= 90;
      ctx.fillStyle = st.selected === key ? t.color : '#1a2340';
      ctx.fillRect(bx, 8, 84, 24);
      ctx.strokeStyle = t.color; ctx.lineWidth = st.selected === key ? 2 : 1; ctx.strokeRect(bx, 8, 84, 24);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 10px monospace'; ctx.textAlign = 'center';
      ctx.fillText(`${t.name} $${t.cost}`, bx + 42, 24);
    }
    // base hp
    ctx.fillStyle = '#263238'; ctx.fillRect(10, 44, 120, 6);
    ctx.fillStyle = '#66bb6a'; ctx.fillRect(10, 44, 120 * (st.baseHp / D.BASE.maxHp), 6);
  }
  return { init, draw };
})();
if (typeof module !== 'undefined') module.exports = RENDER;
