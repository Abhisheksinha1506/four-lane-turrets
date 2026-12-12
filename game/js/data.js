'use strict';
// prototype-stage build). Space/combat theme; "siege suggests
// wave-defense or assault gameplay" per docs. Everything else
const DATA = (() => {
  const WORLD = { w: 640, h: 400 };
  // lanes enemies walk (left -> right toward base)
  const LANES = [70, 160, 250, 340];
  const BASE = { x: 600, hp: 20, maxHp: 20 };
  const TURRETS = {
    laser:  { name: 'Laser',  cost: 50,  dmg: 8,  rate: 3,  range: 110, color: '#40c4ff', projSpeed: 500 },
    cannon: { name: 'Cannon', cost: 90,  dmg: 25, rate: 0.8,range: 130, color: '#ff7043', projSpeed: 320, splash: 30 },
    frost:  { name: 'Frost',  cost: 70,  dmg: 4,  rate: 1.5,range: 100, color: '#b3e5fc', projSpeed: 380, slow: 2.5 },
  };
  const ENEMIES = {
    drone:   { hp: 20, speed: 45, dmg: 1, bounty: 8,  r: 8,  color: '#ef5350' },
    fighter: { hp: 45, speed: 35, dmg: 1, bounty: 14, r: 10, color: '#ff9800' },
    capital: { hp: 160, speed: 22, dmg: 3, bounty: 40, r: 15, color: '#ab47bc' },
    swarm:   { hp: 8,  speed: 70, dmg: 1, bounty: 4,  r: 6,  color: '#ffd54f' },
  };
  const WAVES = 8;
  const BUILD = { minX: 60, maxX: 560, minY: 40, maxY: 370, spacing: 34 };
  const START_CREDITS = 120;
  return { WORLD, LANES, BASE, TURRETS, ENEMIES, WAVES, BUILD, START_CREDITS };
})();
if (typeof module !== 'undefined') module.exports = DATA;
