// Animate individual items once, leaving content visible without JavaScript.
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const items = document.querySelectorAll(
  '.section-title, .service-card, .tech-item, .project-card, .about-text, .contact-form, .social-link'
);

if (!reduced.matches && 'IntersectionObserver' in window) {
  const observer = new IntersectionObserver(entries => {
    const groups = new Map();
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      observer.unobserve(target);
      const group = target.parentElement;
      const index = groups.get(group) ?? 0;
      groups.set(group, index + 1);
      target.style.setProperty('--delay', Math.min(index, 4) * 45 + 'ms');
      target.classList.add('enter');
    }
  });
  items.forEach(item => observer.observe(item));
  reduced.addEventListener('change', () => observer.disconnect(), { once: true });
}
