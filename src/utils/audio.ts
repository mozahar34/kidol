import type { AccentCode, VoiceMood } from '../types';
import { API_BASE_URL, apiUrl } from './apiBase';
import { buildStorySpeechBeats } from './storySpeech';

export type AudioEngineKind = 'idle' | 'zephyr' | 'cache' | 'fallback';

export interface AudioDiagnosticSnapshot {
  engine: AudioEngineKind;
  voice: string;
  lastError: string | null;
  updatedAt: number;
  cachedCount: number;
}

type RateBucket = 'slow' | 'norm' | 'fast';

interface CachedAudioClip {
  blobUrl: string;
  arrayBuffer: ArrayBuffer;
  rateBucket: RateBucket;
  baseRate: number;
}

let sharedCtx: AudioContext | null = null;
let fallbackTimer: number | null = null;
let fallbackTimeout: number | null = null;
let speakDelayTimer: number | null = null;
let speakTimeoutId: number | null = null;
let resumeTimer: number | null = null;
let bufferHighlightTimer: number | null = null;
let activeAudio: HTMLAudioElement | null = null;
let activeBufferSource: AudioBufferSourceNode | null = null;
let activeAbort: AbortController | null = null;
let activeRunId = 0;
const storyPrefetchControllers = new Set<AbortController>();

// Pause hitting /api/tts briefly only on transient failures (longer only when endpoint truly missing)
let serverTtsPausedUntil = 0;
let warmUpStarted = false;
const clientAudioCache = new Map<string, CachedAudioClip>();
const MAX_CLIENT_CACHE = 250;

let lastDiagnostic: AudioDiagnosticSnapshot = {
  engine: 'idle',
  voice: 'Zephyr',
  lastError: null,
  updatedAt: 0,
  cachedCount: 0,
};
const diagnosticListeners = new Set<(snap: AudioDiagnosticSnapshot) => void>();

function emitDiagnostic(engine: AudioEngineKind, lastError: string | null = null): void {
  lastDiagnostic = {
    engine,
    voice: engine === 'fallback' ? 'Browser Fallback' : 'Zephyr',
    lastError: engine === 'fallback' ? lastError : null,
    updatedAt: Date.now(),
    cachedCount: clientAudioCache.size,
  };
  diagnosticListeners.forEach((listener) => {
    try {
      listener(lastDiagnostic);
    } catch {
      // ignore subscriber errors
    }
  });
}

export function getAudioDiagnostic(): AudioDiagnosticSnapshot {
  return { ...lastDiagnostic, cachedCount: clientAudioCache.size };
}

export function subscribeAudioDiagnostic(
  listener: (snap: AudioDiagnosticSnapshot) => void
): () => void {
  diagnosticListeners.add(listener);
  return () => {
    diagnosticListeners.delete(listener);
  };
}

function getRateBucket(rate: number): RateBucket {
  return rate <= 0.85 ? 'slow' : rate >= 1.2 ? 'fast' : 'norm';
}

function getBucketBaseRate(bucket: RateBucket): number {
  if (bucket === 'slow') return 0.8;
  if (bucket === 'fast') return 1.3;
  return 1.0;
}

function normalizeSpeechText(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

// Silently wake external hosted voice servers (e.g. Render free tier) before the first click
function warmUpVoiceServer(force = false): void {
  if (typeof window === 'undefined' || typeof fetch !== 'function') return;
  if (!API_BASE_URL) return;
  if (warmUpStarted && !force) return;
  warmUpStarted = true;
  fetch(apiUrl('/api/health'), { method: 'GET' }).catch(() => {
    // ignore wake-up errors; actual TTS calls retry with backoff
  });
}

warmUpVoiceServer();
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      warmUpVoiceServer(true);
    }
  });
}

