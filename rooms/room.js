import { createEffects } from './effects.js';
import { rooms } from './rooms.js';
import { createStove } from './stove.js';
import { createWeather } from './weather.js';

const byId = (id) => document.getElementById(id);
const scene = document.querySelector('.scene');
const roomImage = document.querySelector('.room');
const canvas = document.querySelector('.effects');
const paint = canvas.getContext('2d');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const portrait = matchMedia('(max-aspect-ratio: 4/5)');
const id = document.documentElement.dataset.room;
const room = rooms[id];
const storm = id === 'storm';
const ladle = byId('ladle');
const whisk = byId('whisk');
const stoveButton = byId('stove-switch');
const quiet = byId('quiet');
const pourButton = byId('pour');
const mute = byId('mute');
const slider = byId('volume');
const auto = byId('automatic');
const thunder = byId('thunder');
const fullscreen = byId('fullscreen');
const settings = byId('settings');
const settingsButton = byId('settings-button');
const effects = createEffects(paint, motion, byId('temperature'));
const stove = createStove(paint, motion, id, roomImage);
const weather = createWeather(paint, motion, roomImage);
const anchors = [[ladle, document.createElement('span')], [whisk, document.createElement('span')]];
for (const [control, anchor] of anchors) {
  anchor.className = 'prop-anchor';
  anchor.setAttribute('aria-hidden', 'true');
  anchor.hidden = true;
  anchor.addEventListener('click', () => control.click());
  scene.append(anchor);
}
const splashTime = 2.49;
const pourEnd = 4.7;
const clearTime = 33;
const clamp = (n, low = 0, high = 1) => Math.min(high, Math.max(low, n));
const mix = (a, b, t) => a + (b - a) * t;
const random = (a, b) => mix(a, b, Math.random());
const sign = storm ? -1 : 1;
let placement, scale, ox, oy, pixelRatio;
let entered = false, muted = false, activePour = null, lastPour = -Infinity;
let autoTimer, thunderTimer, ritualTimer;
let ritual = null;
let whiskAction = null;
let weatherHold = 0, weatherDepth = 1;
let fuelAdded = -Infinity;
let lastAction = -Infinity;
let stokesUntil = 0;
let whiskTake = 0;
let audio, master, readiness, buffers, fireTone, fireGain;
const ambienceGain = [];
let nextPour = Math.random() < .5 ? 2 : 1;
let nextThunder = 0;
let rumble;
let lastFrame = 0;

const key = 'loyly.weather.' + id;
try {
  const saved = JSON.parse(localStorage.getItem(key) || '{}');
  slider.value = Number.isFinite(saved.volume) ? clamp(saved.volume, 0, 100) : 60;
  auto.checked = saved.auto !== false;
  muted = saved.muted === true;
  quiet.checked = saved.quiet === true;
  if (thunder) thunder.checked = saved.thunder !== false;
} catch {
  // The room works when storage is unavailable.
}

function saveSettings() {
  try {
    localStorage.setItem(key, JSON.stringify({
      volume: +slider.value, auto: auto.checked, muted, thunder: thunder?.checked, quiet: quiet.checked
    }));
  } catch {
    // Settings still apply for this visit.
  }
}

function updateSoundControls() {
  const label = muted ? 'Unmute sound' : 'Mute sound';
  mute.title = label;
  mute.setAttribute('aria-label', label);
  mute.setAttribute('aria-pressed', muted);
  mute.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10v4h4l5 4V6l-5 4H4"/>' +
    (muted ? '<path d="m16 10 5 5m0-5-5 5"/>' : '<path d="M16 9a4 4 0 0 1 0 6m2.5-8a7 7 0 0 1 0 10"/>') + '</svg>';
  byId('level').value = slider.value + '%';
  if (master) master.gain.setTargetAtTime(muted ? 0 : (+slider.value / 100) ** 1.35, audio.currentTime, .08);
}

function showSoundError() {
  const status = byId('sound-error');
  status.textContent = 'Sound could not start. Reload the room to try again.';
  status.hidden = false;
}

