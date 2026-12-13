import { getThemeColors, palette, resolveColorScheme } from './colors';

describe('theme colors', () => {
  it('resolves explicit theme preferences regardless of system scheme', () => {
    expect(resolveColorScheme('light', 'dark')).toBe('light');
    expect(resolveColorScheme('dark', 'light')).toBe('dark');
  });

  it('falls back to system color scheme when preference is system', () => {
    expect(resolveColorScheme('system', 'dark')).toBe('dark');
    expect(resolveColorScheme('system', 'light')).toBe('light');
    expect(resolveColorScheme('system', null)).toBe('light');
    expect(resolveColorScheme('system', undefined)).toBe('light');
  });

  it('returns distinct alabaster and obsidian palettes for light and dark modes', () => {
    const light = getThemeColors('light');
    const dark = getThemeColors('dark');

    expect(light).toEqual(palette.light);
    expect(dark).toEqual(palette.dark);
    expect(light.background).not.toBe(dark.background);
    expect(light.ink).not.toBe(dark.ink);
    expect(light.rating).not.toBe(dark.rating);
  });
});