// Pre-warm device voices on load so emergency fallback speaks clearly if completely offline
if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  try {
    window.speechSynthesis.getVoices();
    window.speechSynthesis.addEventListener?.('voiceschanged', () => {
      try {
        window.speechSynthesis.getVoices();
      } catch {
        // ignore
      }
    });
  } catch {
    // ignore
  }
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedCtx) sharedCtx = new AudioCtx();
    if (sharedCtx.state === 'suspended') {
      sharedCtx.resume().catch(() => {});
    }
    return sharedCtx;
  } catch {
    return null;
  }
}

export function playGentleChime(text = 'word', rate = 0.92): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const notes = [523.25, 659.25, 783.99, 659.25, 880.0];
    const words = text.trim().split(/\s+/).filter(Boolean);
    const count = Math.min(5, Math.max(2, words.length));
    const step = Math.max(0.12, 0.2 / Math.max(0.6, rate));
    const now = ctx.currentTime;

    for (let i = 0; i < count; i += 1) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(notes[i % notes.length], now + i * step);
      gain.gain.setValueAtTime(0.0001, now + i * step);
      gain.gain.exponentialRampToValueAtTime(0.12, now + i * step + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * step + step * 1.4);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * step);
      osc.stop(now + i * step + step * 1.5);
    }
  } catch {
    // safe no-op
  }
}

export function playSuccessChime(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    const now = ctx.currentTime;
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.09);
      gain.gain.setValueAtTime(0.0001, now + i * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.14, now + i * 0.09 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.09 + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.09);
      osc.stop(now + i * 0.09 + 0.36);
    });
  } catch {
    // safe no-op
  }
}

export function playGiggleSound(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const pitches = [440, 587, 523, 698, 659, 880];
    const now = ctx.currentTime;
    pitches.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.075);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.18, now + i * 0.075 + 0.05);
      gain.gain.setValueAtTime(0.0001, now + i * 0.075);
      gain.gain.exponentialRampToValueAtTime(0.14, now + i * 0.075 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.075 + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.075);
      osc.stop(now + i * 0.075 + 0.15);
    });
  } catch {
    // safe no-op
  }
}

export function pickBestEnglishVoice(accent: AccentCode = 'en-US'): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  let voices: SpeechSynthesisVoice[] = [];
  try {
    voices = window.speechSynthesis.getVoices() || [];
  } catch {
    return null;
  }
  if (!voices.length) return null;

  const target = accent.toLowerCase();
  const scored = voices
    .filter((v) => (v.lang || '').toLowerCase().startsWith('en'))
    .map((v) => {
      const lang = (v.lang || '').toLowerCase();
      const name = (v.name || '').toLowerCase();
      let score = 0;
      if (lang === target) score += 100;
      if (name.includes('natural') || name.includes('neural') || name.includes('enhanced')) score += 40;
      if (name.includes('google')) score += 30;
      if (/samantha|aria|jenny|sonia|libby|ava|serena|karen|moira|google us english|google uk english female/.test(name)) score += 28;
      if (v.localService) score += 10;
      return { voice: v, score };
    })
    .sort((a, b) => b.score - a.score);

  return scored.length ? scored[0].voice : null;
}

export function hasSpeechVoice(accent: AccentCode = 'en-US'): boolean {
  return pickBestEnglishVoice(accent) !== null;
}

export function describeActiveVoice(accent: AccentCode = 'en-US'): string {
  const isCoolingDown = Date.now() < serverTtsPausedUntil;
  if (!isCoolingDown) {
    return `Zephyr · Expressive KidOL Voice (${accent})`;
  }
  const best = pickBestEnglishVoice(accent);
  if (best) return `${best.name} (${best.lang})`;
  return `Clear Voice + Gentle Chime (${accent})`;
}

function clearFallbackTimers(): void {
  if (fallbackTimer !== null) {
    window.clearInterval(fallbackTimer);
    fallbackTimer = null;
  }
  if (fallbackTimeout !== null) {
    window.clearTimeout(fallbackTimeout);
    fallbackTimeout = null;
  }
  if (speakDelayTimer !== null) {
    window.clearTimeout(speakDelayTimer);
    speakDelayTimer = null;
  }
  if (resumeTimer !== null) {
    window.clearInterval(resumeTimer);
    resumeTimer = null;
  }
}

