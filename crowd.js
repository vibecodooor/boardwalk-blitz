import * as T from "three";
import { person } from "./people.js";
import { dockEdge, seaLevel } from "./inlet.js";
import { recoveryTime } from "./activities.js";
import { tau, oval, group, batch } from "./art.js";

const { clamp, lerp, smoothstep } = T.MathUtils;
// Curves are closed so walkers can turn without snapping or respawning.
const cast = [
  [1, "coffee", 0.08, -5.7, 0.32],
  [13, "watch", -2.94, -2.56, -1.04],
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
  [16, "sit", 5.55, -4.88, -Math.PI / 2],
  [
    14,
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
    12,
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
  [11, "sit", 5.56, -15.36, -Math.PI / 2],
  [7, "coffee", 2.88, -17, -1.25],
  [6, "watch", 1.82, -16.9, 1.49],
  [
    1,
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
    8,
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
  [15, "sit", 5.52, -25, -Math.PI / 2],
  [2, "coffee", -2.73, -26, -0.96],
  [9, "phone", 3.12, -29, -0.62],
  [
    3,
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
  [5, "sit", 5.56, -35.28, -Math.PI / 2],
  [12, "watch", -2.7, -37, -1.47],
  [
    14,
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
  [2, "phone", -2.66, 4, -0.56],
  [
    7,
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
  const used = new Set();
  return cast.map(([id, activity, x, z, yaw, speed = 0, points], i) => {
    const repeat = used.has(id);
    const actor = person(scene, id, activity, repeat ? (i % 2 ? -1 : 1) : 0);
    used.add(id);
    if (repeat) actor.root.scale.set(i % 2 ? 1.095 : 0.94, 0.975, 1);
    const spill = activity === "coffee" ? coffeeSpill(scene) : null;
    const slot = {
      x,
      z,
      yaw,
      speed,
      path: points ? route(x, z, points) : null,
      activity,
    };
    const velocity = new T.Vector3(),
      offset = new T.Vector3();
    const reset = (position = slot, random = null) => {
      const { x, z, yaw, speed, path } = position;
      spill?.reset();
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
        speed: random ? speed * (0.88 + 0.23 * random()) : speed,
        activity,
        fall: null,
        step: random ? random() * tau : i * 1.93,
        clock: random ? random() * 6.5 : i * 3.13,
        travel: random && path ? random() * path.getLength() * 0.45 : 0,
        attention: 0,
        alarm: null,
        startle: 0,
        concern: 0,
        variation: random ? random() : (i * 0.618034) % 1,
        drop: null,
        strokeAt: 0,
        dir: i % 2 ? -1 : 1,
        blend: 1,
      });
      if (random && path) {
        for (let k = 0; k < 8; k++) {
          const start = path.getPointAt(npc.travel / path.getLength());
          if (start.z < -3.2 || start.x > 1.68 || start.x < -2.17) break;
          npc.travel = (npc.travel + 2.17) % path.getLength();
        }
      }
      advance(npc, 0, true);
    };
    const npc = {
      ...actor,
      slot,
      spill,
      velocity,
      offset,
      slide: new T.Vector3(),
      reset,
    };
    return npc;
  });
}
export function recast(crowd, random = Math.random) {
  const jobs = new Map();
  for (const n of crowd) {
    const job = n.slot.activity;
    if (!jobs.has(job)) jobs.set(job, []);
    jobs.get(job).push(n);
  }
  for (const actors of jobs.values()) {
    const slots = actors.map((n) => n.slot);
    for (let i = slots.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [slots[i], slots[j]] = [slots[j], slots[i]];
    }
    actors.forEach((n, i) => n.reset(slots[i], random));
  }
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
  const space = 1.37 * (1 - smoothstep(Math.hypot(dx, dz), 0.57, 2.8));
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
      (dt ? 1 - Math.exp(-dt * (3 + 9 * n.blend)) : 1);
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
function coffeeSpill(scene) {
  const stain = group(scene);
  for (let i = 0; i < 29; i++) {
    const r = i === 0 ? 1 : 0.11 + 0.43 * (1 - i / 29);
    const d = i === 0 ? 0 : 0.65 + 0.021 * i;
    oval(
      stain,
      0x88451c,
      d * Math.sin(i * 2.4),
      0,
      d * Math.cos(i * 2.4),
      r,
      0.0015,
      r * 0.84,
    );
  }
  batch(stain);
  stain.children[0].material.transparent = true;
  stain.children[0].material.opacity = 0.76;
  stain.children[0].material.depthWrite = false;
  stain.castShadow = false;
  const drops = Array.from({ length: 18 }, () =>
    oval(scene, 0x984918, 0, 0, 0, 0.018, 0.036, 0.018),
  );
  return {
    reset() {
      stain.visible = false;
      for (const drop of drops) drop.visible = false;
    },
    tick(t, start, v) {
      for (const [i, d] of drops.entries()) {
        const a = t - i * 0.006;
        const y = start.y + a * (0.52 + i * 0.134) - 5 * a * a;
        d.visible = a >= 0 && y > 0.022;
        if (!d.visible) continue;
        d.position.set(
          start.x + (v.x + Math.sin(i * 2.4) * 0.68) * a,
          y,
          start.z + (v.z + 0.44 * Math.cos(i * 2.4)) * a,
        );
        d.rotation.z = i + a * 5;
      }
      const amount = smoothstep(t, 0.54, 1.08);
      stain.position.copy(start).addScaledVector(v, 0.56);
      stain.position.y = 0.008;
      stain.scale.set(0.213 * amount, 1, 0.141 * amount);
      stain.visible = amount > 0 && stain.position.x > dockEdge + 0.2;
    },
  };
}
export function react(scene, npc, crowd, sound = () => {}) {
  const f = npc.fall;
  f.fromY = npc.body.position.y;
  f.variation = npc.variation;
  npc.snapshot();
  npc.alarm = null;
  npc.startle = npc.concern = npc.attention = 0;
  ripple(npc, crowd);
  if (npc.prop?.parent === npc.root) {
    scene.attach(npc.prop);
    const board = npc.activity === "skate";
    const speed = board ? 1.52 : 1.04 + npc.variation * 0.75;
    const v = npc.velocity
      .clone()
      .multiplyScalar(0.69)
      .addScaledVector(f.direction, speed);
    v.x += f.twist * (0.76 + npc.variation);
    if (npc.activity === "phone") {
      v.x -= f.twist * 3.48;
      v.z += 1.36;
    }
    npc.drop = {
      start: npc.prop.position.clone(),
      v,
      pitch: npc.prop.rotation.x,
      vy: board
        ? 0.68
        : npc.activity === "phone"
          ? 3.29
          : 1.87 + npc.variation * 0.99,
      sound,
    };
  }
}
function dropped(n, dt, water) {
  if (!n.drop) return;
  const t = n.fall.age,
    obj = n.prop,
    p = obj.position,
    drop = n.drop;
  const { start, v, pitch } = drop;
  const board = n.activity === "skate",
    cup = n.activity === "coffee";
  n.spill?.tick(t, start, v);
  const floor = board ? 0 : cup ? 0.054 : 0.012;
  const spin = n.fall.twist;
  drop.vy -= 9.81 * dt;
  p.addScaledVector(v, dt);
  p.y += drop.vy * dt;
  if (p.x < dockEdge) {
    if (p.y < seaLevel) {
      water.splash(p, false);
      obj.visible = false;
      n.drop = null;
      n.spill?.reset();
    }
    return;
  }
  if (p.y <= floor) {
    p.y = floor;
    if (drop.vy < -0.95) {
      drop.sound(
        board ? "board" : cup ? "cup" : "phone",
        Math.min(0.94, -drop.vy * 0.14),
      );
      drop.vy *= -0.29;
    } else drop.vy = 0;
    v.multiplyScalar(Math.exp(-dt * (board ? 1.8 : 6.8)));
  }
  const k = smoothstep(t, 0, board ? 0.51 : cup ? 0.79 : 0.961);
  obj.rotation.x =
    lerp(pitch, board ? 0 : cup ? Math.PI / 2 : -Math.PI / 2, k) +
    Math.sin(k * Math.PI) * (board ? 0.17 : 0.61);
  obj.rotation.y += spin * dt * (board ? 1.7 : 4.7) * (1 - k);
  obj.rotation.z =
    (board ? 0.18 : Math.PI * 2) *
    spin *
    Math.sin((k * Math.PI) / 2) *
    (board ? 1 - k : 1);
  if (t > 2.65) n.drop = null;
}
function fallen(n, dt, animate, water) {
  const f = n.fall,
    p = n.root.position;
  if (f.outcome === "down" && f.age > 1.42 && !n.drop) return;
  f.age += dt;
  dropped(n, dt, water);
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
    const age = f.age;
    p.x = Math.min(p.x, lerp(f.start.x, dockEdge - 1.18, progress));
    n.ground.visible = p.x >= dockEdge;
    const entry = Math.max(0, age - 0.31);
    const contact = 0.635;
    if (age >= contact && age - dt < contact) water.splash(p, true);
    const time = Math.max(0, age - contact);
    const dipAge = age - (f.dunkAt ?? -10);
    f.dip = smoothstep(dipAge, 0, 0.24) * (1 - smoothstep(dipAge, 0.32, 1.08));
    f.tread = smoothstep(time, 0.12, 0.98);
    const bob = Math.sin(time * 4.6 + n.variation * 5);
    const rise = Math.exp(-time * 2.7) * Math.sin(time * 7.9);
    const pelvis = seaLevel - 0.91 - 1.11 * rise;
    const strokes = Math.sin(time * 3.86);
    p.y =
      lerp(
        -Math.min(1.95, 5.7 * entry * entry),
        pelvis,
        smoothstep(time, 0, 0.27),
      ) +
      f.tread * (0.042 * bob - 0.72 * f.dip - 0.318);
    p.x -= Math.min(0.98, time * 0.14) + 0.08 * strokes;
    p.z += 0.14 * Math.sin(time * 1.65);
    const toward = Math.PI * 0.38;
    n.root.rotation.y +=
      f.tread * (wrap(toward - n.root.rotation.y) + strokes * 0.09);
    if (f.tread === 1 && water.wake && (n.strokeAt ?? 0) < age) {
      water.wake(p, 0.48);
      n.strokeAt = age + 0.72;
    }
  } else p.x = Math.max(dockEdge + 0.22, p.x);
  if (animate) n.pose(0, 0, 0, f);
  if (
    f.outcome !== "recover" ||
    f.age < recoveryTime + (f.variation - 0.5) * 0.64
  )
    return;
  // Leave the dropped item where it landed and walk away from the impact.
  n.fall = null;
  n.ground.scale.set(1, 1, 1);
  n.activity = "walk";
  n.speed = 1.04 + n.variation * 0.46;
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
    const toPlayer = previous.subVectors(pos, player);
    const behind = toPlayer.dot(forward);
    const across = Math.abs(toPlayer.x * forward.z - toPlayer.z * forward.x);
    // Hide only people between the lens and the player. Keep passersby at
    // the sides opaque as they walk past the shoulder camera.
    const clear = n.fall
      ? 1
      : Math.max(
          smoothstep(behind, -0.35, 0.21),
          smoothstep(across, 0.3, 0.62),
        );
    n.root.visible = depth > 0.18 && depth < 52 && clear > 0;
    if (animate) n.detail(camera.position.distanceTo(pos), clear);
    const sample = animate && (n.root.visible || n.fall);
    if (n.fall) fallen(n, dt, sample, water);
    else advance(n, dt, sample, crowd, player);
  }
}
