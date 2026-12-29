'use client';
import { useEffect, useRef, type ReactNode } from 'react';

// 3D motion for the landing page, driven by GSAP. The page is rendered on the
// server and fully visible without any of this — search engines and visitors
// without JavaScript see the same content. The effects only add to it:
//   data-hero / data-tilt-card / data-coin   hero mockup and floating coins
//   data-reveal                               headings rise into view
//   data-card                                 cards flip up as they scroll in
//   data-pop                                  step numbers spin in
//   data-tilt                                 cards lean towards the pointer
// People who ask their device for reduced motion get none of the movement, and
// touch screens skip the pointer effects.
export function LandingMotion({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const scope = root.current;
    if (!scope) return undefined;
    let cancelled = false;
    let teardown: (() => void) | undefined;

    (async () => {
      const [{ gsap }, { ScrollTrigger }] = await Promise.all([import('gsap'), import('gsap/ScrollTrigger')]);
      if (cancelled) return;
      gsap.registerPlugin(ScrollTrigger);
      const all = (selector: string) => Array.from(scope.querySelectorAll<HTMLElement>(selector));

      // The hero mockup keeps its resting tilt for everyone.
      const card = scope.querySelector<HTMLElement>('[data-tilt-card]');
      if (card) gsap.set(card, { rotationY: -8, rotationX: 4, transformPerspective: 1000 });

      const mm = gsap.matchMedia();
      mm.add({ motion: '(prefers-reduced-motion: no-preference)', fine: '(hover: hover) and (pointer: fine)' }, (context) => {
        const { motion, fine } = context.conditions as { motion: boolean; fine: boolean };
        if (!motion) return undefined;
        const cleanups: Array<() => void> = [];

        // Headings
        all('[data-reveal]').forEach((el) => {
          gsap.from(el, { y: 40, opacity: 0, duration: 0.8, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 88%', once: true } });
        });

        // Cards flip up from the bottom edge, a few at a time
        const cards = all('[data-card]');
        gsap.set(cards, { opacity: 0, y: 60, rotationX: -40, transformPerspective: 900, transformOrigin: '50% 100%' });
        ScrollTrigger.batch(cards, {
          start: 'top 90%',
          once: true,
          onEnter: (batch) => gsap.to(batch, { opacity: 1, y: 0, rotationX: 0, duration: 0.9, stagger: 0.1, ease: 'back.out(1.4)', overwrite: 'auto' }),
        });

        // Step numbers spin in
        all('[data-pop]').forEach((el, i) => {
          gsap.from(el, {
            scale: 0.4, rotationY: 120, opacity: 0, transformPerspective: 800, duration: 0.9, delay: (i % 3) * 0.12,
            ease: 'back.out(1.7)', scrollTrigger: { trigger: el, start: 'top 90%', once: true },
          });
        });

        // Floating coins swing as if turning in the air
        all('[data-coin]').forEach((coin, i) => {
          gsap.set(coin, { transformPerspective: 600, rotationY: -35 });
          gsap.to(coin, { rotationY: 35, duration: 2.2 + i * 0.5, ease: 'sine.inOut', yoyo: true, repeat: -1 });
        });

        if (fine) {
          // Hero follows the pointer: the mockup leans, the coins drift at different depths
          const hero = scope.querySelector<HTMLElement>('[data-hero]');
          if (hero && card) {
            const rotY = gsap.quickTo(card, 'rotationY', { duration: 0.6, ease: 'power3.out' });
            const rotX = gsap.quickTo(card, 'rotationX', { duration: 0.6, ease: 'power3.out' });
            const coins = all('[data-coin]').map((coin, i) => ({
              x: gsap.quickTo(coin, 'x', { duration: 0.9, ease: 'power3.out' }),
              y: gsap.quickTo(coin, 'y', { duration: 0.9, ease: 'power3.out' }),
              depth: 20 + i * 14,
            }));
            const onMove = (e: PointerEvent) => {
              const box = hero.getBoundingClientRect();
              const nx = (e.clientX - box.left) / box.width - 0.5;
              const ny = (e.clientY - box.top) / box.height - 0.5;
              rotY(-8 + nx * 16);
              rotX(4 - ny * 12);
              coins.forEach((c) => { c.x(nx * c.depth); c.y(ny * c.depth); });
            };
            hero.addEventListener('pointermove', onMove);
            cleanups.push(() => hero.removeEventListener('pointermove', onMove));
          }

          // Cards lean towards the pointer
          all('[data-tilt]').forEach((el) => {
            const onMove = (e: PointerEvent) => {
              const box = el.getBoundingClientRect();
              const nx = (e.clientX - box.left) / box.width - 0.5;
              const ny = (e.clientY - box.top) / box.height - 0.5;
              gsap.to(el, { rotationY: nx * 14, rotationX: -ny * 14, y: -8, transformPerspective: 700, duration: 0.4, ease: 'power2.out', overwrite: 'auto' });
            };
            const onLeave = () => gsap.to(el, { rotationX: 0, rotationY: 0, y: 0, duration: 0.7, ease: 'elastic.out(1, 0.6)', overwrite: 'auto' });
            el.addEventListener('pointermove', onMove);
            el.addEventListener('pointerleave', onLeave);
            cleanups.push(() => { el.removeEventListener('pointermove', onMove); el.removeEventListener('pointerleave', onLeave); });
          });
        }

        return () => cleanups.forEach((fn) => fn());
      });

      // Fonts and images shift the page; measure the scroll positions again.
      const refresh = () => ScrollTrigger.refresh();
      window.addEventListener('load', refresh);
      document.fonts?.ready.then(refresh);
      teardown = () => {
        window.removeEventListener('load', refresh);
        mm.revert();
      };
    })();

    return () => {
      cancelled = true;
      teardown?.();
    };
  }, []);

  return (
    <div ref={root} className="min-h-screen bg-white overflow-x-hidden">
      {children}
    </div>
  );
}
