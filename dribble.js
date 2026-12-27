import { MathUtils } from "three";
const { smoothstep, clamp, damp } = MathUtils;
const g = 9.81,
  floor = 0.131,
  release = 0.83,
  push = 2.8,
  contact = 0.16;
const impact = Math.sqrt(push ** 2 + 2 * g * (release - floor)),
  rebound = impact * 0.84;
const caught = Math.sqrt(rebound ** 2 - 2 * g * (release - floor));
const down = (impact - push) / g,
  up = (rebound - caught) / g;
const cycle = contact + down + up;
const apex = contact / 2;

// Enter and leave the cycle during palm contact, never partway down a bounce.
export function dribble() {
  const state = { t: apex, mix: 0, side: 0 };
  function reset() {
    state.t = apex;
    state.mix = state.side = 0;
  }
  function tick(dt, moving, strafe) {
    state.side = damp(state.side, Math.abs(strafe), 8, dt);
    if (state.mix < 1 || (!moving && state.t === apex)) {
      state.mix = clamp(state.mix + ((moving ? 1 : -1) * dt) / 0.22, 0, 1);
      return false;
    }
    const next = state.t + dt;
    const bounced = state.t < contact + down && next >= contact + down;
    const catchAt = state.t < apex ? apex : cycle + apex;
    state.t = !moving && next >= catchAt ? apex : next % cycle;
    return bounced;
  }
  function pose(hand, limb) {
    if (!state.mix) return;
    const { t, side } = state;
    const w = smoothstep(state.mix, 0, 1);
    let y, wrist;
    if (t < contact) {
      const f = t / contact;
      y =
        release +
        contact * (caught * f * (1 - f) ** 2 + push * f * f * (1 - f));
      wrist = y + floor + 0.027;
    } else {
      const f = t - contact,
        u = f - down;
      y =
        u < 0
          ? release - push * f - 0.5 * g * f * f
          : floor + rebound * u - 0.5 * g * u * u;
      wrist =
        release +
        floor +
        0.027 +
        0.055 * Math.sin((Math.PI * f) / (down + up)) ** 2;
    }
    const x = -0.396 - 0.054 * side,
      z = 0.343 - 0.076 * side;
    hand.position.lerp({ x, y, z }, w);
    limb("Right", true, [x, wrist, z - 0.081], [-0.65, -1, -0.28], w);
  }
  return { reset, tick, pose };
}
