import { TestRunner, assert } from './helpers/test_framework.ts';
import {
  formatClockTime,
  formatCountdown,
  computeRemainingSeconds,
} from '../src/lib/cookingTimer.ts';

export async function runCookingTimerTests(runner: TestRunner) {
  runner.setTier('Cooking Timer & Step Timing');

  await runner.test('formatClockTime formats local HH:MM with zero padding', () => {
    const sample = new Date(2026, 11, 6, 8, 5, 30).getTime();
    assert.strictEqual(formatClockTime(sample), '08:05');
    const afternoon = new Date(2026, 11, 6, 15, 42, 0).getTime();
    assert.strictEqual(formatClockTime(afternoon), '15:42');
  });

  await runner.test('formatCountdown formats MM:SS, H:MM:SS, and clamps negatives', () => {
    assert.strictEqual(formatCountdown(0), '00:00');
    assert.strictEqual(formatCountdown(-12), '00:00');
    assert.strictEqual(formatCountdown(59.9), '00:59');
    assert.strictEqual(formatCountdown(65), '01:05');
    assert.strictEqual(formatCountdown(600), '10:00');
    assert.strictEqual(formatCountdown(3661), '1:01:01');
  });

  await runner.test('computeRemainingSeconds rounds up partial seconds and clamps at 0', () => {
    const now = 100_000;
    assert.strictEqual(computeRemainingSeconds(now + 60_000, now), 60);
    assert.strictEqual(computeRemainingSeconds(now + 1_200, now), 2);
    assert.strictEqual(computeRemainingSeconds(now, now), 0);
    assert.strictEqual(computeRemainingSeconds(now - 500, now), 0);
  });
}
