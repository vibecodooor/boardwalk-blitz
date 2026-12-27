import * as T from "three";
import { person } from "./people.js";
import { dockEdge, seaLevel } from "./inlet.js";
import { recoveryTime } from "./activities.js";
import { tau } from "./art.js";

const { clamp, lerp, smoothstep } = T.MathUtils;
// Curves are closed so walkers can turn without snapping or respawning.
const cast = [
  [1, "coffee", 0.08, -5.7, 0.32],
  [2, "watch", -2.94, -2.56, -1.04],
  [3, "phone", 2.72, -5, -0.58],
  [
    4,
    "skate",
    -2.24,
    -8,
    0,
    3.38,
    [
      [1, -7.55],
      [3.9, -9.6],
      [3.96, -20],
      [2, -22],
      [-1.88, -20],
      [-2.25, -11],
    ],
  ],
  [
    5,
    "walk",
    1.56,
    -10,
    0,
    1.14,
    [
      [1.54, -2],
      [0.4, 1],
      [-1.26, -1],
      [-1.17, -14],
      [0.24, -15.5],
      [1.68, -14],
    ],
  ],
  [7, "sit", 5.55, -4.88, -Math.PI / 2],
  [
    8,
    "walk",
    -0.5,
    -13,
    0,
    1.31,
    [
      [-0.55, -2.5],
      [-1.4, -0.14],
      [-2.09, -2.5],
      [-2.04, -18],
      [-0.7, -19],
    ],
  ],
  [10, "watch", -2.86, -14, -1.6],
  [
    6,
    "walk",
    3.86,
    -1,
    0,
    1.46,
    [
      [3.89, -12],
      [2.67, -15],
      [2.4, -3],
      [3.1, 1],
    ],
  ],
  [3, "sit", 5.56, -15.36, -Math.PI / 2],
  [2, "coffee", 2.88, -17, -1.25],
  [1, "watch", 1.82, -16.9, 1.49],
  [
    9,
    "skate",
    0.3,
    -24,
    0,
    3.94,
    [
      [0.5, -17],
      [-1, -15],
      [-1.96, -18.5],
      [-2, -34],
      [0.02, -35],
      [0.12, -29],
    ],
  ],
  [
    5,
    "walk",
    3.75,
    -22,
    0,
    1.23,
    [
      [3.64, -32],
      [2, -34],
      [1.4, -31],
      [1.54, -20],
      [3, -19],
    ],
  ],
  [7, "sit", 5.52, -25, -Math.PI / 2],
  [8, "coffee", -2.73, -26, -0.96],
  [10, "phone", 3.12, -29, -0.62],
  [
    2,
    "walk",
    -1.27,
    -35,
    0,
    1.35,
    [
      [-1, -27],
      [0.73, -26],
      [1.55, -31],
      [1.6, -40],
      [-1.48, -41],
    ],
  ],
  [6, "sit", 5.56, -35.28, -Math.PI / 2],
  [3, "watch", -2.7, -37, -1.47],
  [
    5,
    "walk",
    2.2,
    -40,
    0,
    1.26,
    [
      [3, -32],
      [4.13, -33],
      [4.13, -42],
      [2, -43],
    ],
  ],
  [7, "phone", -2.66, 4, -0.56],
  [
    8,
    "walk",
    2.37,
    6,
    0,
    1.04,
    [
      [0.46, 5],
      [-1.2, 6],
      [-0.33, 8],
      [2.4, 8],
    ],
  ],
];
function route(x, z, points) {
  const path = new T.CatmullRomCurve3(
    [[x, z], ...points].map(([u, v]) => new T.Vector3(u, 0, v)),
    true,
  );
  path.getLength();
  return path;
}
export function populate(scene) {
  return cast.map(([id, activity, x, z, yaw, speed = 0, points], i) => {
    const actor = person(scene, id, activity);
    const path = points ? route(x, z, points) : null;
    const velocity = new T.Vector3(),
      offset = new T.Vector3();
    const reset = () => {
      actor.root.position.set(x, 0, z);
      actor.root.rotation.y = yaw;
      actor.ground.visible = actor.root.visible = true;
      actor.ground.scale.set(1, 1, 1);
      if (actor.prop) {
        actor.root.add(actor.prop);
        actor.prop.visible = true;
        actor.prop.position.set(0, 0, 0);
        actor.prop.rotation.set(0, 0, 0);
      }
      velocity.setScalar(0);
      offset.setScalar(0);
      npc.slide.setScalar(0);
      Object.assign(npc, {
        path,
        speed,
        activity,
        fall: null,
        step: i * 1.93,
        clock: i * 3.13,
        travel: 0,
        attention: 0,
        alarm: null,
        startle: 0,
        concern: 0,
        variation: (i * 0.618034) % 1,
        drop: null,
        dir: i % 2 ? -1 : 1,
        blend: 1,
      });
      advance(npc, 0, true);
    };
    const npc = { ...actor, velocity, offset, slide: new T.Vector3(), reset };
    return npc;
  });
}
// Bias paths sideways before reaching a person, then ease back into the lane.
const tangent = new T.Vector3(),
  normal = new T.Vector3(),
  base = new T.Vector3(),
  previous = new T.Vector3();
