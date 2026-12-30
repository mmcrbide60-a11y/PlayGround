(() => {
  'use strict';
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const W = 960, H = 600;
  const keysDown = new Set();
  const stars = Array.from({length:110}, (_,i)=>({x:(i*197+37)%W,y:(i*113+19)%365,r:i%7===0?1.7:.8,a:.18+(i%5)*.11,p:i*.7}));
  const actions=['FIGHT','ACT','MAGIC','ITEM','SPARE'];
  const party=[{name:'KRIS',hp:52,max:52,color:'#67c8f2'},{name:'SUSIE',hp:76,max:76,color:'#e981cf'},{name:'RALSEI',hp:58,max:58,color:'#8bdb9b'}];
  let tp=20;
  const soul={x:480,y:313,r:7,speed:210,inv:0};
  let phase='title', menu=0, sub=0, hp=186, maxHp=186, enemyHp=48, maxEnemyHp=48, mercy=0, items=2, tired=false;
  let dialogue='The King blocks the way. Choose your action.', timer=0, attackTime=0, wave=0, lastShot=0, bullets=[], particles=[], screenShake=0, hurtFlash=0, selectedTarget='';
  let last=performance.now();
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  let targetCursor=0;
  function syncHp(){hp=party.reduce((sum,p)=>sum+p.hp,0)}
  function nextTarget(){for(let i=0;i<party.length;i++){const p=party[(targetCursor+i)%party.length];if(p.hp>0){targetCursor=(targetCursor+i+1)%party.length;return p}}return null}
  function weakestPartyMember(){return party.reduce((weakest,p)=>p.hp<weakest.hp?p:weakest,party[0])}
  function healPartyMember(amount){const p=weakestPartyMember();p.hp=Math.min(p.max,p.hp+amount);syncHp();return p}
  function text(str,x,y,size=16,color='#f7f3ff',align='left',font='Space Grotesk'){
    ctx.font=`${size}px "${font}", sans-serif`;ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillStyle=color;ctx.fillText(str,x,y);
  }
  function rect(x,y,w,h,color){ctx.fillStyle=color;ctx.fillRect(x,y,w,h)}
  function line(x1,y1,x2,y2,color,width=1){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke()}
  function roundRect(x,y,w,h,r,fill,stroke){ctx.beginPath();ctx.roundRect(x,y,w,h,r);if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=2;ctx.stroke()}}
  function heart(x,y,s,color='#ff587d'){
    ctx.save();ctx.translate(x,y);ctx.scale(s/18,s/18);ctx.beginPath();ctx.moveTo(0,7);ctx.bezierCurveTo(-3,4,-10,-1,-8,-6);ctx.bezierCurveTo(-7,-12,0,-12,0,-6);ctx.bezierCurveTo(2,-12,9,-12,9,-6);ctx.bezierCurveTo(11,-1,4,5,0,9);ctx.closePath();ctx.fillStyle=color;ctx.shadowColor=color;ctx.shadowBlur=10;ctx.fill();ctx.restore();
  }
  function drawBackground(now){
    const g=ctx.createLinearGradient(0,0,0,370);g.addColorStop(0,'#11101f');g.addColorStop(.7,'#171326');g.addColorStop(1,'#21152b');rect(0,0,W,370,g);
    for(const s of stars){ctx.globalAlpha=s.a*(.78+.22*Math.sin(now/850+s.p));rect(s.x,s.y,s.r,s.r,'#e3dafa')}ctx.globalAlpha=1;
    // distant floating shards
    ctx.save();ctx.globalAlpha=.13;ctx.fillStyle='#77709c';for(let i=0;i<8;i++){let x=i*150-20+Math.sin(now/1400+i)*8;ctx.beginPath();ctx.moveTo(x,320);ctx.lineTo(x+37,270+i%3*12);ctx.lineTo(x+48,320);ctx.fill()}ctx.restore();
    rect(0,365,W,235,'#0d0c17');rect(0,365,W,1,'#514362');
    for(let i=0;i<6;i++)line(0,386+i*39,W,386+i*39,'#171522',1);
  }
  function drawEnemy(now){
    if(phase==='title')return;
    const bob=Math.sin(now/500)*5;
    ctx.save();ctx.translate(480,134+bob);
    // shadow
    ctx.globalAlpha=.28;ctx.fillStyle='#000';ctx.beginPath();ctx.ellipse(0,75,64,11,0,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;
    // mantle silhouette
    ctx.fillStyle='#45365d';ctx.beginPath();ctx.moveTo(-44,5);ctx.lineTo(-54,57);ctx.lineTo(-24,43);ctx.lineTo(0,66);ctx.lineTo(25,43);ctx.lineTo(54,56);ctx.lineTo(43,1);ctx.closePath();ctx.fill();
    // pixelated hood
    ctx.fillStyle='#332642';ctx.fillRect(-42,-33,84,54);ctx.fillRect(-32,-45,64,15);ctx.fillRect(-50,-22,10,35);ctx.fillRect(40,-22,10,35);
    ctx.fillStyle='#705477';ctx.fillRect(-34,-37,68,6);ctx.fillRect(-42,-17,8,20);ctx.fillRect(34,-17,8,20);
    // shadowed face and spade insignia
    ctx.fillStyle='#111325';ctx.fillRect(-28,-20,56,35);ctx.fillStyle='#f0c878';ctx.fillRect(-16,-5,9,5);ctx.fillRect(7,-5,9,5);ctx.fillStyle='#fff0c8';ctx.fillRect(-14,-4,4,3);ctx.fillRect(9,-4,4,3);
    ctx.fillStyle='#d5a861';ctx.fillRect(38,25,5,35);ctx.fillRect(32,56,17,5);ctx.fillStyle='#b88ce8';ctx.beginPath();ctx.moveTo(40,13);ctx.bezierCurveTo(20,0,31,-12,40,-5);ctx.bezierCurveTo(49,-12,60,0,40,13);ctx.fill();ctx.fillRect(37,8,6,9);
    // little sparks
    ctx.fillStyle='#c9a7f4';ctx.fillRect(-58,-38,3,3);ctx.fillRect(53,-29,3,3);ctx.fillRect(37,-54,2,2);
    ctx.restore();
    text('THE KING',72,42,12,'#b9aecb','left','DM Mono');text('OF SPADES',72,60,10,'#777087','left','DM Mono');
    text('HP',763,40,10,'#928ba1','left','DM Mono');roundRect(791,32,103,13,2,'#262333');roundRect(793,34,99*Math.max(0,enemyHp/maxEnemyHp),9,1,enemyHp<14?'#f1908a':'#d6a957');text(`${enemyHp} / ${maxEnemyHp}`,895,58,10,'#aaa2b5','right','DM Mono');
    // tiny mercy meter
    text('RESOLVE',763,77,9,'#81798e','left','DM Mono');roundRect(818,72,76,6,2,'#262333');roundRect(820,74,72*mercy/100,2,1,'#83d9bb');
  }
  function drawArena(){
    const x=260,y=225,w=440,h=145;rect(x,y,w,h,'#080810');ctx.strokeStyle=phase==='enemy'?'#f5f0ff':'#bcb4c8';ctx.lineWidth=3;ctx.strokeRect(x,y,w,h);
    if(phase==='enemy'){
      for(const b of bullets){ctx.save();ctx.translate(b.x,b.y);ctx.rotate(b.angle||0);if(b.type==='spark'){ctx.fillStyle='#ffe29a';ctx.fillRect(-5,-5,10,10);ctx.fillStyle='#fff6d5';ctx.fillRect(-2,-2,4,4)}else{ctx.fillStyle=b.color||'#73e7d2';ctx.beginPath();ctx.arc(0,0,b.r,0,Math.PI*2);ctx.fill();ctx.fillStyle='#e0fff8';ctx.beginPath();ctx.arc(-1,-1,b.r*.42,0,Math.PI*2);ctx.fill()}ctx.restore()}
      if(soul.inv<=0||Math.floor(timer*12)%2===0)heart(soul.x,soul.y,16);
    }
  }
  function drawPanel(now){
    // dialogue / choice region
    if(phase==='menu'||phase==='act'||phase==='item'||phase==='magic'||phase==='fight'||phase==='enemy'||phase==='victory'||phase==='defeat'){
      party.forEach((p,i)=>{const x=46+i*224;roundRect(x,390,210,43,4,'#151421','#373246');text(p.name,x+10,402,10,p.color,'left','DM Mono');text(`${p.hp} / ${p.max}`,x+197,402,10,'#c9c2d2','right','DM Mono');roundRect(x+10,415,190,6,2,'#302c3a');roundRect(x+11,416,188*Math.max(0,p.hp/p.max),4,1,p.hp/p.max<.3?'#ed7888':p.color)});
      text('TP',730,401,10,'#a69db3','left','DM Mono');roundRect(755,397,159,9,3,'#302c3a');roundRect(757,399,155*tp/100,5,2,'#73d8c0');text(`${tp}%`,914,416,10,'#b9b1c6','right','DM Mono');
      text(dialogue,46,455,18,phase==='victory'?'#a7edcc':'#f8f4ff');
      if(phase==='enemy'){
        text('Keep moving. The box is your whole world for a moment.',46,482,12,'#91899e');
        const pct=clamp(attackTime/7,0,1);roundRect(46,524,868,3,2,'#292635');roundRect(46,524,868*pct,3,2,'#63568a');
      } else if(phase==='menu'){
        text('What will you do?',46,486,12,'#8e879d');
        for(let i=0;i<5;i++){const x=46+i*175,active=i===menu;roundRect(x,531,158,43,5,active?'#272139':'#151421',active?'#a98cff':'#383347');if(active)heart(x+16,552,12);text(actions[i],x+(active?37:16),552,12,active?'#f6dfff':'#9e97ac');if(i===0)text('×',x+135,552,11,'#aaa0b5','center','DM Mono');}
      } else if(phase==='act'||phase==='item'||phase==='magic'){
        const opts=phase==='act'?['Check the king','Compliment his cape','Call for a truce']:phase==='magic'?['Heal prayer  ·  32 TP','Pacify  ·  16 TP']:items>0?['Dark candy  × '+items,'Never mind']:['No items left','Never mind'];
        text(phase==='act'?'Choose an action.':phase==='magic'?'RALSEI’S MAGIC:':'Your pocket:',46,486,12,'#8e879d');
        opts.forEach((v,i)=>{const y=520+i*23;const enabled=phase!=='magic'||i===0||tired;heart(56,y,10,sub===i?'#f1cb75':'#655d70');text(v,75,y,13,sub===i?'#fff1c7':enabled?'#a9a2b3':'#625c6c');});
        text('↑ ↓ choose     ENTER confirm     ESC back',914,562,10,'#777184','right','DM Mono');
      } else if(phase==='fight'){
        text('Time your strike — press ENTER near the center!',46,486,12,'#8e879d');
        roundRect(214,529,532,20,4,'#252231');rect(218,533,524,12,'#171621');rect(454,533,52,12,'#c6a9ff');const mark=218+clamp(timer/1.5,0,1)*524;rect(mark-2,527,4,24,'#fff0bd');
        text('ENTER / Z',480,568,10,'#9b93a9','center','DM Mono');
      } else if(phase==='victory'||phase==='defeat'){
        text(phase==='victory'?'The King sets his weapon aside.':'Your party regroups, ready to try again.',46,486,13,'#aaa3b5');
        roundRect(46,520,189,48,5,'#272139','#a98cff');text('PLAY AGAIN',140,544,13,'#f6dfff','center');text('ENTER to continue',260,545,11,'#777184','left','DM Mono');
      }
    }
  }
  function drawTitle(now){
    rect(0,0,W,H,'#0b0a15');for(const s of stars){ctx.globalAlpha=s.a*(.7+.3*Math.sin(now/650+s.p));rect(s.x,s.y,s.r,s.r,'#e3dafa')}ctx.globalAlpha=1;
    // distant Dark Fountain motif
    ctx.save();ctx.translate(480,190);ctx.shadowColor='#88e7d8';ctx.shadowBlur=35;ctx.fillStyle='#c9f3dc';ctx.beginPath();ctx.arc(0,0,39,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;ctx.fillStyle='#29233d';ctx.beginPath();ctx.arc(16,-12,37,0,Math.PI*2);ctx.fill();ctx.restore();
    text('A SMALL BATTLE UNDER A VERY LARGE SKY',480,78,11,'#938aa8','center','DM Mono');text('DARK WORLD',480,293,42,'#fff4d8','center');text('Kris, Susie & Ralsei face the King of Spades.',480,335,15,'#a59bb3','center');
    const pulse=.75+.25*Math.sin(now/350);text('PRESS ENTER TO BEGIN',480,420,13,`rgba(205,183,255,${pulse})`,'center','DM Mono');
    text('ARROWS / WASD TO MOVE',480,487,10,'#6f687e','center','DM Mono');text('ENTER / Z SELECT     ESC / X BACK',480,508,10,'#6f687e','center','DM Mono');
    roundRect(337,543,286,1,1,'#342c43');text('No right answers. Just the next one.',480,566,11,'#81798e','center');
  }
  function draw(now){ctx.clearRect(0,0,W,H);if(phase==='title'){drawTitle(now);return}drawBackground(now);drawEnemy(now);drawArena();drawPanel(now);if(screenShake>0){screenShake=Math.max(0,screenShake-.7)}}
  function start(){phase='menu';menu=0;party.forEach(p=>p.hp=p.max);syncHp();targetCursor=0;tp=20;enemyHp=maxEnemyHp;mercy=0;tired=false;items=2;bullets=[];soul.x=480;soul.y=313;dialogue='The King blocks the way. Choose your action.'}
  function enemyTurn(){phase='enemy';timer=0;attackTime=0;lastShot=-.2;wave=(wave+1)%3;bullets=[];soul.x=480;soul.y=313;dialogue=['The King sends a ribbon of dark energy.','The King sweeps his blade across the arena.','Spade-shaped sparks gather overhead.'][wave]}
  function endAttack(){bullets=[];if(hp<=0){phase='defeat';dialogue='Your party has fallen. The Dark World grows quiet.';return}phase='menu';menu=0;dialogue=enemyHp<=0?'The King staggers, struggling to keep his balance.':'The King lowers his blade. Your move.'}
  function doAction(){
    if(phase==='title'){start();return}
    if(phase==='victory'||phase==='defeat'){start();return}
    if(phase==='enemy')return;
    if(phase==='menu'){
      if(menu===0){phase='fight';timer=0;dialogue='Kris takes aim. Press again when the bar is centered.'}
      if(menu===1){phase='act';sub=0}
      if(menu===2){phase='magic';sub=0}
      if(menu===3){phase='item';sub=0}
      if(menu===4){if(mercy>=100||enemyHp<=0){phase='victory';dialogue='The King lowers his weapon. You spare him.'}else{dialogue='The King is not ready to stand down.';enemyTurn()}}
      return;
    }
    if(phase==='act'){
      if(sub===0){mercy=clamp(mercy+24,0,100);dialogue='You study the King’s stance. His armor is worn at the edges.'}
      if(sub===1){mercy=clamp(mercy+34,0,100);dialogue='You compliment the King’s cape. He tries not to look pleased.'}
      if(sub===2){mercy=clamp(mercy+42,0,100);dialogue='You ask the King to end the fight peacefully.'}
      if(mercy>=60){tired=true;dialogue='The King’s arms grow heavy. He looks TIRED.'}
      enemyTurn();return;
    }
    if(phase==='magic'){
      if(sub===0){
        if(tp<32){dialogue='Not enough TP for Ralsei’s healing prayer.';phase='menu';menu=2;return}
        tp-=32;const healed=healPartyMember(24);dialogue=`Ralsei heals ${healed.name} for 24 HP.`;enemyTurn();return;
      }
      if(sub===1){
        if(!tired){dialogue='The King is not TIRED enough to pacify.';phase='menu';menu=2;return}
        if(tp<16){dialogue='Not enough TP to cast Pacify.';phase='menu';menu=2;return}
        tp-=16;phase='victory';dialogue='Ralsei casts Pacify. The King falls into a peaceful sleep.';return;
      }
    }
    if(phase==='item'){
      if(sub===0&&items>0){items--;const healed=healPartyMember(18);dialogue=`Dark Candy restores 18 HP to ${healed.name}.`;enemyTurn()}
      else if(sub===1||items===0){phase='menu';menu=2}
      return;
    }
    if(phase==='fight'){
      const accuracy=1-Math.abs(timer-0.75)/0.75;const dmg=Math.round(5+clamp(accuracy,0,1)*13);enemyHp=Math.max(0,enemyHp-dmg);tp=clamp(tp+12,0,100);dialogue=accuracy>.82?'A brilliant strike!':'A glancing hit.';particles.push({x:480,y:130,life:.7});
      if(enemyHp===0){phase='victory';dialogue='The King’s blade clatters to the floor. You win!'}else enemyTurn();
    }
  }
  function back(){if(phase==='act'||phase==='item'||phase==='magic'){phase='menu';dialogue='Choose a command.'}else if(phase==='menu'){menu=0}}
  function move(dx,dy){
    if(phase==='enemy')return;
    if(phase==='menu'){if(dx)menu=(menu+dx+5)%5}
    if(phase==='act'||phase==='item'||phase==='magic'){const count=phase==='act'?3:2;if(dy)sub=(sub+dy+count)%count}
  }
  function keyAction(key){if(key==='ArrowUp'||key==='w'||key==='W'){move(0,-1);return}if(key==='ArrowDown'||key==='s'||key==='S'){move(0,1);return}if(key==='ArrowLeft'||key==='a'||key==='A'){move(-1,0);return}if(key==='ArrowRight'||key==='d'||key==='D'){move(1,0);return}if(key==='Enter'||key===' '||key==='z'||key==='Z'){doAction();return}if(key==='Escape'||key==='x'||key==='X'){back()}}
  window.addEventListener('keydown',e=>{if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key))e.preventDefault();if(!keysDown.has(e.key))keyAction(e.key);keysDown.add(e.key)});
  window.addEventListener('keyup',e=>keysDown.delete(e.key));
  canvas.addEventListener('click',e=>{const r=canvas.getBoundingClientRect(),x=(e.clientX-r.left)*W/r.width,y=(e.clientY-r.top)*H/r.height;if(phase==='title'||phase==='victory'||phase==='defeat'){doAction();return}if(phase==='menu'&&y>500){const i=clamp(Math.floor((x-46)/175),0,4);menu=i;doAction()}else if(phase==='fight')doAction()});
  let touchMoveKey='';
  document.querySelectorAll('[data-key]').forEach(btn=>{
    const key=btn.dataset.key,moveKey=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(key);
    btn.addEventListener('pointerdown',e=>{e.preventDefault();if(moveKey){touchMoveKey=key;keysDown.add(key);btn.setPointerCapture?.(e.pointerId)}else keyAction(key)});
    const release=e=>{if(moveKey){keysDown.delete(key);if(touchMoveKey===key)touchMoveKey=''} };
    btn.addEventListener('pointerup',release);btn.addEventListener('pointercancel',release);btn.addEventListener('lostpointercapture',release);
  });
  function spawn(){
    const t=attackTime;
    if(wave===0){if(t-lastShot>.48&&t<5.4){lastShot=t;const x=285+Math.random()*390;bullets.push({x,y:233,vx:(soul.x-x)*.12+(Math.random()-.5)*25,vy:85+Math.random()*35,r:5,color:'#75e7d4'})}}
    else if(wave===1){if(t-lastShot>.65&&t<5.8){lastShot=t;const fromLeft=Math.floor(t/.65)%2===0;const y=252+Math.random()*95;bullets.push({x:fromLeft?263:697,y,vx:fromLeft?130:-130,vy:(Math.random()-.5)*28,r:6,color:'#f1ca74'})}}
    else if(t-lastShot>.9&&t<5.4){lastShot=t;const x=480;for(let i=0;i<5;i++){const a=Math.PI*.22+i*Math.PI*.14+Math.PI/2;bullets.push({x,y:236,vx:Math.cos(a)*90,vy:Math.sin(a)*90+28,r:5,color:'#bd9aff',angle:a})}}
  }
  function update(dt){
    if(phase==='enemy'){
      const left=keysDown.has('ArrowLeft')||keysDown.has('a')||keysDown.has('A'),right=keysDown.has('ArrowRight')||keysDown.has('d')||keysDown.has('D');
      const up=keysDown.has('ArrowUp')||keysDown.has('w')||keysDown.has('W'),down=keysDown.has('ArrowDown')||keysDown.has('s')||keysDown.has('S');
      const dx=(right?1:0)-(left?1:0),dy=(down?1:0)-(up?1:0),length=Math.hypot(dx,dy)||1;
      soul.x=clamp(soul.x+dx/length*soul.speed*dt,270,690);soul.y=clamp(soul.y+dy/length*soul.speed*dt,235,360);
      attackTime+=dt;timer+=dt;soul.inv=Math.max(0,soul.inv-dt);spawn();
      for(let i=bullets.length-1;i>=0;i--){const b=bullets[i];b.x+=b.vx*dt;b.y+=b.vy*dt;if(b.x<252||b.x>708||b.y<220||b.y>373){bullets.splice(i,1);continue}if(soul.inv<=0&&Math.hypot(soul.x-b.x,soul.y-b.y)<b.r+7){const target=nextTarget();if(target){target.hp=Math.max(0,target.hp-2);syncHp()}soul.inv=.75;screenShake=5;hurtFlash=.2;bullets.splice(i,1);if(hp===0){endAttack();break}}}
      if(attackTime>=7)endAttack();
    } else if(phase==='fight'){timer+=dt;if(timer>=1.5)timer=0}
    for(let i=particles.length-1;i>=0;i--){particles[i].life-=dt;if(particles[i].life<=0)particles.splice(i,1)}
  }
  function loop(now){let dt=Math.min(.04,(now-last)/1000);last=now;update(dt);draw(now);requestAnimationFrame(loop)}
  requestAnimationFrame(loop);
})();
