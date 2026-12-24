import * as THREE from 'three';
import { LANDMARKS, SIGNALS } from './geo.js';
import { buildWorld } from './world.js';
import { buildLandmarks } from './landmarks.js';
import { RoadNet } from './roads.js';
import { Collider } from './collision.js';
import { CarPhysics, clampToBounds } from './car-physics.js';
import { nightUniform } from './parts.js';
import { createCarMesh, syncCar } from './car.js';
import { createEffects } from './effects.js';
import { createRain, createReflections } from './rain.js';
import { Weather, WEATHERS, WEATHER_LABEL, WET } from './weather.js';
import { ChaseCamera } from './camera.js';
import { createInput } from './input.js';
import { StreetTracker } from './street-tracker.js';
import { createHud } from './hud.js';
import { createMinimap } from './minimap.js';
import { createTimeOfDay, TIME_LABEL } from './time.js';
import { createAudio } from './audio.js';
import { createMissions } from './missions.js';
import { loadSave, writeSave } from './save.js';
import { createTraffic } from './traffic.js';
import { createSignals } from './signals.js';
import { createWaterGuard } from './water-guard.js';
import { createLife } from './life.js';
import { pushCircle } from './collision.js';
import { distToPolyline } from './geometry.js';
import { createAnnouncer } from './announcer.js';
import { createNokenHunt, NOKEN_TOTAL } from './noken-hunt.js';
import { createChat } from './chat.js';
import { createLeaderboard } from './leaderboard.js';
import { createTitle } from './title.js';
import { createGarage } from './garage.js';
import { createPhoto } from './photo.js';
import { item } from './shop.js';
import { LINES, allClips, clipPath } from './voice-lines.js';
import { enableOffline } from './pwa.js';

const $ = (s) => document.querySelector(s);
const bar = $('#loading .progress i'), loadText = $('#loading p');
const progress = (f, t) => { bar.style.width = Math.round(f * 100) + '%'; if (t) loadText.textContent = t; };

async function loadData() {
  const res = await fetch('data/merauke.json');
  if (!res.ok) throw new Error('Gagal memuat data peta (' + res.status + ')');
  const total = +res.headers.get('content-length') || 0, reader = res.body.getReader(), chunks = [];
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value); got += value.length;
    progress(total ? Math.min(0.7, got / total * 0.7) : Math.min(0.7, got / 8e6), 'Memuat peta Merauke…');
  }
  return JSON.parse(new TextDecoder().decode(await new Blob(chunks).arrayBuffer()));
}