function steer(n, dt, crowd, player) {
  normal.set(tangent.z, 0, -tangent.x);
  let shift = 0;
  for (const other of crowd) {
    if (other === n || other.fall?.outcome === "water") continue;
    const p = other.root.position,
      dx = p.x - base.x,
      dz = p.z - base.z;
    const ahead = dx * tangent.x + dz * tangent.z;
    if (ahead < -1.35 || ahead > 2.6) continue;
    // Let crossing traffic clear the lane instead of chasing its current side.
    const lateral = other.fall ? 0 : other.velocity.dot(normal);
    const lookAhead = clamp(ahead / Math.max(1, n.speed), 0, 0.64);
    const across = dx * normal.x + dz * normal.z + lateral * lookAhead;
    const gap = other.fall ? 1.13 : 0.86;
    const clearance =
      Math.max(0, gap - Math.abs(across)) *
      (1 - smoothstep(ahead, 0.47, 2.6)) *
      smoothstep(ahead, -1.35, -0.32);
    if (clearance > Math.abs(shift))
      shift = across > 0.035 ? -clearance : clearance;
  }
  const dx = player.x - base.x,
    dz = player.z - base.z;
  const across = dx * normal.x + dz * normal.z;
  const space = 1 - smoothstep(Math.hypot(dx, dz), 0.38, 1.94);
  if (space > Math.abs(shift)) shift = (across > 0 ? -1 : 1) * space;
  const desired = normal
    .multiplyScalar(shift)
    .sub(n.offset)
    .multiplyScalar(5.7)
    .clampLength(0, n.speed * 0.78);
  n.slide.lerp(desired, 1 - Math.exp(-dt * 9));
  n.offset.addScaledVector(n.slide, dt);
}
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const bearing = (n, p) =>
  wrap(
    Math.atan2(p.x - n.root.position.x, p.z - n.root.position.z) -
      n.root.rotation.y,
  );

function alert(n, source, delay, gain) {
  const a = n.alarm;
  const age = a ? n.clock - a.at : -1;
  if (a && age > 0) {
    // Already concerned: retarget without another startle.
    a.source = source;
    a.hold = Math.max(a.hold, age + 1.1);
  } else if (!a || n.clock + delay < a.at) {
    n.alarm = {
      source,
      gain,
      at: n.clock + delay,
      hold: 1.3 + n.variation * 1.2,
    };
  }
}

