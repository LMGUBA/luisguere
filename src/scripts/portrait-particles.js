import {
  BufferAttribute, BufferGeometry, PerspectiveCamera, PlaneGeometry,
  Points, Mesh, Scene, ShaderMaterial, Texture, Vector2, WebGLRenderer,
} from 'three';

// Both passes use the same grid so a departing point opens a matching
// gap in the full-resolution portrait directly underneath it.
const field = `
  uniform sampler2D photo;
  uniform vec2 pointer;
  uniform float hover, grid, progress;
  float hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973));
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
  float lift(vec2 uv, float seed) {
    float influence = 1.0 - smoothstep(.015, .245, length(uv - pointer));
    return smoothstep(.12, .93, hover * influence * .78 + seed * .84 - .73);
  }
`;

const vertexShader = field + `
  uniform float pixelSize;
  varying vec4 tint;
  void main() {
    vec2 uvPhoto = position.xy + .5;
    vec2 cell = floor(uvPhoto * grid);
    float seed = hash(cell);
    float angle = 6.283185 * hash(cell + 17.0);
    float depth = hash(cell + 53.0) - .5;
    float local = smoothstep(.18 * seed + .12 * uvPhoto.y, .61 + .24 * seed + .13 * uvPhoto.y, progress);
    float spread = 1.0 - local;
    float loose = lift(uvPhoto, seed);
    vec3 p = position;
    float arc = angle + spread * 1.75 + sin(local * 4.0 + depth * 5.0) * .36;
    vec2 dir = vec2(cos(arc), sin(arc));
    p.xy += spread * (dir * (.12 + seed * .38) - position.xy * .38);
    p.y += spread * (.04 + .07 * sin(uvPhoto.x * 9.0 + local * 5.0));
    p.z += depth * spread * 1.05;
    vec2 outward = normalize(uvPhoto - pointer + .0001);
    p.xy += loose * (.09 * outward + .12 * dir + vec2(0., .055));
    p.z += loose * (.15 + depth * .35);
    vec4 eye = modelViewMatrix * vec4(p, 1.);
    gl_Position = projectionMatrix * eye;
    gl_PointSize = pixelSize * (2.4 / -eye.z) * mix(1.7, .65 + seed, spread);
    tint = texture2D(photo, uvPhoto);
    float glint = pow(max(0., cos(9.0 * progress + angle)), 14.);
    tint.rgb += (.08 + .32 * glint) * (spread + loose);
    tint.a *= mix(1.0 - smoothstep(.73, .98, progress), loose, smoothstep(.72, .99, progress));
    tint.a *= 1.0 - .38 * spread;
    // Feather the outer cloud before it reaches the heading or canvas edge.
    vec2 edge = abs(gl_Position.xy / gl_Position.w);
    tint.a *= 1.0 - smoothstep(.67, .82, edge.y);
    tint.a *= 1.0 - smoothstep(.82, .99, edge.x);
  }
`;

const fragmentShader = `
  varying vec4 tint;
  void main() {
    float r = length(gl_PointCoord - .5);
    gl_FragColor = vec4(tint.rgb, tint.a * (1.0 - smoothstep(.25, .5, r)));
  }
`;

const portraitFragment = field + `
  varying vec2 coord;
  void main() {
    if (length(coord - .5) > .5) discard;
    vec2 cell = floor(coord * grid);
    float loose = lift((cell + .5) / grid, hash(cell));
    vec4 color = texture2D(photo, coord);
    color.a *= smoothstep(.66, .98, progress) * (1.0 - loose);
    gl_FragColor = color;
  }
`;