async function audioBytes(file) {
  const response = await fetch(new URL('./assets/' + file + '.mp3', import.meta.url));
  if (!response.ok) throw new Error('Audio download failed');
  return response.arrayBuffer();
}

async function decode(file) {
  return audio.decodeAudioData(await audioBytes(file));
}

const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
let decoder;
try {
  if (Offline) decoder = new Offline(1, 1, 44100);
} catch {
  // The live audio context can decode the prefetched bytes instead.
}
const pourPrefix = storm ? 'pour' : 'winter-pour';
const cueSounds = new Map(['whisk-1','whisk-2',pourPrefix+'-1',pourPrefix+'-2','stove-cue'].map((name) => {
  const recording = { bytes: audioBytes(name).catch(() => null), buffer: null, pending: null };
  if (decoder) {
    recording.pending = recording.bytes.then(bytes => bytes && decoder.decodeAudioData(bytes.slice(0)))
      .then(buffer => { recording.buffer = buffer; return buffer; })
      .catch(() => null);
  }
  return [name, recording];
}));

async function readyCue(name) {
  const recording = cueSounds.get(name);
  const decoded = recording.buffer || await recording.pending;
  if (decoded || !audio) return decoded;
  const bytes = await recording.bytes || await audioBytes(name);
  recording.buffer = await audio.decodeAudioData(bytes.slice(0));
  return recording.buffer;
}

function play(buffer, { volume, loop = false, offset = 0, rise = .025, pan = 0, bus = master }) {
  const source = audio.createBufferSource();
  const level = audio.createGain();
  const now = audio.currentTime;
  source.buffer = buffer;
  source.loop = loop;
  level.gain.setValueAtTime(0, now);
  level.gain.setTargetAtTime(volume, now, rise);
  const positioner = audio.createStereoPanner?.();
  source.connect(level);
  if (positioner) {
    positioner.pan.value = pan;
    level.connect(positioner).connect(bus);
  } else level.connect(bus);
  source.onended = () => {
    source.disconnect();
    level.disconnect();
    positioner?.disconnect();
  };
  source.start(now, offset);
  return { source, level, startedAt: now };
}

function startAudio() {
  if (audio) {
    if (audio.state !== 'running') audio.resume().catch(showSoundError);
    return;
  }
  try {
    const Context = window.AudioContext || window.webkitAudioContext;
    audio = new Context();
    master = audio.createGain();
    master.gain.value = 0;
    const limiter = audio.createDynamicsCompressor();
    limiter.threshold.value = -14;
    limiter.knee.value = 14;
    limiter.ratio.value = 4;
    master.connect(limiter).connect(audio.destination);
    audio.resume().catch(showSoundError);
    const tries = new Map();
    const load = (name) => {
      if (!tries.has(name)) tries.set(name, decode(name).catch((error) => {
        showSoundError();
        return null;
      }));
      return tries.get(name);
    };
    if (!decoder) {
      cueSounds.forEach((recording, name) => {
        recording.pending = readyCue(name).catch(() => null);
      });
    }
    room.beds.forEach((bed, i) => {
      load(bed.name).then((recording) => {
        if (recording) ambienceGain[i] = play(recording, { volume: bed.level, loop: true,
          offset: Math.random() * recording.duration, rise: 1.15 }).level.gain;
      });
    });
    fireTone = audio.createBiquadFilter();
    fireTone.type = 'highshelf';
    fireTone.frequency.value = 980;
    fireTone.gain.value = room.fireTone;
    fireTone.connect(master);
    load(room.fire).then((fire) => {
      if (fire) fireGain = play(fire, { volume: room.fireLevel, loop: true,
        offset: Math.random() * fire.duration, rise: 1.2, pan: sign * .18, bus: fireTone }).level.gain;
    });
    readiness = storm ? Promise.all(['thunder-a','thunder-b'].map(load)).then((recordings) => {
      buffers = { thunder: recordings };
    }) : null;
    updateSoundControls();
  } catch {
    showSoundError();
  }
}