const canvas = $('#game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
const phone = matchMedia('(pointer: coarse)').matches, maxPr = Math.min(devicePixelRatio, phone ? 1.25 : 1.5); // HP: resolusi, bayangan, dan rumput lebih hemat
renderer.setPixelRatio(maxPr);
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xb4cbdc, 160, 950);
const camera = new THREE.PerspectiveCamera(62, 1, 0.5, 1000);
camera.layers.enable(1); // penunjuk misi dan noken; dimatikan saat berfoto
const sun = new THREE.DirectionalLight(0xfff4e0, 2.6);
sun.castShadow = true;
sun.shadow.mapSize.setScalar(phone ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -80, right: 80, top: 80, bottom: -80, near: 1, far: 600 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05;
scene.add(sun, sun.target);

function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

let data;
try { data = await loadData(); }
catch (err) {
  loadText.textContent = 'Gagal memuat peta. Periksa koneksi internet lalu muat ulang halaman.';
  bar.style.background = '#c62828'; bar.style.width = '100%';
  throw err;
}
progress(0.75, 'Membangun kota…');
await new Promise((r) => setTimeout(r));
const net = new RoadNet(data.roads);
const landmarks = buildLandmarks(scene, data, net);
const world = buildWorld(data, scene, landmarks, phone ? 0.45 : 1);
const collider = new Collider([...world.colliderPolys, ...landmarks.colliderPolys]);
progress(1, 'Siap!');

// Mulai di jalan dekat Masjid Raya.
const isMain = (r) => /^(trunk|primary|secondary)$/.test(r.t);
const start = net.nearest(LANDMARKS.masjid.x, LANDMARKS.masjid.z, 400, isMain) || net.nearest(LANDMARKS.masjid.x, LANDMARKS.masjid.z, 3000);
const save = loadSave();
const car = new CarPhysics(start.px, start.pz, start.heading, item('vehicle', save.vehicle));
const carMesh = createCarMesh(save);
scene.add(carMesh);
const chase = new ChaseCamera(camera, carMesh);
const effects = createEffects(scene, renderer, camera);
const rain = createRain(scene, renderer, camera, phone ? 0.5 : 1);
const reflections = createReflections(scene, Float32Array.from(world.lampPositions.flatMap(([x, z, a]) => [x - Math.sin(a) * 2.15, 7.7, z - Math.cos(a) * 2.15])));
const input = createInput(window);
const tracker = new StreetTracker(0.7);

const hud = createHud();
input.on('camera', () => hud.toast(chase.toggle(), 1.5));
const minimap = createMinimap($('#minimap'), data);
input.on('map', () => minimap.setFull(!minimap.isFull));
const tod = createTimeOfDay(renderer, scene, sun, { nightUniform, nightMaterials: [...world.nightMaterials, ...landmarks.nightMaterials], lampPositions: world.lampPositions, carMesh, camera });
input.on('time', () => hud.toast(TIME_LABEL[tod.next()], 2));
const audio = createAudio();
const weather = new Weather(save.weather);
for (const t of ['pagi', 'malam', 'senja']) { tod.set(t, true); renderer.compile(scene, camera); } // siapkan semua shader sekarang supaya tidak tersendat saat ganti waktu; layar masuk = senja
const title = createTitle({ camera, scene, car, carMesh });
audio.setMuted(save.muted); audio.setVolume(save.volume);
hud.setMoney(save.money);
input.on('time', () => { save.time = tod.current; writeSave(save); });
const nextWeather = () => { save.weather = WEATHERS[(WEATHERS.indexOf(save.weather) + 1) % WEATHERS.length]; weather.setMode(save.weather); writeSave(save); };
input.on('weather', () => { nextWeather(); hud.toast('Cuaca: ' + WEATHER_LABEL[save.weather], 2, 'rain'); });
const missions = createMissions({ scene, net, hud, audio, save, data, getTime: () => tod.current });
input.on('interact', () => missions.interact(car));
const signals = createSignals(scene, net);
const traffic = createTraffic(scene, net, signals);
const hunt = createNokenHunt({ scene, net, data, hud, audio, save });
createChat();
const board = createLeaderboard({ save });
const life = createLife(scene, net, data);
input.on('horn', (on) => audio.horn(on));
const unlockAudio = () => audio.unlock();
addEventListener('keydown', unlockAudio); addEventListener('pointerdown', unlockAudio);
const landmarkMarkers = [
  ...SIGNALS.map((s) => ({ ...s, kind: 'lampu' })),
  ...Object.entries(LANDMARKS).map(([kind, l]) => ({ ...l, kind })),
  ...(data.pois.tuguLibra ? [{ x: data.pois.tuguLibra[0], z: data.pois.tuguLibra[1], kind: 'tugu' }] : []),
];
const markerBuf = [...landmarkMarkers];
// Suara pemandu: nama jalan baru + sapaan di tempat terkenal.
const announcer = createAnnouncer([
  ...Object.entries(LANDMARKS).map(([kind, l]) => ({ ...l, text: LINES[kind] })),
  ...(data.pois.tuguLibra ? [{ x: data.pois.tuguLibra[0], z: data.pois.tuguLibra[1], r: 60, text: LINES.tugu }] : []),
], { gap: 4 });
input.on('reset', () => {
  const n = net.snap(car.x, car.z);
  if (n) { car.x = n.px; car.z = n.pz; car.heading = n.heading; }
  car.speed = 0; car.lat = 0;
});
// Layar awal: tombol Mulai membuka audio (wajib gestur pengguna) + sapaan TTS.
const startBtn = $('#start');
$('#loading').classList.add('ready');
enableOffline(allClips(data.roads, [...Object.values(LANDMARKS).map((l) => l.name), 'Tugu Libra']).map((c) => clipPath(c.voice, c.text)));
startBtn.hidden = false; startBtn.focus();
let started = false;
startBtn.addEventListener('click', () => {
  started = true;
  audio.unlock(); audio.crank();
  if (phone) document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => {}); // layar penuh di HP bila didukung
  $('#loading').classList.add('gone'); document.body.classList.remove('title');
  title.end(); chase.from(car); tod.set(save.time);
  hud.showDialog('Merauke', LINES.hello, 5); audio.say(LINES.hello);
}, { once: true });

