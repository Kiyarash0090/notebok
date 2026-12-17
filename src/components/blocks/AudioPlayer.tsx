import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Play,
  Pause,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
  Download,
  Trash2,
  Mic,
  AlertCircle,
} from 'lucide-react';

interface AudioPlayerProps {
  src: string;
  title?: string;
  duration?: number;
  compact?: boolean;
  onDelete?: () => void;
  showDownload?: boolean;
  className?: string;
}

const fmt = (s: number) => {
  if (!Number.isFinite(s) || s < 0) return '00:00';
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
};

function generateWaveform(seedText: string, count: number): number[] {
  let hash = 2166136261;
  for (let i = 0; i < seedText.length; i++) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const bars: number[] = [];
  for (let i = 0; i < count; i++) {
    hash ^= i + 0x9e3779b9;
    hash = Math.imul(hash, 1664525) + 1013904223;
    const norm = ((hash >>> 0) % 1000) / 1000;
    // Envelope so edges feel slightly softer and center feels organic
    const edgeWeight = 0.72 + 0.28 * Math.sin(((i + 0.5) / count) * Math.PI);
    const val = Math.round((24 + norm * 72) * edgeWeight);
    bars.push(Math.min(100, Math.max(20, val)));
  }
  return bars;
}

export const AudioPlayer: React.FC<AudioPlayerProps> = ({
  src,
  title,
  duration: propDuration,
  compact = false,
  onDelete,
  showDownload = true,
  className = '',
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const waveformRef = useRef<HTMLDivElement | null>(null);
  const isSeekingRef = useRef(false);

  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [totalDuration, setTotalDuration] = useState<number>(
    propDuration && Number.isFinite(propDuration) && propDuration > 0 ? propDuration : 0
  );
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [muted, setMuted] = useState(false);
  const [isSeeking, setIsSeeking] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);

  const waveformBars = useMemo(
    () => generateWaveform(`${src}::${title || ''}`, compact ? 22 : 36),
    [src, title, compact]
  );

  useEffect(() => {
    if (propDuration && Number.isFinite(propDuration) && propDuration > 0) {
      setTotalDuration((prev) => (prev > 0 ? Math.max(prev, propDuration) : propDuration));
    }
  }, [propDuration]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    setPlaying(false);
    setCurrentTime(0);
    setAudioError(null);
    audio.playbackRate = playbackRate;
    audio.muted = muted;

    const onPlay = () => {
      audio.playbackRate = playbackRate;
      setPlaying(true);
    };
    const onPause = () => setPlaying(false);
    const onEnded = () => {
      setPlaying(false);
      setCurrentTime(0);
    };

    const onDurationChange = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setTotalDuration(audio.duration);
      }
    };

    const onTimeUpdate = () => {
      if (!isSeekingRef.current) {
        setCurrentTime(audio.currentTime);
        setTotalDuration((prev) => {
          if (Number.isFinite(audio.duration) && audio.duration > 0) {
            return audio.duration;
          }
          if (!Number.isFinite(prev) || prev <= 0 || audio.currentTime > prev) {
            return Math.max(prev || 0, audio.currentTime);
          }
          return prev;
        });
      }
    };

    const onLoadedMetadata = () => {
      audio.playbackRate = playbackRate;
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setTotalDuration(audio.duration);
      } else if (propDuration && propDuration > 0) {
        setTotalDuration(propDuration);
      } else {
        // Chromium WebM duration workaround
        try {
          audio.currentTime = 1e101;
          const handleWebmFix = () => {
            audio.removeEventListener('timeupdate', handleWebmFix);
            audio.currentTime = 0;
            if (Number.isFinite(audio.duration) && audio.duration > 0) {
              setTotalDuration(audio.duration);
            }
          };
          audio.addEventListener('timeupdate', handleWebmFix);
        } catch {
          // ignore seek quirk
        }
      }
    };

    const onError = () => {
      console.warn('Audio playback error:', audio.error);
      setAudioError('خطا در پخش فایل صوتی');
      setPlaying(false);
    };

    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('durationchange', onDurationChange);
    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('loadedmetadata', onLoadedMetadata);
    audio.addEventListener('error', onError);

    return () => {
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('durationchange', onDurationChange);
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('loadedmetadata', onLoadedMetadata);
      audio.removeEventListener('error', onError);
      audio.pause();
    };
    // Keep playbackRate/muted out of teardown deps so changing speed never reloads audio
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src, propDuration]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.muted = muted;
    }
  }, [muted]);

  const togglePlay = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    const audio = audioRef.current;
    if (!audio) return;
    setAudioError(null);

    if (audio.paused) {
      audio.playbackRate = playbackRate;
      audio
        .play()
        .then(() => setPlaying(true))
        .catch((err) => {
          console.warn('Failed to start playback:', err);
          setPlaying(false);
          setAudioError('پخش صدا آغاز نشد');
        });
    } else {
      audio.pause();
      setPlaying(false);
    }
  };

  const seekByClientX = useCallback(
    (clientX: number, commitToAudio: boolean) => {
      const el = waveformRef.current;
      const audio = audioRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0) return;
      const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
      const effectiveDuration =
        totalDuration > 0
          ? totalDuration
          : audio && Number.isFinite(audio.duration) && audio.duration > 0
          ? audio.duration
          : 0;
      if (effectiveDuration <= 0) return;
      const nextTime = ratio * effectiveDuration;
      setCurrentTime(nextTime);
      if (commitToAudio && audio) {
        audio.currentTime = nextTime;
      }
    },
    [totalDuration]
  );

  const handleWaveformPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const el = waveformRef.current;
    if (!el) return;

    isSeekingRef.current = true;
    setIsSeeking(true);
    seekByClientX(e.clientX, false);

    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }

    const pointerId = e.pointerId;
    const onMove = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      seekByClientX(ev.clientX, false);
    };
    const onUp = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      seekByClientX(ev.clientX, true);
      isSeekingRef.current = false;
      setIsSeeking(false);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const skipSeconds = (sec: number, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const audio = audioRef.current;
    if (!audio) return;
    const maxDur =
      totalDuration > 0
        ? totalDuration
        : Number.isFinite(audio.duration) && audio.duration > 0
        ? audio.duration
        : 99999;
    const target = Math.max(0, Math.min(maxDur, audio.currentTime + sec));
    audio.currentTime = target;
    setCurrentTime(target);
  };

  const cycleSpeed = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    const rates = [1, 1.25, 1.5, 2];
    const nextIdx = (rates.indexOf(playbackRate) + 1) % rates.length;
    setPlaybackRate(rates[nextIdx]);
  };

  const toggleMute = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setMuted((prev) => !prev);
  };

  const progressPercent =
    totalDuration > 0 ? Math.min(100, Math.max(0, (currentTime / totalDuration) * 100)) : 0;
  const displayTitle = title?.trim() || 'ویس ضبط‌شده';

  if (compact) {
    return (
      <div
        className={`@container flex items-center gap-2.5 p-2 rounded-2xl bg-gradient-to-l from-[#EDF5E0] to-[#F5F8EE] dark:from-[#212C18] dark:to-[#1B2314] border border-[#D0E8B2] dark:border-[#3D522C] text-[#1A1C16] dark:text-[#E2E3DC] select-none shadow-2xs ${className}`}
        onClick={(e) => e.stopPropagation()}
      >
        <audio ref={audioRef} src={src} preload="metadata" />

        <motion.button
          type="button"
          whileTap={{ scale: 0.92 }}
          onClick={togglePlay}
          onPointerDown={(e) => e.stopPropagation()}
          className="relative w-8 h-8 shrink-0 rounded-xl bg-[#4A6D22] dark:bg-[#D0E8B2] text-white dark:text-[#1A3700] flex items-center justify-center hover:bg-[#3d5a1c] dark:hover:bg-[#c2de9f] transition-colors shadow-xs cursor-pointer"
          title={playing ? 'توقف' : 'پخش'}
        >
          {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 mr-0.5 fill-current" />}
        </motion.button>

        <div className="flex-1 min-w-0 flex flex-col justify-center gap-1">
          <div className="flex items-center justify-between gap-1.5 text-[11px] font-bold">
            <span className="truncate">{displayTitle}</span>
            <span dir="ltr" className="text-[10px] text-[#5E6258] dark:text-[#8F9285] font-mono tabular-nums shrink-0">
              {fmt(currentTime)} / {fmt(totalDuration)}
            </span>
          </div>

          {/* Scrubbable compact waveform */}
          <div
            ref={waveformRef}
            dir="ltr"
            onPointerDown={handleWaveformPointerDown}
            onClick={(e) => e.stopPropagation()}
            className="touch-none relative flex items-center gap-[2px] h-4 cursor-pointer"
            role="slider"
            aria-label="نوار زمان صوت"
            aria-valuemin={0}
            aria-valuemax={Math.round(totalDuration)}
            aria-valuenow={Math.round(currentTime)}
          >
            {waveformBars.map((heightPct, idx) => {
              const barPct = ((idx + 0.5) / waveformBars.length) * 100;
              const isPlayed = barPct <= progressPercent;
              return (
                <span
                  key={idx}
                  className={`flex-1 rounded-full transition-colors duration-100 ${
                    isPlayed
                      ? 'bg-[#4A6D22] dark:bg-[#D0E8B2]'
                      : 'bg-[#4A6D22]/20 dark:bg-[#D0E8B2]/20'
                  }`}
                  style={{ height: `${Math.max(25, heightPct)}%` }}
                />
              );
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={cycleSpeed}
          onPointerDown={(e) => e.stopPropagation()}
          className={`px-1.5 py-1 rounded-lg text-[10px] font-mono font-bold transition-colors cursor-pointer shrink-0 ${
            playbackRate !== 1
              ? 'bg-[#4A6D22] text-white dark:bg-[#D0E8B2] dark:text-[#1A3700]'
              : 'bg-white/75 dark:bg-black/30 hover:bg-[#D0E8B2] text-[#4A6D22] dark:text-[#D0E8B2]'
          }`}
          title="سرعت پخش"
        >
          {playbackRate}x
        </button>
      </div>
    );
  }

  return (
    <div
      className={`@container relative overflow-hidden p-3 @[320px]:p-4 rounded-2xl bg-gradient-to-br from-[#F7FAF0] via-[#F1F7E6] to-[#E9F2DA] dark:from-[#1F2718] dark:via-[#1B2215] dark:to-[#151B10] border border-[#CFE4B3] dark:border-[#3D522C] shadow-xs space-y-2.5 text-[#1A1C16] dark:text-[#E2E3DC] select-none ${className}`}
      onClick={(e) => e.stopPropagation()}
    >
      <audio ref={audioRef} src={src} preload="metadata" />

      {/* Header Row */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <div className="relative w-9 h-9 rounded-xl bg-[#4A6D22]/12 dark:bg-[#D0E8B2]/15 text-[#4A6D22] dark:text-[#D0E8B2] flex items-center justify-center shrink-0">
            {playing && (
              <motion.span
                aria-hidden="true"
                initial={{ scale: 0.9, opacity: 0.6 }}
                animate={{ scale: 1.45, opacity: 0 }}
                transition={{ repeat: Infinity, duration: 1.4, ease: 'easeOut' }}
                className="absolute inset-0 rounded-xl border border-[#4A6D22] dark:border-[#D0E8B2]"
              />
            )}
            <Mic className="w-4 h-4 relative z-10" />
          </div>

          <div className="min-w-0 flex-1">
            <div className="text-xs @[300px]:text-sm font-bold truncate" title={displayTitle}>
              {displayTitle}
            </div>
            <div className="text-[10px] text-[#5E6258] dark:text-[#8F9285] flex items-center gap-1.5 flex-wrap">
              <span className="hidden @[250px]:inline">یادداشت صوتی</span>
              {playing ? (
                <span className="inline-flex items-center gap-1 text-[#4A6D22] dark:text-[#D0E8B2] font-bold">
                  <span className="flex items-end gap-[2px] h-2.5" aria-hidden="true">
                    {[0, 0.2, 0.4].map((delay, i) => (
                      <motion.span
                        key={i}
                        animate={{ height: ['30%', '100%', '40%'] }}
                        transition={{ repeat: Infinity, duration: 0.75, delay, ease: 'easeInOut' }}
                        className="w-[2px] rounded-full bg-[#4A6D22] dark:bg-[#D0E8B2]"
                      />
                    ))}
                  </span>
                  <span>در حال پخش</span>
                </span>
              ) : (
                totalDuration > 0 && (
                  <span dir="ltr" className="@[250px]:before:content-['•_'] font-mono tabular-nums">
                    {fmt(totalDuration)}
                  </span>
                )
              )}
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-0.5 shrink-0">
          {showDownload && (
            <a
              href={src}
              download={`${displayTitle.replace(/\s+/g, '_')}.webm`}
              onPointerDown={(e) => e.stopPropagation()}
              className="p-1.5 @[300px]:p-2 rounded-xl text-[#5E6258] dark:text-[#8F9285] hover:text-[#4A6D22] dark:hover:text-[#D0E8B2] hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
              title="دانلود فایل صوتی"
            >
              <Download className="w-4 h-4" />
            </a>
          )}
          {onDelete && (
            <button
              type="button"
              onClick={onDelete}
              onPointerDown={(e) => e.stopPropagation()}
              className="p-1.5 @[300px]:p-2 rounded-xl text-[#5E6258] dark:text-[#8F9285] hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer"
              title="حذف فایل صوتی"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Error banner */}
      <AnimatePresence>
        {audioError && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="flex items-center gap-2 p-2 rounded-xl bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-300 text-xs overflow-hidden"
          >
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{audioError}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Interactive Waveform Timeline */}
      <div className="space-y-1.5 bg-white/55 dark:bg-black/20 rounded-xl px-2.5 py-2 border border-[#D0E8B2]/60 dark:border-[#3D522C]/60">
        <div
          ref={waveformRef}
          dir="ltr"
          onPointerDown={handleWaveformPointerDown}
          onClick={(e) => e.stopPropagation()}
          role="slider"
          aria-label="نوار زمان صوت"
          aria-valuemin={0}
          aria-valuemax={Math.round(totalDuration)}
          aria-valuenow={Math.round(currentTime)}
          className="touch-none relative flex items-center gap-[2px] @[340px]:gap-[3px] h-9 @[340px]:h-10 cursor-pointer group/wave"
        >
          {waveformBars.map((heightPct, idx) => {
            const barPct = ((idx + 0.5) / waveformBars.length) * 100;
            const isPlayed = barPct <= progressPercent;
            const nearHead = playing && Math.abs(barPct - progressPercent) < 7;
            return (
              <div
                key={idx}
                className={`flex-1 rounded-full transition-all duration-150 ${
                  isPlayed
                    ? 'bg-[#4A6D22] dark:bg-[#D0E8B2]'
                    : 'bg-[#4A6D22]/20 dark:bg-[#D0E8B2]/20 group-hover/wave:bg-[#4A6D22]/35 dark:group-hover/wave:bg-[#D0E8B2]/35'
                }`}
                style={{
                  height: `${
                    nearHead ? Math.min(100, heightPct + 14) : heightPct
                  }%`,
                }}
              />
            );
          })}

          {/* Crisp Playhead Line */}
          <div
            className={`pointer-events-none absolute top-0 bottom-0 w-0.5 rounded-full bg-[#2E4613] dark:bg-white shadow-sm transition-transform ${
              isSeeking ? 'scale-y-110 w-1' : ''
            }`}
            style={{ left: `${progressPercent}%` }}
          >
            <span
              className={`absolute -top-1 left-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full bg-[#4A6D22] dark:bg-[#D0E8B2] border-2 border-white dark:border-[#12140E] shadow-sm transition-transform ${
                isSeeking ? 'scale-125' : 'scale-0 group-hover/wave:scale-100'
              }`}
            />
          </div>
        </div>

        <div
          className="flex items-center justify-between text-[10px] @[280px]:text-[11px] font-mono tabular-nums text-[#5E6258] dark:text-[#8F9285]"
          dir="ltr"
        >
          <span className="font-bold text-[#4A6D22] dark:text-[#D0E8B2]">
            {fmt(currentTime)}
          </span>
          <span>{fmt(totalDuration)}</span>
        </div>
      </div>

      {/* Responsive Bottom Control Deck */}
      <div className="flex items-center justify-between gap-1.5 flex-wrap pt-0.5">
        <div className="flex items-center gap-1 @[300px]:gap-1.5">
          {/* -10s */}
          <button
            type="button"
            onClick={(e) => skipSeconds(-10, e)}
            onPointerDown={(e) => e.stopPropagation()}
            className="relative p-1.5 @[300px]:p-2 rounded-xl text-[#3F4A35] dark:text-[#BCC2B2] hover:bg-[#D0E8B2]/50 dark:hover:bg-[#324B10]/50 active:scale-95 transition-all cursor-pointer"
            title="۱۰ ثانیه به عقب"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          {/* Primary Play / Pause */}
          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            onClick={togglePlay}
            onPointerDown={(e) => e.stopPropagation()}
            className="px-3 @[260px]:px-4 py-1.5 @[260px]:py-2 rounded-xl bg-[#4A6D22] dark:bg-[#D0E8B2] text-white dark:text-[#1A3700] hover:bg-[#3B571B] dark:hover:bg-[#c2de9f] transition-colors shadow-xs flex items-center gap-1.5 text-xs font-bold cursor-pointer"
            title={playing ? 'توقف' : 'پخش'}
          >
            {playing ? (
              <Pause className="w-4 h-4 shrink-0" />
            ) : (
              <Play className="w-4 h-4 fill-current ml-0.5 shrink-0" />
            )}
            <span className="hidden @[260px]:inline">{playing ? 'توقف' : 'پخش'}</span>
          </motion.button>

          {/* +10s */}
          <button
            type="button"
            onClick={(e) => skipSeconds(10, e)}
            onPointerDown={(e) => e.stopPropagation()}
            className="relative p-1.5 @[300px]:p-2 rounded-xl text-[#3F4A35] dark:text-[#BCC2B2] hover:bg-[#D0E8B2]/50 dark:hover:bg-[#324B10]/50 active:scale-95 transition-all cursor-pointer"
            title="۱۰ ثانیه به جلو"
          >
            <RotateCw className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-1 @[300px]:gap-1.5">
          {/* Speed Selector */}
          <button
            type="button"
            onClick={cycleSpeed}
            onPointerDown={(e) => e.stopPropagation()}
            className={`px-2 py-1 rounded-xl text-[11px] font-mono font-bold border transition-colors cursor-pointer ${
              playbackRate !== 1
                ? 'bg-[#4A6D22] text-white border-[#4A6D22] dark:bg-[#D0E8B2] dark:text-[#1A3700] dark:border-[#D0E8B2]'
                : 'bg-white/80 dark:bg-[#232F1A] border-[#D0E8B2] dark:border-[#3D522C] hover:bg-[#D0E8B2] text-[#4A6D22] dark:text-[#D0E8B2] hover:text-[#1A3700]'
            }`}
            title="تغییر سرعت پخش (۱x، ۱.۲۵x، ۱.۵x، ۲x)"
          >
            {playbackRate}x
          </button>

          {/* Mute Toggle */}
          <button
            type="button"
            onClick={toggleMute}
            onPointerDown={(e) => e.stopPropagation()}
            className="p-1.5 @[300px]:p-2 rounded-xl text-[#5E6258] dark:text-[#8F9285] hover:bg-black/5 dark:hover:bg-white/10 active:scale-95 transition-all cursor-pointer"
            title={muted ? 'روشن کردن صدا' : 'بی‌صدا'}
          >
            {muted ? <VolumeX className="w-4 h-4 text-red-500" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </div>
  );
};
