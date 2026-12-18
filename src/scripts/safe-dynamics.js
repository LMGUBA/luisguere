// Keep the portrait in its frame. Only load Three.js math on pointer interaction.
const portrait = document.querySelector('.hero-image');
const interactive = matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');

if (portrait) {
  const frame = portrait.querySelector('.image-frame');
  let rotation, yaw, pending, bounds;
  let loading = false;
  let x = 0, y = 0;

  function draw() {
    pending = undefined;
    rotation.makeRotationX(-y * 0.09).multiply(yaw.makeRotationY(x * 0.09));
    frame.style.transform = `perspective(650px) matrix3d(${rotation.elements.join(',')})`;
  }

  function reset() {
    cancelAnimationFrame(pending);
    pending = bounds = undefined;
    frame.style.removeProperty('transform');
  }

  portrait.addEventListener('pointermove', async event => {
    if (!interactive.matches || event.pointerType === 'touch') return;
    bounds ??= portrait.getBoundingClientRect();
    x = (event.clientX - bounds.left) / bounds.width * 2 - 1;
    y = (event.clientY - bounds.top) / bounds.height * 2 - 1;
    if (!rotation) {
      if (loading) return;
      loading = true;
      try {
        const { Matrix4 } = await import('three/src/math/Matrix4.js');
        rotation = new Matrix4();
        yaw = new Matrix4();
      } catch {
        // The native color and zoom hover still work if the chunk is offline.
        return;
      }
    }
    if (bounds && !pending) pending = requestAnimationFrame(draw);
  });

  portrait.addEventListener('pointerleave', reset);
  portrait.addEventListener('pointercancel', reset);
  interactive.addEventListener('change', reset);
  window.addEventListener('scroll', () => { if (bounds) reset(); }, { passive: true });
  window.addEventListener('resize', reset);
}
