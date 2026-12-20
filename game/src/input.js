// Pointer and keyboard input: reports position in field coordinates and the
// set of held steering keys; main.js turns them into a steer vector.

export function attachInput(canvas, field, handlers) {
  function toField(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (field.w / rect.width),
      y: (event.clientY - rect.top) * (field.h / rect.height),
    };
  }
  canvas.addEventListener('pointermove', (e) => handlers.onMove(toField(e)));
  canvas.addEventListener('pointerdown', (e) => handlers.onClick(toField(e)));
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    handlers.onKey(e.key, true);
  });
  window.addEventListener('keyup', (e) => handlers.onKey(e.key, false));
}
