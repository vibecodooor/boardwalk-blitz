const $ = (id) => document.getElementById(id);
const online = document.documentElement.hasAttribute("data-sprints");
const seconds = (ms) => (ms / 1000).toFixed(2) + " s";
let run,
  best = 0;
try {
  best = Number(localStorage.getItem("boardwalk.sprint")) || 0;
} catch {}

async function api(action, data) {
  const response = await fetch("/api/" + action, {
    method: data ? "POST" : "GET",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(7000),
  });
  if (!response.ok) throw new Error("Scoreboard unavailable");
  return response.json();
}

export function resetSprint() {
  run = null;
  $("post").hidden = true;
  $("tag").value = "";
  $("sprint").hidden = true;
  $("leaders").hidden = true;
  $("menu").hidden = false;
}

export function startSprint() {
  run = {
    start: performance.now(),
    ticket: online ? api("start", {}).catch(() => null) : null,
    shots: [],
  };
}

export function launch(rim, player, origin, v) {
  if (!run || run.finished || !rim) return null;
  return [
    rim.index,
    performance.now() - run.start,
    player.x,
    player.z,
    ...origin.toArray(),
    ...v.toArray(),
  ];
}

function status(text) {
  $("sprint").hidden = false;
  $("sprint").textContent = text;
}

export async function made(shot, index) {
  if (!run || run.finished) return;
  if (shot?.[0] === index) run.shots.push(shot);
  if (run.shots.length !== 3) return;
  const current = run;
  current.finished = true;
  const ms = Math.round(performance.now() - current.start);
  if (ms > 60000)
    return status("Sprint expired · The clock runs through pauses");
  if (!best || ms < best) {
    best = ms;
    try {
      localStorage.setItem("boardwalk.sprint", String(best));
    } catch {}
  }
  status("Three-hoop sprint · " + seconds(ms));
  if (!online) return;
  const ticket = await current.ticket;
  if (current !== run) return;
  try {
    if (!ticket) throw new Error("Offline");
    const shots = current.shots.sort((a, b) => a[1] - b[1]);
    const { elapsed } = await api("finish", { id: ticket.id, shots });
    if (current !== run) return;
    current.id = ticket.id;
    status("Three-hoop sprint · " + seconds(elapsed));
    $("post").hidden = false;
    $("submit").disabled = false;
  } catch {
    if (current === run) status(seconds(ms) + " · Local sprint only");
  }
}

$("post").onsubmit = async (e) => {
  e.preventDefault();
  const current = run;
  if (!current?.id) return;
  $("submit").disabled = true;
  const initials = $("tag").value.toUpperCase();
  try {
    await api("post", { id: current.id, initials });
    if (current !== run) return;
    $("post").hidden = true;
    status(initials + " · Time posted");
    showBoard();
  } catch {
    if (current !== run) return;
    $("submit").disabled = false;
    status("Could not post. Runs expire after five minutes.");
  }
};

async function showBoard() {
  $("menu").hidden = true;
  $("leaders").hidden = false;
  $("back").focus();
  $("personal").textContent = best
    ? "Your best here · " + seconds(best)
    : "Sink a direct shot on each hoop in Blitz";
  $("top").replaceChildren();
  $("empty").textContent = online
    ? "Loading times…"
    : "Offline edition · Personal best";
  if (!online) return;
  try {
    const rows = await api("top");
    $("empty").textContent = rows.length ? "" : "First place is open";
    $("top").replaceChildren(
      ...rows.map(({ initials, elapsed }, i) => {
        const li = document.createElement("li");
        for (const value of [
          String(i + 1).padStart(2, "0"),
          initials,
          seconds(elapsed),
        ]) {
          const span = document.createElement("span");
          span.textContent = value;
          li.append(span);
        }
        return li;
      }),
    );
  } catch {
    $("empty").textContent = "Times unavailable · Try again later";
  }
}
$("times").onclick = showBoard;
$("back").onclick = () => {
  $("leaders").hidden = true;
  $("menu").hidden = false;
  $("times").focus();
};
