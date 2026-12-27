import assert from "node:assert/strict";
import { DB } from "./test-db.js";
import { Vector3 } from "three";
import { trajectory } from "./throws.js";
import { locations, rimHeight } from "./court.js";
import worker from "./worker.js";

const origin = "https://game.example";
async function call(path, data, status = 200) {
  const body = JSON.stringify(data);
  const request = new Request(
    origin + "/api/" + path,
    body
      ? {
          method: "POST",
          body,
          headers: {
            origin,
            "content-type": "application/json",
            "content-length": String(Buffer.byteLength(body)),
          },
        }
      : {},
  );
  const res = await worker.fetch(request, { DB });
  assert.equal(res.status, status, path);
  return res.json();
}
const shots = locations.map(([x, z], i) => {
  const hand = new Vector3(0, 1.3, 1 - i * 13);
  const { v } = trajectory(hand, null, {
    center: new Vector3(x, rimHeight, z),
  });
  return [i, i * 5000, 0, hand.z, ...hand.toArray(), ...v.toArray()];
});
let now = 1000000;
Date.now = () => now;
const { id } = await call("start", {});
await call("finish", { id, shots }, 400);
now += 12000;
await call("finish", { id, score: 99999 }, 400);
await call("finish", { id, shots: [shots[0], shots[0], shots[2]] }, 400);
for (const [field, bad] of [
  [1, 100],
  [2, 4.4],
  [4, "0"],
  [8, 100],
  [9, 0],
]) {
  const altered = structuredClone(shots);
  altered[1][field] = bad;
  await call("finish", { id, shots: altered }, 400);
}
assert.deepEqual(await call("finish", { id, shots, elapsed: 1 }), {
  elapsed: 12000,
});
await call("finish", { id, shots }, 400);
assert.deepEqual(await call("top"), []);
await call("post", { id, initials: "<X>" }, 400);
await call("post", { id, initials: "BAY" });
await call("post", { id, initials: "BAD" }, 400);
assert.deepEqual(await call("top"), [{ initials: "BAY", elapsed: 12000 }]);
const expired = await call("start", {});
now += 61000;
await call("finish", { ...expired, shots }, 400);
console.log(
  "Passed timed sweep, public opt-in, rejected impossible movement, fake shots, duplicate and expired tickets.",
);
