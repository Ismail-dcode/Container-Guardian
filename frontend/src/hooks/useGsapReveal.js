import { useEffect, useRef } from 'react';
import gsap from 'gsap';

/**
 * Tasteful, reduced-motion-safe GSAP entrance animation for a page container.
 * Runs once per mount (or when `ready` flips from false to true) so 5s data polls
 * never re-trigger entrance animations.
 */
export function useGsapReveal(ready = true) {
  const scopeRef = useRef(null);
  const hasAnimatedRef = useRef(false);

  useEffect(() => {
    if (!ready || hasAnimatedRef.current || !scopeRef.current) return;
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      hasAnimatedRef.current = true;
      return;
    }

    hasAnimatedRef.current = true;
    const ctx = gsap.context(() => {
      const fades = gsap.utils.toArray('[data-gsap="fade"]');
      const staggers = gsap.utils.toArray('[data-gsap="stagger"]');

      if (fades.length) {
        gsap.from(fades, {
          opacity: 0,
          y: 10,
          duration: 0.45,
          ease: 'power2.out',
          clearProps: 'transform,opacity',
        });
      }

      if (staggers.length) {
        gsap.from(staggers, {
          opacity: 0,
          y: 14,
          duration: 0.45,
          stagger: 0.055,
          ease: 'power2.out',
          clearProps: 'transform,opacity',
        });
      }
    }, scopeRef);

    return () => ctx.revert();
  }, [ready]);

  return scopeRef;
}
