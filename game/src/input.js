// Keyboard and mouse input: WASD/arrows to walk, click a corridor to
// path-walk there, P pause, R restart, M mute, Enter to confirm.

export function makeInput(canvas, hooks) {
  const keys = new Set();
  const held = (codes) => codes.some((c) => keys.has(c));

  window.addEventListener('keydown', (event) => {
    const code = event.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) event.preventDefault();
    if (event.repeat) return;
    keys.add(code);
    if (code === 'KeyP' || code === 'Escape') hooks.onPause();
    else if (code === 'KeyR') hooks.onRestart();
    else if (code === 'KeyM') hooks.onMute();
    else if (code === 'Enter' || code === 'Space') hooks.onConfirm();
    else hooks.onAnyKey();
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((event.clientY - rect.top) / rect.height) * canvas.height;
    hooks.onTap(x, y);
  });

  return {
    direction() {
      let x = 0, y = 0;
      if (held(['KeyA', 'ArrowLeft'])) x -= 1;
      if (held(['KeyD', 'ArrowRight'])) x += 1;
      if (held(['KeyW', 'ArrowUp'])) y -= 1;
      if (held(['KeyS', 'ArrowDown'])) y += 1;
      return { x, y };
    },
    get anyHeld() { return keys.size > 0; },
  };
}