// Menu jeda.
let paused = false;
const garageBtn = $('#garageBtn'), albumBtn = $('#albumBtn'), fotoBtn = $('#fotoBtn'), weatherBtn = $('#weather'), pauseEl = $('#pause'), muteBtn = pauseEl.querySelector('[data-act="mute"]'), vol = $('#volume');
const renderPause = () => {
  muteBtn.setAttribute('aria-checked', !save.muted);
  vol.value = save.volume; weatherBtn.lastChild.textContent = WEATHER_LABEL[save.weather]; garageBtn.querySelector('.val').textContent = car.spec.name; albumBtn.querySelector('.val').textContent = photo.count();
  const avg = save.delivered ? (save.starsSum / save.delivered).toFixed(1).replace('.', ',') : '–';
  pauseEl.querySelector('.stats').innerHTML = [['Uang', 'Rp ' + save.money.toLocaleString('id-ID')], ['Antaran', save.delivered], ['Bintang', avg], ['Paket NOKEN.ID', save.nokenRuns], ['Noken', `${hunt.found}/${NOKEN_TOTAL}`]].map(([k, v]) => `<div><b>${v}</b><span>${k}</span></div>`).join('');
};
const setPause = (on) => {
  if (!started || garage.on || photo.on || paused === on) return;
  paused = on; pauseEl.hidden = !on; input.paused = on;
  input.releaseAll(); audio.setPaused(on);
  if (on) renderPause();
};
const garage = createGarage({ scene, sun, camera, canvas, carMesh, save, tod, onClose(changed) {
  car.spec = item('vehicle', save.vehicle); hud.setMoney(save.money); input.paused = false; audio.setPaused(false);
  chase.apply(); if (changed) audio.crank();
} });
const openGarage = () => {
  if (!started) return;
  setPause(false); input.releaseAll(); input.paused = true; audio.setPaused(true);
  car.speed = 0; car.lat = 0; chase.apply(false); garage.open(car);
};
garageBtn.addEventListener('click', openGarage); input.on('garage', openGarage);
const photo = createPhoto({ renderer, scene, camera, canvas, collider, save, onClose() { hud.setMoney(save.money); input.paused = false; audio.setPaused(false); chase.apply(); } });
const openPhoto = (album) => {
  if (!started) return;
  setPause(false); input.releaseAll(); input.paused = true; audio.setPaused(true);
  chase.apply(false); photo.open(car, album);
};
fotoBtn.addEventListener('click', () => openPhoto(false)); input.on('photo', () => openPhoto(false)); albumBtn.addEventListener('click', () => openPhoto(true));
input.on('pause', () => (garage.on ? garage.close() : photo.on ? photo.back() : setPause(!paused)));
document.addEventListener('visibilitychange', () => { if (document.hidden) setPause(true); });
pauseEl.querySelector('[data-act="resume"]').addEventListener('click', () => setPause(false));

// Bagikan: menu bagikan bawaan HP bila ada, kalau tidak salin link ke clipboard.
$('#share').addEventListener('click', async (e) => {
  e.currentTarget.blur();
  const url = location.origin + location.pathname, text = 'Ayo jalan-jalan keliling Merauke!';
  try {
    if (navigator.share) return await navigator.share({ title: document.title, text, url });
    await navigator.clipboard.writeText(url);
    hud.toast('Link game disalin. Tempel ke WhatsApp atau medsos!', 3);
  } catch (err) {
    if (err?.name !== 'AbortError') window.prompt('Salin link ini:', url); // clipboard diblokir
  }
});
muteBtn.addEventListener('click', () => { save.muted = !save.muted; audio.setMuted(save.muted); writeSave(save); renderPause(); });
weatherBtn.addEventListener('click', () => { nextWeather(); renderPause(); });
vol.addEventListener('input', () => { save.volume = +vol.value; audio.setVolume(save.volume); writeSave(save); });

