const clamp = (n) => Math.min(1, Math.max(0, n));
const fraction = (n) => n - Math.floor(n);
const slowWind = (t) => Math.sin(t*.16) + .36*Math.sin(t*.48);

export function createWeather(paint, motion, roomImage) {
  const seeds = Array.from({length: 130}, () => ({
    x: Math.random(), y: Math.random(), size: Math.random(), speed: Math.random(), phase: Math.random()
  }));
  const flakes = seeds.slice(0, 94);
  const runners = seeds.slice(12, 38);
  const airborne = seeds.slice(49, 112);
  const ripples = seeds.slice(85);
  const clinging = seeds.slice(0, 29);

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
    const gust = .18 + .09*slowWind(t);
    for (const f of airborne) {
      const near = f.speed*f.speed;
      const p = fraction(f.y+t*(.22+near*1.07));
      const x = pane.x+fraction(f.x+t*(.021+near*.067))*pane.w;
      const y = pane.y+p*pane.h;
      const length = (3+near*9+f.size*f.size*12)*k;
      const slope = gust*(.65+near*.67);
      const fade = clamp(p*14)*clamp((1-p)*11);
      paint.strokeStyle='rgba(185,211,228,'+(.025+near*.077)*fade+')';
      paint.lineWidth=(.48+near*.39)*k;
      paint.beginPath();
      paint.moveTo(x,y);
      paint.lineTo(x+length*slope,y+length);
      paint.stroke();
    }
  }

  function lakeRain(t, pane, k) {
    const lake = pane.lake;
    if (!lake) return;
    for (const f of ripples) {
      const phase = fraction(t/(1.3+f.speed*2.9)+f.phase);
      if (phase > .57) continue;
      const age = phase/.57;
      const x=lake.x+f.x*lake.w;
      const y=lake.y+f.y*lake.h;
      const r=(.82+age*(2.5+f.y*4.3))*k;
      const strength = (.075+f.size*.16)*(1-age)**1.68;
      const accent = .60+f.y*.40;
      paint.lineWidth=(.46+f.y*.29)*k;
      paint.strokeStyle='rgba(193,219,238,'+strength*accent+')';
      paint.beginPath();
      paint.ellipse(x,y,r,r*(.095+f.y*.145),-.05,.1,Math.PI*fraction(f.phase+.31)+.75);
      paint.stroke();
      if (age < .20 && f.size > .69) {
        const height=(1-age/.2)*1.5*k;
        paint.fillStyle='rgba(199,222,239,'+strength*.7+')';
        paint.fillRect(x+.18*k,y-height,.63*k,height);
      }
    }
  }

  function lens(x,y,w,h,fade,bend) {
    paint.save();
    paint.beginPath();
    paint.ellipse(x,y,w,h,-.14,0,Math.PI*2);
    paint.clip();
    // Two samples imitate the refracted view through the bead and its dark edge.
    paint.globalAlpha=.89*fade;
    paint.drawImage(roomImage,x-3*w+bend,y-3*h,6*w,6*h,x-1.6*w,y-1.6*h,3.2*w,3.2*h);
    paint.fillStyle='rgba(28,50,62,.32)';
    paint.fillRect(x-w,y-h,w*2,h*2);
    paint.restore();
    paint.strokeStyle='rgba(216,235,248,'+fade*.48+')';
    paint.lineWidth=Math.max(.35,w*.24);
    paint.beginPath();
    paint.ellipse(x-w*.1,y+h*.06,w*.75,h*.81,-.14,.28,2.38);
    paint.stroke();
    if (w>1.3) {
      paint.strokeStyle='rgba(21,46,61,'+fade*.43+')';
      paint.beginPath();
      paint.ellipse(x,y,w*.94,h*.94,-.14,3.05,5.72);
      paint.stroke();
    }
  }

  function windowRunoff(t, pane, k) {
    if (!roomImage.complete || !roomImage.naturalWidth) return;
    for (const f of clinging) {
      const p=fraction(f.phase+t/(7+f.speed*18));
      const volume=.37+.65*Math.sin(Math.PI*p);
      const x=pane.x+pane.w*(.025+f.x*.95);
      const y=pane.y+pane.h*(.035+f.y*.92);
      const fade=.34*clamp(p*6)*clamp((1-p)*7);
      const w=(.54+f.size*1.3)*k*volume;
      lens(x,y,w,w*(1.12+f.speed*.24),fade,.8*k);
    }
    for (const f of runners) {
      const p=fraction(f.y+t/(6+f.speed*13));
      if (p>.82) continue;
      const f0=p/.82;
      const advance=(phase)=>.31*phase+.69*phase**2.05;
      const drift=(phase)=>Math.sin(phase*10+f.phase*11)*(1.2+f.size*2.1)*k;
      const x0=pane.x+pane.w*(.025+f.x*.95);
      const distance=pane.h*(.21+f.speed*.49);
      const startY=pane.y+pane.h*(.025+f.phase*.58);
      const x=x0+drift(f0);
      const y=startY+advance(f0)*distance;
      if (y>pane.y+pane.h-6*k) continue;
      const swell=1+.22*Math.sin(Math.PI*2*(f0*2.4+f.phase))+.17*f0;
      const w=(.65+f.size*f.size*2.28)*k*swell;
      const h=(1.04+f.size*2.55)*k*swell;
      const fade=clamp(p*16)*clamp((.82-p)*12);
      const tail=Math.max(0,f0-(.09+f.size*.15));
      const backY=startY+advance(tail)*distance;

      const line=paint.createLinearGradient(x,backY-1,x,y+h);
      line.addColorStop(0,'rgba(201,220,236,0)');
      line.addColorStop(.58,'rgba(204,224,240,'+fade*.10+')');
      line.addColorStop(.89,'rgba(207,227,242,'+fade*(.17+f.size*.12)+')');
      line.addColorStop(1,'rgba(224,238,251,'+fade*.31+')');
      paint.strokeStyle=line;
      paint.lineWidth=w*.85;
      paint.lineCap='round';
      paint.beginPath();
      for (let i=0;i<6;i++) {
        const phase=tail+(f0-tail)*i/5;
        const px=x0+drift(phase), py=startY+advance(phase)*distance;
        if (i===0) paint.moveTo(px,py);
        else paint.lineTo(px,py);
      }
      paint.stroke();
      lens(x,y,w,h,fade,1.15*k);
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
      lakeRain(t,pane,k);
      windowRunoff(t,pane,k);
    } else winter(t,pane,k);
    paint.restore();
  }

  return {draw};
}