function schedulePour() {
  clearTimeout(autoTimer);
  if (!entered || quiet.checked || !auto.checked || document.hidden) return;
  autoTimer = setTimeout(() => {
    if (ritual || activePour || performance.now() - lastAction < 40000) schedulePour();
    else beginPour();
  }, random(240000, 420000));
}

function stopThunder() {
  if (!rumble) return;
  const now = audio.currentTime;
  rumble.level.gain.setTargetAtTime(0, now, .12);
  rumble.source.stop(now + .6);
  rumble = null;
}

function scheduleThunder(first = false) {
  clearTimeout(thunderTimer);
  if (!entered || quiet.checked || !thunder?.checked || document.hidden) return;
  const delay = first ? random(38000, 72000) : random(65000, 155000);
  thunderTimer = setTimeout(() => {
    if (quiet.checked || !thunder.checked || document.hidden) return;
    if (activePour || ritual || whiskAction) {
      scheduleThunder(true);
      return;
    }
    readiness?.then(() => {
      if (!buffers || quiet.checked || !thunder.checked || activePour || ritual || whiskAction || document.hidden) return;
      const selection = buffers.thunder[nextThunder];
      if (!selection) return;
      nextThunder = 1 - nextThunder;
      rumble = play(selection, { volume: random(.20, .29), rise: .42 });
      rumble.source.addEventListener('ended', (event) => {
        if (rumble?.source === event.currentTarget) rumble = null;
      }, { once: true });
    });
    scheduleThunder();
  }, delay);
}

function fadeAction(action) {
  if (!action?.channel) return;
  const { level, source } = action.channel;
  const now = audio.currentTime;
  level.gain.setTargetAtTime(0, now, .05);
  source.stop(now + .27);
}

function startCue(name, stillCurrent, activate) {
  const cached = cueSounds.get(name).buffer;
  if (cached) {
    if (stillCurrent()) activate(cached);
    return;
  }
  readyCue(name).catch(() => {
    showSoundError();
    return null;
  }).then(buffer => { if (stillCurrent()) activate(buffer); });
}

function beginPour() {
  if (!entered) return;
  startAudio();
  stopThunder();
  fadeAction(activePour);
  const event = { start: null, landed: false };
  activePour = event;
  pourButton.classList.add('is-pending');
  lastAction = performance.now();
  nextPour = nextPour === 1 ? 2 : 1;
  startCue(pourPrefix + '-' + nextPour, () => activePour === event, (buffer) => {
    event.start = performance.now();
    pourButton.classList.remove('is-pending');
    if (!buffer || !audio) return;
    event.channel = play(buffer, { volume: room.pourLevel, pan: sign * .17 });
    const now = event.channel.startedAt;
    const impact = now + splashTime;
    duckWeather(now, impact + 5.3, .46);
    if (!ritual) duckFire(impact, impact + 4.5, .82);
  });
  schedulePour();
}

function duckWeather(at, recover, depth) {
  const overlapping = weatherHold > at;
  weatherDepth = overlapping ? Math.min(weatherDepth, depth) : depth;
  weatherHold = Math.max(weatherHold, recover);
  ambienceGain.forEach((gain, i) => {
    const level = room.beds[i].level;
    gain.cancelScheduledValues(at);
    gain.setTargetAtTime(level * weatherDepth, at, .23);
    gain.setTargetAtTime(level, weatherHold, 1.1);
  });
}

function duckFire(at, recover, depth) {
  if (!fireGain) return;
  fireGain.cancelScheduledValues(audio.currentTime);
  fireGain.setTargetAtTime(room.fireLevel * depth, at, .27);
  fireGain.setTargetAtTime(room.fireLevel, recover, .90);
}

function requestWhisk() {
  if (!entered) return;
  startAudio();
  stopThunder();
  fadeAction(whiskAction);
  const action = { requestedAt: performance.now(), visualStart: null, audioStart: null, take: whiskTake };
  lastAction = action.requestedAt;
  whiskTake = 1-whiskTake;
  whiskAction = action;

  const activate = (buffer) => {
    if (whiskAction !== action) return;
    action.visualStart = performance.now();
    if (!buffer || !audio) return;
    action.channel = play(buffer, { volume: room.whiskLevel, pan: sign * -.19, rise: .012 });
    action.audioStart = action.channel.startedAt;
    duckWeather(action.audioStart, action.audioStart + 5.75, .43);
    if (!ritual && !activePour) duckFire(action.audioStart, action.audioStart + 5.7, .75);
  };
  startCue('whisk-' + (action.take+1), () => whiskAction === action, activate);
  scheduleRitual();
}