export function stopSpeaking(): void {
  activeRunId += 1;

  if (speakTimeoutId !== null) {
    window.clearTimeout(speakTimeoutId);
    speakTimeoutId = null;
  }

  if (activeAbort) {
    try {
      activeAbort.abort();
    } catch {
      // ignore
    }
    activeAbort = null;
  }

  storyPrefetchControllers.forEach((ctrl) => {
    try {
      ctrl.abort();
    } catch {
      // ignore
    }
  });
  storyPrefetchControllers.clear();

  if (activeBufferSource) {
    try {
      activeBufferSource.onended = null;
      activeBufferSource.stop();
      activeBufferSource.disconnect();
    } catch {
      // ignore
    }
    activeBufferSource = null;
  }

  if (bufferHighlightTimer !== null) {
    window.clearInterval(bufferHighlightTimer);
    bufferHighlightTimer = null;
  }

  if (activeAudio) {
    try {
      activeAudio.pause();
      activeAudio.currentTime = 0;
    } catch {
      // ignore
    }
    activeAudio = null;
  }

  clearFallbackTimers();

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
}

export interface SpeakOptions {
  accent?: AccentCode;
  rate?: number;
  pitch?: number;
  mood?: VoiceMood;
  onWordIndex?: (index: number) => void;
  onEnd?: () => void;
}

function getMoodProsody(mood: VoiceMood = 'auto', baseRate: number, basePitch: number) {
  switch (mood) {
    case 'excited':
    case 'celebrate':
      return { rate: Math.min(1.28, baseRate * 1.06), pitch: Math.min(1.3, basePitch + 0.14) };
    case 'silly':
      return { rate: Math.min(1.24, baseRate * 1.04), pitch: Math.min(1.35, basePitch + 0.18) };
    case 'gentle':
      return { rate: Math.max(0.66, baseRate * 0.9), pitch: Math.max(0.9, basePitch - 0.08) };
    case 'curious':
      return { rate: Math.max(0.72, baseRate * 0.97), pitch: Math.min(1.24, basePitch + 0.08) };
    case 'story':
      return { rate: Math.max(0.72, baseRate * 0.96), pitch: basePitch + 0.02 };
    case 'word':
      return { rate: baseRate, pitch: basePitch };
    default:
      return { rate: baseRate, pitch: basePitch };
  }
}

