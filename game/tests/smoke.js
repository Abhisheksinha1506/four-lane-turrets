'use strict';
global.DATA = require('../js/data.js');
const D = global.DATA;
const SIM = require('../js/sim.js');
let pass=0,fail=0;
const ok=(c,m)=>{if(c)pass++;else{fail++;console.log('FAIL:',m)}};
const s=SIM.create();
ok(s.phase==='title','title');
SIM.start(s);ok(s.phase==='play','start');
ok(s.s.credits===D.START_CREDITS,'starting credits');
const NOP={selectType:null,placeX:null,placeY:null};
// place turret in build zone
const px=200,py=120;
ok(SIM.canPlace(s,px,py),'build spot valid');
SIM.step(s,{...NOP,placeX:px,placeY:py},1/60);
ok(s.s.turrets.length===1,'turret placed');
ok(s.s.credits<D.START_CREDITS,'credits spent');
// can't place on lane
ok(!SIM.canPlace(s,300,70),'lane blocked');
// can't place too close
ok(!SIM.canPlace(s,px+10,py),'spacing enforced');
// turret selection
SIM.step(s,{...NOP,selectType:'cannon'},1/60);
ok(s.s.selected==='cannon','select cannon');
// run waves: enemies spawn, turrets kill, credits earned
let guard=0,spawned=false,killed=false;
while(s.phase==='play'&&guard++<300000){
  if(s.s.enemies.length>0)spawned=true;
  if(s.s.kills>0)killed=true;
  if(s.s.credits<D.START_CREDITS+50&&s.s.turrets.length<8){
    // place more turrets opportunistically
    outer: for(let y=80;y<370;y+=40)for(let x=80;x<560;x+=40){
      if(SIM.canPlace(s,x,y)){SIM.placeTurret(s,x,y);break outer;}
    }
  }
  SIM.step(s,NOP,1/60);
}
ok(spawned,'enemies spawn');
ok(killed,'turrets kill');
ok(['win','lose'].includes(s.phase),'game ends');
ok(s.s.kills>5,'multiple kills');
// base damage path: no turrets -> lose
const s2=SIM.create();SIM.start(s2);
let g2=0;
while(s2.phase==='play'&&g2++<400000)SIM.step(s2,NOP,1/60);
ok(s2.phase==='lose'&&s2.s.baseHp===0,'undefended base falls -> lose');
console.log(`\n${pass} pass, ${fail} fail`);
process.exit(fail?1:0);
