import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  RotateCcw,
  Captions,
  ArrowRight,
  ShieldCheck,
  Terminal,
  Search,
  Scale,
  EyeOff,
  FileText
} from 'lucide-react';

const VIDEO_SRC = '/media/contractguard-walkthrough.mp4';
const POSTER_SRC = '/media/contractguard-walkthrough-poster.jpg';
const VTT_SRC = '/media/contractguard-walkthrough.vtt';

const WALKTHROUGH_CHAPTERS = [
  {
    id: 'audit',
    time: 0,
    label: '0:00',
    title: 'Local In-RAM Audit',
    subtitle: 'Drop .docx / .pdf',
    icon: FileText
  },
  {
    id: 'devtools',
    time: 15,
    label: '0:15',
    title: 'DevTools 0 KB Proof',
    subtitle: '0 / 13 Requests',
    icon: Terminal
  },
  {
    id: 'ucc',
    time: 26,
    label: '0:26',
    title: 'UCC § 3-114 Parity',
    subtitle: '$250k vs. $200k',
    icon: ShieldCheck
  },
  {
    id: 'diff',
    time: 32,
    label: '0:32',
    title: 'Surgical Redline Diff',
    subtitle: 'Unmarked Edits',
    icon: Search
  },
  {
    id: 'liability',
    time: 38,
    label: '0:38',
    title: 'Liability Matrix',
    subtitle: '$5M Carve-Out Rider',
    icon: Scale
  },
  {
    id: 'pii',
    time: 48,
    label: '0:48',
    title: 'PII & 12 Templates',
    subtitle: 'Court PDF & DOCX',
    icon: EyeOff
  }
];

const CAPTION_CUES = [
  { start: 0, end: 5.5, text: 'Before a client signs, one silent drafting conflict can erase millions in protection.' },
  { start: 5.5, end: 11.0, text: 'Nexus ContractGuard audits your draft locally in browser RAM — zero cloud upload.' },
  { start: 11.0, end: 15.2, text: 'Drop any Word or PDF agreement directly into your browser.' },
  { start: 15.2, end: 24.0, text: 'Every check runs deterministically on your machine. Zero bytes transmitted — built for ABA Model Rule 1.6.' },
  { start: 24.0, end: 32.0, text: 'In milliseconds, it catches word-vs-number discrepancies (UCC § 3-114), broken references, and missing exhibits.' },
  { start: 32.0, end: 37.8, text: 'Plus silent counterparty redlines hidden without Track Changes.' },
  { start: 37.8, end: 47.5, text: 'The Liability Matrix detects when a broad cap guts a $5M indemnity — and generates a Delaware carve-out Word rider in one click.' },
  { start: 47.5, end: 54.2, text: 'Redact SSNs, EINs, and bank accounts into court-ready PDFs locally,' },
  { start: 54.2, end: 60.0, text: 'and draft from 12 U.S. institutional templates — without Adobe or cloud subscriptions.' },
  { start: 60.0, end: 66.5, text: 'One-time perpetual license: $199 Solo, $299 for a 5-seat firm.' },
  { start: 66.5, end: 73.5, text: 'Run 3 free audits right now on your own drafts.' }
];

const PLAYBACK_RATES = [1, 1.25, 1.5];

function formatTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export default function ProductWalkthroughPlayer() {
  const navigate = useNavigate();
  const containerRef = useRef(null);
  const videoRef = useRef(null);
  const progressBarRef = useRef(null);
  const hideControlsTimer = useRef(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);
  const [isEnded, setIsEnded] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(73);
  const [bufferedPct, setBufferedPct] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(1);
  const [showCaptions, setShowCaptions] = useState(true);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [hoverTime, setHoverTime] = useState(null);
  const [hoverPct, setHoverPct] = useState(0);

  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  const activeChapterIndex = WALKTHROUGH_CHAPTERS.reduce((acc, ch, idx) => {
    return currentTime >= ch.time ? idx : acc;
  }, 0);

  const activeCaption = showCaptions && hasStarted
    ? CAPTION_CUES.find((c) => currentTime >= c.start && currentTime < c.end)?.text || ''
    : '';

  const resetHideTimer = useCallback(() => {
    setControlsVisible(true);
    if (hideControlsTimer.current) clearTimeout(hideControlsTimer.current);
    if (isPlaying) {
      hideControlsTimer.current = setTimeout(() => {
        setControlsVisible(false);
      }, 2600);
    }
  }, [isPlaying]);

  useEffect(() => {
    if (!isPlaying) {
      setControlsVisible(true);
      if (hideControlsTimer.current) clearTimeout(hideControlsTimer.current);
    } else {
      resetHideTimer();
    }
    return () => {
      if (hideControlsTimer.current) clearTimeout(hideControlsTimer.current);
    };
  }, [isPlaying, resetHideTimer]);

  useEffect(() => {
    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  const togglePlay = useCallback(() => {
    const vid = videoRef.current;
    if (!vid) return;
    if (vid.paused || vid.ended) {
      if (vid.ended) {
        vid.currentTime = 0;
        setIsEnded(false);
      }
      setHasStarted(true);
      vid.play().catch(() => {});
    } else {
      vid.pause();
    }
  }, []);

  const jumpToTime = useCallback((seconds) => {
    const vid = videoRef.current;
    if (!vid) return;
    const clamped = Math.max(0, Math.min(duration || 73, seconds));
    vid.currentTime = clamped;
    setCurrentTime(clamped);
    setIsEnded(false);
    setHasStarted(true);
    if (vid.paused) {
      vid.play().catch(() => {});
    }
    resetHideTimer();
  }, [duration, resetHideTimer]);

  const toggleMute = useCallback(() => {
    const vid = videoRef.current;
    if (!vid) return;
    const nextMuted = !vid.muted;
    vid.muted = nextMuted;
    setIsMuted(nextMuted);
    if (!nextMuted && vid.volume === 0) {
      vid.volume = 0.8;
      setVolume(0.8);
    }
  }, []);

  const handleVolumeChange = (e) => {
    const vid = videoRef.current;
    if (!vid) return;
    const val = parseFloat(e.target.value);
    vid.volume = val;
    vid.muted = val === 0;
    setVolume(val);
    setIsMuted(val === 0);
  };

  const cyclePlaybackRate = () => {
    const vid = videoRef.current;
    if (!vid) return;
    const nextIdx = (PLAYBACK_RATES.indexOf(playbackRate) + 1) % PLAYBACK_RATES.length;
    const nextRate = PLAYBACK_RATES[nextIdx];
    vid.playbackRate = nextRate;
    setPlaybackRate(nextRate);
  };

  const toggleFullscreen = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      if (el.requestFullscreen) el.requestFullscreen().catch(() => {});
    } else {
      if (document.exitFullscreen) document.exitFullscreen().catch(() => {});
    }
  }, []);

  const handleScrub = (e) => {
    const bar = progressBarRef.current;
    if (!bar || !duration) return;
    const rect = bar.getBoundingClientRect();
    const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    jumpToTime(pct * duration);
  };

  const handleBarHover = (e) => {
    const bar = progressBarRef.current;
    if (!bar || !duration) return;
    const rect = bar.getBoundingClientRect();
    const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    setHoverPct(pct * 100);
    setHoverTime(pct * duration);
  };

  const handleKeyDown = (e) => {
    if (e.target.tagName === 'INPUT') return;
    if (e.code === 'Space' || e.key === 'k' || e.key === 'K') {
      e.preventDefault();
      togglePlay();
    } else if (e.key === 'm' || e.key === 'M') {
      e.preventDefault();
      toggleMute();
    } else if (e.key === 'f' || e.key === 'F') {
      e.preventDefault();
      toggleFullscreen();
    } else if (e.key === 'c' || e.key === 'C') {
      e.preventDefault();
      setShowCaptions((prev) => !prev);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      jumpToTime(currentTime + 5);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      jumpToTime(currentTime - 5);
    }
  };

  return (
    <div className="w-full max-w-6xl mx-auto font-sans">
      {/* Main Studio Cinema Frame */}
      <div
        ref={containerRef}
        tabIndex={0}
        onKeyDown={handleKeyDown}
        onMouseMove={resetHideTimer}
        className="rounded-xl border border-white/[0.1] bg-[#111115] overflow-hidden shadow-[0_24px_80px_rgba(0,0,0,0.75)] focus:outline-none focus-visible:ring-1 focus-visible:ring-emerald-500/60"
      >
        {/* Top Workstation Bezel Bar */}
        <div className="px-4 sm:px-5 py-2.5 bg-[#15151A] border-b border-white/[0.06] flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
          <div className="flex items-center gap-2.5">
            <div className="hidden sm:flex items-center gap-1.5 mr-1">
              <span className="w-2.5 h-2.5 rounded-full bg-white/[0.12]" />
              <span className="w-2.5 h-2.5 rounded-full bg-white/[0.12]" />
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/70" />
            </div>
            <span className="text-zinc-200 font-medium text-[11px] tracking-tight">
              Nexus ContractGuard · Live Product Walkthrough
            </span>
          </div>

          <div className="flex items-center gap-3 text-[11px]">
            <span className="inline-flex items-center gap-1.5 text-emerald-400">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span>0.0 KB Cloud Egress</span>
            </span>
            <span className="hidden md:inline text-zinc-700">|</span>
            <span className="hidden md:inline text-zinc-400 tabular-nums">
              1080p HD · {formatTime(duration)}
            </span>
          </div>
        </div>

        {/* 16:9 Video Viewport */}
        <div className="relative aspect-video bg-[#07080B] select-none overflow-hidden group">
          <video
            ref={videoRef}
            src={VIDEO_SRC}
            poster={POSTER_SRC}
            preload="metadata"
            playsInline
            onClick={togglePlay}
            onPlay={() => {
              setIsPlaying(true);
              setHasStarted(true);
              setIsEnded(false);
            }}
            onPause={() => setIsPlaying(false)}
            onEnded={() => {
              setIsPlaying(false);
              setIsEnded(true);
              setControlsVisible(true);
            }}
            onLoadedMetadata={(e) => {
              if (Number.isFinite(e.currentTarget.duration)) {
                setDuration(e.currentTarget.duration);
              }
            }}
            onTimeUpdate={(e) => {
              const vid = e.currentTarget;
              setCurrentTime(vid.currentTime);
              if (vid.buffered.length > 0 && vid.duration > 0) {
                const end = vid.buffered.end(vid.buffered.length - 1);
                setBufferedPct(Math.min(100, (end / vid.duration) * 100));
              }
            }}
            className="w-full h-full object-contain cursor-pointer"
          >
            <track kind="captions" src={VTT_SRC} srcLang="en" label="English" />
          </video>

          {/* Subtle Initial Play Overlay */}
          {!isPlaying && !isEnded && (
            <div
              onClick={togglePlay}
              className="absolute inset-0 bg-gradient-to-t from-[#09090B]/80 via-[#09090B]/20 to-transparent flex flex-col items-center justify-center cursor-pointer transition-opacity"
            >
              <button
                type="button"
                aria-label="Play product walkthrough"
                className="group/play flex items-center gap-3.5 px-6 py-3.5 rounded-full bg-[#09090B]/90 hover:bg-emerald-600 border border-emerald-500/40 hover:border-emerald-400 text-white shadow-[0_12px_40px_rgba(0,0,0,0.75)] backdrop-blur-md transition-all duration-200 cursor-pointer"
              >
                <span className="w-9 h-9 rounded-full bg-emerald-500/15 group-hover/play:bg-white/20 border border-emerald-500/40 group-hover/play:border-white/30 flex items-center justify-center transition-colors">
                  <Play size={16} className="text-emerald-400 group-hover/play:text-white fill-current ml-0.5" />
                </span>
                <div className="text-left pr-1">
                  <div className="text-sm font-semibold tracking-tight text-white leading-tight">
                    {hasStarted ? 'Resume Walkthrough' : 'Watch 73-Second Walkthrough'}
                  </div>
                  <div className="text-[11px] font-mono text-zinc-400 group-hover/play:text-emerald-100 mt-0.5">
                    Real UI · DevTools 0 KB Verification · Audio + CC
                  </div>
                </div>
              </button>
            </div>
          )}

          {/* Clean End-Screen Overlay */}
          {isEnded && (
            <div className="absolute inset-0 bg-[#09090B]/88 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center">
              <span className="text-[11px] font-mono uppercase tracking-[0.14em] text-emerald-400 mb-2">
                Walkthrough Complete
              </span>
              <h3 className="text-xl sm:text-2xl font-serif text-white mb-2">
                Ready to Audit Your Own Agreement?
              </h3>
              <p className="text-xs sm:text-sm text-zinc-400 max-w-md mb-6">
                Drop any Word (.docx) or PDF draft directly into local browser RAM. 3 free audits, no credit card or account required.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => navigate('/demo')}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white px-5 py-2.5 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <span>Run 3 Free Audits Now</span>
                  <ArrowRight size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => jumpToTime(0)}
                  className="px-4 py-2.5 rounded-lg bg-[#15151A] hover:bg-zinc-800 border border-white/[0.1] text-zinc-200 text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <RotateCcw size={13} />
                  <span>Replay</span>
                </button>
              </div>
            </div>
          )}

          {/* Crisp Styled Caption Pill (Safe above controls bar) */}
          {activeCaption && !isEnded && (
            <div
              className={`pointer-events-none absolute left-1/2 -translate-x-1/2 w-[90%] max-w-2xl text-center transition-all duration-200 ${
                controlsVisible ? 'bottom-16 sm:bottom-20' : 'bottom-5'
              }`}
            >
              <span className="inline-block px-3.5 py-1.5 rounded-md bg-[#09090B]/88 border border-white/[0.1] text-zinc-100 text-xs sm:text-[13px] leading-snug shadow-lg backdrop-blur-md">
                {activeCaption}
              </span>
            </div>
          )}

          {/* Bottom Custom Control Bar */}
          <div
            className={`absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#07080B]/95 via-[#07080B]/80 to-transparent pt-8 pb-3 px-4 sm:px-5 transition-opacity duration-200 ${
              controlsVisible || !isPlaying ? 'opacity-100' : 'opacity-0 pointer-events-none'
            }`}
          >
            {/* Interactive Timeline with Chapter Ticks */}
            <div
              ref={progressBarRef}
              onClick={handleScrub}
              onMouseMove={handleBarHover}
              onMouseLeave={() => setHoverTime(null)}
              className="relative h-5 flex items-center cursor-pointer group/bar mb-1.5"
              role="slider"
              aria-label="Seek video timeline"
              aria-valuemin={0}
              aria-valuemax={Math.round(duration)}
              aria-valuenow={Math.round(currentTime)}
            >
              {/* Hover Timestamp Tooltip */}
              {hoverTime !== null && (
                <div
                  style={{ left: `${hoverPct}%` }}
                  className="absolute -top-7 -translate-x-1/2 px-2 py-0.5 rounded bg-[#15151A] border border-white/[0.12] text-[10px] font-mono text-zinc-200 tabular-nums pointer-events-none shadow-md"
                >
                  {formatTime(hoverTime)}
                </div>
              )}

              {/* Base Track */}
              <div className="relative w-full h-1 group-hover/bar:h-1.5 bg-white/[0.14] rounded-full overflow-hidden transition-all">
                <div
                  className="absolute inset-y-0 left-0 bg-white/[0.22]"
                  style={{ width: `${bufferedPct}%` }}
                />
                <div
                  className="absolute inset-y-0 left-0 bg-emerald-500"
                  style={{ width: `${progressPct}%` }}
                />
                {/* Chapter Notch Indicators */}
                {WALKTHROUGH_CHAPTERS.slice(1).map((ch) => (
                  <span
                    key={ch.id}
                    style={{ left: `${(ch.time / (duration || 73)) * 100}%` }}
                    className="absolute top-0 bottom-0 w-[2px] bg-[#09090B]/90"
                  />
                ))}
              </div>

              {/* Scrub Knob */}
              <span
                style={{ left: `${progressPct}%` }}
                className="absolute -translate-x-1/2 w-3 h-3 rounded-full bg-emerald-400 border-2 border-[#09090B] shadow opacity-0 group-hover/bar:opacity-100 transition-opacity pointer-events-none"
              />
            </div>

            {/* Controls Row */}
            <div className="flex items-center justify-between gap-2 text-xs font-mono">
              <div className="flex items-center gap-2 sm:gap-3">
                <button
                  type="button"
                  onClick={togglePlay}
                  aria-label={isPlaying ? 'Pause' : 'Play'}
                  className="p-1.5 rounded-md bg-white/[0.06] hover:bg-white/[0.12] text-zinc-100 transition-colors cursor-pointer"
                >
                  {isPlaying ? <Pause size={14} /> : <Play size={14} className="text-emerald-400 fill-current" />}
                </button>

                <button
                  type="button"
                  onClick={() => jumpToTime(Math.max(0, currentTime - 10))}
                  aria-label="Rewind 10 seconds"
                  className="p-1.5 rounded-md hover:bg-white/[0.08] text-zinc-400 hover:text-zinc-100 transition-colors cursor-pointer"
                  title="Back 10s"
                >
                  <RotateCcw size={13} />
                </button>

                {/* Volume */}
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={toggleMute}
                    aria-label={isMuted ? 'Unmute' : 'Mute'}
                    className="p-1.5 rounded-md hover:bg-white/[0.08] text-zinc-300 hover:text-white transition-colors cursor-pointer"
                  >
                    {isMuted || volume === 0 ? <VolumeX size={14} /> : <Volume2 size={14} />}
                  </button>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={isMuted ? 0 : volume}
                    onChange={handleVolumeChange}
                    aria-label="Volume"
                    className="hidden sm:block w-16 accent-emerald-500 h-1 cursor-pointer"
                  />
                </div>

                {/* Timestamp */}
                <span className="text-[11px] text-zinc-300 tabular-nums pl-1">
                  {formatTime(currentTime)} <span className="text-zinc-600">/</span> {formatTime(duration)}
                </span>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2">
                {/* Captions Toggle */}
                <button
                  type="button"
                  onClick={() => setShowCaptions((prev) => !prev)}
                  aria-label="Toggle captions"
                  title="Toggle English Captions (C)"
                  className={`px-2 py-1 rounded-md border text-[10px] flex items-center gap-1 transition-colors cursor-pointer ${
                    showCaptions
                      ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                      : 'bg-white/[0.04] border-white/[0.08] text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <Captions size={13} />
                  <span className="hidden sm:inline">CC</span>
                </button>

                {/* Speed Selector */}
                <button
                  type="button"
                  onClick={cyclePlaybackRate}
                  aria-label="Playback speed"
                  title="Change playback speed"
                  className="px-2 py-1 rounded-md bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.08] text-[10px] text-zinc-300 tabular-nums transition-colors cursor-pointer"
                >
                  {playbackRate}x
                </button>

                {/* Fullscreen */}
                <button
                  type="button"
                  onClick={toggleFullscreen}
                  aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
                  title="Fullscreen (F)"
                  className="p-1.5 rounded-md hover:bg-white/[0.08] text-zinc-300 hover:text-white transition-colors cursor-pointer"
                >
                  {isFullscreen ? <Minimize size={14} /> : <Maximize size={14} />}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Interactive Chapter Quick-Jump Strip */}
        <div className="p-3 sm:p-4 bg-[#0C0C0F] border-t border-white/[0.06]">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            {WALKTHROUGH_CHAPTERS.map((ch, idx) => {
              const Icon = ch.icon;
              const isActive = hasStarted && idx === activeChapterIndex;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => jumpToTime(ch.time)}
                  className={`text-left p-2.5 rounded-lg border transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#15151A] border-emerald-500/40 text-zinc-100'
                      : 'bg-[#111115] border-white/[0.06] hover:border-white/[0.14] text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className={`font-mono text-[10px] tabular-nums ${isActive ? 'text-emerald-400' : 'text-zinc-500'}`}>
                      {ch.label}
                    </span>
                    <Icon size={12} className={isActive ? 'text-emerald-400' : 'text-zinc-500'} />
                  </div>
                  <div className={`text-[11.5px] font-medium truncate ${isActive ? 'text-white' : 'text-zinc-300'}`}>
                    {ch.title}
                  </div>
                  <div className="text-[10px] font-mono text-zinc-500 truncate mt-0.5">
                    {ch.subtitle}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Quiet Conversion Strip */}
          <div className="mt-3 pt-3 border-t border-white/[0.06] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 px-1">
            <div className="text-xs text-zinc-400">
              Test these exact engines on your own <span className="font-mono text-zinc-200">.docx</span> or <span className="font-mono text-zinc-200">.pdf</span> draft — <span className="text-emerald-400 font-medium">3 free local audits</span>, zero signup.
            </div>
            <button
              type="button"
              onClick={() => navigate('/demo')}
              className="shrink-0 bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <span>Try Live Studio Free</span>
              <ArrowRight size={13} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
