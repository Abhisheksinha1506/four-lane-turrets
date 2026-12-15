'use strict';
/* Four Lane Turrets renderer: deep space with a nebula and a ringed planet,
   four glowing energy rails, a station hull on the right with its shield
   gauge, turrets on hex pads with rotating barrels, and a different ship
   for each enemy type (frost-slowed ships turn icy). Lasers glow, cannon
   shells leave trails and sparks flare. Shows a build preview at the
   pointer. Reads the state and draws it; it never changes the rules.

   The stage stays 640 x 400 at a fixed shape, because game.js turns mouse
   positions and the turret buttons into stage positions with that size. */
const RENDER = (() => {
  const D = DATA, W = D.WORLD.w, H = D.WORLD.h;
  const TAU = Math.PI * 2;
  const INK = '#050812';
  const FONT = "'Trebuchet MS',Verdana,sans-serif";
  const rnd = n => FX.rnd(n);
  const calmQuery = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  const SHIP_SCALE = 1.4;
  const BUTTONS = ['laser', 'cannon', 'frost'];        // same order and spots as game.js's click test
  const look = { last: 0 };
  let ctx;

  function init(cv) { ctx = cv.getContext('2d'); }

  /** Sizes the canvas to its CSS box (kept at the stage's shape) and maps the 640 x 400 stage onto it. */
  function begin() {
    const c = ctx.canvas, ratio = Math.min(2, window.devicePixelRatio || 1), r = c.getBoundingClientRect();
    const pw = Math.max(1, Math.round((r.width || W) * ratio)), ph = Math.max(1, Math.round((r.height || H) * ratio));
    if (c.width !== pw || c.height !== ph) { c.width = pw; c.height = ph; }
    const v = FX.view, now = performance.now() / 1000;
    v.dt = Math.min(0.05, look.last ? now - look.last : 0); look.last = now;
    v.t += v.dt; v.calm = calmQuery.matches;
    v.k = Math.min(pw / W, ph / H); v.x = 0; v.y = 0; v.w = W; v.h = H;
    ctx.setTransform(v.k, 0, 0, v.k, 0, 0);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    return v;
  }

  /** One cached canvas per key; rebuilt, and the old one dropped, when the scale changes. */
  const layers = {};
  function layer(key, w, h, paint) {
    const scale = FX.view.k, hit = layers[key];
    if (hit && hit.k === scale) return hit.canvas;
    const c = document.createElement('canvas');
    c.width = Math.ceil(w * scale); c.height = Math.ceil(h * scale);
    const g = c.getContext('2d'); g.scale(scale, scale); g.lineJoin = 'round'; g.lineCap = 'round';
    paint(g, w, h);
    layers[key] = { k: scale, canvas: c };
    return c;
  }

  // ---------- backdrop (painted once) ----------
  function paintSpace(g) {
    g.fillStyle = FX.fade(g, 0, 0, 0, H, ['#04040f', '#0a0d2a', '#0d1030']); g.fillRect(0, 0, W, H);
    for (const [x, y, r, c] of [[140, 120, 220, 'rgba(120,40,160,.22)'], [470, 300, 200, 'rgba(20,90,170,.22)'], [330, 60, 140, 'rgba(200,60,120,.12)']]) {
      const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, c); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    }
    for (let i = 0; i < 220; i++) { g.globalAlpha = 0.3 + rnd(i * 3) * 0.7; g.fillStyle = i % 9 ? '#fff' : '#9fd8ff'; const s = rnd(i * 5) > 0.9 ? 2 : 1; g.fillRect(rnd(i) * W, rnd(i * 7) * H, s, s); }
    g.globalAlpha = 1;
    // ringed planet low on the left
    const px = 40, py = 430;
    FX.disc(g, px, py, 70); g.fillStyle = FX.fade(g, px - 70, py - 70, px + 70, py + 70, ['#ffb74d', '#d84315', '#3e1a0a']); g.fill();
    g.strokeStyle = 'rgba(255,224,178,.5)'; g.lineWidth = 3; FX.disc(g, px, py, 110, 18); g.stroke();
    // build zone frame
    const B = D.BUILD;
    g.strokeStyle = 'rgba(255,213,79,.16)'; g.lineWidth = 1; g.setLineDash([4, 6]); g.strokeRect(B.minX, B.minY, B.maxX - B.minX, B.maxY - B.minY); g.setLineDash([]);
    // rails
    for (const y of D.LANES) {
      g.fillStyle = 'rgba(64,196,255,.08)'; g.fillRect(0, y - 13, W, 26);
      g.fillStyle = 'rgba(30,60,100,.85)'; g.fillRect(0, y - 15, W, 2); g.fillRect(0, y + 13, W, 2);
      for (let x = 8; x < W; x += 32) { g.fillStyle = 'rgba(64,196,255,.25)'; g.fillRect(x, y - 1, 14, 2); }
    }
  }
  function paintStation(g) {
    const x = D.BASE.x - 16;
    g.fillStyle = FX.fade(g, x, 0, x + 60, 0, ['#455a64', '#78909c', '#37474f']); FX.box(g, x, 46, 60, H - 92, 10); g.fill();
    g.strokeStyle = '#1c262c'; g.lineWidth = 2; g.stroke();
    for (const y of D.LANES) {                                            // docking gates per lane
      g.fillStyle = '#263238'; FX.box(g, x - 6, y - 14, 14, 28, 4); g.fill();
      g.fillStyle = '#40c4ff'; g.fillRect(x - 3, y - 9, 3, 18);
    }
    for (let i = 0; i < 14; i++) { g.fillStyle = rnd(i) > 0.4 ? '#ffe082' : '#263238'; g.fillRect(x + 22 + (i % 2) * 14, 62 + i * 21, 6, 4); }
  }

  // ---------- pieces ----------
  function hexPad(x, y, color) {
    const pts = []; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + Math.PI / 6; pts.push(x + Math.cos(a) * 14, y + Math.sin(a) * 12); }
    FX.poly(ctx, pts); FX.ink(ctx, '#1d2840', 1.5, color);
  }
  function turret(t, time) {
    FX.shadow(ctx, t.x, t.y + 9, 14, 4, 0.4);
    hexPad(t.x, t.y, t.color);
    FX.glow(ctx, t.x, t.y, 18, t.color, 0.25);
    ctx.save(); ctx.translate(t.x, t.y); ctx.rotate(t.angle);
    if (t.type === 'cannon') { FX.box(ctx, 0, -4, 18, 8, 2); FX.ink(ctx, '#bf360c', 1.2, INK); FX.box(ctx, 14, -5, 6, 10, 2); FX.ink(ctx, '#ff8a65', 1, INK); }
    else if (t.type === 'frost') { for (const o of [-3, 3]) { FX.box(ctx, 0, o - 1.5, 15, 3, 1.5); FX.ink(ctx, '#e1f5fe', 1, INK); } FX.disc(ctx, 15, 0, 3); ctx.fillStyle = '#80d8ff'; ctx.fill(); }
    else { FX.box(ctx, 0, -2, 17, 4, 2); FX.ink(ctx, '#b3e5fc', 1, INK); FX.disc(ctx, 17, 0, 2.5); ctx.fillStyle = '#40c4ff'; ctx.fill(); }
    ctx.restore();
    FX.disc(ctx, t.x, t.y, 7); FX.ink(ctx, FX.fade(ctx, t.x - 7, t.y - 7, t.x + 7, t.y + 7, ['#fff', t.color]), 1.5, INK);
  }
  function ship(e, time) {
    const T = D.ENEMIES[e.type], r = T.r, slow = e.slow > 0, flash = e.hitT > 0;
    const body = flash ? '#fff' : slow ? '#b3e5fc' : T.color, edge = slow ? '#0277bd' : INK;
    ctx.save(); ctx.translate(e.x, e.y); ctx.scale(SHIP_SCALE, SHIP_SCALE);   // drawn larger than the hit radius so ships read clearly
    if (!FX.view.calm) { ctx.globalAlpha = 0.7; FX.glow(ctx, -r - 3, 0, r * 0.9, slow ? '#80d8ff' : '#ff9800', 0.6); ctx.globalAlpha = 1; }   // engine flame
    if (e.type === 'capital') {
      FX.poly(ctx, [r + 4, 0, r - 4, -r * 0.6, -r, -r * 0.7, -r - 2, 0, -r, r * 0.7, r - 4, r * 0.6]); FX.ink(ctx, body, 1.6, edge);
      ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(-r + 2, -2, r * 1.6, 4);
      for (let i = 0; i < 3; i++) { ctx.fillStyle = '#ffe082'; ctx.fillRect(-r + 4 + i * 7, -r * 0.4, 3, 2); }
    } else if (e.type === 'fighter') {
      FX.poly(ctx, [r + 2, 0, -r * 0.2, -r * 0.35, -r, -r, -r * 0.6, 0, -r, r, -r * 0.2, r * 0.35]); FX.ink(ctx, body, 1.4, edge);
    } else if (e.type === 'swarm') {
      FX.poly(ctx, [r + 2, 0, -r, -r * 0.8, -r * 0.4, 0, -r, r * 0.8]); FX.ink(ctx, body, 1, edge);
    } else {
      FX.disc(ctx, 0, 0, r, r * 0.75); FX.ink(ctx, body, 1.4, edge);
      ctx.fillStyle = edge; ctx.fillRect(-r - 2, -r * 0.9, 4, r * 1.8);
    }
    FX.disc(ctx, r * 0.2, 0, Math.max(1.5, r * 0.25)); ctx.fillStyle = slow ? '#e1f5fe' : '#e0f7fa'; ctx.fill();   // cockpit
    ctx.restore();
    if (e.hp < e.maxHp) FX.bar(ctx, e.x - 12, e.y - r * SHIP_SCALE - 9, 24, 5, e.hp / e.maxHp, e.hp / e.maxHp > 0.35 ? ['#b9f6ca', '#43a047'] : ['#ffab91', '#e53935']);
  }
  function shot(p) {
    const col = p.color || '#ffd54f';
    if (p.splash) {                                                        // cannon shell
      ctx.strokeStyle = 'rgba(255,138,101,.45)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.04, p.y - p.vy * 0.04); ctx.stroke();
      FX.disc(ctx, p.x, p.y, 3.2); FX.ink(ctx, '#ffccbc', 1, '#bf360c');
    } else {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = col; ctx.lineWidth = p.slow ? 3 : 2.4; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03); ctx.stroke();
      FX.glow(ctx, p.x, p.y, 7, col, 0.6); ctx.restore();
    }
  }

  /** Mirrors the sim's build rule so the preview can say yes or no; placing is still decided by the sim. */
  function buildable(st, x, y) {
    const B = D.BUILD;
    if (x < B.minX || x > B.maxX || y < B.minY || y > B.maxY) return false;
    for (const t of st.turrets) if (Math.hypot(t.x - x, t.y - y) < B.spacing) return false;
    for (const l of D.LANES) if (Math.abs(y - l) < 14) return false;
    return true;
  }

  // ---------- HUD ----------
  function hud(s) {
    const st = s.s;
    FX.box(ctx, 4, 4, W - 8, 36, 10); FX.ink(ctx, 'rgba(6,10,26,.9)', 1.5, 'rgba(64,196,255,.35)');
    FX.text(ctx, `WAVE ${st.wave}/${D.WAVES}`, 14, 20, { size: 13, weight: 900, font: FONT, align: 'left', color: '#40c4ff' });
    FX.text(ctx, `◆ ${st.credits}`, 14, 35, { size: 12, weight: 900, font: FONT, align: 'left', color: '#ffd54f' });
    FX.text(ctx, `kills ${st.kills}`, 86, 35, { size: 11, weight: 700, font: FONT, align: 'left', color: '#90a4ae' });
    FX.text(ctx, `score ${st.score}`, 156, 35, { size: 11, weight: 700, font: FONT, align: 'left', color: '#90a4ae' });
    FX.text(ctx, 'SHIELD', 112, 20, { size: 9, weight: 900, font: FONT, align: 'left', color: '#90a4ae' });
    FX.bar(ctx, 152, 12, 110, 10, st.baseHp / D.BASE.maxHp, st.baseHp / D.BASE.maxHp > 0.4 ? ['#b9f6ca', '#43a047'] : ['#ffab91', '#e53935']);
    let bx = W - 10;
    for (const key of BUTTONS) {
      const t = D.TURRETS[key], sel = st.selected === key, poor = st.credits < t.cost;
      bx -= 90;
      FX.box(ctx, bx, 8, 84, 24, 7); FX.ink(ctx, sel ? t.color : '#141c36', sel ? 2 : 1.2, t.color);
      ctx.globalAlpha = poor && !sel ? 0.5 : 1;
      FX.text(ctx, `${t.name}`, bx + 8, 24.5, { size: 11, weight: 900, font: FONT, align: 'left', color: sel ? INK : '#fff' });
      FX.text(ctx, `◆${t.cost}`, bx + 78, 24.5, { size: 10, weight: 900, font: FONT, align: 'right', color: sel ? INK : '#ffd54f' });
      ctx.globalAlpha = 1;
    }
  }

  // ---------- frame ----------
  function draw(s, dt) {
    const v = begin(), t = v.t;
    ctx.drawImage(layer('space', W, H, paintSpace), 0, 0, W, H);
    const st = s.s; if (!st) return;
    const shx = st.shake ? (Math.random() - 0.5) * st.shake : 0;
    ctx.save(); ctx.translate(shx, 0);
    if (!v.calm) for (const y of D.LANES) {                                // pulses running along the rails
      const x = (t * 120 + y * 3) % (W + 60) - 30; FX.glow(ctx, x, y, 14, '#40c4ff', 0.35);
    }
    ctx.drawImage(layer('station', W, H, paintStation), 0, 0, W, H);
    const hp = st.baseHp / D.BASE.maxHp;
    ctx.strokeStyle = hp > 0.4 ? 'rgba(105,240,174,.55)' : 'rgba(255,82,82,.6)'; ctx.lineWidth = 2 + hp * 3;
    ctx.beginPath(); ctx.moveTo(D.BASE.x - 24, 50); ctx.quadraticCurveTo(D.BASE.x - 44, H / 2, D.BASE.x - 24, H - 50); ctx.stroke();   // shield arc
    if (st.selected && s.phase === 'play' && st.mouseY > 44) {            // build preview
      const T = D.TURRETS[st.selected], ok = buildable(st, st.mouseX, st.mouseY) && st.credits >= T.cost;
      ctx.strokeStyle = ok ? T.color + '88' : 'rgba(255,82,82,.6)'; ctx.setLineDash([4, 5]); ctx.lineWidth = 1.2;
      FX.disc(ctx, st.mouseX, st.mouseY, T.range); ctx.stroke(); ctx.setLineDash([]);
      ctx.globalAlpha = 0.6; hexPad(st.mouseX, st.mouseY, ok ? T.color : '#ff5252'); ctx.globalAlpha = 1;
    }
    for (const tu of st.turrets) turret(tu, t);
    for (const e of st.enemies) ship(e, t);
    for (const p of st.projs) shot(p);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const pt of st.parts) { const a = Math.max(0, Math.min(1, pt.t * 2)); ctx.globalAlpha = a; ctx.fillStyle = pt.color; ctx.fillRect(pt.x - 1.5, pt.y - 1.5, 3, 3); FX.glow(ctx, pt.x, pt.y, 5, pt.color, a * 0.4); }
    ctx.restore();
    ctx.restore();
    hud(s);
    if (s.msg && s.msgT > 0 && s.msgT < 900) {
      ctx.globalAlpha = Math.min(1, s.msgT * 2);
      ctx.font = `900 13px ${FONT}`; const tw = ctx.measureText(s.msg).width + 30;
      FX.box(ctx, W / 2 - tw / 2, H - 38, tw, 26, 13); FX.ink(ctx, 'rgba(6,10,26,.9)', 1.5, '#ffd54f');
      FX.text(ctx, s.msg, W / 2, H - 20.5, { size: 13, weight: 900, font: FONT, color: '#ffd54f' });
      ctx.globalAlpha = 1;
    }
  }

  /** Win or lose card over the last frame. */
  function overlay(title, sub, color) {
    ctx.fillStyle = 'rgba(2,4,12,.55)'; ctx.fillRect(0, 0, W, H);
    FX.glow(ctx, W / 2, 200, 200, color, 0.25);
    FX.box(ctx, 130, 130, 380, 150, 16); FX.ink(ctx, 'rgba(6,10,26,.94)', 2.5, color);
    FX.text(ctx, title, W / 2, 182, { size: 30, weight: 900, font: FONT, color, line: INK, width: 5, fit: 350 });
    FX.text(ctx, sub, W / 2, 216, { size: 16, weight: 700, font: FONT, color: '#eceff1' });
    ctx.globalAlpha = FX.view.calm ? 1 : 0.65 + Math.sin(FX.view.t * 3) * 0.35;
    FX.text(ctx, 'Press Enter to defend again', W / 2, 252, { size: 14, weight: 900, font: FONT, color: '#ffd54f' });
    ctx.globalAlpha = 1;
  }

  function title() {
    const v = begin(), t = v.t;
    ctx.drawImage(layer('space', W, H, paintSpace), 0, 0, W, H);
    ctx.drawImage(layer('station', W, H, paintStation), 0, 0, W, H);
    D.LANES.forEach((y, i) => {                                            // a parade of ships
      const kinds = ['drone', 'fighter', 'capital', 'swarm'];
      for (let k = 0; k < 3; k++) {
        const x = v.calm ? 80 + k * 150 : ((t * (30 + i * 8) + k * 190 + i * 60) % (W + 60)) - 40;
        ship({ type: kinds[(i + k) % 4], x, y, slow: 0, hitT: 0, hp: 1, maxHp: 1 }, t);
      }
    });
    turret({ type: 'laser', x: 470, y: 115, angle: Math.PI + Math.sin(t) * 0.4, color: D.TURRETS.laser.color }, t);
    turret({ type: 'cannon', x: 520, y: 205, angle: Math.PI + Math.sin(t * 0.8) * 0.3, color: D.TURRETS.cannon.color }, t);
    turret({ type: 'frost', x: 470, y: 295, angle: Math.PI + Math.cos(t) * 0.4, color: D.TURRETS.frost.color }, t);
    ctx.fillStyle = 'rgba(2,4,12,.45)'; ctx.fillRect(0, 0, W, H);
    FX.box(ctx, 120, 60, 400, 270, 18); FX.ink(ctx, 'rgba(6,10,26,.9)', 2, 'rgba(64,196,255,.5)');
    FX.glow(ctx, W / 2, 110, 160, '#40c4ff', 0.25);
    FX.text(ctx, 'FOUR LANE', W / 2, 112, { size: 44, weight: 900, font: FONT, color: '#80d8ff', line: INK, width: 6 });
    FX.text(ctx, 'TURRETS', W / 2, 150, { size: 30, weight: 900, font: FONT, color: '#ff8a65', line: INK, width: 5 });
    FX.text(ctx, 'Four lanes. Eight waves. No gaps.', W / 2, 176, { size: 13, weight: 700, font: FONT, color: '#b0bec5' });
    ['Enemies cross the lanes toward your BASE', 'Click the build zone to place turrets', '1 / 2 / 3 or the top buttons: laser, cannon, frost', 'Turrets stay where you build them — plan ahead']
      .forEach((l, i) => FX.text(ctx, l, W / 2, 206 + i * 21, { size: 12.5, weight: 700, font: FONT, color: '#eceff1' }));
    ctx.globalAlpha = v.calm ? 1 : 0.65 + Math.sin(t * 3) * 0.35;
    FX.text(ctx, 'Survive 8 waves · press Enter', W / 2, 308, { size: 18, weight: 900, font: FONT, color: '#ffd54f', line: INK, width: 4 });
    ctx.globalAlpha = 1;
  }

  return { init, draw, title, overlay };
})();
if (typeof module !== 'undefined') module.exports = RENDER;
