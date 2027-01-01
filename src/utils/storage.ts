import type { UserProgress } from '../types';

const STORAGE_KEY = 'kidol_platform_progress_v1';

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function hasAnyLearningActivity(state: Partial<UserProgress>): boolean {
  const stars = typeof state.stars === 'number' ? state.stars : 0;
  const heard = Array.isArray(state.heardAzKeys) ? state.heardAzKeys.length : 0;
  const learned = Array.isArray(state.learnedWordIds) ? state.learnedWordIds.length : 0;
  const stories = Array.isArray(state.completedStoryIds) ? state.completedStoryIds.length : 0;
  return stars > 0 || heard > 0 || learned > 0 || stories > 0;
}

export function createDefaultProgress(): UserProgress {
  return {
    lang: 'en',
    accent: 'en-US',
    ageGroup: 'ages_3_4',
    reducedMotion: false,
    stars: 0,
    streakDays: 0,
    lastActiveDate: todayIso(),
    learnedWordIds: [],
    savedWordIds: [],
    completedStoryIds: [],
    heardAzKeys: [],
  };
}

export function bumpStreakOnActivity(prev: UserProgress, today: string = todayIso()): UserProgress {
  if (prev.streakDays <= 0) {
    return { ...prev, streakDays: 1, lastActiveDate: today };
  }
  if (prev.lastActiveDate === today) {
    return prev;
  }
  const diffMs = new Date(today).getTime() - new Date(prev.lastActiveDate).getTime();
  const diffDays = Math.round(diffMs / 86400000);
  const nextStreak = diffDays === 1 ? prev.streakDays + 1 : 1;
  return { ...prev, streakDays: nextStreak, lastActiveDate: today };
}

export function loadProgress(): UserProgress {
  const defaults = createDefaultProgress();
  if (typeof window === 'undefined') return defaults;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<UserProgress>;
    const today = todayIso();
    const learnedWordIds = Array.isArray(parsed.learnedWordIds) ? parsed.learnedWordIds : [];
    const savedWordIds = Array.isArray(parsed.savedWordIds) ? parsed.savedWordIds : [];
    const completedStoryIds = Array.isArray(parsed.completedStoryIds) ? parsed.completedStoryIds : [];
    const heardAzKeys = Array.isArray(parsed.heardAzKeys) ? parsed.heardAzKeys : [];

    const active = hasAnyLearningActivity({
      stars: parsed.stars,
      heardAzKeys,
      learnedWordIds,
      completedStoryIds,
    });

    let streakDays =
      active && typeof parsed.streakDays === 'number' && parsed.streakDays >= 0
        ? Math.floor(parsed.streakDays)
        : 0;
    let lastActiveDate = parsed.lastActiveDate || today;

    if (active && parsed.lastActiveDate && parsed.lastActiveDate !== today) {
      const diffMs = new Date(today).getTime() - new Date(parsed.lastActiveDate).getTime();
      const diffDays = Math.round(diffMs / 86400000);
      if (diffDays > 1) {
        streakDays = 0;
        lastActiveDate = today;
      }
    }

    return {
      ...defaults,
      ...parsed,
      streakDays,
      lastActiveDate,
      learnedWordIds,
      savedWordIds,
      completedStoryIds,
      heardAzKeys,
    };
  } catch {
    return defaults;
  }
}

export function saveProgress(state: UserProgress): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors safely
  }
}

