import { computeDetailPhotoHeight } from './photo-layout';

describe('computeDetailPhotoHeight', () => {
  const width = 400;

  it('adapts single portrait photo up to 4:5 cap without excessive cropping', () => {
    // 3:4 portrait (height/width = 1.333) -> clamped to 1.25 (500px)
    expect(
      computeDetailPhotoHeight(width, [{ width: 1080, height: 1440 }]),
    ).toBe(500);

    // Gentle portrait (height/width = 1.1) -> preserved at 440px
    expect(
      computeDetailPhotoHeight(width, [{ width: 1000, height: 1100 }]),
    ).toBe(440);
  });

  it('adapts single landscape photo down to 16:9 cap', () => {
    // Standard 4:3 landscape -> 300px
    expect(
      computeDetailPhotoHeight(width, [{ width: 1440, height: 1080 }]),
    ).toBe(300);

    // Ultra-wide panorama (height/width = 0.3) -> clamped to 16:9 (225px)
    expect(
      computeDetailPhotoHeight(width, [{ width: 2000, height: 600 }]),
    ).toBe(225);
  });

  it('chooses a clean uniform height for multi-photo sets', () => {
    // All landscape -> compact 0.72 (288px)
    expect(
      computeDetailPhotoHeight(width, [
        { width: 1440, height: 1080 },
        { width: 1440, height: 960 },
      ]),
    ).toBe(288);

    // All portrait -> tall 1.15 (460px)
    expect(
      computeDetailPhotoHeight(width, [
        { width: 1080, height: 1440 },
        { width: 900, height: 1600 },
      ]),
    ).toBe(460);

    // Mixed portrait + landscape -> balanced 0.95 (380px)
    expect(
      computeDetailPhotoHeight(width, [
        { width: 1440, height: 1080 },
        { width: 1080, height: 1440 },
      ]),
    ).toBe(380);
  });

  it('falls back to 4:3 when dimensions are missing', () => {
    expect(
      computeDetailPhotoHeight(width, [{ width: null, height: null }]),
    ).toBe(300);
    expect(computeDetailPhotoHeight(width, [])).toBe(300);
  });
});
