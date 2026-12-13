import { buildFtsMatchQuery } from './fts';

describe('buildFtsMatchQuery', () => {
  it('converts words into quoted FTS5 prefix tokens', () => {
    expect(buildFtsMatchQuery('sushi')).toBe('"sushi"*');
    expect(buildFtsMatchQuery('  Osteria   Mozza  ')).toBe('"Osteria"* "Mozza"*');
  });

  it('preserves unicode accented letters and strips FTS operators safely', () => {
    expect(buildFtsMatchQuery('Café São Paulo')).toBe('"Café"* "São"* "Paulo"*');
    expect(buildFtsMatchQuery(`O'Malley's: "C++" (test)-bar*`)).toBe(
      '"O"* "Malley"* "s"* "C"* "test"* "bar"*',
    );
  });

  it('returns null when input has no searchable tokens', () => {
    expect(buildFtsMatchQuery('')).toBeNull();
    expect(buildFtsMatchQuery('   *** ---   ')).toBeNull();
  });
});