function speakWithBrowserFallback(
  text: string,
  runId: number,
  opts: SpeakOptions,
  reason: string
): boolean {
  const { accent = 'en-US', rate = 0.92, pitch = 1.04, mood = 'auto', onWordIndex, onEnd } = opts;
  if (runId !== activeRunId) return false;

  emitDiagnostic('fallback', reason);

  const prosody = getMoodProsody(mood, rate, pitch);
  const words = text.trim().split(/\s+/).filter(Boolean);
  const estMs = Math.round(420 / Math.max(0.55, prosody.rate));

  const startTimerHighlight = (msPerWord: number) => {
    if (!onWordIndex || !words.length) return;
    let current = 0;
    onWordIndex(0);
    fallbackTimer = window.setInterval(() => {
      if (runId !== activeRunId) {
        if (fallbackTimer !== null) {
          window.clearInterval(fallbackTimer);
          fallbackTimer = null;
        }
        return;
      }
      current += 1;
      if (current >= words.length) {
        if (fallbackTimer !== null) {
          window.clearInterval(fallbackTimer);
          fallbackTimer = null;
        }
        onWordIndex(-1);
        return;
      }
      onWordIndex(current);
    }, msPerWord);
  };

  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    playGentleChime(text, prosody.rate);
    startTimerHighlight(estMs);
    fallbackTimeout = globalThis.setTimeout(() => {
      clearFallbackTimers();
      if (runId !== activeRunId) return;
      onWordIndex?.(-1);
      onEnd?.();
    }, Math.max(700, words.length * estMs + 160)) as unknown as number;
    return false;
  }

  try {
    const utter = new SpeechSynthesisUtterance(text);
    const voice = pickBestEnglishVoice(accent);
    utter.lang = voice ? voice.lang : accent;
    if (voice) utter.voice = voice;
    utter.rate = prosody.rate;
    utter.pitch = prosody.pitch;

    let sawBoundary = false;
    let finished = false;

    const finish = () => {
      if (finished) return;
      finished = true;
      clearFallbackTimers();
      if (runId !== activeRunId) return;
      onWordIndex?.(-1);
      onEnd?.();
    };

    utter.onboundary = (event) => {
      if (runId !== activeRunId || !onWordIndex) return;
      if (event.name === 'word' || typeof event.charIndex === 'number') {
        if (!sawBoundary) {
          sawBoundary = true;
          if (fallbackTimer !== null) {
            window.clearInterval(fallbackTimer);
            fallbackTimer = null;
          }
        }
        const before = text.slice(0, event.charIndex).trim();
        const idx = before ? before.split(/\s+/).length : 0;
        onWordIndex(Math.min(words.length - 1, idx));
      }
    };

    utter.onend = finish;
    utter.onerror = (ev) => {
      if (ev?.error === 'canceled' || ev?.error === 'interrupted') {
        clearFallbackTimers();
        return;
      }
      finish();
    };

    // Short 35ms yield after cancel() prevents Chrome/Safari from dropping the first word
    speakDelayTimer = window.setTimeout(() => {
      speakDelayTimer = null;
      if (runId !== activeRunId) return;
      try {
        if (window.speechSynthesis.paused) {
          window.speechSynthesis.resume();
        }
        window.speechSynthesis.speak(utter);
        if (!voice) {
          playGentleChime(text, prosody.rate);
        }
        startTimerHighlight(estMs);

        // Chrome silent-pause guard for longer stories
        if (words.length > 12) {
          resumeTimer = window.setInterval(() => {
            if (runId !== activeRunId || !window.speechSynthesis.speaking) {
              if (resumeTimer !== null) {
                window.clearInterval(resumeTimer);
                resumeTimer = null;
              }
              return;
            }
            try {
              window.speechSynthesis.resume();
            } catch {
              // ignore
            }
          }, 5000);
        }
      } catch {
        playGentleChime(text, prosody.rate);
        finish();
      }
    }, 35);

    const maxDuration = Math.max(2500, words.length * (estMs + 260) + 3000);
    fallbackTimeout = window.setTimeout(() => {
      if (runId !== activeRunId) return;
      finish();
    }, maxDuration);

    return Boolean(voice);
  } catch {
    playGentleChime(text, prosody.rate);
    if (runId === activeRunId) onEnd?.();
    return false;
  }
}

function base64ToClip(base64: string, mimeType: string, rateBucket: RateBucket): CachedAudioClip {
  const binary = window.atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mimeType });
  return {
    blobUrl: URL.createObjectURL(blob),
    arrayBuffer: bytes.buffer.slice(0),
    rateBucket,
    baseRate: getBucketBaseRate(rateBucket),
  };
}

function computePlaybackRate(requestedRate: number, clip: CachedAudioClip): number {
  const requestedBucket = getRateBucket(requestedRate);
  if (requestedBucket === clip.rateBucket) {
    return 1;
  }
  // Reuse fetched Zephyr audio at accurate speed (e.g., Normal -> Slow 0.8x) with pitch preservation
  const ratio = requestedRate / (clip.baseRate || 0.92);
  return Math.max(0.7, Math.min(1.4, Math.round(ratio * 100) / 100));
}

