/**
 * Keeps a CI shard clear of the demo shop's hourly data reset.
 *
 * Around every full hour the shop loses its data for a short time: products are missing, a cart
 * cannot be created and registration answers HTTP 500. In CI this lasted until about 40 seconds
 * after the hour (19, 23 and 24 Dec 2026). Retries do not help, because all of them fall into the
 * same gap. So a shard that would run its tests across the full hour waits until it is over.
 *
 * Only the start time decides: no error is caught or retried here, so a real failure of the shop
 * at any other time still fails the tests.
 *
 * Usage (Node 24 runs TypeScript files directly):
 *   node src/ci/avoid-hourly-reset.mts              waits when needed
 *   node src/ci/avoid-hourly-reset.mts <ISO time>   only prints the wait for that start time
 */
import { setTimeout as sleep } from 'node:timers/promises';

const HOUR = 3600;
/** A shard's tests take up to about 100 seconds; starting later than this could reach the hour. */
const BEFORE = 150;
/** The shop answered normally again about 45 seconds after the hour; twice that is the margin. */
const AFTER = 90;

const givenTime = process.argv[2];
const start = givenTime ? new Date(givenTime) : new Date();
if (Number.isNaN(start.getTime())) {
  console.error(`not a time: ${givenTime}`);
  process.exit(2);
}

const intoHour = Math.floor(start.getTime() / 1000) % HOUR;
let wait = 0;
if (intoHour < AFTER) wait = AFTER - intoHour;
else if (intoHour > HOUR - BEFORE) wait = HOUR - intoHour + AFTER;

console.log(`start ${start.toISOString()}: wait ${wait} s for the shop's hourly reset`);
if (!givenTime && wait > 0) await sleep(wait * 1000);
