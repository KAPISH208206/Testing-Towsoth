import { createContext, useCallback, useContext, useEffect, useRef, useState, ReactNode } from 'react';
import type { MotivationTone } from './MotivationToneContext';
import { studentApi } from '@/services/apiClient';

export type ThemeId = 'light' | 'dark' | 'warm' | 'mono' | 'dim';

export interface UserPreferences {
  focusMode: boolean;
  motivationTone: MotivationTone;
  aiIntensity: number; // 0-100
  language: 'en' | 'hinglish' | 'simple';
  /** One switch per kind of notification the server sends (utils/notify.js). */
  notifications: {
    assessments: boolean;
    marks: boolean;
    attendance: boolean;
    messages: boolean;
  };
  theme: ThemeId;
}

export interface PreferencesContextValue {
  preferences: UserPreferences;
  /** Last save error, if the server rejected or couldn't be reached. */
  saveError: string | null;
  updatePreference: <K extends keyof UserPreferences>(
    key: K,
    value: UserPreferences[K]
  ) => void;
  updateNotification: (key: keyof UserPreferences['notifications'], value: boolean) => void;
  shouldShowNotification: (type: keyof UserPreferences['notifications']) => boolean;
  shouldShowRank: () => boolean;
  shouldShowAchievements: () => boolean;
  getAIProactivityLevel: () => 'minimal' | 'balanced' | 'proactive';
}

const PreferencesContext = createContext<PreferencesContextValue | undefined>(undefined);

// Preferences used to live under this one browser-wide key, so every student
// on a shared computer got the previous student's settings. They are now
// stored per student on the server; the old key is removed.
const LEGACY_STORAGE_KEY = 'towsoth_user_preferences';

const DEFAULT_PREFERENCES: UserPreferences = {
  focusMode: false,
  motivationTone: 'supportive',
  aiIntensity: 50, // Balanced by default
  language: 'en',
  notifications: {
    assessments: true,
    marks: true,
    attendance: true,
    messages: true,
  },
  theme: 'light',
};

interface ApiResponse<T> { success: boolean; data: T; }

const applyTheme = (theme: ThemeId) => {
  document.documentElement.setAttribute('data-theme', theme);
};

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [preferences, setPreferences] = useState<UserPreferences>(DEFAULT_PREFERENCES);
  const [saveError, setSaveError] = useState<string | null>(null);
  const pending = useRef<Partial<UserPreferences>>({});
  const timer = useRef<number | null>(null);
  const lastSaved = useRef<UserPreferences>(DEFAULT_PREFERENCES);

  // Load this student's saved preferences.
  useEffect(() => {
    try { localStorage.removeItem(LEGACY_STORAGE_KEY); } catch { /* storage unavailable */ }
    let cancelled = false;
    studentApi
      .get<ApiResponse<{ preferences: UserPreferences }>>('/preferences')
      .then((res) => {
        if (cancelled) return;
        const loaded = { ...DEFAULT_PREFERENCES, ...res.data.preferences };
        lastSaved.current = loaded;
        setPreferences(loaded);
      })
      .catch(() => {
        // Keep the defaults; the next change will try to save again.
      });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    applyTheme(preferences.theme);
  }, [preferences.theme]);

  // Signing out leaves the student app: don't carry this student's theme
  // onto the sign-in screen or the next person's session.
  useEffect(() => () => { document.documentElement.removeAttribute('data-theme'); }, []);

  // Changes are applied at once and saved shortly after (a slider drag is
  // one request, not dozens). On failure the last saved values come back.
  const flush = useCallback(async () => {
    const changes = pending.current;
    pending.current = {};
    timer.current = null;
    if (!Object.keys(changes).length) return;
    try {
      const res = await studentApi.put<ApiResponse<{ preferences: UserPreferences }>>('/preferences', changes);
      lastSaved.current = { ...DEFAULT_PREFERENCES, ...res.data.preferences };
      setSaveError(null);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Couldn't save your preferences.");
      setPreferences(lastSaved.current);
    }
  }, []);

  const queueSave = useCallback((changes: Partial<UserPreferences>) => {
    pending.current = {
      ...pending.current,
      ...changes,
      ...(changes.notifications ? { notifications: { ...(pending.current.notifications || {}), ...changes.notifications } as UserPreferences['notifications'] } : {}),
    };
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => { void flush(); }, 400);
  }, [flush]);

  // Save anything still pending when the app unmounts (e.g. logout).
  useEffect(() => () => {
    if (timer.current !== null) { window.clearTimeout(timer.current); void flush(); }
  }, [flush]);

  const updatePreference = <K extends keyof UserPreferences>(
    key: K,
    value: UserPreferences[K]
  ): void => {
    setPreferences((prev) => ({ ...prev, [key]: value }));
    queueSave({ [key]: value } as Partial<UserPreferences>);
  };

  const updateNotification = (
    key: keyof UserPreferences['notifications'],
    value: boolean
  ): void => {
    setPreferences((prev) => ({
      ...prev,
      notifications: { ...prev.notifications, [key]: value },
    }));
    queueSave({ notifications: { [key]: value } as UserPreferences['notifications'] });
  };

  /**
   * Focus Mode keeps only exam and attendance alerts (the server applies the
   * same rule when it creates notifications).
   */
  const shouldShowNotification = (
    type: keyof UserPreferences['notifications']
  ): boolean => {
    if (preferences.focusMode && type !== 'assessments' && type !== 'attendance') return false;
    return preferences.notifications[type];
  };

  /** CONFLICT RESOLUTION: Focus Mode hides rank */
  const shouldShowRank = (): boolean => !preferences.focusMode;

  /** CONFLICT RESOLUTION: Focus Mode hides achievements */
  const shouldShowAchievements = (): boolean => !preferences.focusMode;

  /** AI proactivity level based on the intensity slider */
  const getAIProactivityLevel = (): 'minimal' | 'balanced' | 'proactive' => {
    if (preferences.aiIntensity <= 33) return 'minimal';
    if (preferences.aiIntensity <= 66) return 'balanced';
    return 'proactive';
  };

  return (
    <PreferencesContext.Provider
      value={{
        preferences,
        saveError,
        updatePreference,
        updateNotification,
        shouldShowNotification,
        shouldShowRank,
        shouldShowAchievements,
        getAIProactivityLevel,
      }}
    >
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences(): PreferencesContextValue {
  const context = useContext(PreferencesContext);
  if (context === undefined) {
    throw new Error('usePreferences must be used within a PreferencesProvider');
  }
  return context;
}
