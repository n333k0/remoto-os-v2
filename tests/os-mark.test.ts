import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';

const read = (p: string) => readFileSync(join(process.cwd(), p), 'utf8');

/**
 * Branding (Alex, 2026-07-13): the sidebar reads FOUNDER OS with the OS
 * ring mark from his Founder OS assets — the mark only, the wordmark rides
 * the mark; no raster emblem in the app chrome.
 */
describe('OS mark branding', () => {
  test('the mark uses the Remoto R logo in the neutral brand color', () => {
    const mark = read('components/OsMark.tsx');
    expect(mark).toContain('#e6e6e6');
    expect(mark).toContain('viewBox="0 0 175 176"');
    expect(mark).toContain('REMOTO OS');
    expect(mark).not.toContain('rotate(');
  });

  test('the sidebar brands with the mark, no raster emblem', () => {
    const sidebar = read('components/Sidebar.tsx');
    expect(sidebar).toContain('OsMark');
    expect(sidebar).toContain('REMOTO OS');
    expect(sidebar).not.toMatch(/emblem|\.png/i);
    // the mark renders no text at all — the logo is the only lockup element
    expect(read('components/OsMark.tsx')).not.toMatch(/<text/);
  });
});
