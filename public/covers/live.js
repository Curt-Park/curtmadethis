// Swaps a cover's still picture for its live drawing: <img data-live="./fly-cartpole/cartpole.js" ...>.
// The module exports play(canvas), which returns show(seconds), or null when the device cannot draw it.
const WIDTHS = [1600, 1200, 900, 640];

export async function goLive(picture) {
  const { play } = await import(picture.dataset.live);
  const needed = picture.clientWidth * devicePixelRatio;
  let size = Math.max(0, WIDTHS.findLastIndex((width) => width >= needed));
  let canvas, show, visible = false, seconds = 0, last = 0, slow = 0;

  const start = () => {
    const next = document.createElement("canvas");
    next.width = WIDTHS[size];
    next.height = Math.round((WIDTHS[size] * picture.height) / picture.width);
    show = play(next);
    if (!show) return false;
    show(seconds);
    next.addEventListener("webglcontextlost", () => { if (next === canvas) { show = null; next.replaceWith(picture); } });
    const old = canvas;
    canvas = next;
    (old ?? picture).replaceWith(next);
    old?.getContext("webgl2").getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  };

  const tick = (now) => {
    if (!show || !visible) { last = 0; return; }
    const gap = last ? now - last : 0;
    last = now;
    seconds += Math.min(gap, 100) / 1000;
    slow = Math.max(0, slow + (gap > 24 ? 1 : -0.5));
    // A device that keeps missing frames gets a smaller drawing.
    if (slow > 30 && size < WIDTHS.length - 1) { size += 1; slow = 0; last = 0; if (!start()) return; }
    else show(seconds);
    requestAnimationFrame(tick);
  };

  const frame = picture.parentElement;
  if (!start()) return;
  new IntersectionObserver(([entry]) => {
    const was = visible;
    visible = entry.isIntersecting;
    if (visible && !was) requestAnimationFrame(tick);
  }).observe(frame);
}
