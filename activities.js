import * as T from "three";
import { group, box, tube, oval, rod, batch } from "./art.js";

export function accessory(root, activity) {
  if (!["coffee", "skate", "phone"].includes(activity)) return null;
  const g = group(root);
  if (activity === "coffee") {
    tube(g, 0xfff2d8, 0, 0, 0, 0.052, 0.038, 0.154, 20);
    tube(g, 0x197367, 0, 0, 0, 0.049, 0.043, 0.074, 20);
    oval(g, 0xf5c584, 0, 0, 0.046, 0.023, 0.023, 0.003);
    tube(g, 0x2d2322, 0, 0.083, 0, 0.052, 0.057, 0.018, 20);
    tube(g, 0x372d29, 0, 0.096, 0, 0.044, 0.046, 0.009, 20);
  } else if (activity === "phone") {
    box(g, 0x23cac5, 0, 0, 0, 0.089, 0.17, 0.018);
    box(g, 0x101725, 0, 0, -0.01, 0.082, 0.163, 0.004);
    box(g, 0x162432, -0.019, 0.056, 0.011, 0.036, 0.041, 0.005);
    for (const y of [0.046, 0.064])
      oval(g, 0xb7e6f4, -0.019, y, 0.015, 0.0065, 0.0065, 0.003);
    oval(g, 0xfef5c2, 0, -0.006, 0.01, 0.013, 0.013, 0.003);

    box(g, 0x98c6d9, 0, 0, -0.014, 0.076, 0.146, 0.002);
  } else {
    for (const [color, y] of [
      [0xbd6534, 0.091],
      [0x252731, 0.103],
    ]) {
      box(g, color, 0, y, 0, 0.226, 0.012, 0.67);
      for (const s of [-1, 1]) {
        const end = group(g, 0, y + 0.016, s * 0.366);
        end.rotation.x = -s * 0.32;
        oval(end, color, 0, 0, 0, 0.114, 0.009, 0.112);
      }
    }
    for (const s of [-1, 1]) {
      box(g, 0x636370, 0, 0.067, 0.256 * s, 0.085, 0.044, 0.052);
      rod(
        g,
        0x999590,
        [-0.108, 0.04, s * 0.256],
        [0.108, 0.04, s * 0.256],
        0.012,
      );
      for (const x of [-0.092, 0.092])
        tube(g, 0xf4bf60, x, 0.04, 0.256 * s, 0.04, 0.04, 0.037).rotation.z =
          Math.PI / 2;
    }
  }
  batch(g);
  return g;
}

