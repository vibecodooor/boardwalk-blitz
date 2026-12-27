import { locations, rimHeight, gravity } from "./court.js";

export function validSweep(shots, elapsed) {
  if (!Array.isArray(shots) || shots.length !== locations.length) return false;
  const seen = new Set();
  let last;
  for (const shot of shots) {
    if (
      !Array.isArray(shot) ||
      shot.length !== 10 ||
      !shot.every(Number.isFinite)
    )
      return false;
    const [rim, ms, px, pz, x, y, z, vx, vy, vz] = shot;
    if (!Number.isInteger(rim) || !locations[rim] || seen.has(rim))
      return false;
    seen.add(rim);
    if (ms < 0 || ms > elapsed || px < -3.07 || px > 4.53 || pz < -38 || pz > 7)
      return false;
    if (last) {
      const dt = (ms - last.ms) / 1000;
      if (
        dt < 0.47 ||
        Math.hypot(px - last.px, pz - last.pz) > 2.85 * dt + 0.12
      )
        return false;
    }
    last = { ms, px, pz };
    const [tx, tz] = locations[rim];
    const range = Math.hypot(tx - x, tz - z);
    if (Math.hypot(x - px, z - pz) > 1.4 || y < 0.25 || y > 2.4 || range > 21)
      return false;
    const t = Math.sqrt((range * 1.68 + 2 * (rimHeight - y)) / gravity);
    const height = y + (vy - gravity * 0.005) * t - (gravity * t * t) / 2;
    if (
      ms + t * 1000 > elapsed + 280 ||
      vy >= gravity * t ||
      Math.hypot(x + vx * t - tx, height - rimHeight, z + vz * t - tz) > 0.01
    )
      return false;
  }
  return true;
}

function reply(data, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}
const invalid = () => reply({ error: "Run unavailable" }, 400);

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    if (!path.startsWith("/api/")) return env.ASSETS.fetch(request);
    const db = env.DB;
    if (path === "/api/top" && request.method === "GET") {
      const { results } = await db
        .prepare(
          "SELECT initials, elapsed FROM sprints WHERE initials IS NOT NULL ORDER BY elapsed, started LIMIT 10",
        )
        .all();
      return reply(results);
    }
    if (
      request.method !== "POST" ||
      request.headers.get("origin") !== url.origin ||
      request.headers.get("content-type") !== "application/json" ||
      Number(request.headers.get("content-length")) > 2048
    )
      return invalid();
    const now = Date.now();
    if (path === "/api/start") {
      const id = crypto.randomUUID();
      await db.batch([
        db
          .prepare("DELETE FROM sprints WHERE initials IS NULL AND started < ?")
          .bind(now - 300000),
        db
          .prepare("INSERT INTO sprints (id, started) VALUES (?, ?)")
          .bind(id, now),
      ]);
      return reply({ id });
    }
    if (!request.body) return invalid();
    const reader = request.body.getReader();
    const bytes = new Uint8Array(2048);
    let offset = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (offset + value.length > bytes.length) {
        await reader.cancel();
        return invalid();
      }
      bytes.set(value, offset);
      offset += value.length;
    }
    const body = await new Response(bytes.subarray(0, offset))
      .json()
      .catch(() => null);
    if (typeof body?.id !== "string" || body.id.length !== 36) return invalid();
    if (path === "/api/finish") {
      const run = await db
        .prepare("SELECT started FROM sprints WHERE id=? AND elapsed IS NULL")
        .bind(body.id)
        .first();
      if (!run) return invalid();
      const elapsed = now - run.started;
      if (elapsed < 4500 || elapsed > 60500 || !validSweep(body.shots, elapsed))
        return invalid();
      const result = await db
        .prepare("UPDATE sprints SET elapsed=? WHERE id=? AND elapsed IS NULL")
        .bind(elapsed, body.id)
        .run();
      return result.meta.changes ? reply({ elapsed }) : invalid();
    }
    if (
      path === "/api/post" &&
      typeof body.initials === "string" &&
      /^[A-Z0-9]{3}$/.test(body.initials)
    ) {
      const result = await db
        .prepare(
          "UPDATE sprints SET initials=? WHERE id=? AND elapsed IS NOT NULL AND initials IS NULL AND started >= ?",
        )
        .bind(body.initials, body.id, now - 300000)
        .run();
      return result.meta.changes ? reply({ posted: true }) : invalid();
    }
    return invalid();
  },
};
