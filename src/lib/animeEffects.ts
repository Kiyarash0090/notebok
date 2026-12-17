import { animate, createTimeline, stagger } from 'animejs';

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Staggered entrance timeline for the AuthScreen (logo -> card -> form fields).
 */
export function animateAuthEntrance(container: HTMLElement): () => void {
  if (prefersReducedMotion()) return () => {};

  const logo = container.querySelector('[data-anime="auth-logo"]');
  const card = container.querySelector('[data-anime="auth-card"]');
  const fields = container.querySelectorAll('[data-anime="auth-field"]');

  const tl = createTimeline({
    defaults: {
      ease: 'outExpo',
      duration: 460,
    },
  });

  if (logo) {
    tl.add(logo, {
      opacity: [0, 1],
      translateY: [-14, 0],
      scale: [0.92, 1],
      duration: 420,
    });
  }

  if (card) {
    tl.add(
      card,
      {
        opacity: [0, 1],
        translateY: [18, 0],
        duration: 440,
      },
      logo ? '-=260' : 0
    );
  }

  if (fields.length > 0) {
    tl.add(
      fields,
      {
        opacity: [0, 1],
        translateY: [12, 0],
        delay: stagger(65),
        duration: 360,
      },
      '-=240'
    );
  }

  return () => {
    tl.revert();
  };
}

/**
 * Gentle horizontal spring shake for invalid form submissions.
 */
export function animateErrorShake(target: HTMLElement | null): void {
  if (!target || prefersReducedMotion()) return;
  animate(target, {
    translateX: [-7, 7, -5, 5, -2, 2, 0],
    duration: 420,
    ease: 'outQuad',
  });
}

/**
 * Staggered brand letter wave for the LoadingScreen.
 */
export function animateLoadingLetters(container: HTMLElement): () => void {
  if (prefersReducedMotion()) return () => {};

  const letters = container.querySelectorAll('[data-anime="brand-letter"]');
  if (letters.length === 0) return () => {};

  const anim = animate(letters, {
    translateY: [0, -6, 0],
    opacity: [0.65, 1, 0.65],
    delay: stagger(90),
    duration: 1100,
    loop: true,
    ease: 'inOutSine',
  });

  return () => {
    anim.revert();
  };
}

/**
 * Staggered wave entrance for note cards when switching views/categories.
 */
export function animateCardsWave(container: HTMLElement, selector = '[data-anime-card]'): () => void {
  if (prefersReducedMotion()) return () => {};
  const cards = Array.from(container.querySelectorAll<HTMLElement>(selector)).slice(0, 10);
  if (cards.length === 0) return () => {};

  const anim = animate(cards, {
    opacity: [0, 1],
    translateY: [14, 0],
    delay: stagger(38),
    duration: 340,
    ease: 'outCubic',
  });

  return () => {
    anim.revert();
  };
}

/**
 * Celebratory particle burst anchored to an interactive element (e.g., Pin, Star, Mastered).
 */
export function animatePopBurst(anchorEl: HTMLElement | null, color = '#4A6D22'): void {
  if (!anchorEl || prefersReducedMotion()) return;
  const rect = anchorEl.getBoundingClientRect();
  if (!rect.width && !rect.height) return;

  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;

  const wrapper = document.createElement('div');
  wrapper.style.position = 'fixed';
  wrapper.style.left = `${cx}px`;
  wrapper.style.top = `${cy}px`;
  wrapper.style.width = '0px';
  wrapper.style.height = '0px';
  wrapper.style.pointerEvents = 'none';
  wrapper.style.zIndex = '9999';
  document.body.appendChild(wrapper);

  const count = 8;
  const particles: HTMLSpanElement[] = [];
  for (let i = 0; i < count; i++) {
    const dot = document.createElement('span');
    dot.style.position = 'absolute';
    dot.style.width = i % 2 === 0 ? '6px' : '4px';
    dot.style.height = i % 2 === 0 ? '6px' : '4px';
    dot.style.borderRadius = '9999px';
    dot.style.backgroundColor = i % 2 === 0 ? color : '#FFE086';
    dot.style.left = '-3px';
    dot.style.top = '-3px';
    wrapper.appendChild(dot);
    particles.push(dot);
  }

  animate(particles, {
    translateX: (_el: unknown, idx: number) => Math.cos((idx / count) * Math.PI * 2) * 26,
    translateY: (_el: unknown, idx: number) => Math.sin((idx / count) * Math.PI * 2) * 26,
    scale: [1.1, 0],
    opacity: [1, 0],
    duration: 460,
    ease: 'outExpo',
    onComplete: () => {
      wrapper.remove();
    },
  });
}