function playDecodedOrElement(
  clip: CachedAudioClip,
  requestedRate: number,
  runId: number,
  words: string[],
  onWordIndex: ((index: number) => void) | undefined,
  onDone: () => void,
  onFail: () => void
): void {
  const effectiveRate = computePlaybackRate(requestedRate, clip);
  const needsPitchSafeStretch = Math.abs(effectiveRate - 1) > 0.04;

  const playWithElement = (onElementFail: () => void) => {
    if (runId !== activeRunId) return;
    const audio = new Audio(clip.blobUrl);
    const pitchAware = audio as HTMLAudioElement & {
      preservesPitch?: boolean;
      webkitPreservesPitch?: boolean;
      mozPreservesPitch?: boolean;
    };
    if ('preservesPitch' in pitchAware) pitchAware.preservesPitch = true;
    if ('webkitPreservesPitch' in pitchAware) pitchAware.webkitPreservesPitch = true;
    if ('mozPreservesPitch' in pitchAware) pitchAware.mozPreservesPitch = true;
    audio.playbackRate = effectiveRate;
    activeAudio = audio;

    const updateHighlightFromTime = () => {
      if (!onWordIndex || !words.length) return;
      const duration = audio.duration;
      if (!Number.isFinite(duration) || duration <= 0) return;
      const ratio = Math.min(0.999, Math.max(0, audio.currentTime / duration));
      onWordIndex(Math.floor(ratio * words.length));
    };

    audio.addEventListener('loadedmetadata', () => {
      if (runId !== activeRunId) return;
      onWordIndex?.(0);
    });

    audio.addEventListener('timeupdate', () => {
      if (runId !== activeRunId) return;
      updateHighlightFromTime();
    });

    audio.addEventListener('ended', () => {
      if (runId !== activeRunId) return;
      activeAudio = null;
      onDone();
    });

    audio.addEventListener('error', () => {
      if (runId !== activeRunId) return;
      activeAudio = null;
      onElementFail();
    });

    audio.play().catch(() => {
      if (runId !== activeRunId) return;
      activeAudio = null;
      onElementFail();
    });
  };

  const playWithWebAudio = () => {
    const ctx = getAudioContext();
    if (!ctx || typeof ctx.decodeAudioData !== 'function') {
      playWithElement(onFail);
      return;
    }

    ctx
      .decodeAudioData(clip.arrayBuffer.slice(0))
      .then((decoded) => {
        if (runId !== activeRunId) return;
        if (ctx.state === 'suspended') {
          ctx.resume().catch(() => {});
        }
        const source = ctx.createBufferSource();
        source.buffer = decoded;
        source.playbackRate.value = effectiveRate;
        source.connect(ctx.destination);
        activeBufferSource = source;

        const startedAt = ctx.currentTime;
        const duration = decoded.duration / Math.max(0.5, effectiveRate);
        if (onWordIndex && words.length > 0 && Number.isFinite(duration) && duration > 0) {
          onWordIndex(0);
          bufferHighlightTimer = window.setInterval(() => {
            if (runId !== activeRunId) {
              if (bufferHighlightTimer !== null) {
                window.clearInterval(bufferHighlightTimer);
                bufferHighlightTimer = null;
              }
              return;
            }
            const ratio = Math.min(0.999, Math.max(0, (ctx.currentTime - startedAt) / duration));
            onWordIndex(Math.floor(ratio * words.length));
          }, 80);
        }

        source.onended = () => {
          if (bufferHighlightTimer !== null) {
            window.clearInterval(bufferHighlightTimer);
            bufferHighlightTimer = null;
          }
          if (runId !== activeRunId) return;
          activeBufferSource = null;
          onDone();
        };

        try {
          source.start(0);
        } catch {
          activeBufferSource = null;
          if (bufferHighlightTimer !== null) {
            window.clearInterval(bufferHighlightTimer);
            bufferHighlightTimer = null;
          }
          playWithElement(onFail);
        }
      })
      .catch(() => {
        playWithElement(onFail);
      });
  };

  // Prefer pitch-preserving <audio> when adjusting playbackRate, else unlocked Web Audio for mobile reliability
  if (needsPitchSafeStretch) {
    playWithElement(playWithWebAudio);
  } else {
    playWithWebAudio();
  }
}

function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const timer = window.setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      window.clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

function touchCache(key: string): CachedAudioClip | null {
  const cached = clientAudioCache.get(key);
  if (!cached) return null;
  clientAudioCache.delete(key);
  clientAudioCache.set(key, cached);
  return cached;
}

