import { Vector2 } from "three";

export function controls(canvas, { look, aim, throwBall }) {
  const pad = document.getElementById("stick"),
    knob = pad.firstElementChild;
  const stick = new Vector2();
  let holdTimer;
  let move = null,
    view = null;
  function touchLayout() {
    if (!pad.hidden) return;
    document.body.classList.add("touch");
    pad.hidden = false;
    document.getElementById("guide").textContent = "Tap to throw · Hold to aim";
  }
  if (navigator.maxTouchPoints || matchMedia("(any-pointer:coarse)").matches)
    touchLayout();

  function releaseMove() {
    move = null;
    stick.set(0, 0);
    pad.style.removeProperty("left");
    pad.style.removeProperty("top");
    pad.classList.remove("held");
    knob.style.transform = "";
  }
  function cancel() {
    releaseMove();
    clearTimeout(holdTimer);
    view = null;
  }
  function start(e) {
    if (e.button !== 0) return;
    const finger = e.pointerType === "touch";
    if (finger) touchLayout();
    const x = e.clientX,
      y = e.clientY;
    if (finger && !move && x < innerWidth * 0.49 && y > innerHeight * 0.54) {
      const rect = pad.getBoundingClientRect();
      const cx = rect.left + rect.width / 2,
        cy = rect.top + rect.height / 2;
      const onPad = Math.hypot(x - cx, y - cy) < rect.width * 0.55;
      move = { id: e.pointerId, x: onPad ? cx : x, y: onPad ? cy : y };
      pad.style.left = move.x - rect.width / 2 + "px";
      pad.style.top = move.y - rect.height / 2 + "px";
      pad.classList.add("held");
    } else if (!view) {
      view = { id: e.pointerId, x, y, mode: "tap" };
      holdTimer = setTimeout(() => {
        if (view?.mode !== "tap") return;
        view.mode = "aim";
        aim(view.x, view.y);
      }, 260);
    } else return;
    if (canvas.hasPointerCapture(e.pointerId) === false)
      canvas.setPointerCapture(e.pointerId);
    drag(e);
  }
  function drag(e) {
    const x = e.clientX,
      y = e.clientY;
    if (move?.id === e.pointerId) {
      stick.set(x - move.x, y - move.y);
      const len = stick.length();
      stick.setLength(Math.min(1, Math.max(0, len - 4) / 39));
      knob.style.transform =
        "translate(" + stick.x * 31 + "px," + stick.y * 31 + "px)";
    } else if (view?.id === e.pointerId) {
      const dx = x - view.x,
        dy = y - view.y;
      if (view.mode === "aim") {
        aim(x, y);
        return;
      }
      if (view.mode === "tap" && Math.hypot(dx, dy) < 8) return;
      view.mode = "look";
      view.x = x;
      view.y = y;
      look(dx, dy);
    } else if (e.pointerType === "mouse") aim(x, y);
  }
  function finish(e) {
    if (move?.id === e.pointerId) releaseMove();
    if (view?.id !== e.pointerId) return;
    clearTimeout(holdTimer);
    const tap = view.mode !== "look" && e.type === "pointerup";
    view = null;
    if (tap) {
      aim(e.clientX, e.clientY);
      throwBall();
    }
  }
  canvas.addEventListener("pointerdown", start);
  canvas.addEventListener("pointermove", drag);
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
    canvas.addEventListener(type, finish);
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  window.addEventListener("resize", cancel);
  return {
    stick,
    cancel,
    get preview() {
      return view?.mode === "aim";
    },
  };
}
