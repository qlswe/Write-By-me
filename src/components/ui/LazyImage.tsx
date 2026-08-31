import React, { useState, useEffect, useRef } from 'react';
import { Image as ImageIcon, AlertCircle } from 'lucide-react';
import { resolveMediaUrl } from './MediaViewer';
import {
  generateBlurPlaceholder,
  isImageCached,
  markImageCached,
  preloadCriticalImage,
  resolveAspectRatio
} from '../../utils/imageOptimizer';

export interface LazyImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  src?: string;
  alt?: string;
  className?: string;
  containerClassName?: string;
  aspectRatio?: string | number;
  blurDataUrl?: string;
  priority?: boolean; // When true, optimizes for Largest Contentful Paint (LCP): eager loading, high fetchPriority, immediate preload
  onClick?: (e: React.MouseEvent<HTMLImageElement>) => void;
  showZoomCursor?: boolean;
}

export const LazyImage: React.FC<LazyImageProps> = ({
  src,
  alt = '',
  className = '',
  containerClassName = '',
  aspectRatio,
  blurDataUrl,
  priority = false,
  onClick,
  showZoomCursor = false,
  width,
  height,
  sizes,
  srcSet,
  ...props
}) => {
  const baseResolved = src ? resolveMediaUrl(src) : '';
  const initialCached = baseResolved ? isImageCached(baseResolved) : false;

  const [isLoaded, setIsLoaded] = useState(initialCached);
  const [hasError, setHasError] = useState(false);
  const [proxiedSrc, setProxiedSrc] = useState<string | null>(null);

  const currentSrc = proxiedSrc || baseResolved;
  const computedAspectRatio = resolveAspectRatio(aspectRatio, width, height);

  // Pre-generate deterministic blur-up placeholder data URL if not explicitly provided
  const placeholderUrl = blurDataUrl || (currentSrc ? generateBlurPlaceholder(currentSrc) : '');

  // Preload critical LCP images early
  useEffect(() => {
    if (priority && currentSrc) {
      preloadCriticalImage(currentSrc);
    }
  }, [priority, currentSrc]);

  useEffect(() => {
    if (currentSrc && isImageCached(currentSrc)) {
      setIsLoaded(true);
      setHasError(false);
      return;
    }
    setIsLoaded(false);
    setHasError(false);
    setProxiedSrc(null);
  }, [currentSrc]);

  const handleLoad = () => {
    if (currentSrc) {
      markImageCached(currentSrc);
    }
    setIsLoaded(true);
  };

  const handleImageError = () => {
    if (!proxiedSrc && baseResolved && baseResolved.startsWith('http') && !baseResolved.includes('/api/media-proxy') && !baseResolved.startsWith('blob:') && !baseResolved.startsWith('data:')) {
      setProxiedSrc(`/api/media-proxy?url=${encodeURIComponent(baseResolved)}`);
    } else {
      setHasError(true);
    }
  };

  if (!currentSrc || hasError) {
    return (
      <div
        className={`relative overflow-hidden bg-[#15101e] border border-[#3d2b4f]/40 flex flex-col items-center justify-center p-6 text-white/30 text-xs text-center rounded-2xl ${containerClassName}`}
        style={computedAspectRatio ? { aspectRatio: computedAspectRatio } : undefined}
      >
        <AlertCircle size={24} className="mb-2 text-[#ff4d4d]/60 animate-pulse" />
        <span>{alt || 'Image unavailable'}</span>
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden bg-[#15101e] ${containerClassName}`}
      style={computedAspectRatio ? { aspectRatio: computedAspectRatio } : undefined}
    >
      {/* Blurry Progressive Blur-Up Placeholder Layer */}
      <div
        className={`absolute inset-0 z-0 bg-[#15101e] transition-opacity duration-500 pointer-events-none ${
          isLoaded ? 'opacity-0' : 'opacity-100'
        }`}
        aria-hidden="true"
      >
        {placeholderUrl ? (
          <img
            src={placeholderUrl}
            alt=""
            aria-hidden="true"
            className="w-full h-full object-cover filter blur-lg scale-110 opacity-80 transition-transform duration-700"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center relative bg-[#1c1427]">
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/[0.05] to-transparent -translate-x-full animate-[shimmer_2s_infinite]" />
            <ImageIcon size={28} className="text-white/10" />
          </div>
        )}
      </div>

      {/* Main Image with Progressive Blur-Up Fade-In Transition */}
      <img
        src={currentSrc}
        alt={alt}
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        // @ts-ignore fetchPriority standard HTML attribute
        fetchPriority={priority ? 'high' : 'auto'}
        onLoad={handleLoad}
        onError={handleImageError}
        onClick={onClick}
        width={width}
        height={height}
        sizes={sizes || "(max-width: 640px) 100vw, (max-width: 1024px) 80vw, 1200px"}
        srcSet={srcSet}
        className={`relative z-10 w-full h-full object-cover transition-all duration-500 ease-out will-change-[filter,opacity,transform] ${
          isLoaded
            ? 'opacity-100 blur-0 scale-100'
            : 'opacity-0 blur-md scale-[1.03]'
        } ${showZoomCursor ? 'cursor-zoom-in' : ''} ${className}`}
        {...props}
      />
    </div>
  );
};

