import { expect, type Locator } from '@playwright/test';

/**
 * Volt's checkboxes and radios are buttons whose state Angular paints on the
 * next frame; Playwright's own `check()` reads it in the same tick and gives up.
 */
export async function setChecked(
  control: Locator,
  checked: boolean,
): Promise<void> {
  await expect(control).toBeChecked({ checked: !checked });
  await control.click();
  await expect(control).toBeChecked({ checked });
}
