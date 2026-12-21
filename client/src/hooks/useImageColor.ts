import { useEffect, useReducer } from 'react';
import type { CSSProperties } from 'react';

type Rgb = [number, number, number];

/** The accent colour as bare HSL, matching the --cover-glow-color default. */
const ACCENT_HSL = '268, 66%, 67%';
/** Dark purple behind a hero while sampling, or when there is no artwork. */
const FALLBACK_RGB: Rgb = [60, 40, 95];
const SAMPLE_SIZE = 32; // 1024 pixels is plenty for an average, and quick

/**
 * Sampled colours per image URL, shared by every component on the page.
 * `null` means the image could not be read, so it is not retried.
 */
const colorCache = new Map<string, Rgb | null>();

/**
 * Average an image down to one colour on a small canvas.
 *
 * Returns null if the canvas is unreadable (a cross-origin image served
 * without CORS headers) or if every pixel is transparent.
 */
const sampleAverageColor = (image: HTMLImageElement): Rgb | null => {
  const canvas = document.createElement('canvas');
  canvas.width = SAMPLE_SIZE;
  canvas.height = SAMPLE_SIZE;
  const context = canvas.getContext('2d');
  if (!context) return null;
  context.drawImage(image, 0, 0, SAMPLE_SIZE, SAMPLE_SIZE);

  let pixels: Uint8ClampedArray;
  try {
    pixels = context.getImageData(0, 0, SAMPLE_SIZE, SAMPLE_SIZE).data;
  } catch {
    return null; // tainted canvas
  }

  let red = 0;
  let green = 0;
  let blue = 0;
  let opaquePixels = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] < 128) continue; // skip mostly-transparent pixels
    red += pixels[i];
    green += pixels[i + 1];
    blue += pixels[i + 2];
    opaquePixels += 1;
  }
  if (opaquePixels === 0) return null;

  const color: Rgb = [
    Math.round(red / opaquePixels),
    Math.round(green / opaquePixels),
    Math.round(blue / opaquePixels),
  ];

  // Averaging a photo pulls it toward grey. When the result is nearly
  // colourless, lift its strongest channel so the tint is still visible.
  if (Math.max(...color) - Math.min(...color) < 40) {
    const strongest = color.indexOf(Math.max(...color));
    color[strongest] = Math.min(255, color[strongest] + 30);
  }
  return color;
};

/** RGB (0-255) to bare HSL values, e.g. "268, 66%, 67%", for hsla(var(--x), a). */
const toHslValues = ([red, green, blue]: Rgb): string => {
  const r = red / 255;
  const g = green / 255;
  const b = blue / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  const lightness = (max + min) / 2;
  const saturation =
    delta === 0 ? 0 : delta / (1 - Math.abs(2 * lightness - 1));

  let hue = 0;
  if (delta !== 0) {
    if (max === r) hue = ((g - b) / delta + (g < b ? 6 : 0)) / 6;
    else if (max === g) hue = ((b - r) / delta + 2) / 6;
    else hue = ((r - g) / delta + 4) / 6;
  }
  return `${Math.round(hue * 360)}, ${Math.round(saturation * 100)}%, ${Math.round(lightness * 100)}%`;
};

/**
 * The average colour of an image, in the two forms the UI uses:
 *
 * - `hsl`: bare HSL values for the `--cover-glow-color` variable behind album
 *   cards and the player. `null` while the image loads, so no wrong colour
 *   flashes first; the accent colour when there is no readable image.
 * - `heroStyle`: the background for a detail-page hero, the colour fading into
 *   the page background (a dark purple until the colour is known).
 *
 * Supabase Storage serves public files with the CORS header that reading the
 * pixels back from the canvas requires.
 */
export const useImageColor = (imageUrl: string | null | undefined) => {
  // The cache is the source of truth. This only re-renders once a sample lands.
  const [, onSampled] = useReducer((count: number) => count + 1, 0);

  useEffect(() => {
    if (!imageUrl || colorCache.has(imageUrl)) return;
    let cancelled = false;
    const image = new Image();
    image.crossOrigin = 'anonymous';
    const settle = (color: Rgb | null) => {
      colorCache.set(imageUrl, color);
      if (!cancelled) onSampled();
    };
    image.onload = () => settle(sampleAverageColor(image));
    image.onerror = () => settle(null);
    image.src = imageUrl;
    return () => {
      cancelled = true;
    };
  }, [imageUrl]);

  const isLoading = !!imageUrl && !colorCache.has(imageUrl);
  const color = imageUrl ? colorCache.get(imageUrl) : null;
  const [red, green, blue] = color ?? FALLBACK_RGB;

  return {
    hsl: isLoading ? null : color ? toHslValues(color) : ACCENT_HSL,
    heroStyle: {
      background: `linear-gradient(180deg, rgb(${red}, ${green}, ${blue}) 0%, var(--color-bg) 100%)`,
    } as CSSProperties,
  };
};