function whiskTime(action, now) {
  if (action.audioStart === null) {
    return action.visualStart === null ? 0 : (now-action.visualStart)/1000;
  }
  // Estimate the sample at the speakers, so a recorded contact matches its movement.
  const output = audio.getOutputTimestamp?.();
  const audible = output?.performanceTime > 0
    ? Math.min(audio.currentTime, output.contextTime + Math.max(0, now-output.performanceTime)/1000)
    : audio.currentTime;
  return Math.max(0, audible-action.audioStart);
}

function scheduleRitual() {
  clearTimeout(ritualTimer);
  if (!entered || quiet.checked || document.hidden) return;
  ritualTimer = setTimeout(() => {
    const now = performance.now();
    if (ritual || activePour || whiskAction || rumble || now - lastAction < 44000) {
      scheduleRitual();
      return;
    }
    const addWood = now >= stokesUntil && Math.random() < .34;
    if (addWood) beginStove();
    else requestWhisk();
  }, random(156000, 267000));
}

function beginStove() {
  if (!entered) return;
  startAudio();
  stopThunder();
  fadeAction(ritual);
  const step = { start: null };
  lastAction = performance.now();
  ritual = step;
  stokesUntil = lastAction + 430000;
  startCue('stove-cue', () => ritual === step, (buffer) => {
    step.start = performance.now();
    if (!buffer || !audio) return;
    step.channel = play(buffer, { volume: .96, pan: sign * .21 });
    const now = step.channel.startedAt;
    duckWeather(now, now+6.65, .52);
    if (!fireGain) return;
    for (const gain of [fireGain, fireTone.gain]) gain.cancelScheduledValues(now);
    fireGain.setTargetAtTime(room.fireLevel * 1.38, now+.58, .34);
    fireTone.gain.setTargetAtTime(2.1, now+.58, .35);
    fireGain.setTargetAtTime(room.fireLevel, now+5.85, .40);
    fireTone.gain.setTargetAtTime(room.fireTone, now+5.85, .36);
  });
  scheduleRitual();
}

// Contact peaks in the two published whisk recordings, in seconds.
const whiskStrokes = [
  [[1.03,.82],[1.48,.84],[1.96,.93],[2.75,.82],[3.25,1],[3.72,.98],[4.17,.71]],
  [[1.02,.72],[1.48,.83],[1.91,.94],[2.34,1],[2.78,.93],[3.24,.82],[3.74,.90],[4.25,.78]]
];
const ease = (p) => p*p*(3-2*p);

function drawWhisk(t, take, liftingFor = 0) {
  const prop = placement.whisk;
  const k = placement.effectScale;
  const rise = t >= 0 && !motion.matches
    ? ease(clamp((liftingFor-.04)/.76))*ease(clamp((5.72-t)/1.07)) : 0;
  let stroke = 0;
  if (rise) {
    for (const [peak, weight] of whiskStrokes[take]) {
      const since = t-peak;
      if (since < -.16 || since > .25) continue;
      stroke += weight * (since < 0
        ? ease(clamp(1+since/.16))
        : (1-ease(clamp(since/.25))));
    }
  }
  const x = ox + (prop.x + sign*(stroke*20-rise*22)*k)*scale;
  const y = oy + (prop.y + (stroke*29-rise*62)*k)*scale;
  whisk.style.width = prop.width*scale+'px';
  whisk.style.transform = 'translate('+x+'px,'+y+'px) rotate('+((prop.angle - rise*20 + stroke*25)*sign)+
    'deg) scaleX('+sign*(1-.09*stroke)+')';

  if (motion.matches || rise <= 0) return;
  for (const [i, start] of [[0,5.08],[1,5.61]]) {
    const age=t-start;
    if (age<0 || age>.29) continue;
    const leafX = prop.x + (sign > 0 ? .27 : 1.39)*prop.width;
    effects.circle(leafX+sign*(age*11+i*14)*k, prop.y+(-9+i*6+age*age*230)*k,
      (1.45-age*1.1)*k,'rgba(244,214,178,'+(.66*(1-age/.29))+')');
  }
}

