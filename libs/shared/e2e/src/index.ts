import type { Page } from '@playwright/test';

/** Phone, tablet, laptop and desktop: the widths every page must fit. */
export const WIDTHS = [390, 768, 1280, 1440] as const;

/**
 * What a visitor cannot reach: visible elements that stick out of the window
 * sideways. The document's `scrollWidth` misses them when an ancestor hides
 * its overflow, which is exactly when there is no way to scroll to them.
 * Content of a scrollable area is fine, and so is text cut with an ellipsis.
 */
export function clippedElements(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const isMeant = (element: Element): boolean => {
      for (let e = element.parentElement; e; e = e.parentElement) {
        const { overflowX, textOverflow } = getComputedStyle(e);
        // <body> and <html> are the window itself.
        if (e === document.body) return false;
        if (
          textOverflow === 'ellipsis' ||
          (/auto|scroll/.test(overflowX) && e.scrollWidth > e.clientWidth)
        ) {
          const box = e.getBoundingClientRect();
          return box.left >= -1 && box.right <= window.innerWidth + 1;
        }
      }
      return false;
    };
    return [...document.body.querySelectorAll('*')]
      .filter((element) => {
        const { left, right, width, height } = element.getBoundingClientRect();
        return (
          // Text for screen readers only is 1px on purpose.
          width > 1 &&
          height > 1 &&
          // A closed drawer waits wholly outside, on the left.
          right > 0 &&
          (left < -1 || right > window.innerWidth + 1) &&
          element.checkVisibility({
            visibilityProperty: true,
            opacityProperty: true,
          }) &&
          !element.closest('svg svg, [inert], [aria-hidden="true"]') &&
          // An empty box is decoration, such as a blurred shape in a corner.
          (element.textContent?.trim() ||
            element.matches('button, input, select, textarea, img, video')) &&
          !isMeant(element)
        );
      })
      .map((element) => {
        const { left, right } = element.getBoundingClientRect();
        const text = element.textContent?.trim().slice(0, 40) ?? '';
        return `${element.tagName.toLowerCase()} "${text}" ${Math.round(left)}..${Math.round(right)}`;
      });
  });
}
