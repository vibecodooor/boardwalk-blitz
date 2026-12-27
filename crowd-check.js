import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { assets } from "./assets.js";
import { dockEdge, seaLevel } from "./inlet.js";

// Only skip textures for these CPU-side tests. Use the actual rigs and clips.
globalThis.self = globalThis;
globalThis.createImageBitmap = async () => ({ width: 1, height: 1 });
globalThis.document = {
  createElement: () => ({
    getContext: () => ({
      createRadialGradient: () => ({ addColorStop() {} }),
      createLinearGradient: () => ({ addColorStop() {} }),
      save() {},
      restore() {},
      translate() {},
      scale() {},
      rotate() {},
      fillText() {},
      beginPath() {},
      arc() {},
      fill() {},
      moveTo() {},
      lineTo() {},
      quadraticCurveTo() {},
      fillRect() {},
    }),
  }),
};
const { populate, react, pedestrians, recast } = await import("./crowd.js");
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
import { cast } from "./cast.js";
for (const [name] of cast) {
  const data = readFileSync("assets/" + name + ".glb");
  assets[name] = await loader.parseAsync(new Uint8Array(data).buffer, "");
}
const scene = new T.Scene(),
  crowd = populate(scene);
const camera = new T.PerspectiveCamera();
camera.position.set(0, 1.76, 3.19);
const forward = new T.Vector3(0, 0, -1),
  player = new T.Vector3(-0.73, 0, 1.3);
const reset = () => crowd.forEach((n) => n.reset());
let splashes = 0;
const water = {
  splash() {
    splashes++;
  },
};
const step = () =>
  pedestrians(crowd, 0.05, true, water, camera, forward, player);
reset();
const get = (action) => crowd.find((n) => n.activity === action);
const coffee = get("coffee"),
  skater = get("skate"),
  walk = get("walk"),
  sit = get("sit"),
  watch = get("watch");
assert.ok(sit.head().y < 1.38);
const start = walk.root.position.clone(),
  original = walk.step;
const ankle = skater.root.getObjectByName("LeftFoot");
const world = new T.Vector3();
const cupDistance = () =>
  coffee.prop.getWorldPosition(world).distanceTo(coffee.head());
const lowered = cupDistance();
const heights = [];
let distance = 0;
const previous = start.clone();
for (let i = 0; i < 36; i++) {
  step();
  distance += previous.distanceTo(walk.root.position);
  previous.copy(walk.root.position);
  assert.ok(
    walk.velocity.length() < 1.75,
    "Walker snapped sideways at crossing",
  );
  heights.push(ankle.getWorldPosition(world).y);
}
assert.ok(cupDistance() < lowered - 0.12, "Cup failed to reach face");
assert.ok(
  Math.max(...heights) - Math.min(...heights) > 0.06,
  "No push-off on skater",
);
const traveled = walk.root.position.distanceTo(start);
assert.ok(traveled > 1.6);
assert.ok(
  Math.abs(((walk.step - original) * walk.stride) / (2 * Math.PI) - distance) <
    0.001,
  "Stride drift",
);
function hit(n, outcome, direction) {
  n.fall = {
    outcome,
    age: 0,
    height: 1,
    travel: 2,
    angle: n.root.rotation.y,
    twist: 1,
    start: n.root.position.clone(),
    direction,
  };
  react(scene, n, crowd);
}
hit(coffee, "recover", forward);
hit(skater, "down", forward);
hit(watch, "water", new T.Vector3(-1, 0, 0));
assert.equal(coffee.prop.parent, scene);
const recovery = [];
for (let i = 1; i <= 128; i++) {
  step();
  if ([26, 55, 80, 110].includes(i)) recovery.push(coffee.head().y);
}
const [rest, braced, kneel, up] = recovery;
console.log(
  "Head heights during recovery (m)",
  recovery.map((v) => v.toFixed(2)),
);
assert.ok(rest < 0.42 && braced > rest + 0.15 && kneel > braced && up > 1.4);
assert.equal(coffee.fall, null);
assert.equal(coffee.activity, "walk");
assert.ok(coffee.prop.position.y < 0.09);
assert.equal(skater.fall.outcome, "down");
assert.ok(skater.head().y < 0.38);
assert.equal(splashes, 1);
assert.ok(watch.root.position.x < dockEdge && watch.root.position.y < seaLevel);
for (let count = 0; count < 2; count++) {
  assert.ok(watch.head().y > seaLevel + 0.12, "Swimmer failed to surface");
  watch.fall.dunkAt = watch.fall.age;
  for (let i = 0; i < 6; i++) step();
  assert.ok(watch.head().y < seaLevel - 0.12, "Head remained above water");
  for (let i = 0; i < 22; i++) step();
}
assert.ok(watch.head().y > seaLevel + 0.12);
assert.equal(new Set(crowd.map((n) => n.id)).size, 16);
recast(crowd, () => 0.13);
const lineup = crowd.map((n) => n.root.position.toArray());
recast(crowd, () => 0.77);
assert.notDeepEqual(
  lineup,
  crowd.map((n) => n.root.position.toArray()),
);
recast(crowd, () => 0.13);
assert.deepEqual(
  lineup,
  crowd.map((n) => n.root.position.toArray()),
);
reset();
assert.equal(coffee.prop.parent, coffee.root);
assert.equal(coffee.activity, "coffee");
assert.equal(watch.fall, null);
assert.equal(skater.fall, null);
assert.ok(Math.abs(cupDistance() - lowered) < 0.001);
console.log(
  "Crowd activities, stride, recovery, eliminations and replay passed",
);

