# Playwright + TypeScript Test Automation Framework

[![CI](https://github.com/niranjankagri/playwright-typescript-framework/actions/workflows/ci.yml/badge.svg)](https://github.com/niranjankagri/playwright-typescript-framework/actions/workflows/ci.yml)

UI and API test automation for the [Practice Software Testing Toolshop](https://practicesoftwaretesting.com),
a demo web shop built for testers (Angular front end + REST API), written with
[Playwright Test](https://playwright.dev) and TypeScript.

**47 tests, 95 test runs per full run:** 23 API tests, plus 24 UI tests on Chromium, Firefox and WebKit.

| Area           | What is tested                                                                                           |
| -------------- | -------------------------------------------------------------------------------------------------------- |
| Login (UI)     | success, wrong password, empty form, sign out                                                            |
| Catalogue (UI) | product grid, search, no results, category filter, 4 sort options                                        |
| Product (UI)   | card vs. detail page, quantity, add to cart                                                              |
| Checkout (UI)  | full order of two products (invoice number), cart maths, guest sign-in step, cart filled through the API |
| Network (UI)   | mocked product list, empty list, 500 error; the requests the front end sends                             |
| Auth (API)     | registration, duplicate e-mail (409), JWT login, `/users/me`, wrong password, missing and forged token   |
| Products (API) | paging contract, no overlap between pages, by id, 404, search, sort, category filter                     |
| Carts (API)    | create, add, change quantity, remove, 422 validation errors, the "one Thor Hammer" business rule, 404    |

## Tech stack

|               |                                                                                                                                   |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Test runner   | Playwright Test 1.64 (TypeScript, no extra compiler step)                                                                         |
| Language      | TypeScript 6.0, strict mode                                                                                                       |
| API contracts | zod 4 schemas, which also provide the TypeScript types                                                                            |
| Static checks | `tsc`, ESLint (typescript-eslint, type-aware + eslint-plugin-playwright), Prettier                                                |
| CI            | GitHub Actions: checks, then 7 parallel shards (`--shard`; api 1, each browser 2), one result per project, one merged HTML report |
| Node          | 20.12 or newer (CI uses 24)                                                                                                       |

## Quick start

```bash
npm ci
npx playwright install --with-deps   # browsers + their system libraries
npm test                             # everything: API + 3 browsers
```

| Command                                         | What it does                                             |
| ----------------------------------------------- | -------------------------------------------------------- |
| `npm test`                                      | all projects (api, chromium, firefox, webkit)            |
| `npm run test:api`                              | API tests only, no browser                               |
| `npm run test:chromium` (`:firefox`, `:webkit`) | UI tests in one browser                                  |
| `npm run test:smoke`                            | tests tagged `@smoke`                                    |
| `npm run test:headed`                           | Chromium with a visible window                           |
| `npm run test:ui-mode`                          | Playwright's UI mode (watch, time travel, pick locators) |
| `npm run report`                                | open the last HTML report                                |
| `npm run check`                                 | typecheck + lint + format check (what CI runs first)     |

Filter by tag or title, e.g. `npx playwright test --grep @checkout` or `--grep-invert @network`.
Tags: `@smoke`, `@negative`, `@e2e`, `@hybrid`, `@network`, and one per area
(`@login`, `@catalog`, `@product`, `@checkout`, `@auth`, `@products`, `@carts`).
API or UI is chosen with `--project` (`api`, `chromium`, `firefox`, `webkit`), not with a tag.

### Configuration

All settings are in [`src/config/env.ts`](src/config/env.ts), with defaults for the public demo.
Override them with environment variables or a local `.env` file (copy [`.env.example`](.env.example)):

| Variable   | Default                                   |
| ---------- | ----------------------------------------- |
| `BASE_URL` | `https://practicesoftwaretesting.com`     |
| `API_URL`  | `https://api.practicesoftwaretesting.com` |

No credentials to configure: every test worker registers its own customer through the API (see "Own test data" below).

## Project structure

```
src/
  config/env.ts            settings (env vars, .env, defaults)
  pages/                   page objects: BasePage, HomePage, ProductPage, LoginPage, AccountPage, CheckoutPage
  components/              HeaderComponent (shared by every page: user menu, cart badge)
  api/                     AuthApi, ProductsApi, CartsApi (service objects) + schemas.ts (zod contracts)
  fixtures/test.ts         the extended `test`: page objects, API clients, testUser, loggedIn option
  data/                    test data builders (new users, mocked products, billing address)
  utils/                   step decorator, bot-check skip, money (exact cents), sorting check, image-load wait
tests/
  api/                     *.api.spec.ts: no browser
  ui/                      *.spec.ts: run once per browser project
  visual/                  visual.spec.ts + visual.spec.ts-snapshots/ (baseline images, made on Linux by CI)
playwright.config.ts       projects, timeouts, reporters, evidence on failure
.github/workflows/ci.yml   CI pipeline
```

## Test cases

Every automated test starts with its case ID, e.g. `[TC-113] card and detail page show the same
name and price`, and every case is written out for a manual run (preconditions, test data, steps,
expected results) in **[docs/manual-test-cases.md](docs/manual-test-cases.md)**:

| IDs              | Area                                                                  |
| ---------------- | --------------------------------------------------------------------- |
| TC-101 to TC-124 | UI: catalogue, sorting, login, product page, checkout, mocked network |
| TC-130 to TC-133 | Visual regression: header, login form, product cards                  |
| TC-201 to TC-223 | API: auth, carts, products                                            |

Run one case in every browser: `npx playwright test -g "TC-116"`.

## Visual tests

`tests/visual/visual.spec.ts` compares four areas with stored baseline images (`toHaveScreenshot`): the navigation
bar, the empty login form, the login form with its field errors, and the product cards. They catch what a functional
check misses: a broken layout, a missing icon, wrong colours, while every element is still there.

- **One area per test, not the whole page**, so a change in one place does not fail every image.
- **Mocked data for the product cards** (`page.route`, like the network tests): the public demo's products and prices
  change, a baseline must not.
- **Chromium on Linux only** (project `visual`): fonts and anti-aliasing differ between browsers and operating
  systems, so a baseline is only valid where it was made. CI makes and checks them; images from a local Windows or
  macOS run (`*-win32.png`, `*-darwin.png`) are git-ignored, so `npm run test:visual` works locally as a
  self-check without touching the committed baselines.
- **Stable by design**: animations off, cursor hidden, all images loaded before the screenshot
  (`src/utils/images.ts`), and up to 1% pixel difference allowed for anti-aliasing noise (`playwright.config.ts`).

**Updating the baselines** after an intended design change: Actions › CI › Run workflow, tick
**Update the visual baselines**. The `visual` shard then rewrites the changed images and uploads them as the
artifact `visual-baselines`; review them, copy them into `tests/visual/visual.spec.ts-snapshots/` and commit them in
a pull request. A failing visual test shows expected, actual and diff side by side in the HTML report.

## Design decisions

**Page objects and a header component.** Each page object owns its locators and offers user actions
(`addToCart()`, `payWith('Cash on Delivery')`) and state checks (`expectOrderConfirmed()`). The navigation bar has no URL
of its own, so it is a component that every page object gets through `BasePage`. Tests read as steps and contain no
selectors.

**Readable reports with a `@step` decorator.** Page-object methods are marked like
`@step('Open product "{0}"')` ([`src/utils/step.ts`](src/utils/step.ts)). Each call becomes one named step in the
report and the trace, with its clicks and checks folded inside, and a failure points at the test line that called it.
Passwords never go into a step title.

**`data-test` locators.** The shop marks its elements with `data-test="..."`; `testIdAttribute: 'data-test'` makes
`page.getByTestId()` use it. Where an element has none, the locator uses its ARIA role (`getByRole('alert')`) or a stable id.

**Fixtures instead of `new`.** [`src/fixtures/test.ts`](src/fixtures/test.ts) extends Playwright's `test`. A test lists
what it needs (`async ({ homePage, cartsApi }) => ...`) and gets fresh objects for its own page. Fixtures are lazy, so an
API test never starts a browser.

**Login through the API, per test.** `test.use({ loggedIn: true })` logs in with one API call and puts the JWT
into `localStorage` before the page loads (`page.addInitScript`). It skips the login form (covered by its own tests) and
gives every test a fresh token. A login saved once per run (`storageState`) was not an option: the shop's tokens expire
after 5 minutes.

**Typed API clients with zod contracts.** The service objects check every response with a zod schema
([`schemas.ts`](src/api/schemas.ts)), and the same schema gives the TypeScript type, so the two cannot drift apart. The
schemas found a real inconsistency on day one: `/products` returns `category.slug`, `/products/search` leaves it out, and
products inside a cart have no category or brand at all.

**Hybrid tests.** UI tests use the API where clicking would only be set-up: one test fills a cart through the API, hands
the cart id to the browser (`sessionStorage`) and checks that the cart page shows exactly that.

**Network control.** [`network.spec.ts`](tests/ui/network.spec.ts) uses `page.route()` to serve an exact product list,
an empty list and a server error, and `waitForRequest` / `waitForResponse` to check what the front end sends. The mocks
come from typed builders and pass through the real schema, so they cannot drift from the real API. One finding: the
front end sends list filters in the body of an HTTP `QUERY` request, not in the URL.

**Own test data on a shared, live demo.** Other people use the same shop at the same time, and during the build the data
changed under the tests three times: someone's tests added a product to the "Hammer" category, someone changed the name
and password of the demo's published customer account, and this suite's own orders used up the stock of a product.
So the tests own or look up everything they depend on:

- **Users:** the `testUser` worker fixture registers a fresh customer through the API (unique `@example.com` address,
  random password), one per worker process. Nobody else can change it.
- **Products:** tests that buy something pick products that are in stock right now (`findInStockOnFirstPage()`).
- **Counts:** the catalogue tests ask the API what to expect at run time instead of hard-coding numbers.
- **Carts:** every API cart test creates its own cart.

- **The hourly reset:** around every full hour the shop loses its data for well under a minute. A CI shard whose tests
  would run into it waits first ([`avoid-hourly-reset.mts`](src/ci/avoid-hourly-reset.mts), at most 4 minutes).

CI also retries twice, to tell a real failure from a network hiccup.

**No fixed waits.** No `waitForTimeout` anywhere (an ESLint rule enforces it). Web-first assertions retry on their own,
and where a list re-renders, `expect.poll()` re-reads it until it is right, e.g. the sort tests.

**Money in cents.** Prices are parsed into whole cents (`"$14.15"` → `1415`), so line totals and cart totals are compared
exactly, without floating-point surprises.

**Evidence only for failures.** Trace and screenshot are kept for failed tests, video only on a retry. Recording video for
every test and throwing it away on success made each test about 25 seconds slower locally (video encoding at teardown).

## Reports

Playwright's HTML report (`npm run report`, or the `playwright-report` artifact of a CI run). The CI run on `main` of 30 Oct 2026
(Chromium, Firefox, WebKit and API, merged): 88 passed, 1 flaky (passed on its retry), 6 skipped; every test named with
its case ID:

![HTML report overview](docs/images/report-overview.png)

One end-to-end test opened. Thanks to the `@step` decorator the steps read like the test, and every step expands into
the clicks and checks it made:

![End-to-end test with named steps](docs/images/report-e2e-test.png)

A failed test also gets a screenshot, the trace (`npx playwright show-trace <trace.zip>`: every action with DOM
snapshots, network and console) and a page snapshot (`error-context.md`). On a retry it also gets a video.

## CI

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs on every push and pull request, by hand, and every night
(the demo can change without a commit here):

1. **checks**: `npm run check` (typecheck, ESLint, Prettier). Nothing else starts if this fails.
2. **shards**: eight parallel jobs. The API tests and the visual tests run in one job each; the UI tests of each browser are split across two
   machines with Playwright's `--shard=1/2` and `--shard=2/2`. Each job installs only its own browser and uploads a blob
   report, also when tests fail.
3. **tests**: one job per project (`Tests (api)`, `Tests (chromium)`, ..., `Tests (visual)`) merges that project's shards with
   `playwright merge-reports` into the same JUnit XML and JSON report an unsharded run writes, then
   [`src/ci/check-merged-results.mts`](src/ci/check-merged-results.mts) fails the job if a shard is missing or a test
   failed. So the pull request checks and the artifact names did not change when sharding came in.
4. **report**: merges all blob reports into one HTML report for every shard of every project (artifact
   `playwright-report`).

To add machines, raise `total` for a project in the `shards` matrix and `shards` in the `tests` matrix to the same
number. Every shard also means 2 more workers hitting the public demo shop, which rate-limits bursts, so 2 per browser
is the current balance (a browser job took about 2 to 2.5 minutes unsharded).

On CI there are 2 retries, 2 workers per shard, and `forbidOnly`, so a forgotten `test.only` fails the build. Each `tests`
job also uploads its JUnit XML (`junit-<project>`) and Playwright's JSON report (`playwright-json-<project>`), which
[Automation Coverage & Quality Intelligence](https://github.com/niranjankagri/automation-coverage-quality-intelligence) collects. The JSON keeps every
retry attempt: JUnit records a test that passed on a retry as plain passed, so flaky tests are only visible there.

Dependabot proposes dependency and GitHub Actions updates once a month (minor and patch updates grouped, major versions as separate pull requests).

`main` is protected by a ruleset: every change goes through a pull request, and the CI jobs above must pass before it is merged.

## Lessons from building it

- `expect(response).toBeOK()` is an **async** matcher in Playwright. ESLint (`no-floating-promises`) found nine places
  where it was not awaited, so a failed status could have passed silently.
- `typescript-eslint` does not support the TypeScript 7 native compiler yet, so TypeScript is pinned to 6.0.
- Without `Accept: application/json`, the API answers validation errors with a 302 redirect instead of a 422 JSON body.
- The cart lives in the browser's `sessionStorage` (`cart_id`), the login in `localStorage` (`auth-token`).
- On GitHub's runners, a login through the form makes the site's Cloudflare protection show "Performing security
  verification" instead of `/account`, and then for every page of that browser session (found in the CI run's
  `error-context.md`). That is the site protecting itself, so the tests do not try to get past it:
  [`skipIfBotCheck()`](src/utils/botCheck.ts) waits for the account page or the check page and, on the check page,
  marks the two form-login tests as **skipped with that reason**. They run in full locally. On CI the login is still
  covered: the redirect is checked before the skip, the API tests log in, and the checkout tests log in through the API.
- The checkout test was flaky in CI (3 of 12 runs, passed on retry): the page stayed on "Payment was successful".
  The trace showed why: `POST /invoices` answered **422** "The city does not belong to the selected country" for the
  same valid address (1010 Vienna, Austria) that the retry ordered successfully, and the page shows no error. That is
  the shared demo rejecting a valid order, so the test is not changed to get around it;
  [`payWith()`](src/pages/CheckoutPage.ts) now waits for that response and fails with the shop's own reason instead
  of a long wait for a confirmation that never comes.
- After "Re-run failed jobs", `Tests (firefox)` stayed red although its shard had just passed. GitHub keeps the
  artifacts of every attempt, so the run held two `blob-report-firefox-1`, and `download-artifact` took the one with the
  higher id, which was the older, failed one: ids do not follow time. The same mix-up could hide a new failure behind an
  old pass. Every upload in `ci.yml` now sets `overwrite: true`, so a re-run replaces its earlier report.
- Nightly runs failed on 19, 23 and 24 Dec with registration answering **500**, products missing and carts that could not
  be created. It looked like too many parallel jobs, but the job logs showed every failure starting within seconds of a
  full hour and ending about 45 seconds after it. All retries fell into the same gap. The fix is not another retry,
  which could hide a real failure, but not to start the tests there. Longer outages of the demo (14, 16 and 18 Dec:
  requests timing out) are a different cause and still fail the run.
- Six tests needed a retry on 28 Dec, in two groups that started within a second on different machines. The network log
  in the traces showed no 429 and no 5xx: the shop's API held every request and then answered the ones that finished
  with **its normal status after 10.0 s**, just as the 10 s `expect` timeout ended. That timeout is now 15 s, which
  outlasts such a stall. A shop that stays down still fails the test, and a slow test still counts against its 45 s limit.
- Recording a video of every test (`retain-on-failure`) cost about 25 s per test locally, which the trace showed as
  teardown time; `on-first-retry` keeps video for the runs that need it.

## License

[MIT](LICENSE)
