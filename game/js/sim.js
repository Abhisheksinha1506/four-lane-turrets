'use strict';
const SIM = (() => {
  const D = DATA, W = D.WORLD;
  const rand = (a, b) => a + Math.random() * (b - a);
  const TAU = Math.PI * 2;

  function create() { return { phase: 'title', score: 0, msg: '', msgT: 0 }; }
  function toast(s, m) { s.msg = m; s.msgT = 2.2; }
  function burst(s, x, y, color, n) {
    for (let i = 0; i < n; i++) s.s.parts.push({ x, y, vx: rand(-80, 80), vy: rand(-80, 80), t: rand(0.3, 0.6), color });
  }
  function start(s) {
    s.s = {
      time: 0, wave: 0, waveT: 2.5, credits: D.START_CREDITS, score: 0, kills: 0,
      baseHp: D.BASE.maxHp, baseX: D.BASE.x,
      enemies: [], turrets: [], projs: [], parts: [], selected: 'laser', shake: 0,
      spawnQueue: [], spawnT: 0,
    };
    s.phase = 'play';
    toast(s, 'SIEGE INCOMING — BUILD DEFENSES');
  }
  function waveComp(w) {
    // returns list of enemy types for wave w (1-based)
    const list = [];
    const n = 4 + w * 2;
    for (let i = 0; i < n; i++) {
      const roll = Math.random();
      if (w >= 5 && roll < 0.15) list.push('capital');
      else if (w >= 3 && roll < 0.35) list.push('fighter');
      else if (roll < 0.55) list.push('swarm');
      else list.push('drone');
    }
    return list;
  }
  function spawnEnemy(s, type) {
    const e = D.ENEMIES[type];
    const lane = D.LANES[Math.floor(rand(0, D.LANES.length))];
    s.s.enemies.push({ type, x: -20, y: lane + rand(-6, 6), hp: e.hp * (1 + (s.s.wave - 1) * 0.15),
      maxHp: e.hp * (1 + (s.s.wave - 1) * 0.15), speed: e.speed * rand(0.9, 1.1), slow: 0, hitT: 0, dead: false });
  }
  function canPlace(s, x, y) {
    const B = D.BUILD;
    if (x < B.minX || x > B.maxX || y < B.minY || y > B.maxY) return false;
    for (const t of s.s.turrets) if (Math.hypot(t.x - x, t.y - y) < D.BUILD.spacing) return false;
    for (const e of D.LANES) if (Math.abs(y - e) < 14) return false; // keep off lanes
    return true;
  }
  function placeTurret(s, x, y) {
    const t = D.TURRETS[s.s.selected];
    if (s.s.credits < t.cost) { toast(s, 'NOT ENOUGH CREDITS'); return false; }
    if (!canPlace(s, x, y)) { toast(s, 'CANNOT BUILD HERE'); return false; }
    s.s.credits -= t.cost;
    s.s.turrets.push({ type: s.s.selected, x, y, ...t, cd: 0, angle: -Math.PI / 2 });
    burst(s, x, y, t.color, 10);
    return true;
  }
  function damageBase(s, n) {
    s.s.baseHp -= n; s.s.shake = 5;
    burst(s, s.s.baseX - 10, 200, '#ef5350', 12);
    if (s.s.baseHp <= 0) { s.s.baseHp = 0; s.phase = 'lose'; toast(s, 'BASE DESTROYED'); s.msgT = 999; }
  }
  function killEnemy(s, e) {
    const t = D.ENEMIES[e.type];
    e.dead = true; s.s.credits += t.bounty; s.s.score += t.bounty * 2; s.s.kills++;
    burst(s, e.x, e.y, t.color, 14); burst(s, e.x, e.y, '#ffd54f', 6);
  }

  function updateTurrets(s, dt) {
    const st = s.s;
    for (const t of st.turrets) {
      if (t.cd > 0) { t.cd -= dt; continue; }
      // nearest enemy in range
      let best = null, bd = t.range;
      for (const e of st.enemies) {
        if (e.dead) continue;
        const d = Math.hypot(e.x - t.x, e.y - t.y);
        if (d < bd) { bd = d; best = e; }
      }
      if (best) {
        t.cd = 1 / t.rate;
        t.angle = Math.atan2(best.y - t.y, best.x - t.x);
        st.projs.push({ x: t.x + Math.cos(t.angle) * 12, y: t.y + Math.sin(t.angle) * 12,
          vx: Math.cos(t.angle) * t.projSpeed, vy: Math.sin(t.angle) * t.projSpeed,
          life: 1.6, dmg: t.dmg, friendly: true, splash: t.splash || 0, slow: t.slow || 0, color: t.color });
      }
    }
  }
  function updateEnemies(s, dt) {
    const st = s.s;
    for (const e of st.enemies) {
      if (e.dead) continue;
      if (e.hitT > 0) e.hitT -= dt;
      if (e.slow > 0) e.slow -= dt;
      const spd = e.speed * (e.slow > 0 ? 0.4 : 1);
      e.x += spd * dt;
      // reached base
      if (e.x >= st.baseX - 8) {
        e.dead = true; damageBase(s, D.ENEMIES[e.type].dmg);
        if (s.phase !== 'play') return;
      }
    }
    st.enemies = st.enemies.filter(e => !e.dead);
  }
  function updateProjs(s, dt) {
    const st = s.s;
    for (let i = st.projs.length - 1; i >= 0; i--) {
      const p = st.projs[i];
      p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
      let dead = p.life <= 0 || p.x < -10 || p.x > W.w + 10 || p.y < 0 || p.y > W.h;
      if (!dead && p.friendly) {
        for (const e of st.enemies) {
          const t = D.ENEMIES[e.type];
          if (Math.hypot(p.x - e.x, p.y - e.y) < t.r + 4) {
            if (p.splash) {
              for (const e2 of st.enemies) {
                if (!e2.dead && Math.hypot(e2.x - e.x, e2.y - e.y) < p.splash) {
                  e2.hp -= p.dmg; e2.hitT = 0.08; if (p.slow) e2.slow = Math.max(e2.slow, p.slow);
                  if (e2.hp <= 0) killEnemy(s, e2);
                }
              }
            } else {
              e.hp -= p.dmg; e.hitT = 0.08; if (p.slow) e.slow = Math.max(e.slow, p.slow);
              if (e.hp <= 0) killEnemy(s, e);
            }
            dead = true; break;
          }
        }
      }
      if (dead) st.projs.splice(i, 1);
    }
  }

  function step(s, inp, dt) {
    dt = Math.min(dt, 0.05);
    const st = s.s; if (!st) return;
    if (s.phase === 'title') return;
    if (['win', 'lose'].includes(s.phase)) {
      for (const pt of st.parts) { pt.t -= dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt; }
      st.parts = st.parts.filter(p => p.t > 0);
      if (s.msgT > 0 && s.msgT < 900) s.msgT -= dt;
      return;
    }
    st.time += dt;
    if (inp.selectType) { st.selected = inp.selectType; inp.selectType = null; }
    if (inp.placeX != null) { placeTurret(s, inp.placeX, inp.placeY); inp.placeX = null; }
    if (s.phase !== 'play') return;
    // wave spawning: countdown only when field is clear
    if (st.spawnQueue.length === 0 && st.enemies.length === 0) {
      st.waveT -= dt;
      if (st.waveT <= 0) {
        if (st.wave < D.WAVES) {
          st.wave++; st.spawnQueue = waveComp(st.wave); st.spawnT = 0;
          toast(s, `WAVE ${st.wave}/${D.WAVES}`);
          st.waveT = 7;
        } else {
          s.phase = 'win'; toast(s, `SIEGE REPELLED — SCORE ${s.score}`); s.msgT = 999;
        }
      }
    }
    if (st.spawnQueue.length) {
      st.spawnT -= dt;
      if (st.spawnT <= 0) { st.spawnT = rand(0.5, 1.1); spawnEnemy(s, st.spawnQueue.shift()); }
    }
    updateTurrets(s, dt); updateEnemies(s, dt); updateProjs(s, dt);
    for (const pt of st.parts) { pt.t -= dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt; }
    st.parts = st.parts.filter(p => p.t > 0);
    if (s.msgT > 0 && s.msgT < 900) s.msgT -= dt;
    if (st.shake > 0) st.shake = Math.max(0, st.shake - dt * 20);
  }
  return { create, start, step, canPlace, placeTurret };
})();
if (typeof module !== 'undefined') module.exports = SIM;
