import { env } from '../../src/config/env';
import { PRODUCT_PLACEHOLDER_IMAGE, buildProduct, buildProductPage } from '../../src/data/products';
import { expect, test } from '../../src/fixtures/test';
import { waitForImages } from '../../src/utils/images';

/**
 * Visual regression tests: each one compares part of a page with a stored baseline image
 * (toHaveScreenshot). They catch what the functional tests can't see: a broken layout, a
 * missing icon, wrong colours or spacing, while every element is still there and clickable.
 *
 * Kept stable on purpose:
 *  - Only one area per test (a component or a form), not the whole page, so a change
 *    elsewhere on the page does not fail every test.
 *  - The product grid gets its products from a mocked API (page.route), and every product
 *    photo is a fixed image from the repo, so the public demo's data, prices, stock and
 *    image server can change (or be slow) without breaking the image.
 *  - Chromium only, on Linux in CI: fonts and anti-aliasing differ between browsers and
 *    operating systems, so a baseline is only valid for the machine type that made it.
 *    The shared comparison options (animations off, small pixel tolerance) are in
 *    playwright.config.ts.
 *
 * Baselines live next to this file in visual.spec.ts-snapshots/ and are made by CI (see README, "Visual tests").
 */

// The catalogue's list request: /products exactly (the same pattern as in the network tests).
const PRODUCT_LIST = new RegExp(`^${env.apiUrl}/products(\\?.*)?$`);
// The product photos, served by the shop's front end, e.g. /assets/img/products/hammer01.avif.
const PRODUCT_IMAGES = '**/assets/img/products/**';

test.describe('Visual regression', { tag: '@visual' }, () => {
  test('[TC-130] navigation bar of a logged-out visitor', async ({ loginPage }) => {
    // The login page has no product data at all, so the header is all that can change here.
    await loginPage.open();
    await loginPage.expectOpen();

    await expect(loginPage.header.root).toHaveScreenshot('header-logged-out.png');
  });

  test('[TC-131] empty login form', async ({ loginPage }) => {
    await loginPage.open();
    await loginPage.expectOpen();

    await expect(loginPage.form).toHaveScreenshot('login-form-empty.png');
  });

  test('[TC-132] login form with the field errors shown', async ({ loginPage }) => {
    await loginPage.open();
    // Submitting the empty form makes the form show both field messages (no request is sent).
    await loginPage.submitButton.click();
    await expect(loginPage.emailError).toBeVisible();
    await expect(loginPage.passwordError).toBeVisible();

    await expect(loginPage.form).toHaveScreenshot('login-form-errors.png');
  });

  test('[TC-133] product cards rendered from a fixed set of products', async ({ page, homePage }) => {
    const products = [
      buildProduct({ name: 'Visual Claw Hammer', price: 12.5 }),
      buildProduct({ name: 'Visual Wood Saw', price: 23.99, in_stock: false }),
      buildProduct({ name: 'Visual Pliers', price: 7.05, is_eco_friendly: true, co2_rating: 'A' }),
    ];
    await page.route(PRODUCT_LIST, (route) => route.fulfill({ json: buildProductPage(products) }));
    // The file is a PNG; the browser goes by the content type, not by the .avif in the URL.
    await page.route(PRODUCT_IMAGES, (route) =>
      route.fulfill({ path: PRODUCT_PLACEHOLDER_IMAGE, contentType: 'image/png' }),
    );

    await homePage.open();
    await expect(homePage.productCards).toHaveCount(products.length);
    await waitForImages(homePage.productGrid);

    await expect(homePage.productGrid).toHaveScreenshot('product-grid-mocked.png');
  });
});