interface FetchClipResult {
  clip: CachedAudioClip | null;
  fromCache: boolean;
  reason: string | null;
}

async function fetchExpressiveAudioClip(
  text: string,
  accent: AccentCode,
  mood: VoiceMood,
  rate: number,
  signal: AbortSignal
): Promise<FetchClipResult> {
  const normalized = normalizeSpeechText(text);
  const rateBucket = getRateBucket(rate);
  const exactKey = `${accent}|${mood}|${rateBucket}|${normalized}`;
  const exactCached = touchCache(exactKey);
  if (exactCached) {
    return { clip: exactCached, fromCache: true, reason: null };
  }

  // If the same Zephyr clip is already cached at normal speed, reuse it with playbackRate (instant, zero robotic drift!)
  if (rateBucket !== 'norm') {
    const normCached = touchCache(`${accent}|${mood}|norm|${normalized}`);
    if (normCached) {
      return { clip: normCached, fromCache: true, reason: null };
    }
  }

  if (Date.now() < serverTtsPausedUntil) {
    return {
      clip: null,
      fromCache: false,
      reason: lastDiagnostic.lastError || 'Voice service cooling down briefly',
    };
  }

  const retryDelaysMs = [400, 1000];
  const maxAttempts = retryDelaysMs.length + 1;
  let lastReason = 'Voice service unavailable';

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    if (signal.aborted) {
      return { clip: null, fromCache: false, reason: 'Request timed out' };
    }
    try {
      const res = await fetch(apiUrl('/api/tts'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: normalized, accent, emotion: mood, rate }),
        signal,
      });

      if (res.status === 404 || res.status === 405 || res.status === 501) {
        serverTtsPausedUntil = Date.now() + 60 * 60 * 1000;
        return { clip: null, fromCache: false, reason: `HTTP ${res.status} — voice route missing` };
      }
      if (res.status === 429) {
        lastReason = 'Rate limit (429)';
        const retryAfterHeader = Number(res.headers.get('retry-after'));
        if (attempt === 0) {
          const waitMs =
            Number.isFinite(retryAfterHeader) && retryAfterHeader > 0
              ? Math.min(2500, retryAfterHeader * 1000)
              : 700;
          await sleep(waitMs, signal);
          continue;
        }
        serverTtsPausedUntil = Date.now() + 12 * 1000;
        return { clip: null, fromCache: false, reason: lastReason };
      }
      if (res.status === 502 || res.status === 503 || res.status === 504) {
        lastReason = `HTTP ${res.status} — server waking up`;
        if (attempt < retryDelaysMs.length) {
          await sleep(retryDelaysMs[attempt], signal);
          continue;
        }
        serverTtsPausedUntil = Date.now() + 6 * 1000;
        return { clip: null, fromCache: false, reason: lastReason };
      }

      const contentType = res.headers.get('content-type') || '';
      if (!res.ok || !contentType.includes('application/json')) {
        lastReason = `HTTP ${res.status} — non-JSON gateway response`;
        if (attempt < retryDelaysMs.length) {
          await sleep(retryDelaysMs[attempt], signal);
          continue;
        }
        serverTtsPausedUntil = Date.now() + 6 * 1000;
        return { clip: null, fromCache: false, reason: lastReason };
      }

      const data = (await res.json()) as {
        audioBase64?: string;
        mimeType?: string;
        fallback?: boolean;
        reason?: string;
        rateBucket?: RateBucket;
        cached?: boolean;
      };
      if (data?.fallback) {
        const reason =
          data.reason === 'cooldown'
            ? 'Voice service cooling down briefly'
            : 'Voice service temporarily unavailable';
        serverTtsPausedUntil = Date.now() + (data.reason === 'cooldown' ? 4 * 1000 : 6 * 1000);
        return { clip: null, fromCache: false, reason };
      }
      if (!data?.audioBase64) {
        return { clip: null, fromCache: false, reason: 'Empty audio payload' };
      }

      const clipBucket: RateBucket =
        data.rateBucket === 'slow' || data.rateBucket === 'fast' || data.rateBucket === 'norm'
          ? data.rateBucket
          : rateBucket;
      const clip = base64ToClip(data.audioBase64, data.mimeType || 'audio/wav', clipBucket);
      if (clientAudioCache.size >= MAX_CLIENT_CACHE) {
        const oldestKey = clientAudioCache.keys().next().value;
        if (oldestKey) {
          const oldClip = clientAudioCache.get(oldestKey);
          if (oldClip) URL.revokeObjectURL(oldClip.blobUrl);
          clientAudioCache.delete(oldestKey);
        }
      }
      clientAudioCache.set(exactKey, clip);
      return { clip, fromCache: Boolean(data.cached), reason: null };
    } catch (err) {
      if (signal.aborted || (err instanceof DOMException && err.name === 'AbortError')) {
        throw err;
      }
      lastReason = err instanceof Error ? err.message : 'Network error';
      if (attempt < retryDelaysMs.length) {
        await sleep(retryDelaysMs[attempt], signal);
        continue;
      }
      serverTtsPausedUntil = Date.now() + 6 * 1000;
      return { clip: null, fromCache: false, reason: lastReason };
    }
  }
  return { clip: null, fromCache: false, reason: lastReason };
}

