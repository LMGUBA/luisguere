const portrait = document.querySelector('.hero-image');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

if (portrait && !reduced.matches && !navigator.connection?.saveData) {
  const photo = portrait.querySelector('.profile-img');
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl2', { alpha: true, powerPreference: 'low-power' });

  if (gl) {
    let dispose;
    const fallback = () => {
      clearTimeout(timeout);
      photo.style.removeProperty('opacity');
      canvas.remove();
      dispose?.();
      dispose = undefined;
    };
    // Never wait indefinitely for the optional renderer on slow connections.
    const timeout = setTimeout(fallback, 1500);
    photo.style.opacity = '0';
    portrait.append(canvas);
    canvas.addEventListener('webglcontextlost', fallback, { once: true });
    reduced.addEventListener('change', fallback, { once: true });

    Promise.all([import('./portrait-particles.js'), photo.decode()])
      .then(([{ animatePortrait }]) => {
        if (!canvas.isConnected) return;
        dispose = animatePortrait(portrait, photo, canvas, gl);
        clearTimeout(timeout);
      })
      .catch(fallback);
  }
}
