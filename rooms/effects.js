const clamp = (n, low = 0, high = 1) => Math.min(high, Math.max(low, n));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);

export function createEffects(paint, motion, temperature) {
  let previousTemperature;
  let clouds = [];
  function circle(x, y, radius, fill) {
    paint.fillStyle = fill;
    paint.beginPath();
    paint.arc(x, y, radius, 0, 2 * Math.PI);
    paint.fill();
  }

  function gaugeFace() {
    const face = document.createElement('canvas');
    face.width = face.height = 144;
    const c = face.getContext('2d');
    c.translate(72, 72);
    const rim = c.createLinearGradient(-36, -44, 44, 44);
    rim.addColorStop(0, '#9d6d3e');
    rim.addColorStop(.38, '#49301e');
    rim.addColorStop(.75, '#20140e');
    rim.addColorStop(1, '#714626');
    for (const [radius, fill] of [[61,'#190e09'],[59,rim],[52,'#211910'],[48,'#c7ae86']]) {
      c.beginPath();
      c.arc(0, 0, radius, 0, Math.PI * 2);
      c.fillStyle = fill;
      c.fill();
    }
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    for (let mark = 0; mark <= 120; mark += 5) {
      const angle = dialAngle(mark);
      const major = mark % 20 === 0;
      const x = Math.cos(angle), y = Math.sin(angle);
      c.beginPath();
      c.moveTo(x * 44, y * 44);
      c.lineTo(x * (major ? 38 : 41), y * (major ? 38 : 41));
      c.strokeStyle = major ? '#432c1d' : '#73533a';
      c.lineWidth = major ? 1.5 : .85;
      c.stroke();
      if (major) {
        c.fillStyle = '#40291b';
        c.font = 'bold 9px Georgia';
        c.fillText(mark, x * 30, y * 30);
      }
    }
    c.fillStyle = '#513323';
    c.font = '12px Georgia';
    c.fillText('°C', 0, 20);
    const glass = c.createLinearGradient(-49, -55, 33, 54);
    glass.addColorStop(0, '#fff3d144');
    glass.addColorStop(.55, '#fff3d100');
    glass.addColorStop(1, '#74451e38');
    c.beginPath();
    c.arc(0, 0, 48, 0, Math.PI * 2);
    c.fillStyle = glass;
    c.fill();
    return face;
  }

  function dialAngle(value) {
    return (140 + value * 260 / 120) * Math.PI / 180;
  }

  const face = gaugeFace();

  function drawGauge(now, gauge, warm, lastPour) {
    const t = now / 1000;
    const elapsed = (now - lastPour) / 1000;
    const response = elapsed > 7 && elapsed < 125
      ? 1.65 * (1 - Math.exp(-(elapsed - 7) / 11)) * Math.exp(-(elapsed - 7) / 42)
      : 0;
    const value = warm + Math.sin(t / 49) * 2 + Math.sin(t / 19) * .8 + response;
    const rounded = Math.round(value);
    if (rounded !== previousTemperature) {
      temperature.value = rounded + ' °C';
      previousTemperature = rounded;
    }
    paint.save();
    paint.translate(gauge.x, gauge.y);
    paint.scale(gauge.size / 102, gauge.size / 102);
    paint.shadowColor = '#100802c4';
    paint.shadowBlur = 7;
    paint.shadowOffsetY = 3;
    paint.drawImage(face, -51, -51, 102, 102);
    paint.shadowColor = 'transparent';
    paint.rotate(dialAngle(value));
    paint.fillStyle = '#884821';
    paint.beginPath();
    paint.moveTo(-8, -2);
    paint.lineTo(27, 0);
    paint.lineTo(-8, 2);
    paint.closePath();
    paint.fill();
    circle(0, 0, 3.1, '#4d3021');
    circle(0, 0, 1.3, '#d6a664');
    paint.restore();
  }

  function steamTexture(variant) {
    const stamp = document.createElement('canvas');
    stamp.width = stamp.height = 160;
    const c = stamp.getContext('2d');
    for (let i = 0; i < 28; i++) {
      const angle = i * 2.39996 + variant;
      const distance = Math.sqrt((i + 1) / 28) * 47;
      const x = 80 + Math.cos(angle) * distance;
      const y = 80 + Math.sin(angle) * distance * .85;
      const radius = 17 + 10 * (.5 + .5 * Math.sin(i * 3.1 + variant));
      const fog = c.createRadialGradient(x, y, 0, x, y, radius);
      fog.addColorStop(0, 'rgba(235,222,204,.18)');
      fog.addColorStop(.38, 'rgba(225,213,198,.095)');
      fog.addColorStop(1, 'rgba(223,211,198,0)');
      c.fillStyle = fog;
      c.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    }
    return stamp;
  }

  const steam = Array.from({ length: 5 }, (_, i) => steamTexture(i * 1.7));

  function addSteam(now, stones, sizeFactor) {
    const puffs = Array.from({ length: 60 }, (_, i) => {
      const firstRush = i < 21;
      const lingering = i >= 45;
      return {
        start: now + (firstRush ? i * 48 : lingering ? 3640 + (i - 45) * 211 : 1050 + (i - 21) * 100)
          + Math.random() * 110,
        x: (Math.random() - .5) * (firstRush ? 100 : 177),
        y: (Math.random() - .5) * 16,
        speed: firstRush ? mix(47, 69, Math.random())
          : lingering ? mix(17, 26, Math.random()) : mix(24, 45, Math.random()),
        drift: lingering ? mix(-19, 9, Math.random()) : mix(-26, 13, Math.random()),
        size: firstRush ? mix(49, 92, Math.random()) : mix(55, 116, Math.random()),
        time: firstRush ? mix(9, 14, Math.random())
          : lingering ? mix(19, 23, Math.random()) : mix(14, 19, Math.random()),
        spin: mix(-.16, .17, Math.random()),
        density: firstRush ? .63 : lingering ? .33 : .41,
        stones, sizeFactor, stamp: steam[i % steam.length]
      };
    });
    clouds.push(...puffs);
  }

  function drawSteam(now) {
    clouds = clouds.filter((puff) => now - puff.start < puff.time * 1000);
    for (const puff of clouds) {
      const age = (now - puff.start) / 1000;
      if (age < 0) continue;
      const still = motion.matches;
      const t = age / puff.time;
      const rise = still ? 58 : 216 * (1 - Math.exp(-puff.speed * age / 196)) + age * 3.4;
      const x = puff.stones.x + puff.sizeFactor * (puff.x * (.32 + t) +
        (still ? 0 : puff.drift * age + Math.sin(age * .83 + puff.x) * rise * .28));
      const y = puff.stones.y + (puff.y - rise) * puff.sizeFactor;
      const size = (puff.size + (still ? 40 : 25 * age / (1 + age * .023))) * puff.sizeFactor;
      paint.save();
      paint.translate(x, y);
      if (!still) paint.rotate(puff.spin * age);
      paint.globalAlpha = (still ? .27 : puff.density) * smooth(clamp(age * 2.3)) * (1 - t) ** 1.28;
      paint.drawImage(puff.stamp, -size / 2, -size * .5, size, size);
      paint.restore();
    }
  }

  return { circle, drawGauge, addSteam, drawSteam,
    clearSteam: () => { clouds = []; } };
}