export function speakText(text: string, opts: SpeakOptions = {}): boolean {
  const { accent = 'en-US', rate = 0.92, mood = 'auto', onWordIndex, onEnd } = opts;
  const trimmed = normalizeSpeechText(text);
  if (!trimmed) {
    onEnd?.();
    return false;
  }

  stopSpeaking();
  // Unlock Web Audio synchronously during user gesture so playback works even after async fetch
  getAudioContext();
  const runId = activeRunId;

  if (typeof window === 'undefined' || typeof fetch !== 'function') {
    return speakWithBrowserFallback(trimmed, runId, opts, 'Audio fetch unavailable');
  }
  if (trimmed.length > 940) {
    return speakWithBrowserFallback(trimmed, runId, opts, 'Text exceeded TTS length limit');
  }

  const controller = new AbortController();
  activeAbort = controller;
  speakTimeoutId = window.setTimeout(() => {
    speakTimeoutId = null;
    if (runId === activeRunId && !controller.signal.aborted) {
      serverTtsPausedUntil = Date.now() + 6 * 1000;
    }
    controller.abort();
  }, 24000);
  const words = trimmed.split(/\s+/).filter(Boolean);

  void fetchExpressiveAudioClip(trimmed, accent, mood, rate, controller.signal)
    .then(({ clip, fromCache, reason }) => {
      if (speakTimeoutId !== null) {
        window.clearTimeout(speakTimeoutId);
        speakTimeoutId = null;
      }
      if (runId !== activeRunId) return;
      if (!clip) {
        speakWithBrowserFallback(trimmed, runId, opts, reason || 'Voice service unavailable');
        return;
      }

      emitDiagnostic(fromCache ? 'cache' : 'zephyr', null);
      playDecodedOrElement(
        clip,
        rate,
        runId,
        words,
        onWordIndex,
        () => {
          onWordIndex?.(-1);
          onEnd?.();
        },
        () => {
          speakWithBrowserFallback(trimmed, runId, opts, 'Browser blocked audio playback');
        }
      );
    })
    .catch(() => {
      if (speakTimeoutId !== null) {
        window.clearTimeout(speakTimeoutId);
        speakTimeoutId = null;
      }
      if (runId !== activeRunId) return;
      speakWithBrowserFallback(trimmed, runId, opts, 'Request timed out');
    });

  return true;
}

export interface StoryReadOptions {
  accent?: AccentCode;
  rate?: number;
  startParagraphIndex?: number;
  onParagraphIndex?: (paragraphIndex: number) => void;
  onEnd?: () => void;
}

/**
 * Reads an entire multi-paragraph story aloud beat by beat in the EXACT same
 * Zephyr voice used for individual words, shifting emotion, warmth, pacing, and pauses
 * naturally for every sentence (excited, silly, curious, gentle, or story).
 */
