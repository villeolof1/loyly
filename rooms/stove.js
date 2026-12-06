const clamp = (n) => Math.min(1, Math.max(0, n));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);

const loadingPicture = (url) => {
  const img = new Image();
  img.src = new URL(url, import.meta.url);
  return img;
};

export function createStove(paint, motion, room, roomImage) {
  const firebox = loadingPicture('./assets/firebox.webp');
  const log = loadingPicture('./assets/firewood.webp');
  const doors = Object.fromEntries(['wide', 'portrait'].map(view => [
    view, loadingPicture('./assets/' + room + '-door-' + view + '.webp')
  ]));

  function light(x, y, radius, strength, color) {
    const glow = paint.createRadialGradient(x, y, 0, x, y, radius);
    glow.addColorStop(0, 'rgba(' + color + ',' + strength + ')');
    glow.addColorStop(.45, 'rgba(' + color + ',' + strength * .43 + ')');
    glow.addColorStop(1, 'rgba(' + color + ',0)');
    paint.fillStyle = glow;
    paint.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  function boxPath(box) {
    paint.beginPath();
    if (paint.roundRect) paint.roundRect(box.x, box.y, box.w, box.h, [box.w*.045, box.w*.045, box.w*.07, box.w*.07]);
    else paint.rect(box.x, box.y, box.w, box.h);
    paint.clip();
  }

  const tongues = [
    { x: .20, base: .88, height: .33, width: .075, phase: 1.6 },
    { x: .36, base: .81, height: .43, width: .086, phase: 4.2 },
    { x: .53, base: .88, height: .57, width: .093, phase: 2.7 },
    { x: .68, base: .82, height: .45, width: .079, phase: .8 },
    { x: .79, base: .88, height: .29, width: .067, phase: 6.4 }
  ];

  function flame(root, box, t, strength) {
    const life = .66 + .15 * Math.sin(t * (4 + root.phase * .29) + root.phase)
      + .11 * Math.sin(t * 7.3 - root.phase * 2) + .09 * Math.sin(t * 2.1 + root.phase * 3);
    const height = box.h * root.height * life * strength;
    const base = box.y + box.h * root.base;
    const center = (p) => box.x + box.w * (root.x +
      (Math.sin(p * 4.7 - t * 5 + root.phase) * .060 + Math.sin(p * 8.3 - t * 7.1) * .038) * p);
    const width = (p) => box.w * root.width * (.3 + .51 * Math.sin(Math.PI * (p + .08))) *
      (1-p) ** .68 * (1 + .18 * Math.sin(p * 12 - t * 8.1 + root.phase));
    const gradient = paint.createLinearGradient(0, base, 0, base - height);
    gradient.addColorStop(0, 'rgba(255,87,18,.07)');
    gradient.addColorStop(.16, 'rgba(255,188,77,.61)');
    gradient.addColorStop(.34, 'rgba(255,145,35,.58)');
    gradient.addColorStop(.62, 'rgba(250,91,16,.33)');
    gradient.addColorStop(1, 'rgba(245,51,10,0)');
    paint.fillStyle = gradient;
    paint.beginPath();
    for (let i=0;i<=17;i++) {
      const p=i/17;
      paint.lineTo(center(p)-width(p),base-height*p);
    }
    for (let i=17;i>=0;i--) {
      const p=i/17;
      paint.lineTo(center(p)+width(p),base-height*p);
    }
    paint.closePath();
    paint.fill();
  }

  function doorAmount(t) {
    if (motion.matches) return t >= 1.35 && t < 5.84 ? 1 : 0;
    return smooth(clamp((t-.31)/1.20))*smooth(clamp((5.84-t)/.97));
  }

  function drawDoor(sprite, rect, amount) {
    const angle = amount * 1.79;
    const cos = Math.cos(angle);
    const depth = Math.sin(angle);
    const strips = 23;
    const middle = rect.y + rect.h/2;
    paint.save();
    if (cos < 0) paint.filter = 'brightness(.60) saturate(.72)';
    const zoom = (p) => 1/(1-depth*p*.20);
    const project = (p) => rect.x + cos*p*rect.w*zoom(p);
    for (let i=0;i<strips;i++) {
      const p0=i/strips, p1=(i+1)/strips;
      const x=project(p0);
      const width=project(p1)-x;
      if (Math.abs(width) < .07) continue;
      const height=rect.h*zoom((p0+p1)/2);
      const stripWidth = sprite.naturalWidth/strips;
      paint.save();
      paint.translate(x,middle);
      if (width<0) paint.scale(-1,1);
      const overlap=i<strips-1?.34:0;
      paint.drawImage(sprite, i*stripWidth,0,stripWidth+overlap,sprite.naturalHeight,
        0,-height/2,Math.abs(width)+overlap,height);
      paint.restore();
    }
    paint.restore();
    if (Math.abs(cos)<.30) {
      paint.strokeStyle='#2d2119';
      paint.lineWidth=rect.w*.020;
      paint.beginPath();
      paint.moveTo(rect.x,rect.y+rect.h*.035);
      paint.lineTo(rect.x,rect.y+rect.h*.96);
      paint.stroke();
    }
  }

  function addLog(box,t,opened) {
    if (!log.naturalWidth || t<2.37 || opened<=0 || (motion.matches && t<3.23)) return;
    const p=clamp((t-2.37)/.86);
    const x=box.x+box.w*mix(1.46,.53,smooth(p));
    const y=box.y+box.h*mix(.18,.84,p**1.55);
    const w=box.w*mix(1.08,.72,p);
    const h=w*log.naturalHeight/log.naturalWidth;
    paint.save();
    if (p>.78) boxPath(box);
    paint.translate(x,y);
    paint.rotate(mix(-.27,.13,p)-Math.sin(Math.PI*p)*.41);
    paint.globalAlpha=smooth(clamp((t-2.37)/.21))*clamp(opened*2.7);
    paint.filter='brightness('+mix(.47,.80,p)+') saturate(.83)';
    paint.drawImage(log,-w/2,-h/2,w,h);
    paint.restore();
    if (motion.matches || t<3.23 || t>4.5) return;
    paint.save();
    boxPath(box);
    for (let i=0;i<11;i++) {
      const age=t-3.23-i*.023;
      if (age<0 || age>1) continue;
      const seed=i*.618%1;
      const x=box.x+box.w*(.38+seed*.24+(seed-.5)*age*.46);
      const y=box.y+box.h*(.92-age*(.22+.42*seed)+.1*age**2);
      paint.globalAlpha=(1-age)*.61;
      paint.fillStyle='#ffb362';
      paint.fillRect(x,y,1+seed,1+seed);
    }
    paint.restore();
  }

  function draw(now, stove, view, time, fuelAge) {
    const sprite=doors[view];
    const box=stove.glass;
    const reach=doorAmount(time);
    const opened=sprite.naturalWidth && firebox.naturalWidth ? reach : 0;
    const t=now/1000;
    const fresh=smooth(clamp(fuelAge/6))*smooth(clamp((31-fuelAge)/18));
    if (opened>.001) {
      const door=stove.door;
      const sample=stove.sample;
      if (roomImage.complete && roomImage.naturalWidth) {
        paint.save();
        paint.beginPath();
        paint.roundRect(door.x,door.y,door.w,door.h,door.w*.04);
        paint.clip();
        paint.drawImage(roomImage,sample.x,sample.y,sample.w,sample.h,door.x,door.y,door.w,door.h);
        paint.restore();
        paint.strokeStyle='#20120b';
        paint.lineWidth=box.w*.055;
        paint.beginPath();
        paint.roundRect(box.x,box.y,box.w,box.h,box.w*.05);
        paint.stroke();
      }
      paint.save();
      boxPath(box);
      paint.drawImage(firebox,box.x,box.y,box.w,box.h);
      paint.restore();
    }
    if (!motion.matches) {
      paint.save();
      boxPath(box);
      paint.globalCompositeOperation='screen';
      for (const root of tongues) flame(root,box,t,1 + opened*.3 + fresh*.42);
      const flicker=.12+.05*Math.sin(t*4.4)+.034*Math.sin(t*7.8+.5);
      light(box.x+box.w*.55,box.y+box.h*.82,box.w*.55,flicker,'255,106,22');
      paint.restore();
    }
    if (opened>0) {
      paint.save();
      paint.globalCompositeOperation='screen';
      const warmth=opened*(motion.matches?.16:.17+.024*Math.sin(t*5));
      light(box.x+box.w*.5,box.y+box.h*.72,box.w*1.18,warmth,'246,108,32');
      light(box.x+box.w*.65,box.y+box.h*1.8,box.w*1.5,warmth*.50,'228,116,48');
      paint.restore();
      addLog(box,time,opened);
      drawDoor(sprite,stove.door,opened);
    }
  }
  return { draw };
}