function resize() {
  const oldPlacement = placement;
  placement = room[portrait.matches ? 'portrait' : 'wide'];
  const rect = scene.getBoundingClientRect();
  pixelRatio = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(rect.width * pixelRatio);
  canvas.height = Math.round(rect.height * pixelRatio);
  scale = Math.max(rect.width / placement.width, rect.height / placement.height);
  const x = placement.positionX ?? .5;
  roomImage.style.objectPosition = (x*100)+'% 50%';
  ox = (rect.width - placement.width*scale)*x;
  oy = (rect.height - placement.height * scale) / 2;
  if (oldPlacement !== placement) {
    effects.clearSteam();
    const now = performance.now();
    if (now - lastPour < clearTime * 1000) effects.addSteam(lastPour, placement.stones, placement.effectScale);
  }
  const b = placement.bucket, w = placement.whisk;
  const centers = [
    [b.x, b.y-4, placement.ladleWidth*.30, placement.ladleWidth*.23],
    [w.x+(sign>0 ? .33 : 1.30)*w.width, w.y+w.width*.24, w.width*.66, w.width*.55]
  ];
  anchors.forEach(([, anchor], i) => {
    const [x,y,width,height] = centers[i];
    anchor.style.cssText = 'left:'+(ox+x*scale)+'px;top:'+(oy+y*scale)+'px;width:'+
      Math.max(44,width*scale)+'px;height:'+Math.max(44,height*scale)+'px';
  });
  const door=placement.stove.door;
  stoveButton.style.cssText='left:'+(ox+door.x*scale)+'px;top:'+(oy+door.y*scale)+'px;width:'+
    door.w*scale+'px;height:'+door.h*scale+'px';
  draw(performance.now());
}

const travel = [
  [0, 0, -.046, -14],
  [.24, -.018, -.147, -18],
  [.55, -.013, .015, -21],
  [.83, .013, .130, -22],
  [1.12, .050, .033, -16],
  [1.48, .091, -.334, -7],
  [1.77, .188, -.609, -6],
  [2.01, .372, -.865, -11],
  [2.20, .545, -1.104, -25],
  [2.48, .665, -1.166, -37],
  [2.79, .742, -1.093, -29],
  [3.12, .694, -.955, -17],
  [3.65, .465, -.698, -9],
  [4.23, .153, -.273, -10],
  [pourEnd, 0, -.046, -14]
];

function position(t) {
  const { bucket, stones } = placement;
  const next = travel.findIndex((pose) => pose[0] >= t);
  const a = travel[Math.max(next - 1, 0)];
  const b = next > 0 ? travel[next] : a;
  const span = b[0] - a[0];
  const p = span ? clamp((t - a[0]) / span) : 0;
  let values = a;
  if (span) {
    const prev = travel[next - 2] || a;
    const after = travel[next + 1] || b;
    values = [t, ...[1, 2, 3].map((j) => {
      const va = prev === a ? 0 : (b[j] - prev[j]) * span / (b[0] - prev[0]);
      const vb = after === b ? 0 : (after[j] - a[j]) * span / (after[0] - a[0]);
      const p2 = p * p, p3 = p2 * p;
      return (2 * p3 - 3 * p2 + 1) * a[j] + (p3 - 2 * p2 + p) * va +
        (-2 * p3 + 3 * p2) * b[j] + (p3 - p2) * vb;
    })];
  }
  const height = Math.max(bucket.y - stones.y + 25 * placement.effectScale, 120 * placement.effectScale);
  return {
    x: mix(bucket.x, stones.x, values[1]),
    y: bucket.y + values[2] * height,
    angle: values[3] * sign
  };
}

