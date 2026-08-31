/**
 * High-Performance Image Optimization, Blur-Up Placeholder Generator & LCP Enhancement Module
 * 
 * Provides:
 * - Deterministic SVG micro-blur placeholder generation (0ms latency, zero layout shift)
 * - In-memory preloaded image tracking for instantaneous re-render without animation jitter
 * - Programmatic critical image preloading for LCP (Largest Contentful Paint) optimization
 * - CSS aspect-ratio calculation to eliminate CLS (Cumulative Layout Shift)
 */

// In-memory cache of already decoded and rendered image URLs in current user session
const loadedImageUrls = new Set<string>();

// LRU/Memory cache for generated SVG blur data URIs
const blurPlaceholderCache = new Map<string, string>();

/**
 * Generates a deterministic hash code from a string
 */
function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash |= 0; // Convert to 32bit integer
  }
  return Math.abs(hash);
}

/**
 * Deterministic color palette generation based on URL hash
 * Defaults to cosmic Aha / Elation dark harmony palette
 */
function getPaletteFromUrl(url: string) {
  const hash = hashString(url || 'aha_media_default');
  
  const baseHues = [
    { c1: '#1b1227', c2: '#2a1a3e', c3: '#ff4d4d', c4: '#3d2b4f' }, // Aha Scarlet
    { c1: '#12192c', c2: '#1e294b', c3: '#38bdf8', c4: '#1e1b4b' }, // Quantum Cyan
    { c1: '#1e1327', c2: '#35184b', c3: '#c084fc', c4: '#231535' }, // Elation Purple
    { c1: '#1c1917', c2: '#292524', c3: '#f59e0b', c4: '#44403c' }, // Golden Amber
    { c1: '#0f172a', c2: '#1e293b', c3: '#34d399', c4: '#334155' }, // Astral Emerald
  ];

  const paletteIndex = hash % baseHues.length;
  return baseHues[paletteIndex];
}

/**
 * Generates a lightweight SVG Blur Data URI for instantaneous blur-up placeholder
 * Total size is ~300 bytes, runs synchronously in 0ms.
 */
export function generateBlurPlaceholder(url: string, width = 16, height = 9): string {
  if (!url) return '';

  const cacheKey = `${url}_${width}x${height}`;
  if (blurPlaceholderCache.has(cacheKey)) {
    return blurPlaceholderCache.get(cacheKey)!;
  }

  const { c1, c2, c3, c4 } = getPaletteFromUrl(url);

  // High-performance SVG blur filter with subtle multi-stop radial gradient
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
  <defs>
    <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${c1}" />
      <stop offset="50%" stop-color="${c2}" />
      <stop offset="100%" stop-color="${c4}" />
    </linearGradient>
    <radialGradient id="r" cx="50%" cy="50%" r="60%">
      <stop offset="0%" stop-color="${c3}" stop-opacity="0.25" />
      <stop offset="100%" stop-color="${c1}" stop-opacity="0" />
    </radialGradient>
    <filter id="b" color-interpolation-filters="sRGB">
      <feGaussianBlur stdDeviation="1.5" />
      <feComponentTransfer>
        <feFuncA type="linear" slope="1" />
      </feComponentTransfer>
    </filter>
  </defs>
  <rect width="${width}" height="${height}" fill="url(#g)" />
  <circle cx="${width * 0.6}" cy="${height * 0.4}" r="${width * 0.5}" fill="url(#r)" filter="url(#b)" />
</svg>`;

  const base64 = typeof window !== 'undefined' && window.btoa
    ? `data:image/svg+xml;base64,${window.btoa(unescape(encodeURIComponent(svg)))}`
    : `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;

  // Cap cache size at 300 items
  if (blurPlaceholderCache.size > 300) {
    const firstKey = blurPlaceholderCache.keys().next().value;
    if (firstKey) blurPlaceholderCache.delete(firstKey);
  }

  blurPlaceholderCache.set(cacheKey, base64);
  return base64;
}

/**
 * Checks if image was previously loaded in the current browser session
 */
export function isImageCached(url: string): boolean {
  if (!url) return false;
  return loadedImageUrls.has(url);
}

/**
 * Marks an image as loaded in memory
 */
export function markImageCached(url: string): void {
  if (!url) return;
  loadedImageUrls.add(url);
}

/**
 * Programmatically preloads a critical image for LCP optimization
 */
export function preloadCriticalImage(url: string): void {
  if (!url || typeof window === 'undefined' || loadedImageUrls.has(url)) return;

  try {
    // 1. Check if <link rel="preload"> already exists
    const existingLink = document.querySelector(`link[rel="preload"][href="${url}"]`);
    if (!existingLink) {
      const link = document.createElement('link');
      link.rel = 'preload';
      link.as = 'image';
      link.href = url;
      link.fetchPriority = 'high';
      document.head.appendChild(link);
    }

    // 2. Pre-fetch into browser cache via Image constructor
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      markImageCached(url);
    };
    img.src = url;
  } catch {
    // Ignore preload errors on unsupported environments
  }
}

/**
 * Computes standard or custom CSS aspect-ratio to prevent layout shifts (CLS)
 */
export function resolveAspectRatio(
  aspectRatio?: string | number,
  width?: number | string,
  height?: number | string
): string | undefined {
  if (aspectRatio) {
    if (typeof aspectRatio === 'number') return `${aspectRatio}`;
    return aspectRatio;
  }

  if (width && height) {
    const numW = typeof width === 'string' ? parseFloat(width) : width;
    const numH = typeof height === 'string' ? parseFloat(height) : height;
    if (!isNaN(numW) && !isNaN(numH) && numH > 0) {
      return `${numW} / ${numH}`;
    }
  }

  return undefined;
}
