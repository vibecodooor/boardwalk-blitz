import { resetSprint, startSprint, launch, made } from "./records.js";
import { effects } from "./effects.js";
import { marina } from "./marina.js";
import { baskets } from "./hoops.js";
import { gravity } from "./court.js";
import { trajectory, shotPreview } from "./throws.js";
import { populate, pedestrians, react, recast } from "./crowd.js";
import { controls } from "./controls.js";
import { dockEdge, seaLevel, inlet } from "./inlet.js";
import { loadAssets } from "./assets.js";
import * as T from "three";
import { beach } from "./beach.js";
import { basketball, person } from "./people.js";

const $ = (id) => document.getElementById(id);
const sound = effects();
const seed = new URLSearchParams(location.search).get("seed");
let shuffle = Math.random;
if (seed !== null) {
  let state = Number(seed) >>> 0;
  shuffle = () =>
    (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
}
const stamps = [...$("hoops").children];
let wide = false,
  pullBack = 0;
$("view").onclick = () => {
  wide = !wide;
  $("view").setAttribute("aria-pressed", String(wide));
  $("view").textContent = wide ? "Close view" : "Wide view";
};
const clamp = T.MathUtils.clamp;
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(48, 1, 0.08, 220);
const canvas = document.createElement("canvas");
const context = canvas.getContext("webgl2", {
  antialias: true,
  powerPreference: "high-performance",
});
if (!context) {
  document.body.textContent =
    "Boardwalk Blitz needs WebGL 2. Open the game in a browser with hardware acceleration enabled.";
  throw new Error("WebGL 2 unavailable");
}
const renderer = new T.WebGLRenderer({ canvas, context });
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.02;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
document.body.prepend(renderer.domElement);

let player,
  hoops,
  water,
  trackSun,
  crowd = [];
const handBall = basketball(),
  preview = shotPreview(scene);
let mode = "blitz",
  record = 0;
try {
  record = Number(localStorage.getItem("boardwalk.best")) || 0;
} catch {}

const balls = [],
  bits = [];
const trailMaterial = new T.MeshBasicMaterial({
  color: 0xffe491,
  transparent: true,
  opacity: 0.58,
  depthWrite: false,
});
const trailShape = new T.SphereGeometry(1, 8, 6);
const newRound = () => ({
  phase: "ready",
  score: 0,
  combo: 0,
  remaining: 60,
  hits: 0,
  baskets: 0,
  made: new Set(),
  longest: 0,
  chain: 0,
  out: 0,
  throws: 0,
  lastHit: -10,
});
let round = newRound();
const keys = new Set(),
  velocity = new T.Vector2(),
  aim = new T.Vector2();
let trackShot = 0,
  tilt = 0,
  overlook = 0,
  heading = 0,
  deadline,
  yaw = 0,
  pitch = -0.073,
  windup = null,
  shotTime = 0,
  walkCycle = 0,
  gameTime = 0,
  kick = 0,
  popupTime = 0,
  wasPlaying = false;
const input = controls(canvas, {
  aim: moveAim,
  throwBall: shoot,
  look(dx, dy) {
    trackShot = 0;
    yaw += (dx * 3.4) / Math.min(innerWidth, 650);
    pitch = clamp(pitch + (dy * 1.35) / innerHeight, -0.48, 0.21);

    moveAim(innerWidth / 2, innerHeight * 0.49);
    if (player) follow();
  },
});
const { stick } = input;
const forward = new T.Vector3(),
  side = new T.Vector3();
function moveAim(x, y) {
  aim.set((2 * x) / innerWidth - 1, 1 - (2 * y) / innerHeight);
  $("aim").style.left = x + "px";
  $("aim").style.top = y + "px";
  if (player) $("aim").classList.toggle("hot", Boolean(target()));
}
function resize() {
  camera.aspect = innerWidth / innerHeight;
  camera.fov = camera.aspect < 0.85 ? 57 : 48;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(
    Math.min(navigator.maxTouchPoints ? 1.35 : 1.75, devicePixelRatio),
  );
  renderer.setSize(innerWidth, innerHeight);
  moveAim(innerWidth / 2, innerHeight * 0.49);
}
window.addEventListener("resize", resize);
resize();
function follow() {
  const p = player.root.position;
  forward.set(-Math.sin(yaw), 0, -Math.cos(yaw));
  side.set(Math.cos(yaw), 0, -Math.sin(yaw));
  camera.position
    .copy(p)
    .addScaledVector(side, Math.min(0.73, camera.aspect * 0.92))
    .addScaledVector(forward, -3.05 - kick * 0.07 - pullBack * 1.65);
  camera.position.y = 1.92 + 1.07 * overlook + kick * 0.05 + pullBack * 0.52;
  camera.rotation.set(
    pitch - 0.067 - 0.124 * overlook - 0.055 * pullBack + tilt + kick * 0.009,
    yaw,
    0,
    "YXZ",
  );
  player.root.rotation.y = Math.PI + yaw;
  camera.updateMatrixWorld();
}
function reset() {
  resetSprint();
  clearInput();
  round = newRound();
  yaw = 0;
  pitch = -0.073;
  moveAim(innerWidth / 2, innerHeight * 0.49);
  water.reset();
  hoops.reset();
  preview(null);
  player.root.position.set(-Math.min(0.73, camera.aspect * 0.92), 0, 1.3);
  for (const entry of [...balls, ...bits]) scene.remove(entry.obj);
  balls.length = bits.length = 0;
  windup = null;
  shotTime = kick = gameTime = popupTime = walkCycle = 0;
  trackShot = tilt = heading = overlook = 0;
  pullBack = Number(wide);
  recast(crowd, shuffle);
  $("veil").hidden = $("popup").hidden = $("streak").hidden = true;
  $("guide").style.opacity = 1;
  $("pause").disabled = false;
  handBall.visible = true;
  player.bounce.reset();
  player.pose(0, 0);
  follow();
  hud();
}
function hud() {
  const s = Math.min(60, Math.ceil(round.remaining));
  $("time").textContent =
    mode === "free"
      ? "∞"
      : Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
  $("bar").style.transform = "scaleX(" + round.remaining / 60 + ")";
  $("score").textContent = round.score;
  $("best").textContent = record ? "BEST " + record : "";
  stamps.forEach((stamp, i) =>
    stamp.classList.toggle("done", round.made.has(i)),
  );
  $("hoops").setAttribute(
    "aria-label",
    round.made.size + " of " + hoops.count + " hoops scored",
  );
  $("clock").classList.toggle("urgent", mode === "blitz" && s <= 10);
  $("clock").classList.toggle("free", mode === "free");
  $("out").textContent = round.out + " / " + crowd.length + " OUT";
  $("streak").hidden = round.combo < 2;
  $("streak").style.setProperty(
    "--chain",
    Math.max(0, 1 - (gameTime - round.lastHit) / 3),
  );
  $("streak").textContent = "×" + round.combo + " COMBO";
}
function clearInput() {
  keys.clear();
  input.cancel();
  velocity.set(0, 0);
}
function overlay(done) {
  clearInput();
  wasPlaying = round.phase === "playing";
  round.phase = done ? "over" : "paused";
  $("veil").hidden = false;
  $("resume").hidden = done;
  $("mode").textContent = mode === "free" ? "60 SEC BLITZ" : "FREE PLAY";
  $("record").hidden = !(done && round.score > record && mode === "blitz");
  if (!$("record").hidden) {
    record = round.score;
    try {
      localStorage.setItem("boardwalk.best", String(record));
    } catch {}
  }
  $("stats").hidden = !done;
  $("stats").textContent =
    round.baskets +
    (round.baskets === 1 ? " basket · " : " baskets · ") +
    round.longest.toFixed(1) +
    " m longest · ×" +
    round.chain +
    " best combo";
  $("pause").disabled = true;
  $("veil").querySelector("h1").textContent = done
    ? round.out === crowd.length
      ? "BOARDWALK CLEARED"
      : "TIME’S UP!"
    : "PAUSED";
  $("veil").querySelector("p").textContent = done
    ? round.score +
      " points · " +
      round.hits +
      " hits · " +
      round.throws +
      " throws"
    : "Score on all three hoops for a 1,000-point bonus.";
  $("restart").textContent = done ? "PLAY AGAIN" : "RESTART";
  $(done ? "restart" : "resume").focus();
}
function pause() {
  if (!$("leaders").hidden) return $("back").click();
  if (!player || round.phase === "over") return;
  if (round.phase === "paused") {
    deadline = performance.now() + round.remaining * 1000;
    round.phase = wasPlaying ? "playing" : "ready";
    $("veil").hidden = true;
    $("pause").disabled = false;
  } else overlay(false);
}
$("pause").onclick = pause;
$("resume").onclick = pause;
$("restart").onclick = reset;
$("mode").onclick = () => {
  mode = mode === "blitz" ? "free" : "blitz";
  reset();
};
window.addEventListener("blur", () => {
  clearInput();
  if (round.phase === "playing") pause();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && round.phase === "playing") pause();
});
window.addEventListener("keydown", (e) => {
  if (e.code === "KeyV" && !e.repeat && $("veil").hidden) $("view").click();
  if (e.code === "Escape" && !e.repeat) pause();
  if (e.code === "Space" && $("veil").hidden) {
    e.preventDefault();
    if (!e.repeat) shoot();
  }
  if ($("veil").hidden) keys.add(e.code);
});
window.addEventListener("keyup", (e) => {
  keys.delete(e.code);
});
const ray = new T.Raycaster();
function afloat(npc) {
  return (
    npc.fall?.outcome === "water" && npc.fall.tread > 0.9 && npc.fall.dip < 0.44
  );
}
function target() {
  ray.setFromCamera(aim, camera);
  const { origin, direction } = ray.ray;
  let best = null,
    rank = Infinity;
  for (const npc of crowd) {
    if (npc.fall) {
      if (!afloat(npc)) continue;
      const head = npc.head();
      const miss = ray.ray.distanceToPoint(head);
      if (miss < 0.48 + head.distanceTo(origin) * 0.015 && miss < rank) {
        rank = miss;
        best = npc;
      }
      continue;
    }
    const p = npc.root.position;
    const depth = p.clone().sub(origin).dot(forward);
    if (depth < 3.28) continue;
    const at = ray.ray.at(depth / direction.dot(forward), new T.Vector3());
    const dx = Math.abs(at.sub(p).dot(side)),
      dy = Math.abs(at.y - (npc.activity === "sit" ? 0.69 : 0.97));
    const dist = dx + Math.max(0, dy - 0.8) + 0.008 * depth;
    if (dist < 0.39 + depth * 0.009 && dist < rank) {
      rank = dist;
      best = npc;
    }
  }
  return best;
}
function planShot(npc, hoop) {
  const origin = handBall.getWorldPosition(new T.Vector3());
  const depth = npc
    ? (afloat(npc) ? npc.head() : npc.root.position)
        .clone()
        .sub(camera.position)
        .dot(forward)
    : 15;
  const end = ray.ray.at(
    depth / ray.ray.direction.dot(forward),
    new T.Vector3(),
  );
  return { origin, hoop, ...trajectory(origin, end, hoop, npc) };
}
function shoot() {
  if (!player || windup || shotTime > 0 || !$("veil").hidden) return;
  if (round.phase === "ready") {
    if (mode === "blitz") startSprint();
    deadline = performance.now() + round.remaining * 1000;
  }
  round.phase = "playing";
  round.throws++;

  $("guide").style.opacity = 0;
  const npc = target();
  windup = {
    npc,
    hoop: hoops.target(ray.ray, camera),
    ray: ray.ray.clone(),
    age: 0,
    duration:
      handBall.getWorldPosition(new T.Vector3()).y < 0.7 ? 0.175 : 0.112,
  };
  player.bounce.gather();
  preview(null);
}
function release() {
  const shotPlan = windup;
  windup = null;
  sound("throw");
  player.bounce.reset();
  player.pose(
    walkCycle,
    Math.min(1, velocity.length() * 1.7),
    0.83,
    null,
    gameTime,
    0,
    heading,
  );
  ray.ray.copy(shotPlan.ray);
  const { origin, v, range, flight, hoop } = planShot(
    shotPlan.npc,
    shotPlan.hoop,
  );
  trackShot = hoop ? flight : 0;
  const obj = handBall.clone();
  obj.scale.setScalar(1);
  obj.position.copy(origin);
  scene.add(obj);
  const shot = launch(hoop, player.root.position, origin, v);
  balls.push({ obj, v, range, shot, life: 3.1, bounces: 0, hits: 0, trail: 0 });
  shotTime = 0.38;
  handBall.visible = false;
  preview(null);
}
function basket(hoop, ball) {
  round.baskets++;
  sound("net");
  const sweep =
    !round.made.has(hoop.index) && round.made.size + 1 === hoops.count;
  if (!round.made.has(hoop.index)) made(ball.shot, hoop.index);
  round.made.add(hoop.index);
  hoop.rim.material.emissive.set(0x1ce8a4);
  round.longest = Math.max(round.longest, ball.range);
  award(
    hoop.center,
    sweep
      ? "ALL THREE"
      : ball.bank
        ? "OFF THE GLASS"
        : ball.range > 12
          ? "DEEP THREE"
          : "SWISH",
    ball.range > 12 ? 450 : 250,
    sweep ? 1000 : 0,
  );
}
function grunt(n) {
  const high = [1, 3, 5, 6, 11, 12].includes(n.id);
  const variants = high ? [1, 2, 3] : [0, 3, 1];
  n.voice = ((n.voice ?? Math.floor(Math.random() * 3)) + 1) % 3;
  sound(
    "grunt" + variants[n.voice],
    1.53,
    (high ? 1 : 0.75) * (0.93 + n.variation * 0.13),
  );
}
function dunk(n, ball) {
  n.fall.dunkAt = n.fall.age;
  n.fall.dunks = (n.fall.dunks ?? 0) + 1;
  water.splash(n.head(), true);
  sound("impact", 0.77);
  grunt(n);
  ball.life = 0;
  kick = 0.7;
  round.hits++;
  award(n.head(), "DUNK ×" + n.fall.dunks, 75);
}
function impact(npc, ball, headshot) {
  const { position: p } = npc.root;
  const direction = ball.v.clone().setY(0).normalize();
  const travel = 1.75 + ball.obj.position.y * 0.5;
  const overboard = p.x + direction.x * travel < dockEdge + 0.06;
  const outcome = overboard ? "water" : headshot ? "down" : "recover";
  if (outcome !== "recover") round.out++;
  npc.fall = {
    outcome,
    travel,
    age: 0,
    height: ball.obj.position.y,
    start: p.clone(),
    direction,
    twist: Math.sign(ball.v.x) || npc.dir,
    angle: npc.root.rotation.y,
  };
  react(scene, npc, crowd, sound);
  sound("impact");
  grunt(npc);
  ball.hits++;
  ball.v.y = 4.2;
  ball.v.x = ball.v.x * 0.32 + 2.8 * npc.dir;
  ball.v.z *= 0.54;
  kick = 1;
  round.hits++;
  const bonus = headshot
    ? "HEADSHOT"
    : overboard
      ? "OVERBOARD"
      : ball.hits > 1
        ? "DOUBLE"
        : ball.bounces
          ? "BANK SHOT"
          : "";
  award(p, bonus, bonus ? 150 : 100);
}
function award(p, bonus, value, extra = 0) {
  round.combo =
    gameTime - round.lastHit <= 3 ? Math.min(round.combo + 1, 5) : 1;
  round.lastHit = gameTime;
  round.chain = Math.max(round.chain, round.combo);
  const points = value * round.combo + extra;
  round.score += points;
  const screen = p
    .clone()
    .setY(Math.max(p.y + 0.32, 2.12))
    .project(camera);
  const popup = $("popup");
  popup.classList.toggle("basket", value >= 250);
  popup.hidden = false;
  popupTime = 0.86;
  popup.style.left = clamp((screen.x + 1) * 50, 15, 85) + "%";
  popup.style.top = clamp((1 - screen.y) * 50, 24, 76) + "%";
  popup.innerHTML = "<small>" + bonus + "</small>+" + points;
}
const previous = new T.Vector3();
function projectiles(dt) {
  for (let i = balls.length - 1; i >= 0; i--) {
    const ball = balls[i],
      p = ball.obj.position,
      v = ball.v;
    if (ball.life > 1.15 && !ball.hits && (ball.trail -= dt) <= 0) {
      const dot = new T.Mesh(trailShape, trailMaterial);
      dot.position.copy(p);
      dot.scale.setScalar(0.052);
      scene.add(dot);
      bits.push({ obj: dot, life: 0.14 });
      ball.trail = 0.02;
    }
    ball.life -= dt;
    v.y -= gravity * dt;
    previous.copy(p);
    p.addScaledVector(v, dt);
    hoops.collide(ball, previous, basket);
    ball.obj.rotation.x -= dt * 11;
    ball.obj.rotation.z += dt * 3;
    if (p.y < 0.131 && v.y < 0 && p.x >= dockEdge && p.x < 6.2) {
      if (v.y < -1.5) sound("floor", Math.min(0.8, -v.y * 0.085));
      p.y = 0.131;
      v.y *= -0.69;
      v.x *= 0.88;
      v.z *= 0.88;
      ball.bounces++;
    }
    if (p.x < dockEdge) {
      const swimmer = crowd.find(
        (n) => afloat(n) && n.head().distanceToSquared(p) < 0.33 ** 2,
      );
      if (swimmer) dunk(swimmer, ball);
      else if (p.y < seaLevel + 0.05) {
        water.splash(p, false);
        ball.life = 0;
      }
    }
    for (const npc of crowd) {
      if (npc.fall || p.y > 1.97 || p.y < 0.22) continue;
      if (Math.abs(p.z - npc.root.position.z) > 0.65) continue;
      const center = npc.head();
      const high = p.y >= center.y - 0.18;
      const hit = high
        ? p.distanceTo(center) < 0.285
        : Math.hypot(npc.root.position.x - p.x, npc.root.position.z - p.z) <
          0.4;
      if (hit) impact(npc, ball, high);
    }
    if (ball.life <= 0 || p.y < -2 || p.z < -58) {
      scene.remove(ball.obj);
      balls.splice(i, 1);
    }
  }
  for (let i = bits.length - 1; i >= 0; i--) {
    const bit = bits[i];
    bit.life -= dt;
    bit.obj.scale.setScalar(Math.max(0, 0.37 * bit.life));
    if (bit.life <= 0) {
      scene.remove(bit.obj);
      bits.splice(i, 1);
    }
  }
}
function down(a, b) {
  return Number(keys.has(a) || keys.has(b));
}
function tick(dt, animate) {
  gameTime += dt;
  kick = Math.max(0, kick - dt * 5);
  shotTime = Math.max(0, shotTime - dt);
  handBall.visible = shotTime < 0.072;
  const motion = new T.Vector2(
    stick.x + down("KeyD", "ArrowRight") - down("KeyA", "ArrowLeft"),
    stick.y + down("KeyS", "ArrowDown") - down("KeyW", "ArrowUp"),
  ).clampLength(0, 1);
  const p = player.root.position;
  velocity.lerp(motion, 1 - Math.exp(-dt * 13));
  if (!motion.lengthSq() && velocity.lengthSq() < 0.0001) velocity.set(0, 0);
  const oldX = p.x,
    oldZ = p.z;
  p.addScaledVector(side, velocity.x * dt * 2.85).addScaledVector(
    forward,
    -velocity.y * dt * 2.85,
  );
  p.x = clamp(p.x, dockEdge + 0.42, 4.52);
  p.z = clamp(p.z, -38, 7);
  const distance = Math.hypot(p.x - oldX, p.z - oldZ);
  const reverse = velocity.y > 0.08 ? -1 : 1;
  const lastStep = Math.floor(walkCycle / Math.PI);
  walkCycle += (reverse * distance * Math.PI * 2) / player.stride;
  if (Math.floor(walkCycle / Math.PI) !== lastStep) sound("step", 0.39);
  const targetHeading =
    distance > 0 ? Math.atan2(-velocity.x * reverse, Math.abs(velocity.y)) : 0;
  heading = T.MathUtils.damp(heading, targetHeading, 12, dt);
  if (windup) {
    windup.age += dt;
    player.bounce.gather(windup.age / windup.duration);
    if (windup.age >= windup.duration) release();
  } else if (
    player.bounce.tick(
      dt,
      !shotTime &&
        !input.preview &&
        (distance / dt > 0.2 || Math.sin(gameTime * 1.41) > -0.34),
      velocity.x,
    )
  )
    sound("floor", 0.63);
  if (animate)
    player.pose(
      walkCycle,
      Math.min(1, distance / dt / 1.6),
      windup
        ? 0.83 * T.MathUtils.smoothstep(windup.age / windup.duration, 0, 1)
        : Math.sin(2.16 * (shotTime / 0.38) ** 1.8),
      null,
      gameTime,
      0,
      heading,
    );

  handBall.rotation.y = gameTime * 0.43;
  handBall.rotation.x = gameTime * 1.65;
  handBall.scale.setScalar(
    shotTime > 0 ? 1 - T.MathUtils.smoothstep(shotTime, 0, 0.074) : 1,
  );
  pedestrians(crowd, dt, animate, water, camera, forward, p);
  water.tick(gameTime, dt);
  hoops.tick(dt);
  projectiles(dt);
  const ball = balls.at(-1);
  trackShot = Math.max(0, trackShot - dt);
  let desired = 0;
  if (trackShot && ball && !ball.scored && !ball.hits) {
    const p = ball.obj.position,
      c = camera.position;
    const elevation = Math.atan2(p.y - c.y, Math.hypot(p.x - c.x, p.z - c.z));
    desired = clamp(
      elevation - pitch - T.MathUtils.degToRad(camera.fov) * 0.29,
      0,
      0.49,
    );
  }
  pullBack = T.MathUtils.damp(
    pullBack,
    wide ? 1 : velocity.length() * 0.28,
    7,
    dt,
  );
  // Ease above the lip of the pier while following a swimmer.
  let lift = 0;
  for (const n of crowd) {
    if (n.fall?.outcome !== "water") continue;
    const dx = n.root.position.x - p.x,
      dz = n.root.position.z - p.z;
    const range = Math.hypot(dx, dz);
    const facing = (dx * forward.x + dz * forward.z) / Math.max(0.01, range);
    lift = Math.max(
      lift,
      T.MathUtils.smoothstep(facing, 0.45, 0.83) *
        (1 - T.MathUtils.smoothstep(range, 7, 13)) *
        T.MathUtils.smoothstep(n.fall.age, 0.22, 0.93),
    );
  }
  overlook = T.MathUtils.damp(overlook, trackShot ? 0 : lift, 5, dt);
  tilt = T.MathUtils.damp(tilt, desired, desired > tilt ? 18 : 9, dt);
  follow();
  if (gameTime - round.lastHit > 3) round.combo = 0;
  if (popupTime > 0) {
    popupTime -= dt;
    $("popup").style.transform =
      "translate(-50%," + (-70 + (popupTime - 0.86) * 95) + "%) rotate(-7deg)";
    $("popup").style.opacity = clamp(popupTime * 5, 0, 1);
  }
}
async function start() {
  await document.fonts.load("24px Anton");
  await loadAssets();
  player = person(scene, 0);
  crowd = populate(scene);
  player.root.rotation.y = Math.PI;
  player.hand.add(handBall);
  handBall.rotation.z = 0.62;
  trackSun = beach(scene);
  const animateMarina = marina(scene);
  water = inlet(scene, sound);
  hoops = baskets(scene);
  reset();
  let prev = performance.now();
  renderer.setAnimationLoop((now) => {
    const elapsed = Math.max(0, (now - prev) / 1000);
    prev = now;
    if (!$("veil").hidden) return;
    if (round.phase === "playing" && mode === "blitz") {
      round.remaining = Math.max(0, (deadline - now) / 1000);
      if (
        round.remaining === 0 ||
        (round.out === crowd.length && gameTime - round.lastHit > 1.8)
      ) {
        hud();
        overlay(true);
        return;
      }
    }
    const dt = Math.min(0.25, elapsed);
    const steps = Math.ceil(dt / 0.01);
    for (let i = 1; i <= steps; i++) tick(dt / steps, i === steps);
    hud();
    const npc = target();
    const hoop = hoops.target(ray.ray, camera);
    $("aim").classList.toggle("hot", Boolean(npc));
    $("aim").classList.toggle("locked", Boolean(hoop));
    preview(
      !windup && !shotTime && !trackShot && (input.preview || hoop)
        ? planShot(npc, hoop)
        : null,
      gameTime,
    );
    trackSun(player.root.position, gameTime);
    animateMarina(gameTime, camera);
    renderer.render(scene, camera);
    document.getElementById("loading")?.remove();
  });
}
start().catch((e) => {
  document.getElementById("loading").textContent =
    "Could not load the boardwalk. Reopen the complete HTML file.";
  throw e;
});
