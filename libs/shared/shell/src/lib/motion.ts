import { DOCUMENT } from '@angular/common';
import { afterRenderEffect, inject } from '@angular/core';
import { VoltToastService } from '@voltui/components/quartz';
import { MoveAnimator, type MoveKeyframes } from 'angular-movement';

/**
 * How things that open above the page arrive: quick enough not to be waited
 * for. Angular Movement skips it for who asked the system for less motion.
 */
export const OPENING_MS = 160;
export const OPENING: MoveKeyframes = { opacity: [0, 1], scale: [0.97, 1] };

/**
 * Toasts are drawn by Volt outside any template of ours, so each new one is
 * animated when it reaches the page. Call it once, in the app's root component.
 */
export function animateToasts(): void {
  const toasts = inject(VoltToastService).toasts;
  const animator = inject(MoveAnimator);
  const document = inject(DOCUMENT);
  let known = new Set<string>();

  afterRenderEffect(() => {
    const ids = toasts().map((toast) => toast.id);
    for (const id of ids) {
      if (known.has(id)) continue;
      const toast = document.querySelector(
        `[data-volt-toast="${CSS.escape(id)}"] > *`,
      );
      if (toast) {
        animator.animate(
          toast,
          { opacity: [0, 1], y: [-8, 0] },
          { duration: OPENING_MS },
        );
      }
    }
    known = new Set(ids);
  });
}
