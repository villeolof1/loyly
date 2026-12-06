const clamp = (n) => Math.min(1, Math.max(0, n));
const fraction = (n) => n - Math.floor(n);
const slowWind = (t) => Math.sin(t*.16) + .36*Math.sin(t*.48);

export function createWeather(paint, motion, roomImage) {
  const seeds = Array.from({length: 130}, () => ({
    x: Math.random(), y: Math.random(), size: Math.random(), speed: Math.random(), phase: Math.random()
  }));
  const flakes = seeds.slice(0, 94);
  const runners = seeds.slice(12, 43);
  const airborne = seeds.slice(45, 114);

  const stamp = document.createElement('canvas');
  stamp.width = stamp.height = 24;
  const stampPaint = stamp.getContext('2d');
  const soft = stampPaint.createRadialGradient(12,12,0,12,12,12);
  soft.addColorStop(0,'rgba(226,237,251,.9)');
  soft.addColorStop(.33,'rgba(213,231,249,.48)');
  soft.addColorStop(1,'rgba(191,216,240,0)');
  stampPaint.fillStyle=soft;
  stampPaint.fillRect(0,0,24,24);

  function winter(t, pane, k) {
    for (const f of flakes) {
      const near=f.size**1.8;
      const speed=(.031+near*.104)*(.65+.7*f.speed);
      const vertical=fraction(f.y+t*speed);
      const across=fraction(f.x+t*(.004+near*.012)+(.007+near*.026)*slowWind(t+f.phase*9));
      const x=pane.x+across*pane.w+Math.sin(t*(.9+f.speed*1.6)+f.phase*31)*(2+near*10)*k;
      const y=pane.y+vertical*pane.h;
      const r=(.85+near*4.15)*k;
      const fade=clamp(vertical/.085)*clamp((1-vertical)/.085)*clamp(across/.045)*clamp((1-across)/.045);
      paint.globalAlpha=(.20+near*.39)*fade;
      paint.drawImage(stamp,x-r,y-r*.87,r*2,r*1.74);
    }
    paint.globalAlpha=1;
  }

  function fallingRain(t, pane, k) {
    const wind=slowWind(t)*.24;
    for (const f of airborne) {
      const p=fraction(f.y+t*(.20+f.speed*f.speed*.95));
      const x=pane.x+fraction(f.x+t*(.014+f.speed*.027))*pane.w;
      const y=pane.y+p*pane.h;
      const length=(4+f.size*f.size*17)*k;
      paint.strokeStyle='rgba(194,219,232,'+(.055+f.size*.11)*clamp(p*12)*clamp((1-p)*12)+')';
      paint.lineWidth=(.48+f.size*.40)*k;
      paint.beginPath();
      paint.moveTo(x,y);
      paint.lineTo(x+length*(.20+wind),y+length);
      paint.stroke();
    }
  }

  function windowRunoff(t, pane, k) {
    if (!roomImage.complete || !roomImage.naturalWidth) return;
    for (const f of runners) {
      const p=fraction(f.y+t/(7+f.speed*17));
      if (p>.78) continue;
      const progress=p/.78;
      const x=pane.x+pane.w*(.025+f.x*.95)+Math.sin(progress*11+f.phase*10)*(1.4+f.size*2.7)*k;
      const y=pane.y+pane.h*(f.phase*.68+progress*(.16+f.speed*.28));
      if (y>pane.y+pane.h-8*k) continue;
      const w=(.65+f.size*1.35)*k, h=(1.1+f.size*2.3)*k;
      const fade=clamp(p*19)*clamp((.78-p)*14);
      const trail=(5+f.speed*20)*k;
      const line=paint.createLinearGradient(x,y-trail,x,y);
      line.addColorStop(0,'rgba(206,225,240,0)');
      line.addColorStop(.82,'rgba(207,227,242,'+fade*(.085+f.size*.16)+')');
      line.addColorStop(1,'rgba(224,238,251,'+fade*.37+')');
      paint.strokeStyle=line;
      paint.lineWidth=w*.61;
      paint.beginPath();
      paint.moveTo(x-1.6*k,y-trail);
      paint.bezierCurveTo(x-1.3*k,y-trail*.71,x+1.4*k,y-trail*.46,x,y);
      paint.stroke();

      paint.save();
      paint.beginPath();
      paint.ellipse(x,y,w,h,-.14,0,Math.PI*2);
      paint.clip();
      paint.globalAlpha=.72*fade;
      paint.drawImage(roomImage,x-3*w,y-3*h,6*w,6*h,x-1.6*w,y-1.6*h,3.2*w,3.2*h);
      paint.restore();
      paint.strokeStyle='rgba(226,242,252,'+fade*.43+')';
      paint.lineWidth=.52*k;
      paint.beginPath();
      paint.ellipse(x-.2*k,y+.22*k,w*.72,h*.80,-.14,.28,2.38);
      paint.stroke();
    }
  }

  function draw(now, pane, storm, k) {
    if (motion.matches) return;
    const t=now/1000;
    paint.save();
    paint.beginPath();
    if (pane.clip) {
      pane.clip.forEach(([x,y],index) => index ? paint.lineTo(x,y) : paint.moveTo(x,y));
      paint.closePath();
    } else paint.rect(pane.x,pane.y,pane.w,pane.h);
    paint.clip();
    if (storm) {
      fallingRain(t,pane,k);
      windowRunoff(t,pane,k);
    } else winter(t,pane,k);
    paint.restore();
  }

  return {draw};
}
