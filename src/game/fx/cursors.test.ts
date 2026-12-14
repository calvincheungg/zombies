import { describe, expect, it } from 'vitest';
import { cursorCss } from './cursors';

describe('cursorCss', () => {
  it('sizes the SVG and scales the hotspot', () => {
    const css = cursorCss('attack', 64);
    expect(decodeURIComponent(css)).toContain('width="64"');
    expect(css).toMatch(/\) 32 32, crosshair$/);
    expect(cursorCss('default', 48)).toMatch(/\) 5 3, default$/);
  });
});
