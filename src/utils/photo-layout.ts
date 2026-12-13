export interface PhotoDimensions {
  width: number | null;
  height: number | null;
}

const MIN_SINGLE_ASPECT_HEIGHT_RATIO = 0.5625; // 16:9 landscape
const MAX_SINGLE_ASPECT_HEIGHT_RATIO = 1.25; // 4:5 portrait
const DEFAULT_ASPECT_HEIGHT_RATIO = 0.75; // 4:3 fallback

const MULTI_LANDSCAPE_RATIO = 0.72;
const MULTI_MIXED_RATIO = 0.95;
const MULTI_PORTRAIT_RATIO = 1.15;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function getPhotoHeightRatio(photo: PhotoDimensions): number | null {
  if (
    !photo.width ||
    !photo.height ||
    photo.width <= 0 ||
    photo.height <= 0
  ) {
    return null;
  }
  return photo.height / photo.width;
}

/**
 * Computes a clean container height for the Review Detail photo gallery.
 * - Single photo: adapts to the photo's natural aspect ratio, clamped between
 *   16:9 landscape (0.5625) and 4:5 portrait (1.25).
 * - Multiple photos: picks a uniform carousel height based on the set
 *   (compact landscape, balanced mixed/square, or tall portrait) so swiping
 *   never shifts content below.
 */
export function computeDetailPhotoHeight(
  containerWidth: number,
  photos: PhotoDimensions[],
): number {
  if (photos.length === 0) {
    return Math.round(containerWidth * DEFAULT_ASPECT_HEIGHT_RATIO);
  }

  if (photos.length === 1) {
    const ratio = getPhotoHeightRatio(photos[0]);
    if (ratio === null) {
      return Math.round(containerWidth * DEFAULT_ASPECT_HEIGHT_RATIO);
    }
    return Math.round(
      containerWidth *
        clamp(
          ratio,
          MIN_SINGLE_ASPECT_HEIGHT_RATIO,
          MAX_SINGLE_ASPECT_HEIGHT_RATIO,
        ),
    );
  }

  const ratios = photos
    .map(getPhotoHeightRatio)
    .filter((r): r is number => r !== null);

  if (ratios.length === 0) {
    return Math.round(containerWidth * DEFAULT_ASPECT_HEIGHT_RATIO);
  }

  const allPortrait = ratios.every((r) => r > 1.05);
  const allLandscape = ratios.every((r) => r < 0.95);

  if (allPortrait) {
    return Math.round(containerWidth * MULTI_PORTRAIT_RATIO);
  }
  if (allLandscape) {
    return Math.round(containerWidth * MULTI_LANDSCAPE_RATIO);
  }
  return Math.round(containerWidth * MULTI_MIXED_RATIO);
}