export function animatePortrait(root, img, canvas, context) {
  const limited = navigator.hardwareConcurrency <= 4 || navigator.deviceMemory <= 4;
  const grid = limited ? 96 : matchMedia('(pointer: coarse)').matches ? 128 : 184;
  const renderer = new WebGLRenderer({ canvas, context, alpha: true });
  const scene = new Scene();
  const camera = new PerspectiveCamera(2 * Math.atan(.85 / 2.4) * 180 / Math.PI, 1, .1, 5);
  camera.position.z = 2.4;
  const texture = new Texture(img);
  texture.needsUpdate = true;
  const uniforms = {
    photo: { value: texture }, grid: { value: grid }, pixelSize: { value: 1 },
    pointer: { value: new Vector2(.5, .5) }, hover: { value: 0 }, progress: { value: 0 },
  };

  // The PNG is transparent outside the silhouette. Skip those vertices.
  const sample = document.createElement('canvas');
  sample.width = sample.height = grid;
  const ctx = sample.getContext('2d');
  ctx.drawImage(img, 0, 0, grid, grid);
  const pixels = ctx.getImageData(0, 0, grid, grid).data;
  const positions = [];
  for (let i = 0; i < grid * grid; i++) {
    const x = (i % grid + .5) / grid - .5;
    const y = .5 - (Math.floor(i / grid) + .5) / grid;
    if (pixels[i * 4 + 3] > 8 && x*x + y*y < .25) positions.push(x, y, 0);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  const common = { uniforms, transparent: true, depthWrite: false, depthTest: false };
  const particles = new Points(geometry, new ShaderMaterial({ ...common, vertexShader, fragmentShader }));
  const base = new Mesh(new PlaneGeometry(), new ShaderMaterial({
    ...common,
    vertexShader: `varying vec2 coord;
      void main() {
        coord = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: portraitFragment,
  }));
  particles.renderOrder = 1;
  scene.add(base, particles);

  let frame = 0, last = 0, active = true, target = 0;
  const goal = new Vector2(.5, .5);
  function schedule() {
    if (active && !frame) frame = requestAnimationFrame(render);
  }
  function render(now) {
    frame = 0;
    const dt = last ? Math.min(now - last, 80) : 0;
    last = now;
    const { progress, hover, pointer } = uniforms;
    progress.value = Math.min(1, progress.value + dt / 2550);
    const ease = 1 - Math.exp(-dt / 115);
    hover.value += (target - hover.value) * ease;
    pointer.value.lerp(goal, 1 - Math.exp(-dt / 65));
    if (Math.abs(target - hover.value) < .003) hover.value = target;
    if (progress.value === 1 && hover.value === 0 && !target) {
      img.style.removeProperty('opacity');
      canvas.hidden = true;
      return;
    }
    canvas.hidden = false;
    renderer.render(scene, camera);
    img.style.opacity = '0';
    if (progress.value < 1 || hover.value !== target || pointer.value.distanceTo(goal) > .001) schedule();
  }
  function move(event) {
    if (event.pointerType === 'touch') return;
    const rect = root.getBoundingClientRect();
    goal.set((event.clientX - rect.left) / rect.width, 1 - (event.clientY - rect.top) / rect.height);
    if (!uniforms.hover.value) uniforms.pointer.value.copy(goal);
    target = 1;
    schedule();
  }
  function leave() {
    target = 0;
    schedule();
  }
  const resize = new ResizeObserver(() => {
    const size = Math.round(root.clientWidth * 1.7 * Math.min(devicePixelRatio, limited ? 1.5 : 2));
    renderer.setSize(size, size, false);
    uniforms.pixelSize.value = size / (1.7 * grid);
    schedule();
  });
  const visibility = new IntersectionObserver(([entry]) => {
    active = entry.isIntersecting;
    if (active) schedule();
    else {
      cancelAnimationFrame(frame);
      frame = last = target = 0;
    }
  });
  resize.observe(root);
  visibility.observe(root);
  root.addEventListener('pointermove', move);
  root.addEventListener('pointerleave', leave);
  root.addEventListener('pointercancel', leave);
  return () => {
    cancelAnimationFrame(frame);
    visibility.disconnect();
    resize.disconnect();
    root.removeEventListener('pointermove', move);
    root.removeEventListener('pointerleave', leave);
    root.removeEventListener('pointercancel', leave);
    for (const object of [base, particles]) {
      object.geometry.dispose();
      object.material.dispose();
    }
    texture.dispose();
    renderer.dispose();
  };
}
