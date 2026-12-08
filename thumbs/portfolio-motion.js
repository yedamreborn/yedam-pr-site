(() => {
  'use strict';
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = n => Math.max(0, Math.min(1, n));
  const visible = new Set();
  const lifts = [...document.querySelectorAll('.section-lift')];
  const timeline = document.querySelector('.activity-timeline');
  const milestones = [...timeline.querySelectorAll('li')];
  const track = timeline.querySelector('.activity-track');
  const line = timeline.querySelector('.timeline-draw');
  const base = timeline.querySelector('.timeline-base');
  const score = document.querySelector('.score');
  const ball = document.querySelector('.contact-ball');
  const surface = ball.querySelector('.ball-surface');
  const canvas = ball.querySelector('canvas');
  const toggle = ball.querySelector('button');
  const ctx = canvas.getContext('2d');
  let frame = 0, last = 0, elapsed = 0, paused = false, counted = false;
  let reels = [], tiltX = 0, tiltY = 0, aimX = 0, aimY = 0;
  let timelineStops = [];

  // Truncate an icosahedron: 12 pentagons and 20 hexagons, projected onto a sphere.
  const phi = (1 + Math.sqrt(5)) / 2;
  const unit = p => { const n = Math.hypot(...p); return p.map(v => v / n); };
  const dot = (a, b) => a.reduce((sum, v, i) => sum + v * b[i], 0);
  const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const vertices = [];
  for (const a of [-1, 1]) for (const b of [-phi, phi]) vertices.push([0,a,b], [a,b,0], [b,0,a]);
  const adjacent = (a, b) => Math.abs(Math.hypot(...a.map((v, i) => v-b[i]))-2) < .001;
  const cut = (a, b) => unit(a.map((v, i) => (2*v+b[i])/3));
  const panels = vertices.map(a => ({dark: true, points: vertices.filter(b => adjacent(a,b)).map(b => cut(a,b))}));
  vertices.forEach((a,i) => vertices.forEach((b,j) => {
    if (j <= i || !adjacent(a,b)) return;
    vertices.forEach((c,k) => {
      if (k > j && adjacent(a,c) && adjacent(b,c)) panels.push({dark: false, points: [cut(a,b),cut(b,a),cut(b,c),cut(c,b),cut(c,a),cut(a,c)]});
    });
  }));
  panels.forEach(panel => {
    const center = unit(panel.points.reduce((a,p) => a.map((v,i) => v+p[i]), [0,0,0]));
    const u = unit(cross(center, Math.abs(center[1]) > .9 ? [1,0,0] : [0,1,0]));
    const v = cross(center,u);
    panel.points.sort((a,b) => Math.atan2(dot(a,v),dot(a,u))-Math.atan2(dot(b,v),dot(b,u)));
    // Sample spherical edges once; rotation only transforms these cached points.
    panel.edge = panel.points.flatMap((a,i) => Array.from({length: 10}, (_,j) => {
      const b = panel.points[(i+1)%panel.points.length], t = j/10;
      return unit(a.map((value,k) => value*(1-t)+b[k]*t));
    }));
  });
  function rotate([x,y,z], angle, pitch) {
    const xx = x*Math.cos(angle)+z*Math.sin(angle), zz = z*Math.cos(angle)-x*Math.sin(angle);
    return [xx, y*Math.cos(pitch)-zz*Math.sin(pitch), y*Math.sin(pitch)+zz*Math.cos(pitch)];
  }
  function drawBall() {
    if (!ctx) return;
    const size = canvas.width, s = size/400, radius = 151;
    ctx.setTransform(s,0,0,s,200*s,186*s); ctx.clearRect(-200,-186,400,400);
    const shadow = ctx.createRadialGradient(0,0,4,0,0,108);
    shadow.addColorStop(0,'#00000070'); shadow.addColorStop(1,'#00000000');
    ctx.save(); ctx.translate(0,170); ctx.scale(1,.18); ctx.fillStyle=shadow; ctx.fillRect(-130,-120,260,240); ctx.restore();
    ctx.save(); ctx.beginPath(); ctx.arc(0,0,radius,0,Math.PI*2); ctx.clip();
    ctx.fillStyle='#d5dce8'; ctx.fillRect(-radius,-radius,2*radius,2*radius);
    for (const panel of panels) {
      const points = panel.edge.map(p => rotate(p,.38+elapsed*.12+tiltX,-.22+tiltY));
      if (points.every(p => p[2] < 0)) continue;
      // Clip against the visible hemisphere, retaining its curved silhouette.
      const front = [];
      points.forEach((a,i) => {
        const b = points[(i+1)%points.length];
        if (a[2] >= 0) front.push(a);
        if ((a[2] >= 0) !== (b[2] >= 0)) {
          const t = a[2]/(a[2]-b[2]); front.push(unit(a.map((v,k) => v+(b[k]-v)*t)));
        }
      });
      ctx.beginPath(); front.forEach((p,i) => ctx[i?'lineTo':'moveTo'](p[0]*radius,p[1]*radius)); ctx.closePath();
      ctx.fillStyle = panel.dark ? '#132846' : '#cbd4df'; ctx.fill();
      ctx.strokeStyle='#33445c'; ctx.lineWidth=.85; ctx.stroke();
    }
    const shade = ctx.createRadialGradient(-52,-65,18,12,20,185);
    shade.addColorStop(0,'#ffffff55'); shade.addColorStop(.5,'#647e9b05'); shade.addColorStop(1,'#020b25ed');
    ctx.fillStyle=shade; ctx.fillRect(-radius,-radius,2*radius,2*radius);
    const lightX = 95*Math.cos(elapsed*.28), lightY = 55*Math.sin(elapsed*.28)-40;
    const orange = ctx.createRadialGradient(lightX,lightY,0,lightX,lightY,165);
    orange.addColorStop(0,'#ff924caa'); orange.addColorStop(.32,'#ff671f50'); orange.addColorStop(1,'#ff5a1f00');
    ctx.globalCompositeOperation='screen'; ctx.fillStyle=orange; ctx.fillRect(-radius,-radius,2*radius,2*radius);
    const navy = ctx.createRadialGradient(-lightX,-lightY,0,-lightX,-lightY,145);
    navy.addColorStop(0,'#3568ae99'); navy.addColorStop(1,'#0b173000');
    ctx.fillStyle=navy; ctx.fillRect(-radius,-radius,2*radius,2*radius);
    const gloss = ctx.createRadialGradient(lightX*.45-30,lightY*.6-60,0,lightX*.45-30,lightY*.6-60,44);
    gloss.addColorStop(0,'#ffffff90'); gloss.addColorStop(.2,'#ffffff30'); gloss.addColorStop(1,'#ffffff00');
    ctx.fillStyle=gloss; ctx.fillRect(-radius,-radius,2*radius,2*radius); ctx.restore();
    surface.classList.add('ball-rendered');
  }
  function finishCounters() {
    reels.forEach(({el,reel}) => { reel.remove(); el.classList.remove('metric-rolling'); });
    reels = [];
  }
  function startCounters() {
    if (counted || media.matches || document.hidden) return;
    counted = true;
    reels = [...score.querySelectorAll('strong')].map(el => {
      const final = Number(el.textContent), reel = document.createElement('span');
      reel.className='metric-reel'; reel.setAttribute('aria-hidden','true');
      for (let value = Math.max(1,final-3); value <= final; value++) {
        const row=document.createElement('span'); row.textContent=value; reel.append(row);
      }
      // The original text remains the accessible final value throughout the roll.
      el.append(reel); el.classList.add('metric-rolling');
      return {el,reel,steps:reel.children.length-1,time:0};
    });
  }
  function layoutTimeline() {
    const mobile = matchMedia('(max-width: 700px)').matches;
    const w = track.clientWidth, h = mobile ? milestones.at(-1).offsetTop+10 : 40;
    const svg = track.querySelector('svg');
    svg.setAttribute('viewBox',`0 0 ${mobile?20:w} ${h}`); svg.style.height=h+'px'; svg.style.top='0';
    const points=milestones.map(el => mobile ? [10,el.offsetTop+10] : [el.offsetLeft+5,20]);
    const path=points.map(([x,y],i) => `${i?'L':'M'}${x},${y}`).join(' ');
    base.setAttribute('d',path); line.setAttribute('d',path);
    const axis=mobile?1:0, start=points[0][axis], length=points.at(-1)[axis]-start;
    timelineStops=points.map(p => (p[axis]-start)/Math.max(1,length));
    track.classList.add('timeline-ready');
  }
  function scrollState() {
    lifts.forEach(el => {
      if (!visible.has(el)) return;
      const top=el.getBoundingClientRect().top - (Number.parseFloat(el.style.getPropertyValue('--lift'))||0);
      el.style.setProperty('--lift',(-20*clamp((innerHeight-top)/(innerHeight*.65)))+'px');
    });
    if (visible.has(timeline)) {
      const rect=track.getBoundingClientRect();
      const p=clamp((innerHeight*.82-rect.top)/Math.max(1,rect.height*.85));
      line.style.setProperty('--timeline-offset',String(1-p));
      milestones.forEach((el,i) => el.classList.toggle('is-lit',p>=timelineStops[i]));
    }
  }
  const ballActive = () => !!ctx && visible.has(ball) && !paused;
  function render(now) {
    frame=0;
    if (document.hidden || media.matches) return;
    const dt=last ? Math.min((now-last)/1000,.05) : 0; last=now;
    if (visible.has(score)) {
      startCounters();
      reels.forEach(item => {
        item.time+=dt;
        const p=clamp(item.time/.68);
        item.reel.style.transform=`translateY(${-item.steps*100*(1-(1-p)**3)}%)`;
      });
      if (reels.length && reels.every(item => item.time>=.68)) finishCounters();
    }
    scrollState();
    if (ballActive()) {
      elapsed+=dt; tiltX+=(aimX-tiltX)*.06; tiltY+=(aimY-tiltY)*.06; drawBall();
    }
    if (ballActive() || (visible.has(score) && reels.length)) frame=requestAnimationFrame(render);
    else last=0;
  }
  function schedule() {
    if (!frame && !document.hidden && !media.matches && visible.size) frame=requestAnimationFrame(render);
  }
  function sync() {
    cancelAnimationFrame(frame); frame=0; last=0;
    toggle.disabled=media.matches || !ctx;
    toggle.textContent=media.matches ? '움직임 줄이기 적용' : paused ? '공 모션 재생' : '공 모션 일시정지';
    if (media.matches) {
      finishCounters();
      lifts.forEach(el => el.style.removeProperty('--lift'));
      line.style.removeProperty('--timeline-offset');
      milestones.forEach(el => el.classList.add('is-lit'));
    } else schedule();
    ball.dataset.running=String(!document.hidden && !media.matches && ballActive());
  }
  const observer=new IntersectionObserver(entries => {
    entries.forEach(({target,isIntersecting}) => isIntersecting ? visible.add(target) : visible.delete(target));
    sync();
  });
  [...lifts,timeline,score,ball].forEach(el => observer.observe(el));
  toggle.hidden=!ctx;
  toggle.addEventListener('click',() => { paused=!paused; toggle.setAttribute('aria-pressed',String(paused)); sync(); });
  surface.addEventListener('pointermove',event => {
    if (media.matches || paused || event.pointerType==='touch') return;
    const rect=surface.getBoundingClientRect();
    aimX=((event.clientX-rect.left)/rect.width-.5)*.28;
    aimY=((event.clientY-rect.top)/rect.height-.5)*.22;
  });
  surface.addEventListener('pointerleave',() => { aimX=0; aimY=0; });
  addEventListener('scroll',schedule,{passive:true});
  addEventListener('resize',() => { layoutTimeline(); schedule(); });
  document.addEventListener('visibilitychange',sync);
  media.addEventListener('change',sync);
  if (ctx) canvas.width=canvas.height=Math.round(300*Math.min(devicePixelRatio||1,2));
  layoutTimeline(); sync();
})();
