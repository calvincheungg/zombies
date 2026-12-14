import { describe, expect, it } from 'vitest';
import { FixedStepLoop } from './loop';

describe('FixedStepLoop', () => {
  it('runs whole ticks and carries the remainder as alpha', () => {
    const loop = new FixedStepLoop(1000 / 30, 5);
    const a = loop.advance(50); // 1.5 ticks
    expect(a.steps).toBe(1);
    expect(a.alpha).toBeCloseTo(0.5, 5);
    const b = loop.advance(50); // 0.5 + 1.5 = 2 ticks
    expect(b.steps).toBe(2);
    expect(b.alpha).toBeCloseTo(0, 5);
  });

  it('produces 30 ticks per second at any frame rate', () => {
    for (const fps of [24, 60, 144, 240]) {
      const loop = new FixedStepLoop(1000 / 30, 5);
      let ticks = 0;
      for (let i = 0; i < fps; i++) ticks += loop.advance(1000 / fps).steps;
      expect(ticks).toBeGreaterThanOrEqual(29);
      expect(ticks).toBeLessThanOrEqual(30);
    }
  });

  it('drops backlog beyond maxSteps instead of spiralling', () => {
    const loop = new FixedStepLoop(10, 5);
    expect(loop.advance(1000).steps).toBe(5);
    expect(loop.advance(5).steps).toBe(0);
  });
});
