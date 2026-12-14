import { describe, expect, it } from 'vitest';
import { CommandBuffer } from './CommandBuffer';

describe('CommandBuffer', () => {
  it('passes a command straight through when the actor can act', () => {
    const b = new CommandBuffer<string>(8);
    b.push('move', 10);
    expect(b.take(10, true)).toBe('move');
    expect(b.take(11, true)).toBeNull();
  });

  it('holds a command while the actor is busy, then releases it', () => {
    const b = new CommandBuffer<string>(8);
    b.push('cast Q', 10);
    expect(b.take(11, false)).toBeNull();
    expect(b.take(14, false)).toBeNull();
    expect(b.take(15, true)).toBe('cast Q');
  });

  it('expires stale commands', () => {
    const b = new CommandBuffer<string>(8);
    b.push('cast Q', 10);
    expect(b.take(19, false)).toBeNull();
    expect(b.take(19, true)).toBeNull();
    expect(b.peek()).toBeNull();
  });

  it('keeps only the latest command', () => {
    const b = new CommandBuffer<string>(8);
    b.push('move A', 10);
    b.push('move B', 11);
    expect(b.take(12, true)).toBe('move B');
  });
});
