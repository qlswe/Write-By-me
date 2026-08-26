import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  RotateCw,
  PictureInPicture2,
  Disc,
  FastForward,
  Rewind,
  AlertCircle,
  Check
} from 'lucide-react';
import { getPrimaryAccentColor, hexToRgb } from '../../utils/theme';

interface KuruVideoPlayerProps {
  src: string;
  className?: string;
  maxHeight?: string;
  title?: string;
  onError?: () => void;
  autoPlay?: boolean;
  isCompact?: boolean;
  onTimeUpdate?: (currentTime: number, duration: number) => void;
}

const formatTime = (seconds: number): string => {
  if (isNaN(seconds) || seconds < 0) return '00:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;

  if (hrs > 0) {
    return `${hrs}:${remMins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
};

export const KuruVideoPlayer: React.FC<KuruVideoPlayerProps> = ({
  src,
  className = '',
  maxHeight = 'max-h-[500px]',
  onError,
  autoPlay = false,
  isCompact = false,
  onTimeUpdate
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);
  const speedMenuRef = useRef<HTMLDivElement>(null);

  const [activeSrc, setActiveSrc] = useState(src);
  const [isProxied, setIsProxied] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [bufferedEnd, setBufferedEnd] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [hoverTime, setHoverTime] = useState<number | null>(null);
  const [hoverPos, setHoverPos] = useState<number>(0);
  const [showSpeedMenu, setShowSpeedMenu] = useState(false);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (speedMenuRef.current && !speedMenuRef.current.contains(event.target as Node)) {
        setShowSpeedMenu(false);
      }
    };
    if (showSpeedMenu) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showSpeedMenu]);

  // Synchronize player colors with site-wide accent color from admin panel
  const [accentColor, setAccentColor] = useState<string>(() => getPrimaryAccentColor());

  useEffect(() => {
    const syncAccent = (e?: any) => {
      if (e?.detail?.color) {
        setAccentColor(e.detail.color);
      } else {
        setAccentColor(getPrimaryAccentColor());
      }
    };

    syncAccent();
    window.addEventListener('aha_accent_color_change', syncAccent);
    window.addEventListener('storage', syncAccent);
    return () => {
      window.removeEventListener('aha_accent_color_change', syncAccent);
      window.removeEventListener('storage', syncAccent);
    };
  }, []);

  const rgb = hexToRgb(accentColor) || { r: 255, g: 77, b: 77 };
  const rgbStr = `${rgb.r}, ${rgb.g}, ${rgb.b}`;
  const borderGlow = `rgba(${rgbStr}, 0.6)`;
  const glow = `rgba(${rgbStr}, 0.45)`;
  const bgPill = `rgba(${rgbStr}, 0.2)`;

  const [proxyStep, setProxyStep] = useState<number>(0);

  useEffect(() => {
    setActiveSrc(src);
    setIsProxied(false);
    setProxyStep(0);
    setHasError(false);
  }, [src]);

  const handleVideoError = () => {
    // If direct stream fails, attempt proxy fallback via backend media-proxy or public corsproxy
    if (src && src.startsWith('http') && !src.startsWith('blob:') && !src.startsWith('data:')) {
      if (proxyStep === 0 && !src.includes('/api/media-proxy')) {
        setProxyStep(1);
        setIsProxied(true);
        setActiveSrc(`/api/media-proxy?url=${encodeURIComponent(src)}`);
        return;
      } else if (proxyStep === 1 && !src.includes('corsproxy.io')) {
        setProxyStep(2);
        setIsProxied(true);
        setActiveSrc(`https://corsproxy.io/?${encodeURIComponent(src)}`);
        return;
      }
    }
    setHasError(true);
    if (onError) onError();
  };

  const hideControlsTimer = useRef<NodeJS.Timeout | null>(null);

  const handleMouseMove = () => {
    setShowControls(true);
    if (hideControlsTimer.current) clearTimeout(hideControlsTimer.current);
    if (isPlaying) {
      hideControlsTimer.current = setTimeout(() => {
        setShowControls(false);
        setShowSpeedMenu(false);
      }, 2500);
    }
  };

  useEffect(() => {
    return () => {
      if (hideControlsTimer.current) clearTimeout(hideControlsTimer.current);
    };
  }, []);

  const togglePlay = useCallback(() => {
    if (!videoRef.current) return;
    if (isPlaying) {
      videoRef.current.pause();
    } else {
      videoRef.current.play().catch(() => {
        setHasError(true);
      });
    }
  }, [isPlaying]);

  const handleVolumeChange = (newVol: number) => {
    if (!videoRef.current) return;
    const clamped = Math.max(0, Math.min(1, newVol));
    videoRef.current.volume = clamped;
    setVolume(clamped);
    setIsMuted(clamped === 0);
  };

  const toggleMute = () => {
    if (!videoRef.current) return;
    if (isMuted) {
      videoRef.current.muted = false;
      setIsMuted(false);
      if (volume === 0) {
        setVolume(0.8);
        videoRef.current.volume = 0.8;
      }
    } else {
      videoRef.current.muted = true;
      setIsMuted(true);
    }
  };

  const changeSpeed = (speed: number) => {
    if (!videoRef.current) return;
    videoRef.current.playbackRate = speed;
    setPlaybackSpeed(speed);
    setShowSpeedMenu(false);
  };

  const toggleFullscreen = () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen().catch(() => {
        setIsFullscreen(!isFullscreen);
      });
    } else {
      document.exitFullscreen().catch(() => {
        setIsFullscreen(false);
      });
    }
  };

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const togglePiP = async () => {
    if (!videoRef.current) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else if (document.pictureInPictureEnabled) {
        await videoRef.current.requestPictureInPicture();
      }
    } catch (e) {
      console.warn('PiP not supported or failed', e);
    }
  };

  const seek = (seconds: number) => {
    if (!videoRef.current) return;
    const newTime = Math.max(0, Math.min(duration, seconds));
    videoRef.current.currentTime = newTime;
    setCurrentTime(newTime);
  };

  const handleProgressClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!progressBarRef.current || !duration) return;
    const rect = progressBarRef.current.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const pct = Math.max(0, Math.min(1, clickX / rect.width));
    seek(pct * duration);
  };

  const handleProgressMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!progressBarRef.current || !duration) return;
    const rect = progressBarRef.current.getBoundingClientRect();
    const hoverX = e.clientX - rect.left;
    const pct = Math.max(0, Math.min(1, hoverX / rect.width));
    setHoverTime(pct * duration);
    setHoverPos(hoverX);
  };

  const handleProgressMouseLeave = () => {
    setHoverTime(null);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === ' ' || e.key === 'k') {
      e.preventDefault();
      togglePlay();
    } else if (e.key === 'f') {
      e.preventDefault();
      toggleFullscreen();
    } else if (e.key === 'm') {
      e.preventDefault();
      toggleMute();
    } else if (e.key === 'ArrowLeft' || e.key === 'j') {
      e.preventDefault();
      seek(currentTime - 5);
    } else if (e.key === 'ArrowRight' || e.key === 'l') {
      e.preventDefault();
      seek(currentTime + 5);
    }
  };

  if (hasError) {
    return (
      <div className={`relative w-full rounded-2xl overflow-hidden border border-red-500/30 bg-black/90 p-8 text-center flex flex-col items-center justify-center gap-3 ${className}`}>
        <AlertCircle size={36} className="text-red-400 animate-pulse" />
        <p className="text-sm font-semibold text-red-200">Не удалось воспроизвести видеофайл</p>
        <p className="text-xs text-gray-400 max-w-xs break-all">{src}</p>
        <div className="flex items-center gap-2 mt-2">
          <button
            onClick={() => {
              setHasError(false);
              setIsProxied(false);
              setActiveSrc(src);
            }}
            className="px-4 py-1.5 bg-red-500/20 hover:bg-red-500/30 border border-red-500/40 text-red-300 rounded-xl text-xs font-bold transition-all cursor-pointer"
          >
            Повторить попытку
          </button>
          {src && src.startsWith('http') && (
            <a
              href={src}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-1.5 bg-white/10 hover:bg-white/20 border border-white/20 text-white rounded-xl text-xs font-bold transition-all"
            >
              Открыть файл
            </a>
          )}
        </div>
      </div>
    );
  }

  const progressPct = duration > 0 ? (currentTime / duration) * 100 : 0;
  const bufferedPct = duration > 0 ? (bufferedEnd / duration) * 100 : 0;

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => isPlaying && setShowControls(false)}
      onKeyDown={handleKeyDown}
      tabIndex={0}
      className={`relative w-full bg-black/80 group select-none outline-none overflow-hidden transition-all duration-300 ${
        isFullscreen
          ? 'fixed inset-0 w-screen h-screen z-[99999] rounded-none border-none flex items-center justify-center'
          : 'rounded-2xl border border-white/15 shadow-[0_16px_40px_rgba(0,0,0,0.6),inset_0_1px_1px_rgba(255,255,255,0.15)] backdrop-blur-xl'
      } ${className}`}
    >
      {/* Video Element */}
      <video
        ref={videoRef}
        src={activeSrc}
        playsInline
        webkit-playsinline="true"
        x5-playsinline="true"
        x5-video-player-type="h5"
        autoPlay={autoPlay}
        preload="auto"
        className={`bg-black block cursor-pointer ${
          isFullscreen
            ? 'w-full h-full object-contain'
            : `w-full ${maxHeight} object-contain mx-auto`
        }`}
        onClick={togglePlay}
        onDoubleClick={toggleFullscreen}
        onPlay={() => {
          setIsPlaying(true);
          setIsBuffering(false);
        }}
        onPause={() => {
          setIsPlaying(false);
          setShowControls(true);
        }}
        onTimeUpdate={() => {
          if (videoRef.current) {
            const curr = videoRef.current.currentTime;
            const dur = videoRef.current.duration;
            setCurrentTime(curr);
            if (onTimeUpdate) {
              onTimeUpdate(curr, dur);
            }
          }
        }}
        onDurationChange={() => {
          if (videoRef.current) {
            setDuration(videoRef.current.duration);
          }
        }}
        onProgress={() => {
          if (videoRef.current && videoRef.current.buffered.length > 0) {
            setBufferedEnd(videoRef.current.buffered.end(videoRef.current.buffered.length - 1));
          }
        }}
        onWaiting={() => setIsBuffering(true)}
        onPlaying={() => {
          setIsBuffering(false);
        }}
        onEnded={() => {
          setIsPlaying(false);
          setShowControls(true);
        }}
        onError={handleVideoError}
      />

      {(!isCompact || isFullscreen) && (
        <div className={`absolute top-2 left-2 sm:top-3 sm:left-3 pointer-events-none transition-opacity duration-300 z-30 ${showControls || !isPlaying ? 'opacity-100' : 'opacity-0'}`}>
          <div className="glass-pill px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-xl border border-white/20 text-[10px] sm:text-xs font-black uppercase tracking-wider flex items-center gap-1.5 sm:gap-2 shadow-lg backdrop-blur-xl text-white">
            <Disc
              size={13}
              className={`sm:w-[15px] sm:h-[15px] text-white/90 ${isPlaying ? 'animate-[spin_2.5s_linear_infinite]' : ''}`}
            />
            <span className="font-black text-white">
              Kuru Video
            </span>
            {isPlaying && (
              <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-emerald-400" />
            )}
          </div>
        </div>
      )}

      {/* Buffering Indicator */}
      {isBuffering && (
        <div className="absolute inset-0 bg-black/60 backdrop-blur-xs flex flex-col items-center justify-center gap-2 pointer-events-none z-20">
          <RotateCw
            size={32}
            className="animate-[spin_1s_linear_infinite] sm:w-9 sm:h-9 text-white"
          />
          <span className="text-[10px] sm:text-[11px] font-bold tracking-widest uppercase px-3 py-1 rounded-full border border-white/20 bg-black/80 text-white backdrop-blur-md">
            Загрузка...
          </span>
        </div>
      )}

      {/* Center Big Play/Pause Button */}
      {!isCompact && (!isPlaying || showControls) && !isBuffering && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
          <button
            onClick={togglePlay}
            className="pointer-events-auto w-12 h-12 sm:w-16 sm:h-16 rounded-full glass-island border border-white/30 text-white shadow-[0_10px_30px_rgba(0,0,0,0.6),inset_0_1px_1px_rgba(255,255,255,0.4)] hover:bg-white/25 hover:scale-105 active:scale-95 transition-all flex items-center justify-center cursor-pointer"
            title={isPlaying ? 'Пауза' : 'Воспроизвести'}
          >
            {isPlaying ? (
              <Pause size={22} className="sm:w-7 sm:h-7 fill-white" />
            ) : (
              <Play size={22} className="ml-1 sm:w-7 sm:h-7 fill-white" />
            )}
          </button>
        </div>
      )}

      {/* COMPACT PREVIEW OVERLAY CONTROLS (Used when isCompact === true and not in Fullscreen) */}
      {isCompact && !isFullscreen && (
        <div
          className={`absolute bottom-2 inset-x-2 sm:bottom-3 sm:inset-x-3 flex items-center justify-between pointer-events-none transition-opacity duration-300 z-30 ${
            showControls || !isPlaying ? 'opacity-100' : 'opacity-0'
          }`}
        >
          {/* Sound Mute/Unmute button */}
          <button
            onClick={(e) => {
              e.stopPropagation();
              toggleMute();
            }}
            className="pointer-events-auto p-2 rounded-full glass-pill border border-white/20 text-white shadow-lg backdrop-blur-xl hover:scale-105 active:scale-95 transition-all"
            title={isMuted ? 'Включить звук' : 'Выключить звук'}
          >
            {isMuted || volume === 0 ? (
              <VolumeX size={16} className="text-white/70" />
            ) : (
              <Volume2 size={16} className="text-white" />
            )}
          </button>

          {/* Fullscreen button */}
          <button
            onClick={(e) => {
              e.stopPropagation();
              toggleFullscreen();
            }}
            className="pointer-events-auto p-2 rounded-full glass-pill border border-white/20 text-white shadow-lg backdrop-blur-xl hover:scale-105 active:scale-95 transition-all"
            title="На весь экран"
          >
            <Maximize size={16} className="text-white" />
          </button>
        </div>
      )}

      {/* FULL KURU VIDEO CONTROLS BAR (Shown when !isCompact or in Fullscreen Mode) */}
      {(!isCompact || isFullscreen) && (
        <div
          className={`absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/90 via-black/50 to-transparent px-3 py-2.5 sm:px-4 sm:py-3 pt-6 sm:pt-8 transition-all duration-300 z-30 backdrop-blur-xs ${
            showControls || !isPlaying ? 'opacity-100 translate-y-0 pointer-events-auto' : 'opacity-0 translate-y-4 pointer-events-none'
          }`}
        >
          {/* Progress Bar */}
          <div
            ref={progressBarRef}
            onClick={handleProgressClick}
            onMouseMove={handleProgressMouseMove}
            onMouseLeave={handleProgressMouseLeave}
            className="relative w-full h-1.5 hover:h-2.5 bg-white/20 hover:bg-white/30 rounded-full cursor-pointer transition-all mb-2.5 group/progress"
          >
            {hoverTime !== null && (
              <div
                style={{ left: `${hoverPos}px` }}
                className="absolute bottom-5 -translate-x-1/2 glass-pill text-white text-[10px] font-mono px-2 py-0.5 rounded-full border border-white/20 pointer-events-none shadow-md z-40 backdrop-blur-md"
              >
                {formatTime(hoverTime)}
              </div>
            )}

            <div
              style={{ width: `${bufferedPct}%` }}
              className="absolute top-0 bottom-0 left-0 bg-white/30 rounded-full transition-all"
            />

            <div
              style={{ width: `${progressPct}%` }}
              className="absolute top-0 bottom-0 left-0 bg-gradient-to-r from-red-500 to-[#ff4d4d] rounded-full transition-all duration-100"
            />

            <div
              style={{ left: `${progressPct}%` }}
              className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3 h-3 bg-white border border-white/40 rounded-full opacity-0 group-hover/progress:opacity-100 shadow-md transition-opacity duration-200"
            />
          </div>

          {/* Full Controls Row */}
          <div className="flex items-center justify-between text-white text-xs gap-1.5 sm:gap-3 flex-nowrap">
            <div className="flex items-center gap-1 sm:gap-2 min-w-0 flex-1">
              <button
                onClick={togglePlay}
                className="p-1.5 sm:p-2 hover:bg-white/10 rounded-full text-white transition-colors shrink-0 cursor-pointer"
                title={isPlaying ? 'Пауза' : 'Воспроизвести'}
              >
                {isPlaying ? <Pause size={18} className="sm:w-5 sm:h-5" /> : <Play size={18} className="sm:w-5 sm:h-5" />}
              </button>

              <button
                onClick={() => seek(currentTime - 5)}
                className="hidden xs:inline-flex p-1.5 sm:p-2 hover:bg-white/10 rounded-full text-gray-300 hover:text-white transition-colors shrink-0 cursor-pointer"
                title="-5 секунд"
              >
                <Rewind size={16} className="sm:w-[18px] sm:h-[18px]" />
              </button>

              <button
                onClick={() => seek(currentTime + 5)}
                className="hidden xs:inline-flex p-1.5 sm:p-2 hover:bg-white/10 rounded-full text-gray-300 hover:text-white transition-colors shrink-0 cursor-pointer"
                title="+5 секунд"
              >
                <FastForward size={16} className="sm:w-[18px] sm:h-[18px]" />
              </button>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  onClick={toggleMute}
                  className="p-1.5 sm:p-2 hover:bg-white/10 rounded-full text-gray-300 hover:text-white transition-colors shrink-0 cursor-pointer"
                  title={isMuted ? 'Включить звук' : 'Выключить звук'}
                >
                  {isMuted || volume === 0 ? (
                    <VolumeX size={18} className="sm:w-5 sm:h-5 text-gray-400" />
                  ) : (
                    <Volume2 size={18} className="sm:w-5 sm:h-5" />
                  )}
                </button>
                <div className="hidden sm:flex items-center w-12 sm:w-16 md:w-20 shrink-0">
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={isMuted ? 0 : volume}
                    onChange={(e) => handleVolumeChange(parseFloat(e.target.value))}
                    className="w-full h-1.5 bg-white/20 rounded-lg cursor-pointer accent-[#ff4d4d]"
                  />
                </div>
              </div>

              <span className="font-mono text-[10px] sm:text-xs text-gray-300 tracking-tight whitespace-nowrap overflow-hidden text-ellipsis ml-1">
                {formatTime(currentTime)} / {formatTime(duration)}
              </span>
            </div>

            <div className="flex items-center gap-1 sm:gap-2 shrink-0">
              <div className="relative" ref={speedMenuRef}>
                <button
                  onClick={() => setShowSpeedMenu(!showSpeedMenu)}
                  className="px-2.5 py-1 hover:bg-white/20 rounded-full text-[11px] sm:text-xs font-black text-white glass-pill border border-white/30 transition-all cursor-pointer shadow-sm active:scale-95"
                  aria-label="Скорость воспроизведения"
                >
                  {playbackSpeed}x
                </button>

                {showSpeedMenu && (
                  <div className="absolute bottom-12 right-0 bg-[#120d1c]/98 backdrop-blur-2xl border border-white/25 rounded-2xl p-1.5 shadow-[0_12px_36px_rgba(0,0,0,0.85)] flex flex-col gap-1 z-[60] text-xs min-w-[130px] animate-in fade-in zoom-in-95 duration-150">
                    <div className="px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-white/50 border-b border-white/10">
                      Скорость
                    </div>
                    {[0.5, 0.75, 1, 1.25, 1.5, 2].map((spd) => {
                      const isCur = playbackSpeed === spd;
                      return (
                        <button
                          key={spd}
                          onClick={() => changeSpeed(spd)}
                          className={`flex items-center justify-between px-3 py-1.5 text-left rounded-xl text-xs font-bold transition-all cursor-pointer ${
                            isCur
                              ? 'bg-[#e04343] text-white shadow-md'
                              : 'hover:bg-white/10 text-gray-200 hover:text-white'
                          }`}
                        >
                          <span>{spd === 1 ? '1x Обычная' : `${spd}x`}</span>
                          {isCur && <Check size={14} className="shrink-0 text-white stroke-[3]" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <button
                onClick={togglePiP}
                className="p-1.5 sm:p-2 hover:bg-white/10 rounded-full text-gray-300 hover:text-white transition-colors shrink-0 cursor-pointer"
                title="Картинка в картинке"
              >
                <PictureInPicture2 size={18} className="sm:w-5 sm:h-5" />
              </button>

              <button
                onClick={toggleFullscreen}
                className="p-1.5 sm:p-2 hover:bg-white/10 rounded-full text-gray-300 hover:text-white transition-colors shrink-0 cursor-pointer"
                title={isFullscreen ? 'Свернуть' : 'На весь экран'}
              >
                {isFullscreen ? <Minimize size={18} className="sm:w-5 sm:h-5" /> : <Maximize size={18} className="sm:w-5 sm:h-5" />}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