function drawLadle(t) {
  const moving = t > 0 && !motion.matches;
  const pose = position(moving ? t : 0);
  const span = placement.ladleWidth;
  const viewportSpan = span * scale;
  ladle.style.width = viewportSpan + 'px';
  ladle.style.transform = 'translate(' + (ox + pose.x * scale - viewportSpan * .14) + 'px,' +
    (oy + pose.y * scale - viewportSpan * .109) + 'px) rotate(' + pose.angle + 'deg) scaleX(' + sign + ')';

  if (moving && t > .38 && t < 1.33) {
    const angle = pose.angle * Math.PI / 180;
    const edge = (x) => clamp(55 + (placement.bucket.lip - pose.y - (x - .14) * span * Math.sin(angle) * sign) /
      (.2 * span * Math.cos(angle)) * 100, 0, 100);
    ladle.style.clipPath = 'polygon(0 0,100% 0,100% ' + edge(1) + '%,0 ' + edge(0) + '%)';
  } else {
    ladle.style.clipPath = '';
  }
  ladle.classList.toggle('filled', moving && t > 1.02 && t < 2.64);
}

const droplets = Array.from({ length: 108 }, (_, i) => ({
  seed: i * .61803398875 % 1,
  launch: 2.12 + i * .0065,
  duration: mix(.37, .27, i / 107) + (i * .414 % 1) * .065
}));

function drawWater(t) {
  if (motion.matches || t < .47 || t > 3.35) return;
  const { bucket, stones, effectScale: k } = placement;
  for (const delay of [.47, 1.28]) {
    const age = t - delay;
    if (age < 0 || age > .8) continue;
    const p = age / .8;
    paint.strokeStyle = 'rgba(248,210,157,' + .42 * (1 - p) + ')';
    paint.lineWidth = k;
    paint.beginPath();
    paint.ellipse(bucket.x, bucket.y + 5 * k, (4 + 39 * p) * k, (1 + 6 * p) * k, 0, 0, Math.PI * 2);
    paint.stroke();
  }
  if (t < 2.12) return;
  for (const drop of droplets) {
    const p = (t - drop.launch) / drop.duration;
    if (p < 0 || p > 1.31) continue;
    const pose = position(drop.launch);
    const startX = pose.x + sign * 13 * k;
    const endX = stones.x + (drop.seed - .5) * 65 * k;
    const endY = stones.y + Math.sin(drop.seed * 27) * 12 * k;
    if (p <= 1) {
      const previous = Math.max(0, p - .048);
      const y = (f) => mix(pose.y, endY, f) - 46 * k * f * (1 - f);
      paint.strokeStyle = 'rgba(239,221,191,' + (.18 + drop.seed * .34) + ')';
      paint.lineWidth = (1 + drop.seed * 1.25) * k;
      paint.lineCap = 'round';
      paint.beginPath();
      paint.moveTo(mix(startX, endX, previous), y(previous));
      paint.lineTo(mix(startX, endX, p), y(p));
      paint.stroke();
    } else {
      const bounce = (p - 1) / .31;
      effects.circle(endX + (drop.seed - .5) * 48 * bounce * k,
        endY - Math.sin(Math.PI * bounce) * (8 + 22 * drop.seed) * k,
        (.63 + drop.seed) * k, 'rgba(250,220,171,' + .43 * (1 - bounce) + ')');
    }
  }
}