const { smoothstep, lerp } = T.MathUtils;
export function pastime(
  rig,
  activity,
  time,
  attention,
  { concern = 0, startle = 0 } = {},
) {
  const { body, prop, point, limb, local } = rig;
  const breath = Math.sin(time * 2.35);
  body.position.y += 0.004 * breath;
  body.position.x = 0.025 * Math.sin(time * 0.96);
  body.rotation.z = 0.019 * Math.sin(time * 0.96);
  const sip =
    activity === "coffee"
      ? (1 - concern) *
        smoothstep(time % 6.5, 0.4, 1.58) *
        (1 - smoothstep(time % 6.5, 2.52, 3.54))
      : 0;
  const sitting = activity === "sit",
    phone = activity === "phone";
  const glance = Math.sin(1.34 * time) * 0.24 * (1 - concern) + attention;
  if (sitting) {
    body.position.y = 0.56;
    body.rotation.x =
      0.22 + 0.09 * breath * (1 - concern) - 0.2 * startle + 0.08 * concern;
    for (const side of [-1, 1]) {
      const prefix = side === 1 ? "Left" : "Right";
      limb(
        prefix,
        false,
        [side * 0.19, 0.143, 0.4 + side * 0.056],
        [side * 0.21, 0, 1],
      );
      point(prefix + "Foot", prefix + "ToeBase", 0, -1, 1);
      limb(
        prefix,
        true,
        [side * 0.12, 0.64 + 0.09 * startle, 0.41 - 0.05 * startle],
        [side * 0.51, -1, -0.35],
      );
    }
  } else if (activity === "skate") {
    const cycle = (time % 2.1) / 2.1;
    const push =
      Math.sin(Math.min(1, cycle * 2) * Math.PI) ** 2 * (1 - concern);
    body.position.y = 0.963 - 0.067 * push - 0.019 * breath;
    body.rotation.set(0.04, 1.03, -0.12 - 0.16 * push, "YXZ");
    limb("Right", false, [0, 0.233, 0.208], [1, 0, 0.65]);
    limb(
      "Left",
      false,
      [
        0.228 * push,
        0.237 - 0.113 * push,
        -0.18 + 0.32 * Math.sin(cycle * 4 * Math.PI) * push,
      ],
      [1, 0, 0.25],
    );
    for (const side of [-1, 1]) {
      const prefix = side === 1 ? "Left" : "Right";
      point(prefix + "Foot", prefix + "ToeBase", 0.8, -1, 0.45);
      point(
        prefix + "Arm",
        prefix + "ForeArm",
        0.14,
        -1,
        -side * (0.56 + 0.38 * push),
      );
      point(prefix + "ForeArm", prefix + "Hand", 0.31, -0.87, -side * 0.54);
    }
    point("Head", "headfront", 0.18 + attention * 0.8, -0.07, 1, 0.92);
    return;
  } else if (phone || activity === "coffee") {
    const head = local("Head");
    const hand = [
      lerp(-0.197, -0.064, sip),
      head.y +
        lerp(phone ? -0.14 - 0.12 * concern : -0.245, 0.001, sip) +
        breath * 0.009,
      lerp(0.314, 0.126, sip),
    ];
    limb("Right", true, hand, [-0.45, -1, -0.12]);
    prop.position.copy(local("RightHand"));
    prop.position.x += 0.048;
    prop.position.z += 0.049;
    prop.position.y += phone ? 0.064 : 0.028;
    prop.rotation.x = phone ? -0.46 + breath * 0.06 : -sip * 0.81;
    if (!phone && concern > 0.01)
      limb(
        "Left",
        true,
        [0.01, hand[1] + 0.12, hand[2] + 0.04],
        [0.85, -1, 0],
        concern,
      );
    if (phone)
      limb(
        "Left",
        true,
        [0.005 + 0.012 * breath, hand[1] + 0.014, 0.29],
        [0.85, -1, 0],
      );
  } else {
    const gesture = smoothstep(Math.sin(time * 1.72), 0.16, 0.85);
    point(
      "RightForeArm",
      "RightHand",
      0.16,
      -1 + 1.32 * gesture,
      0.23 + 0.68 * gesture,
    );
    if (concern > 0.01)
      limb(
        "Right",
        true,
        [-0.06, local("Head").y - 0.27 + 0.05 * startle, 0.2],
        [-0.65, -1, 0],
        concern,
      );
  }
  point(
    "Head",
    "headfront",
    glance * (1 - sip),
    lerp(phone ? -0.64 : -0.1, -0.07, concern) +
      0.19 * sip +
      0.045 * breath +
      0.1 * startle,
    1,
    0.9,
  );
}

