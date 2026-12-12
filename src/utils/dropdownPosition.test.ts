import test from 'node:test';
import assert from 'node:assert/strict';
import { computeDropdownPosition } from './dropdownPosition';

test('opens downward when sufficient space exists below trigger on 375x812 portrait', () => {
  const pos = computeDropdownPosition({
    triggerRect: { top: 140, bottom: 184, left: 20, right: 355, width: 335 },
    viewport: { width: 375, height: 812 },
    optionsCount: 10,
  });

  assert.equal(pos.placement, 'bottom');
  assert.equal(pos.top, 192);
  assert.equal(pos.width, 335);
  assert.ok(pos.left >= 8);
  assert.ok(pos.left + pos.width <= 375 - 8);
  assert.ok(pos.maxHeight <= 280);
});

test('flips upward automatically when near bottom of mobile screen', () => {
  const pos = computeDropdownPosition({
    triggerRect: { top: 700, bottom: 744, left: 20, right: 340, width: 320 },
    viewport: { width: 360, height: 780 },
    optionsCount: 8,
  });

  assert.equal(pos.placement, 'top');
  assert.equal(pos.bottom, 780 - 700 + 8);
  assert.ok(pos.maxHeight <= 280);
  assert.ok(pos.maxHeight >= 96);
});

test('clamps horizontally inside narrow 320px screen when trigger has narrow width or extends near edges', () => {
  const nearLeft = computeDropdownPosition({
    triggerRect: { top: 200, bottom: 236, left: 2, right: 122, width: 120 },
    viewport: { width: 320, height: 568 },
    optionsCount: 5,
    rtl: true,
  });

  assert.ok(nearLeft.left >= 8, `expected left >= 8, got ${nearLeft.left}`);
  assert.ok(nearLeft.left + nearLeft.width <= 320 - 8);

  const nearRight = computeDropdownPosition({
    triggerRect: { top: 200, bottom: 236, left: 240, right: 330, width: 90 },
    viewport: { width: 320, height: 568 },
    optionsCount: 5,
    rtl: false,
  });

  assert.ok(nearRight.left >= 8);
  assert.ok(
    nearRight.left + nearRight.width <= 320 - 8,
    `expected right edge <= 312, got ${nearRight.left + nearRight.width}`,
  );
});

test('respects smaller visualViewport height when soft keyboard is open and flips upward', () => {
  const pos = computeDropdownPosition({
    triggerRect: { top: 260, bottom: 304, left: 16, right: 374, width: 358 },
    viewport: { width: 390, height: 390, layoutHeight: 844 },
    optionsCount: 12,
  });

  assert.equal(pos.placement, 'top');
  assert.equal(pos.bottom, 844 - 260 + 8);
  assert.ok(pos.maxHeight <= 260 - 16);
});
