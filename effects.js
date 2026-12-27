import hit0 from "./sounds/hit0.wav";
import hit1 from "./sounds/hit1.wav";
import hit2 from "./sounds/hit2.wav";
import hit3 from "./sounds/hit3.wav";

const clips = {
  floor: [0.2, 116, 69, 0.65, 790, 0.19],
  throw: [0.14, 0, 0, 0, 1300, 0.24],
  impact: [0.18, 163, 58, 0.69, 670, 0.66],
  net: [0.29, 0, 0, 0, 3950, 0.54],
  splash: [0.72, 0, 0, 0, 1900, 0.83],
  step: [0.104, 80, 54, 0.31, 850, 0.55],
  phone: [0.19, 1960, 1220, 0.71, 7800, 0.58],
  cup: [0.14, 405, 141, 0.52, 3400, 0.6],
  board: [0.23, 226, 76, 0.8, 2800, 0.41],
};
function synth(context, [length, start, end, body, frequency, noise]) {
  const rate = context.sampleRate;
  const buffer = context.createBuffer(1, Math.floor(rate * length), rate);
  const samples = buffer.getChannelData(0);
  let angle = 0,
    air = 0;
  for (let i = 0; i < samples.length; i++) {
    const t = i / samples.length;
    angle += (Math.PI * 2 * (end + (start - end) * Math.exp(-t * 16))) / rate;
    air += (Math.random() * 2 - 1 - air) * Math.min(1, (frequency * 5) / rate);
    const envelope =
      Math.min(1, t * (body ? 64 : 12)) *
      Math.exp(-(body ? 5.8 : 4.7) * t) *
      (1 - t);
    samples[i] = envelope * (Math.sin(angle) * body + air * noise);
  }
  return buffer;
}

export function effects() {
  const Audio = window.AudioContext || window.webkitAudioContext;
  let context, buffers;
  const toggle = document.getElementById("sound");
  toggle.hidden = !Audio;
  toggle.onclick = async () => {
    if (!context) {
      context = new Audio();
      buffers = Object.fromEntries(
        Object.entries(clips).map(([name, spec]) => [
          name,
          synth(context, spec),
        ]),
      );
      for (const [i, raw] of [hit0, hit1, hit2, hit3].entries()) {
        const pcm = new DataView(
          raw.buffer,
          raw.byteOffset + 44,
          raw.length - 44,
        );
        const size = Math.round(
          ((pcm.byteLength / 2) * context.sampleRate) / 24000,
        );
        const voice = context.createBuffer(1, size, context.sampleRate);
        const samples = voice.getChannelData(0);
        for (let j = 0; j < size; j++) {
          const k = (j * 24000) / context.sampleRate,
            pos = Math.floor(k) * 2;
          const a = pcm.getInt16(pos, true),
            b = pcm.getInt16(Math.min(pcm.byteLength - 2, pos + 2), true);
          samples[j] = (a + (b - a) * (k % 1)) / 32768;
        }
        buffers["grunt" + i] = voice;
      }
    }
    const on = toggle.getAttribute("aria-pressed") !== "true";
    if (on) await context.resume();
    else await context.suspend();
    toggle.setAttribute("aria-pressed", String(on));
    toggle.textContent = on ? "Sound on" : "Sound off";
  };
  return function play(name, level = 1, rate = 1) {
    if (
      context?.state !== "running" ||
      toggle.getAttribute("aria-pressed") !== "true"
    )
      return;
    const source = context.createBufferSource(),
      gain = context.createGain();
    gain.gain.value = 0.32 * level;
    source.buffer = buffers[name];
    source.playbackRate.value = rate * (0.95 + Math.random() * 0.1);
    source.connect(gain).connect(context.destination);
    source.start();
  };
}