function ripple(victim, crowd) {
  const origin = victim.fall.start;
  const witnesses = [],
    unaware = [];
  for (const n of crowd) {
    if (n === victim || n.fall) continue;
    const d = n.root.position.distanceTo(origin);
    if (d > 11) continue;
    const seen = Math.abs(bearing(n, origin)) < 1.5;
    if (d < 2.5 || (seen && d < 7)) {
      const delay =
        0.12 +
        d * 0.035 +
        n.variation * 0.14 +
        (seen ? 0 : 0.18) +
        (n.activity === "phone" ? 0.3 : 0);
      witnesses.push({ n, delay });
      alert(n, victim, delay, clamp(1.15 - d * 0.08, 0.55, 1));
    } else unaware.push(n);
  }
  // One social hop: people notice a neighbour's reaction.
  for (const n of unaware) {
    let delay = Infinity;
    for (const w of witnesses) {
      const d = n.root.position.distanceTo(w.n.root.position);
      if (d < 3.8) delay = Math.min(delay, w.delay + 0.3 + d * 0.06);
    }
    if (delay < Infinity) alert(n, victim, delay + n.variation * 0.2, 0.5);
  }
}

function mood(n, dt) {
  let target = 0;
  n.startle = n.concern = 0;
  const a = n.alarm;
  if (a) {
    const t = n.clock - a.at;
    if (t > a.hold + 1.3) n.alarm = null;
    else if (t > 0) {
      n.startle =
        a.gain * smoothstep(t, 0, 0.12) * (1 - smoothstep(t, 0.2, 0.7));
      n.concern =
        a.gain *
        smoothstep(t, 0.1, 0.45) *
        (1 - smoothstep(t, a.hold, a.hold + 1.3));
      const angle = bearing(n, a.source.root.position);
      // Release before the neck would flip sides behind the body.
      target =
        clamp(angle, -1.08, 1.08) *
        n.concern *
        (1 - smoothstep(Math.abs(angle), 2.1, 2.9));
    }
  }
  n.attention = T.MathUtils.damp(n.attention, target, 10, dt);
}
function advance(n, dt, animate, crowd, player) {
  const { root, path, velocity, activity } = n;
  const skate = activity === "skate";
  n.clock += dt;
  mood(n, dt);
  if (path) {
    n.blend = Math.min(1, n.blend + dt * 1.6);
    const speed =
      n.speed *
      (1 - n.concern * (skate ? 0.22 : 0.44)) *
      n.blend *
      (1 +
        (skate ? 0.13 : 0.045) *
          Math.sin(n.clock * (skate ? tau / 2.1 : 1.75)));
    const distance = speed * dt;
    n.travel = (n.travel + distance) % path.getLength();
    const t = n.travel / path.getLength();
    previous.copy(root.position);
    path.getPointAt(t, base);
    path.getTangentAt(t, tangent);
    if (dt) steer(n, dt, crowd, player);
    root.position.copy(base).add(n.offset);
    root.position.x = clamp(root.position.x, dockEdge + 0.4, 4.82);
    if (dt) velocity.subVectors(root.position, previous).divideScalar(dt);
    else velocity.copy(tangent).multiplyScalar(speed);
    const yaw = Math.atan2(velocity.x, velocity.z);
    const diff = yaw - root.rotation.y;
    root.rotation.y +=
      Math.atan2(Math.sin(diff), Math.cos(diff)) *
      (dt ? 1 - Math.exp(-dt * 12) : 1);
    n.step += (velocity.length() * dt * tau) / n.stride;
  }

  if (animate)
    n.pose(
      n.step,
      path && !skate ? n.blend : 0,
      0,
      null,
      n.clock,
      n.attention,
      0,
      n,
    );
}
export function react(scene, npc, crowd) {
  const f = npc.fall;
  f.fromY = npc.body.position.y;
  npc.snapshot();
  npc.alarm = null;
  npc.startle = npc.concern = npc.attention = 0;
  ripple(npc, crowd);
  if (npc.prop?.parent === npc.root) {
    scene.attach(npc.prop);
    npc.drop = {
      start: npc.prop.position.clone(),
      v: npc.velocity
        .clone()
        .multiplyScalar(0.82)
        .addScaledVector(f.direction, 0.92),
      pitch: npc.prop.rotation.x,
    };
  }
}
function dropped(n, t) {
  if (!n.drop) return;
  const obj = n.prop,
    { start, v, pitch } = n.drop;
  const board = n.activity === "skate";
  obj.position.copy(start).addScaledVector(v, (1 - Math.exp(-t * 1.5)) / 1.5);
  if (obj.position.x < dockEdge) obj.position.y = start.y - 5 * t * t;
  else if (!board) {
    const floor = n.activity === "coffee" ? 0.054 : 0.012;
    obj.position.y = Math.max(floor, start.y + t * 0.87 - 5 * t * t);
    obj.rotation.x = lerp(pitch, -Math.PI / 2, smoothstep(t, 0, 0.64));
  }
  if (t > 1.3) n.drop = null;
}
function fallen(n, dt, animate, water) {
  const f = n.fall,
    p = n.root.position;
  if (f.outcome === "down" && f.age > 1.42) return;
  f.age += dt;
  dropped(n, f.age);
  const t = Math.min(1, f.age / 0.78),
    progress = t * (2 - t);
  p.copy(f.start).addScaledVector(f.direction, f.travel * progress);
  p.x = Math.min(
    lerp(Math.max(4.86, f.start.x), 4.86, smoothstep(t, 0, 0.7)),
    p.x,
  );
  p.z = clamp(p.z, -46, 10);
  const diff = Math.atan2(-f.direction.x, -f.direction.z) - f.angle;
  n.root.rotation.y =
    f.angle +
    Math.atan2(Math.sin(diff), Math.cos(diff)) * smoothstep(t, 0, 0.88) +
    f.twist * 0.24 * Math.sin(t * Math.PI);
  if (f.outcome === "water") {
    p.x = Math.min(p.x, lerp(f.start.x, dockEdge - 1.08, progress));
    n.ground.visible = p.x >= dockEdge;
    const plunge = Math.max(0, f.age - 0.54);
    if (plunge >= 0.21 && plunge - dt < 0.21) water.splash(p, true);
    const drift = Math.max(0, plunge - 0.25);
    p.y =
      Math.max(seaLevel - 0.21, -11.5 * plunge * plunge) +
      Math.sin(drift * 4) * 0.042;
    p.x -= Math.min(1.7, drift * 0.22);
  } else p.x = Math.max(dockEdge + 0.22, p.x);
  if (animate) n.pose(0, 0, 0, f);
  if (f.outcome !== "recover" || f.age < recoveryTime) return;
  // Leave the dropped item where it landed and walk away from the impact.
  n.fall = null;
  n.ground.scale.set(1, 1, 1);
  n.activity = "walk";
  n.speed = 1.19;
  n.blend = n.travel = 0;
  n.offset.setScalar(0);
  n.slide.setScalar(0);
  const x = clamp(p.x, -2.12, 3.64),
    z = p.z,
    dx = x > 1 ? -1.35 : 1.35,
    dz = z < -18 ? 6 : -6;
  n.path = route(p.x, z, [
    [x, z + dz],
    [x + dx, z + dz],
    [x + dx, z],
  ]);
}
export function pedestrians(
  crowd,
  dt,
  animate,
  water,
  camera,
  forward,
  player,
) {
  for (const n of crowd) {
    const pos = n.root.position;
    const depth =
      (pos.x - camera.position.x) * forward.x +
      (pos.z - camera.position.z) * forward.z;
    n.root.visible = depth > -4 && depth < 52;
    if (animate) n.detail(camera.position.distanceTo(pos));
    const sample = animate && (n.root.visible || n.fall);
    if (n.fall) fallen(n, dt, sample, water);
    else advance(n, dt, sample, crowd, player);
  }
}