export function speakStoryWithEmotions(
  title: string,
  paragraphs: string[],
  opts: StoryReadOptions = {}
): boolean {
  const { accent = 'en-US', rate = 0.9, startParagraphIndex, onParagraphIndex, onEnd } = opts;
  const fullBeats = buildStorySpeechBeats(title, paragraphs, 260);
  const beats =
    typeof startParagraphIndex === 'number' && startParagraphIndex >= 0
      ? fullBeats.filter((b) => b.paragraphIndex >= startParagraphIndex)
      : fullBeats;

  if (!beats.length) {
    onParagraphIndex?.(-1);
    onEnd?.();
    return false;
  }

  stopSpeaking();
  // Unlock Web Audio synchronously during user gesture for seamless story narration
  getAudioContext();
  const runId = activeRunId;
  const hasFetch = typeof window !== 'undefined' && typeof fetch === 'function';

  // Background prefetch map so adjacent story beats play back-to-back with zero gap
  const prefetchedClips = new Map<number, Promise<FetchClipResult>>();

  const fetchBeat = (idx: number): Promise<FetchClipResult> => {
    if (!hasFetch || idx >= beats.length) {
      return Promise.resolve({ clip: null, fromCache: false, reason: 'Audio fetch unavailable' });
    }
    const existing = prefetchedClips.get(idx);
    if (existing) return existing;

    const beat = beats[idx];
    const controller = new AbortController();
    storyPrefetchControllers.add(controller);
    const timer = window.setTimeout(() => controller.abort(), 24000);
    const beatRate = Math.max(0.65, Math.min(1.25, rate * beat.rateFactor));

    const p = fetchExpressiveAudioClip(beat.text, accent, beat.emotion, beatRate, controller.signal)
      .catch(() => ({ clip: null, fromCache: false, reason: 'Story beat timed out' }))
      .finally(() => {
        window.clearTimeout(timer);
        storyPrefetchControllers.delete(controller);
      });

    prefetchedClips.set(idx, p);
    return p;
  };

  const finishAll = () => {
    if (runId !== activeRunId) return;
    onParagraphIndex?.(-1);
    onEnd?.();
  };

  const scheduleNext = (idx: number) => {
    if (runId !== activeRunId) return;
    const pauseMs = beats[idx]?.pauseAfterMs ?? 200;
    if (idx + 1 >= beats.length) {
      finishAll();
      return;
    }
    speakDelayTimer = window.setTimeout(() => {
      speakDelayTimer = null;
      if (runId !== activeRunId) return;
      playBeat(idx + 1);
    }, pauseMs);
  };

  const playBeat = (idx: number) => {
    if (runId !== activeRunId) return;
    const beat = beats[idx];
    const beatRate = Math.max(0.65, Math.min(1.25, rate * beat.rateFactor));
    onParagraphIndex?.(beat.paragraphIndex);

    // Warm up the next 2 beats right away while this beat plays
    void fetchBeat(idx + 1);
    void fetchBeat(idx + 2);

    const playWithFallback = (reason: string) => {
      if (runId !== activeRunId) return;
      speakWithBrowserFallback(
        beat.text,
        runId,
        {
          accent,
          rate: beatRate,
          pitch: Math.max(0.88, Math.min(1.32, 1.04 + beat.pitchOffset)),
          mood: beat.emotion,
          onEnd: () => scheduleNext(idx),
        },
        reason
      );
    };

    if (!hasFetch) {
      playWithFallback('Audio fetch unavailable');
      return;
    }

    void fetchBeat(idx).then(({ clip, fromCache, reason }) => {
      if (runId !== activeRunId) return;
      if (!clip) {
        playWithFallback(reason || 'Voice service unavailable');
        return;
      }

      emitDiagnostic(fromCache ? 'cache' : 'zephyr', null);
      playDecodedOrElement(
        clip,
        beatRate,
        runId,
        [],
        undefined,
        () => scheduleNext(idx),
        () => playWithFallback('Browser blocked audio playback')
      );
    });
  };

  playBeat(0);
  return true;
}