// During the planted part of a stride the ankle must stay put in world
// space. Checking these clips directly catches a bad stride constant even
// when the path distance and phase calculations agree with each other.
for (const actor of crowd.filter((n) => n.activity === "walk")) {
  const foot = actor.root.getObjectByName("LeftFoot");
  const positions = [];
  for (let i = 6; i <= 14; i++) {
    const phase = i / 20;
    actor.root.position.set(0, 0, phase * actor.stride);
    actor.root.rotation.y = 0;
    actor.pose(phase * Math.PI * 2, 1);
    positions.push(foot.getWorldPosition(world).z);
  }
  assert.ok(
    Math.max(...positions) - Math.min(...positions) < 0.035,
    "Planted foot slid more than 3.5 cm",
  );
}
console.log("Planted foot check passed");
reset();
const phone = get("phone");
hit(coffee, "recover", forward);
step();
assert.equal(phone.concern, 0, "Phone user should not react instantly");
for (let i = 0; i < 20; i++) step();
assert.ok(
  phone.concern > 0.28 && Math.abs(phone.attention) > 0.1,
  "Phone user missed the impact",
);
for (let i = 0; i < 90; i++) step();
assert.equal(phone.concern, 0);
reset();
const seatX = sit.root.position.x;
hit(sit, "recover", forward);
step();
assert.ok(
  Math.abs(seatX - sit.root.position.x) < 0.09,
  "Sitter snapped to lane",
);

const { dribble } = await import("./dribble.js");
const bounce = dribble(),
  ball = new T.Group();
let impacts = 0,
  low = 1;
for (let i = 0; i < 120; i++) {
  if (bounce.tick(0.01, true, 0)) impacts++;
  bounce.pose(ball, () => {});
  if (i > 22) low = Math.min(low, ball.position.y);
}
assert.ok(
  impacts > 0 && low >= 0.131 && low < 0.16,
  "Basketball failed to contact deck",
);
for (let i = 0; i < 100; i++) bounce.tick(0.01, false, 0);
ball.position.y = 1.13;
bounce.pose(ball, () => {});
assert.equal(ball.position.y, 1.13, "Dribble never returned to carry");
console.log("Witness reaction, seated landing and dribble passed");

// Sample the posed skeleton, including the time the ball is in free flight.
const { person } = await import("./people.js");
const hero = person(scene, 0);
const wrist = hero.root.getObjectByName("RightHand"),
  previousWrist = new T.Vector3();
let bottom = Infinity,
  top = -Infinity;
for (let i = 0; i < 180; i++) {
  hero.bounce.tick(1 / 120, true, 0);
  hero.pose(i * 0.05, 1, 0, null, i / 120);
  wrist.getWorldPosition(world);
  if (i > 30) {
    bottom = Math.min(bottom, world.y);
    top = Math.max(top, world.y);
    assert.ok(world.distanceTo(previousWrist) < 0.055, "Dribble wrist snapped");
    assert.ok(world.distanceTo(hero.hand.position) > 0.13, "Wrist inside ball");
  }
  previousWrist.copy(world);
}
assert.ok(top - bottom > 0.14, "Wrist froze between bounces");
console.log("Dribble hand path passed");
