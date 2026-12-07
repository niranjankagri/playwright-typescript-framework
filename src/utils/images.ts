import { type Locator, expect } from '@playwright/test';

/**
 * Waits until every <img> inside `area` has finished loading and has a real size.
 *
 * toHaveScreenshot already waits until two screenshots in a row are the same, but an image
 * that is still downloading can look "stable" (an empty box) for that long. A baseline taken
 * then would be wrong, and the next run, with the image loaded, would fail. So visual tests
 * call this first.
 *
 * Times out (fails) if an image never loads, e.g. a broken image link.
 */
export async function waitForImages(area: Locator): Promise<void> {
  // The shop loads images lazily (loading="lazy"): only once they are near the visible part of the page.
  await area.scrollIntoViewIfNeeded();
  await expect
    .poll(
      () =>
        area
          .locator('img')
          .evaluateAll((images) =>
            images.every((img) => (img as HTMLImageElement).complete && (img as HTMLImageElement).naturalWidth > 0),
          ),
      { message: 'all images in the area loaded' },
    )
    .toBe(true);
}