function draw(now) {
  paint.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  paint.clearRect(0, 0, canvas.width / pixelRatio, canvas.height / pixelRatio);
  paint.translate(ox, oy);
  paint.scale(scale, scale);
  const wood = ritual?.start != null ? (now-ritual.start)/1000 : -1;
  if (wood >= 3.23 && fuelAdded < ritual.start) fuelAdded = ritual.start + 3230;
  weather.draw(now, placement.pane, storm, placement.effectScale);
  stove.draw(now, placement.stove, placement === room.portrait ? 'portrait' : 'wide', wood, (now-fuelAdded)/1000);
  effects.drawGauge(now, placement.gauge, room.warm, lastPour);
  if (whiskAction) {
    const elapsed = whiskTime(whiskAction, now);
    drawWhisk(elapsed, whiskAction.take, (now-whiskAction.requestedAt)/1000);
    if (elapsed >= 6.4) whiskAction = null;
  } else drawWhisk(-1, 0);
  if (wood >= 7.15) ritual = null;

  const t = activePour?.start != null ? (now - activePour.start) / 1000 : 0;
  drawLadle(t < pourEnd ? t : 0);
  if (activePour) {
    drawWater(t);
    if (!activePour.landed && t >= splashTime) {
      activePour.landed = true;
      lastPour = activePour.start + splashTime * 1000;
      if (t <= clearTime) effects.addSteam(lastPour, placement.stones, placement.effectScale);
    }
    if (t >= 11) activePour = null;
  }
  effects.drawSteam(now);
}

function tick(now) {
  if (now - lastFrame >= (motion.matches ? 74 : 29)) {
    draw(now);
    lastFrame = now;
  }
  requestAnimationFrame(tick);
}

function setSettings(open) {
  settings.hidden = !open;
  settingsButton.setAttribute('aria-expanded', open);
}

byId('enter').addEventListener('click', (event) => {
  entered = true;
  startAudio();
  for (const name of ['header', 'main-control', 'ladle', 'whisk', 'stove-switch']) byId(name).hidden = false;
  byId('entry').hidden = true;
  for (const [, anchor] of anchors) anchor.hidden = false;
  fullscreen.hidden = !document.fullscreenEnabled;
  if (event.detail === 0) pourButton.focus({ preventScroll: true });
  schedulePour();
  scheduleThunder(true);
  scheduleRitual();
});
mute.addEventListener('click', () => {
  muted = !muted;
  if (!muted) startAudio();
  updateSoundControls();
  saveSettings();
});
slider.addEventListener('input', () => {
  if (+slider.value > 0) muted = false;
  updateSoundControls();
  saveSettings();
});
auto.addEventListener('change', () => {
  schedulePour();
  saveSettings();
});
thunder?.addEventListener('change', () => {
  if (!thunder.checked) stopThunder();
  scheduleThunder(true);
  saveSettings();
});
quiet.addEventListener('change', () => {
  auto.disabled = quiet.checked;
  if (thunder) thunder.disabled = quiet.checked;
  if (quiet.checked) stopThunder();
  schedulePour();
  scheduleThunder(true);
  scheduleRitual();
  saveSettings();
});
settingsButton.addEventListener('click', () => setSettings(settings.hidden));
document.addEventListener('pointerdown', (event) => {
  if (!settings.hidden && !settings.contains(event.target) && !settingsButton.contains(event.target)) setSettings(false);
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !settings.hidden) {
    setSettings(false);
    settingsButton.focus();
  }
});
fullscreen.addEventListener('click', async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    fullscreen.hidden = true;
  }
});
document.addEventListener('fullscreenchange', () => {
  const label = document.fullscreenElement ? 'Exit fullscreen' : 'Enter fullscreen';
  fullscreen.title = label;
  fullscreen.setAttribute('aria-label', label);
  fullscreen.querySelector('path').setAttribute('d', document.fullscreenElement
    ? 'M4 9h5V4m6 0v5h5m0 6h-5v5m-6 0v-5H4'
    : 'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5');
});
pourButton.addEventListener('click', beginPour);
ladle.addEventListener('click', beginPour);
whisk.addEventListener('click', requestWhisk);
stoveButton.addEventListener('click', beginStove);
document.addEventListener('visibilitychange', () => {
  schedulePour();
  scheduleThunder(true);
  scheduleRitual();
});
addEventListener('pagehide', () => { audio?.suspend().catch(() => {}); });
addEventListener('pageshow', (event) => { if (event.persisted && entered) startAudio(); });
addEventListener('resize', resize);
portrait.addEventListener('change', resize);
roomImage.addEventListener('load', resize);
auto.disabled = quiet.checked;
if (thunder) thunder.disabled = quiet.checked;
updateSoundControls();
resize();
requestAnimationFrame(tick);