// Time, pelvis height, pitch, roll, front ankle Z, trailing ankle Z,
// bracing hand Y/Z. All contact positions are relative to the landing.
const recovery = [
  [0.69, 0.155, -1.51, 0.06, 0.77, 0.79, 0.13, -0.32],
  [0.81, 0.2, -1.42, 0.09, 0.75, 0.75, 0.17, -0.28],
  [1.08, 0.153, -1.52, 0.04, 0.74, 0.78, 0.12, -0.32],
  [1.54, 0.154, -1.5, 0.04, 0.74, 0.77, 0.12, -0.32],
  [1.99, 0.179, -1.17, 0.54, 0.42, 0.71, 0.12, -0.28],
  [2.54, 0.18, -0.54, 0.39, 0.255, 0.56, 0.11, -0.206],
  [2.98, 0.234, 0.02, 0.23, 0.255, 0.24, 0.1, -0.12],
  [3.44, 0.392, 0.61, 0.18, 0.255, -0.27, 0.1, 0.18],
  [3.84, 0.51, 0.73, 0.11, 0.255, -0.38, 0.22, 0.33],
  [4.23, 0.655, 0.55, 0.06, 0.222, -0.35, 0.49, 0.32],
  [4.62, 0.858, 0.31, 0.025, 0.131, -0.19, 0.77, 0.22],
  [5.06, 0.92, -0.035, 0, 0.042, -0.067, 0.91, 0.03],
  [5.34, 0.92, 0, 0, 0.042, -0.067, 0.91, 0.03],
];
export const recoveryTime = recovery.at(-1)[0];
export function knockedDown(rig, fall) {
  const { body, limb, point, ground } = rig;
  const delay = ((fall.variation ?? 0.5) - 0.5) * 0.64;
  const age =
    fall.outcome === "recover"
      ? fall.age - delay * smoothstep(fall.age, 1.1, 2.4)
      : Math.min(fall.age, 1.35);
  const lift = smoothstep(age, 0, 0.69);
  const flinch = Math.sin(lift * Math.PI);
  const side = fall.twist;
  const idx = Math.max(
    1,
    recovery.findIndex((row) => row[0] >= Math.min(age, recoveryTime)),
  );
  const a = recovery[idx - 1],
    b = recovery[idx];
  const k = T.MathUtils.clamp((age - a[0]) / (b[0] - a[0]), 0, 1);
  // Continuous velocities between poses, with zero tangent at a planted contact.
  const before = recovery[idx - 2] ?? a,
    after = recovery[idx + 1] ?? b;
  const [, y, pitch, roll, front, back, hy, hz] = a.map((u, i) => {
    const v = b[i];
    const m = (u - before[i]) * (v - u) > 0 ? (v - before[i]) * 0.5 : 0;
    const n = (v - u) * (after[i] - v) > 0 ? (after[i] - u) * 0.5 : 0;
    return (
      lerp(u, v, k * k * (3 - 2 * k)) + k * (1 - k) * ((1 - k) * m - k * n)
    );
  });
  body.rotation.set(
    pitch * lift,
    side * 0.48 * Math.sin(Math.PI * smoothstep(age, 1.54, 4.22)),
    side * (roll * lift + 0.23 * flinch),
    "YXZ",
  );
  body.position.y =
    lerp(fall.fromY, y, lift) + flinch * (0.13 + 0.09 * fall.height);
  body.position.x =
    -side * 0.084 * Math.sin(smoothstep(age, 1.6, 4.52) * Math.PI);
  body.position.z = 0.134 * Math.sin(Math.PI * smoothstep(age, 2.52, 4.95));
  ground.scale.set(
    1 + 0.28 * lift,
    1 + 1.76 * lift * (1 - smoothstep(age, 2, 4.5)),
    1,
  );
  const weight = smoothstep(age, 0, 0.29) * (1 - smoothstep(age, 4.64, 5.34));
  const sit = smoothstep(age, 1.6, 2.8);
  const rise = smoothstep(age, 3.6, 4.98);
  for (const s of [-1, 1]) {
    const prefix = s === 1 ? "Left" : "Right",
      brace = s === -side;
    limb(
      prefix,
      false,
      [
        s * (0.164 + 0.074 * flinch),
        0.14 + flinch * (brace ? 0.29 : 0.48),
        (brace ? back : front) * lift,
      ],
      [s * 0.19, 1, 0.14 + sit * 1.65],
      weight,
    );
    point(
      prefix + "Foot",
      prefix + "ToeBase",
      s * 0.15,
      lerp(1, -1, sit),
      1,
      weight,
    );
    const spread = 0.615 - 0.35 * sit + 0.24 * flinch;
    const push = smoothstep(age, 1.57, 2.35) * (1 - smoothstep(age, 3.8, 4.42));
    limb(
      prefix,
      true,
      [
        s * lerp(spread, brace ? 0.313 : 0.16, push),
        hy + 0.54 * flinch + (brace ? -0.04 * push : 0.47 * sit * (1 - rise)),
        brace ? lerp(hz, 0.14, push) : hz + 0.24 * sit,
      ],
      [s * 0.64, -0.83, -0.52],
      weight,
    );
  }
  const tucked = Math.sin(Math.PI * smoothstep(age, 1.43, 4.97));
  point(
    "Head",
    "headfront",
    side * 0.38 * tucked,
    1 - sit * 1.28 - 0.5 * tucked,
    0.18 + sit,
    weight * 0.77,
  );
  if (fall.outcome === "water") swim(rig, fall);
}
function swim({ body, limb, point }, fall) {
  const { age, dip, tread, twist } = fall;
  const reach = smoothstep(age, 0.09, 0.46) * (1 - smoothstep(age, 0.65, 1.25));
  const stroke = age * 3.86;
  body.rotation.x = lerp(
    body.rotation.x,
    -0.15 + 0.09 * Math.sin(stroke) + 0.46 * dip,
    tread,
  );
  body.rotation.z += twist * (0.52 * reach + 0.12 * tread * Math.sin(stroke));
  body.position.y = lerp(body.position.y, 0.92, tread);
  for (const side of [-1, 1]) {
    const prefix = side === 1 ? "Left" : "Right";
    const wave = Math.sin(stroke + side * 1.5);
    limb(
      prefix,
      true,
      [side * 0.67, 0.85 + side * 0.36, -0.48],
      [side, -1, 0],
      reach,
    );
    limb(
      prefix,
      true,
      [
        side * (0.5 + 0.13 * wave),
        1.39 + 0.083 * Math.cos(stroke) + 0.18 * dip,
        0.23 - 0.21 * wave,
      ],
      [side, -1, -0.28],
      tread,
    );
    limb(
      prefix,
      false,
      [0.21 * side, 0.23 + 0.17 * wave, 0.22 + 0.2 * wave],
      [side * 0.48, 0, 1],
      tread,
    );
  }
  point(
    "Head",
    "headfront",
    0.32 * Math.sin(stroke * 0.59),
    0.13 - 0.6 * dip,
    1,
    tread,
  );
}