document.body.classList.toggle('touch', matchMedia('(pointer: coarse)').matches);
// Tombol layar (atas + sentuh): pointer → input.press, sama seperti keyboard.
for (const b of document.querySelectorAll('[data-hold], #topbar [data-act], #touch [data-act]')) {
  const name = b.dataset.hold || b.dataset.act;
  const down = (e) => { e.preventDefault(); b.classList.add('on'); input.press(name, true); };
  const up = () => { if (!b.classList.contains('on')) return; b.classList.remove('on'); input.press(name, false); };
  b.addEventListener('pointerdown', down);
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, up);
  b.addEventListener('contextmenu', (e) => e.preventDefault());
}

let photoTip = false, offRoad = false, shore = Infinity, roadCheck = 0, clock = 0, crashSpeed = 0;
const shores = [...data.coast, ...data.water.filter((w) => w.river)].map((w) => w.p); // garis pantai dan tepi Sungai Maro: tempat ombak terdengar
const keepDry = createWaterGuard(data, net, landmarks.decks); // Sungai Maro: hanya dermaga yang bisa dilewati
function resolveBuildings(c) {
  keepDry(c);
  const hit = collider.resolve(c.x, c.z, c.spec.r);
  if (!hit.hit) return;
  const before = Math.abs(c.speed);
  c.x = hit.x; c.z = hit.z; c.applyHit(hit.nx, hit.nz);
  if (before > 4 && before - Math.abs(c.speed) > 2) crashSpeed = Math.max(crashSpeed, before);
}
const glassLight = new THREE.Color(), LAMP_GLOW = new THREE.Color(0xffcf96);
let last = performance.now(), fpsTime = 0, fpsFrames = 0, raiseAt = 0;
// Turunkan resolusi bila fps rendah (laptop/HP lemah). Tidak aktif saat tab tersembunyi.
function adaptQuality(dt) {
  fpsTime += dt; fpsFrames++;
  if (fpsTime < 3) return;
  const fps = fpsFrames / fpsTime; fpsTime = 0; fpsFrames = 0;
  const pr = renderer.getPixelRatio();
  if (fps < 8 || document.hidden) return; // tab sedang ditahan browser, bukan GPU lemah
  if (fps < 48 && pr > 0.75) { raiseAt = clock + 60; renderer.setPixelRatio(Math.max(0.75, pr - 0.25)); resize(); }
  else if (fps > 58 && pr < maxPr && clock > raiseAt) { renderer.setPixelRatio(Math.min(maxPr, pr + 0.25)); resize(); }
}
renderer.setAnimationLoop((now) => {
  const dt = Math.min(0.25, (now - last) / 1000); last = now; clock += dt;
  adaptQuality(dt);
  if (garage.on) { garage.update(dt, car); renderer.render(scene, camera); return; }
  if (photo.on) { // dunia berhenti; langit dan hujan tetap mengikuti kamera
    photo.update(car); tod.update(dt, car.x, car.z); rain.update(dt, weather.rain, carMesh, tod.nightLevel);
    reflections.update(weather.wet, weather.rain, tod.nightLevel, car, traffic.agents, input.state.brake, camera);
    renderer.render(scene, camera); return;
  }
  if (paused) { renderer.render(scene, camera); return; }
  if (!started) { syncCar(carMesh, car, 0, 0, dt); tod.update(dt, car.x, car.z); world.update(dt, car.x, car.z); title.update(dt); renderer.render(scene, camera); return; }
  input.update(dt);
  let crashed = false;
  const sky = weather.update(dt); car.wet = weather.wet;
  if (sky.turn) { const text = sky.turn === 'mulai' ? LINES.hujan : LINES.reda; hud.toast(text, 4, 'rain'); audio.say(text, { interrupt: false }); }
  if (sky.thunder) audio.thunder(sky.thunder);
  car.step(dt, input.state, offRoad, resolveBuildings);
  if (crashSpeed) { audio.crash(crashSpeed / 20); crashed = true; crashSpeed = 0; }
  // kendaraan NPC dan rusa: dorong mobil pemain keluar (lingkaran)
  const deer = life.deer;
  for (let i = 0; i <= traffic.agents.length; i++) {
    const a = traffic.agents[i] || deer;
    if (!a || (a.alive === false)) continue;
    const p = pushCircle(car.x, car.z, car.spec.r, a.x, a.z, a === deer ? 0.9 : a.r);
    if (!p.hit) continue;
    const before = Math.abs(car.speed);
    car.x = p.x; car.z = p.z; car.applyHit(p.nx, p.nz);
    if (before > 4) { audio.crash(before / 25); crashed = true; }
  }
  for (const w of life.people) { // warga: mobil tertahan, tanpa bunyi tabrakan
    if (!w.alive) continue;
    const p = pushCircle(car.x, car.z, car.spec.r, w.x, w.z, 0.4);
    if (p.hit) { car.x = p.x; car.z = p.z; car.applyHit(p.nx, p.nz); }
  }
  missions.update(dt, car, crashed);
  if (started) hunt.update(dt, car);
  board.tick();
  signals.update(dt);
  traffic.update(dt, car, audio);
  life.update(dt, car, weather.rain);
  audio.drive(dt, car.box, car.speed, Math.abs(car.speed) > 8 ? car.slip : 0, offRoad, weather.wet, car.spec.sound);
  audio.traffic(traffic.agents, car);
  audio.ambience(dt, tod.nightLevel, shore, car.speed, weather.rain);
  audio.rain(weather.rain, chase.cabin && carMesh.userData.closed, carMesh.userData.cockpit.wipe);
  [car.x, car.z] = clampToBounds(car.x, car.z);
  if ((roadCheck -= dt) <= 0) {
    roadCheck = 0.2;
    const n = net.nearest(car.x, car.z, 15);
    offRoad = !n || n.dist > n.road.w / 2 + 1;
    const near = photo.near(car); fotoBtn.querySelector('.dot').hidden = !near;
    if (near && !photoTip && !save.album.length && clock > 12) { photoTip = true; hud.toast('Ada tempat terkenal di dekatmu. Tekan tombol foto untuk mengisi album!', 5, 'foto'); }
    shore = Math.min(...shores.map((p) => distToPolyline(car.x, car.z, p)));
    const label = tracker.update(net.streetLabel(car.x, car.z), clock);
    if (label) hud.showStreet(label);
    const say = started && announcer.update(clock, car.x, car.z, tracker.shown);
    if (say) {
      if (!say.startsWith('Jalan ')) hud.toast(say, 3);
      audio.say(say, { interrupt: false });
    }
  }
  syncCar(carMesh, car, input.state.steer, input.state.brake, dt, offRoad);
  chase.update(dt, car, input.state.steer, offRoad);
  effects.update(dt, car, offRoad, sun, tod.nightLevel);
  WET.uWet.value = weather.wet; WET.uRain.value = weather.rain; WET.uTime.value = clock % 600;
  rain.update(dt, weather.rain, carMesh, tod.nightLevel);
  reflections.update(weather.wet, weather.rain, tod.nightLevel, car, traffic.agents, input.state.brake, camera);
  carMesh.userData.cockpit.rain(dt, weather.rain, glassLight.copy(scene.fog.color).lerp(LAMP_GLOW, 0.1 * tod.nightLevel)); // malam: butir di kaca menangkap cahaya lampu
  tod.setRain(weather.rain, weather.flash);
  hud.setSpeed(car.speed * 3.6, car.box);
  markerBuf.length = landmarkMarkers.length;
  markerBuf.push(...missions.markers());
  minimap.draw(car, missions.route, markerBuf);
  tod.update(dt, car.x, car.z);
  world.update(dt, car.x, car.z);
  landmarks.update(dt, tod.nightLevel);
  renderer.render(scene, camera);
});
window.__game = { car, net, renderer, scene, data, camera, tod, audio, hud, missions, traffic, life, signals, weather, garage, photo, save, carMesh, chase };
