import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  clearGoogleCalendarToken,
  disconnectGoogleCalendar,
  fetchGoogleCalendarEvents,
  fetchGoogleCalendarList,
  getGoogleCalendarToken,
  GoogleCalendarAuthError,
  initGoogleCalendarAuth,
  signInGoogleCalendar,
} from '../utils/googleCalendar';
import {
  extractMeetingUrlFromText,
  formatLocalDateYmd,
  formatLocalTimeHm,
  parseIcsEvents,
  sanitizeExternalHttpUrl,
  type ExternalCalendarEvent,
  type ExternalCalendarMeta,
  type ExternalCalendarSource,
} from '../utils/icsParser';

export interface IcsFeedConfig {
  id: string;
  name: string;
  url: string;
  source: ExternalCalendarSource;
  enabled: boolean;
  lastError?: string;
}

interface PersistedCalendarPrefs {
  googleSelectedIds?: string[];
  teamsSelectedIds?: string[];
  icsFeeds: IcsFeedConfig[];
}

export interface GoogleConnectionState {
  isCheckingAuth: boolean;
  needsAuth: boolean;
  isSigningIn: boolean;
  loading: boolean;
  error: string | null;
  userEmail: string | null;
  userName: string | null;
  calendars: ExternalCalendarMeta[];
  selectedCalendarIds: string[];
}

export interface TeamsConnectionState {
  isCheckingStatus: boolean;
  configured: boolean;
  connected: boolean;
  isConnecting: boolean;
  loading: boolean;
  error: string | null;
  redirectUri: string;
  account: { displayName: string; email: string } | null;
  calendars: ExternalCalendarMeta[];
  selectedCalendarIds: string[];
}

interface ExternalCalendarContextValue {
  google: GoogleConnectionState;
  teams: TeamsConnectionState;
  icsFeeds: IcsFeedConfig[];
  externalEvents: ExternalCalendarEvent[];
  syncing: boolean;
  lastSyncedAt: string | null;
  connectedSourceCount: number;
  connectGoogle: () => Promise<void>;
  disconnectGoogle: () => Promise<void>;
  toggleGoogleCalendar: (calendarId: string) => void;
  connectTeams: () => Promise<void>;
  disconnectTeams: () => Promise<void>;
  toggleTeamsCalendar: (calendarId: string) => void;
  addIcsFeed: (input: { name: string; url: string; source: ExternalCalendarSource }) => Promise<void>;
  toggleIcsFeed: (id: string) => void;
  removeIcsFeed: (id: string) => void;
  refreshAll: () => Promise<void>;
}

const ExternalCalendarContext = createContext<ExternalCalendarContextValue | null>(null);

const PREFS_STORAGE_KEY_PREFIX = 'nexos_external_cal_prefs_v1';

function loadPrefs(userId: string): PersistedCalendarPrefs {
  try {
    const raw = window.localStorage.getItem(`${PREFS_STORAGE_KEY_PREFIX}:${userId}`);
    if (!raw) return { icsFeeds: [] };
    const parsed = JSON.parse(raw) as Partial<PersistedCalendarPrefs>;
    return {
      googleSelectedIds: Array.isArray(parsed.googleSelectedIds)
        ? parsed.googleSelectedIds.filter((s): s is string => typeof s === 'string')
        : undefined,
      teamsSelectedIds: Array.isArray(parsed.teamsSelectedIds)
        ? parsed.teamsSelectedIds.filter((s): s is string => typeof s === 'string')
        : undefined,
      icsFeeds: Array.isArray(parsed.icsFeeds)
        ? parsed.icsFeeds.filter(
            (f): f is IcsFeedConfig =>
              Boolean(f && typeof f.id === 'string' && typeof f.url === 'string' && typeof f.name === 'string')
          )
        : [],
    };
  } catch {
    return { icsFeeds: [] };
  }
}

function savePrefs(userId: string, prefs: PersistedCalendarPrefs): void {
  try {
    window.localStorage.setItem(`${PREFS_STORAGE_KEY_PREFIX}:${userId}`, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota issues
  }
}

function getSyncWindow(): { startDate: Date; endDate: Date; startIso: string; endIso: string } {
  const now = new Date();
  const startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 14, 0, 0, 0);
  const endDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 60, 23, 59, 59);
  return {
    startDate,
    endDate,
    startIso: startDate.toISOString(),
    endIso: endDate.toISOString(),
  };
}

export function ExternalCalendarProvider({
  userId,
  children,
}: {
  userId: string;
  children: React.ReactNode;
}) {
  const initialPrefs = useMemo(() => loadPrefs(userId), [userId]);

  // ── Google Calendar state ──
  const [gIsCheckingAuth, setGIsCheckingAuth] = useState(true);
  const [gNeedsAuth, setGNeedsAuth] = useState(true);
  const [gIsSigningIn, setGIsSigningIn] = useState(false);
  const [gLoading, setGLoading] = useState(false);
  const [gError, setGError] = useState<string | null>(null);
  const [gUserEmail, setGUserEmail] = useState<string | null>(null);
  const [gUserName, setGUserName] = useState<string | null>(null);
  const [gCalendars, setGCalendars] = useState<ExternalCalendarMeta[]>([]);
  const [gSelectedIds, setGSelectedIds] = useState<string[]>(initialPrefs.googleSelectedIds ?? []);
  const gSelectedInitRef = useRef<boolean>(initialPrefs.googleSelectedIds !== undefined);
  const [googleEvents, setGoogleEvents] = useState<ExternalCalendarEvent[]>([]);

  // ── Microsoft Teams state ──
  const [tIsCheckingStatus, setTIsCheckingStatus] = useState(true);
  const [tConfigured, setTConfigured] = useState(false);
  const [tConnected, setTConnected] = useState(false);
  const [tIsConnecting, setTIsConnecting] = useState(false);
  const [tLoading, setTLoading] = useState(false);
  const [tError, setTError] = useState<string | null>(null);
  const [tRedirectUri, setTRedirectUri] = useState<string>(() =>
    typeof window !== 'undefined' ? `${window.location.origin}/auth/callback` : '/auth/callback'
  );
  const [tAccount, setTAccount] = useState<{ displayName: string; email: string } | null>(null);
  const [tCalendars, setTCalendars] = useState<ExternalCalendarMeta[]>([]);
  const [tSelectedIds, setTSelectedIds] = useState<string[]>(initialPrefs.teamsSelectedIds ?? []);
  const tSelectedInitRef = useRef<boolean>(initialPrefs.teamsSelectedIds !== undefined);
  const [teamsEvents, setTeamsEvents] = useState<ExternalCalendarEvent[]>([]);

  // ── ICS Feeds state ──
  const [icsFeeds, setIcsFeeds] = useState<IcsFeedConfig[]>(initialPrefs.icsFeeds);
  const [icsEvents, setIcsEvents] = useState<ExternalCalendarEvent[]>([]);

  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const popupRef = useRef<Window | null>(null);
  const pollTimerRef = useRef<number | null>(null);

  // Persist non-secret calendar selection & ICS feed preferences
  useEffect(() => {
    savePrefs(userId, {
      googleSelectedIds: gSelectedInitRef.current ? gSelectedIds : undefined,
      teamsSelectedIds: tSelectedInitRef.current ? tSelectedIds : undefined,
      icsFeeds,
    });
  }, [userId, gSelectedIds, tSelectedIds, icsFeeds]);

  // ── Google Calendar sync ──
  const syncGoogleEvents = useCallback(
    async (accessToken: string, cals: ExternalCalendarMeta[], selectedIds: string[]) => {
      if (selectedIds.length === 0) {
        setGoogleEvents([]);
        return;
      }
      const { startIso, endIso } = getSyncWindow();
      const targetCals = cals.filter(c => selectedIds.includes(c.id)).slice(0, 10);
      const batches = await Promise.all(
        targetCals.map(cal => fetchGoogleCalendarEvents(accessToken, cal, startIso, endIso))
      );
      setGoogleEvents(batches.flat());
      setLastSyncedAt(new Date().toISOString());
    },
    []
  );

  const loadGoogleCalendarsAndEvents = useCallback(
    async (accessToken: string) => {
      setGLoading(true);
      setGError(null);
      try {
        const list = await fetchGoogleCalendarList(accessToken);
        setGCalendars(list);
        let activeIds = gSelectedIds.filter(id => list.some(c => c.id === id));
        if (!gSelectedInitRef.current || (activeIds.length === 0 && list.length > 0 && gSelectedIds.length === 0)) {
          const primaries = list.filter(c => c.primary).map(c => c.id);
          activeIds = primaries.length > 0 ? primaries : list.slice(0, 2).map(c => c.id);
          gSelectedInitRef.current = true;
          setGSelectedIds(activeIds);
        }
        await syncGoogleEvents(accessToken, list, activeIds);
      } catch (err) {
        if (err instanceof GoogleCalendarAuthError && err.status === 401) {
          clearGoogleCalendarToken();
          setGNeedsAuth(true);
          setGError(err.message);
        } else {
          setGError(err instanceof Error ? err.message : 'Failed to sync Google Calendar');
        }
      } finally {
        setGLoading(false);
      }
    },
    [gSelectedIds, syncGoogleEvents]
  );

  useEffect(() => {
    const unsubscribe = initGoogleCalendarAuth(
      (user, accessToken) => {
        setGUserEmail(user.email);
        setGUserName(user.displayName);
        setGNeedsAuth(false);
        setGIsCheckingAuth(false);
        void loadGoogleCalendarsAndEvents(accessToken);
      },
      () => {
        setGUserEmail(null);
        setGUserName(null);
        setGCalendars([]);
        setGoogleEvents([]);
        setGNeedsAuth(true);
        setGIsCheckingAuth(false);
      }
    );
    return unsubscribe;
  }, [loadGoogleCalendarsAndEvents]);

  const connectGoogle = useCallback(async () => {
    setGIsSigningIn(true);
    setGError(null);
    try {
      const { user, accessToken } = await signInGoogleCalendar();
      setGUserEmail(user.email);
      setGUserName(user.displayName);
      setGNeedsAuth(false);
      setGIsCheckingAuth(false);
      await loadGoogleCalendarsAndEvents(accessToken);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google sign-in failed';
      setGError(
        msg.includes('popup')
          ? 'Sign-in popup was cancelled or blocked. Please allow popups and try again.'
          : msg
      );
    } finally {
      setGIsSigningIn(false);
    }
  }, [loadGoogleCalendarsAndEvents]);

  const disconnectGoogle = useCallback(async () => {
    await disconnectGoogleCalendar();
    setGUserEmail(null);
    setGUserName(null);
    setGCalendars([]);
    setGoogleEvents([]);
    setGNeedsAuth(true);
    setGError(null);
  }, []);

  const toggleGoogleCalendar = useCallback(
    (calendarId: string) => {
      gSelectedInitRef.current = true;
      setGSelectedIds(prev => {
        const next = prev.includes(calendarId)
          ? prev.filter(id => id !== calendarId)
          : [...prev, calendarId];
        const token = getGoogleCalendarToken();
        if (token && gCalendars.length > 0) {
          void syncGoogleEvents(token, gCalendars, next).catch(err => {
            if (err instanceof GoogleCalendarAuthError && err.status === 401) {
              clearGoogleCalendarToken();
              setGNeedsAuth(true);
            }
            setGError(err instanceof Error ? err.message : 'Sync failed');
          });
        }
        return next;
      });
    },
    [gCalendars, syncGoogleEvents]
  );

  // ── Microsoft Teams sync ──
  const syncTeamsEvents = useCallback(
    async (cals: ExternalCalendarMeta[], selectedIds: string[]) => {
      if (selectedIds.length === 0) {
        setTeamsEvents([]);
        return;
      }
      const { startIso, endIso } = getSyncWindow();
      const qs = new URLSearchParams({
        start: startIso,
        end: endIso,
        calendarIds: selectedIds.slice(0, 12).join(','),
      });
      const resp = await fetch(`/api/teams/events?${qs.toString()}`, {
        credentials: 'include',
      });
      if (resp.status === 401) {
        setTConnected(false);
        setTAccount(null);
        setTCalendars([]);
        setTeamsEvents([]);
        setTError('Microsoft Teams session expired. Please reconnect.');
        return;
      }
      if (!resp.ok) {
        throw new Error(`Failed to fetch Teams events (HTTP ${resp.status})`);
      }

      const data = (await resp.json()) as {
        events?: Array<{
          id: string;
          calendarId: string;
          title: string;
          startIso: string;
          endIso: string;
          isAllDay: boolean;
          description?: string;
          location?: string;
          meetingUrl?: string;
          htmlLink?: string;
          isTeamsMeeting?: boolean;
          organizer?: string;
        }>;
      };

      const calLookup = new Map(cals.map(c => [c.id, c]));
      const mapped: ExternalCalendarEvent[] = [];

      for (const item of data.events || []) {
        if (!item.startIso) continue;
        const startDt = new Date(item.startIso);
        if (Number.isNaN(startDt.getTime())) continue;
        const endDt = item.endIso ? new Date(item.endIso) : null;
        const calMeta = calLookup.get(item.calendarId);
        const safeMeeting =
          sanitizeExternalHttpUrl(item.meetingUrl) ||
          extractMeetingUrlFromText(item.location, item.description);

        mapped.push({
          id: `teams:${item.calendarId}:${item.id}`,
          source: 'teams',
          calendarId: item.calendarId,
          calendarName: calMeta?.name || 'Microsoft Teams',
          color: calMeta?.color,
          title: item.title || '(No title)',
          date: item.isAllDay ? item.startIso.slice(0, 10) : formatLocalDateYmd(startDt),
          time: item.isAllDay ? '' : formatLocalTimeHm(startDt),
          endTime:
            item.isAllDay || !endDt || Number.isNaN(endDt.getTime())
              ? ''
              : formatLocalTimeHm(endDt),
          isAllDay: Boolean(item.isAllDay),
          description: item.description,
          location: item.location,
          meetingUrl: safeMeeting,
          htmlLink: sanitizeExternalHttpUrl(item.htmlLink),
          isTeamsMeeting: Boolean(item.isTeamsMeeting || safeMeeting),
          organizer: item.organizer,
        });
      }

      setTeamsEvents(mapped);
      setLastSyncedAt(new Date().toISOString());
    },
    []
  );

  const loadTeamsCalendarsAndEvents = useCallback(async () => {
    setTLoading(true);
    setTError(null);
    try {
      const resp = await fetch('/api/teams/calendars', { credentials: 'include' });
      if (resp.status === 401) {
        setTConnected(false);
        setTAccount(null);
        setTCalendars([]);
        setTeamsEvents([]);
        setTError('Microsoft Teams session expired. Please reconnect.');
        return;
      }
      if (!resp.ok) {
        throw new Error(`Failed to fetch Microsoft calendars (HTTP ${resp.status})`);
      }
      const data = (await resp.json()) as {
        calendars?: Array<{ id: string; name: string; color?: string; primary?: boolean }>;
      };
      const cals: ExternalCalendarMeta[] = (data.calendars || []).map(c => ({
        id: c.id,
        source: 'teams',
        name: c.name,
        color: c.color,
        primary: c.primary,
      }));
      setTCalendars(cals);

      let activeIds = tSelectedIds.filter(id => cals.some(c => c.id === id));
      if (!tSelectedInitRef.current || (activeIds.length === 0 && cals.length > 0 && tSelectedIds.length === 0)) {
        const primaries = cals.filter(c => c.primary).map(c => c.id);
        activeIds = primaries.length > 0 ? primaries : cals.slice(0, 2).map(c => c.id);
        tSelectedInitRef.current = true;
        setTSelectedIds(activeIds);
      }

      await syncTeamsEvents(cals, activeIds);
    } catch (err) {
      setTError(err instanceof Error ? err.message : 'Failed to sync Microsoft Teams calendars');
    } finally {
      setTLoading(false);
    }
  }, [syncTeamsEvents, tSelectedIds]);

  const refreshTeamsStatus = useCallback(async () => {
    setTIsCheckingStatus(true);
    try {
      const resp = await fetch('/api/teams/auth/status', { credentials: 'include' });
      if (!resp.ok) {
        setTConfigured(false);
        setTConnected(false);
        return;
      }
      const status = (await resp.json()) as {
        configured: boolean;
        connected: boolean;
        account: { displayName: string; email: string } | null;
        redirectUri?: string;
      };
      setTConfigured(Boolean(status.configured));
      setTConnected(Boolean(status.connected));
      setTAccount(status.account ?? null);
      if (status.redirectUri) setTRedirectUri(status.redirectUri);

      if (status.connected) {
        await loadTeamsCalendarsAndEvents();
      } else {
        setTCalendars([]);
        setTeamsEvents([]);
      }
    } catch {
      // Ignore transient network failures on initial status probe
    } finally {
      setTIsCheckingStatus(false);
    }
  }, [loadTeamsCalendarsAndEvents]);

  useEffect(() => {
    void refreshTeamsStatus();
  }, [refreshTeamsStatus]);

  const stopTeamsPolling = useCallback(() => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (!popupRef.current || event.source !== popupRef.current) return;

      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        stopTeamsPolling();
        popupRef.current = null;
        setTIsConnecting(false);
        setTError(null);
        void refreshTeamsStatus();
      } else if (event.data?.type === 'OAUTH_AUTH_ERROR') {
        stopTeamsPolling();
        popupRef.current = null;
        setTIsConnecting(false);
        setTError(
          typeof event.data?.error === 'string'
            ? event.data.error
            : 'Microsoft Teams authentication failed'
        );
      }
    };

    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      stopTeamsPolling();
    };
  }, [refreshTeamsStatus, stopTeamsPolling]);

  const connectTeams = useCallback(async () => {
    setTError(null);
    setTIsConnecting(true);
    try {
      const resp = await fetch('/api/teams/auth/url', { credentials: 'include' });
      const data = (await resp.json()) as { url?: string; error?: string; code?: string };
      if (!resp.ok || !data.url) {
        setTIsConnecting(false);
        setTError(
          data.code === 'MICROSOFT_OAUTH_NOT_CONFIGURED'
            ? 'Configure MICROSOFT_CLIENT_ID and MICROSOFT_CLIENT_SECRET in Settings > Secrets first (or connect an Outlook/Teams .ics link below).'
            : data.error || 'Failed to initiate Microsoft Teams sign-in'
        );
        return;
      }

      const popup = window.open(data.url, 'teams_oauth_popup', 'width=600,height=720');
      if (!popup) {
        setTIsConnecting(false);
        setTError('Popups are blocked. Please allow popups for this site and try again.');
        return;
      }

      popupRef.current = popup;
      stopTeamsPolling();
      pollTimerRef.current = window.setInterval(() => {
        if (!popup.closed) return;
        stopTeamsPolling();
        popupRef.current = null;
        setTIsConnecting(false);
        void refreshTeamsStatus();
      }, 500);
    } catch (err) {
      setTIsConnecting(false);
      setTError(err instanceof Error ? err.message : 'Failed to connect Microsoft Teams');
    }
  }, [refreshTeamsStatus, stopTeamsPolling]);

  const disconnectTeams = useCallback(async () => {
    try {
      await fetch('/api/teams/auth/logout', {
        method: 'POST',
        credentials: 'include',
      });
    } finally {
      setTConnected(false);
      setTAccount(null);
      setTCalendars([]);
      setTeamsEvents([]);
      setTError(null);
    }
  }, []);

  const toggleTeamsCalendar = useCallback(
    (calendarId: string) => {
      tSelectedInitRef.current = true;
      setTSelectedIds(prev => {
        const next = prev.includes(calendarId)
          ? prev.filter(id => id !== calendarId)
          : [...prev, calendarId];
        if (tConnected && tCalendars.length > 0) {
          void syncTeamsEvents(tCalendars, next).catch(err => {
            setTError(err instanceof Error ? err.message : 'Failed to sync Teams events');
          });
        }
        return next;
      });
    },
    [syncTeamsEvents, tCalendars, tConnected]
  );

  // ── ICS Feeds sync ──
  const syncIcsFeeds = useCallback(async (feeds: IcsFeedConfig[]) => {
    const enabledFeeds = feeds.filter(f => f.enabled);
    if (enabledFeeds.length === 0) {
      setIcsEvents([]);
      return;
    }

    const { startDate, endDate } = getSyncWindow();
    const collected: ExternalCalendarEvent[] = [];
    const errorsById = new Map<string, string | undefined>();

    await Promise.all(
      enabledFeeds.map(async feed => {
        try {
          const resp = await fetch('/api/calendars/ics-fetch', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url: feed.url }),
          });
          const data = (await resp.json()) as { icsText?: string; error?: string };
          if (!resp.ok || !data.icsText) {
            errorsById.set(feed.id, data.error || `HTTP ${resp.status}`);
            return;
          }
          const parsed = parseIcsEvents(data.icsText, {
            feedId: feed.id,
            calendarName: feed.name,
            source: feed.source,
            rangeStart: startDate,
            rangeEnd: endDate,
          });
          collected.push(...parsed);
          errorsById.set(feed.id, undefined);
        } catch (err) {
          errorsById.set(feed.id, err instanceof Error ? err.message : 'Feed sync failed');
        }
      })
    );

    setIcsEvents(collected);
    setIcsFeeds(prev =>
      prev.map(f =>
        errorsById.has(f.id) ? { ...f, lastError: errorsById.get(f.id) } : f
      )
    );
    setLastSyncedAt(new Date().toISOString());
  }, []);

  useEffect(() => {
    if (icsFeeds.some(f => f.enabled)) {
      void syncIcsFeeds(icsFeeds);
    } else {
      setIcsEvents([]);
    }
    // Sync only when feed list length or enabled/url flags change (avoid re-looping on lastError update)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [icsFeeds.map(f => `${f.id}:${f.enabled}:${f.url}`).join('|')]);

  const addIcsFeed = useCallback(
    async ({ name, url, source }: { name: string; url: string; source: ExternalCalendarSource }) => {
      const resp = await fetch('/api/calendars/ics-fetch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url }),
      });
      const data = (await resp.json()) as { icsText?: string; finalUrl?: string; error?: string };
      if (!resp.ok || !data.icsText) {
        throw new Error(data.error || 'Could not load iCalendar feed from this URL');
      }
      const nextFeed: IcsFeedConfig = {
        id: `ics-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: name.trim(),
        url: data.finalUrl || url.trim(),
        source,
        enabled: true,
      };
      setIcsFeeds(prev => [...prev, nextFeed]);
    },
    []
  );

  const toggleIcsFeed = useCallback((id: string) => {
    setIcsFeeds(prev => prev.map(f => (f.id === id ? { ...f, enabled: !f.enabled } : f)));
  }, []);

  const removeIcsFeed = useCallback((id: string) => {
    setIcsFeeds(prev => prev.filter(f => f.id !== id));
  }, []);

  const refreshAll = useCallback(async () => {
    const tasks: Promise<unknown>[] = [];
    const gToken = getGoogleCalendarToken();
    if (gToken && !gNeedsAuth) {
      tasks.push(loadGoogleCalendarsAndEvents(gToken));
    }
    if (tConnected) {
      tasks.push(loadTeamsCalendarsAndEvents());
    }
    if (icsFeeds.some(f => f.enabled)) {
      tasks.push(syncIcsFeeds(icsFeeds));
    }
    await Promise.allSettled(tasks);
  }, [
    gNeedsAuth,
    icsFeeds,
    loadGoogleCalendarsAndEvents,
    loadTeamsCalendarsAndEvents,
    syncIcsFeeds,
    tConnected,
  ]);

  const externalEvents = useMemo(() => {
    const combined = [...googleEvents, ...teamsEvents, ...icsEvents];
    return combined.sort((a, b) => {
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      if (a.isAllDay !== b.isAllDay) return a.isAllDay ? -1 : 1;
      return (a.time || '').localeCompare(b.time || '');
    });
  }, [googleEvents, teamsEvents, icsEvents]);

  const connectedSourceCount = useMemo(() => {
    let count = 0;
    if (!gNeedsAuth) count += 1;
    if (tConnected) count += 1;
    count += icsFeeds.filter(f => f.enabled).length;
    return count;
  }, [gNeedsAuth, tConnected, icsFeeds]);

  const value: ExternalCalendarContextValue = {
    google: {
      isCheckingAuth: gIsCheckingAuth,
      needsAuth: gNeedsAuth,
      isSigningIn: gIsSigningIn,
      loading: gLoading,
      error: gError,
      userEmail: gUserEmail,
      userName: gUserName,
      calendars: gCalendars,
      selectedCalendarIds: gSelectedIds,
    },
    teams: {
      isCheckingStatus: tIsCheckingStatus,
      configured: tConfigured,
      connected: tConnected,
      isConnecting: tIsConnecting,
      loading: tLoading,
      error: tError,
      redirectUri: tRedirectUri,
      account: tAccount,
      calendars: tCalendars,
      selectedCalendarIds: tSelectedIds,
    },
    icsFeeds,
    externalEvents,
    syncing: gLoading || tLoading,
    lastSyncedAt,
    connectedSourceCount,
    connectGoogle,
    disconnectGoogle,
    toggleGoogleCalendar,
    connectTeams,
    disconnectTeams,
    toggleTeamsCalendar,
    addIcsFeed,
    toggleIcsFeed,
    removeIcsFeed,
    refreshAll,
  };

  return (
    <ExternalCalendarContext.Provider value={value}>
      {children}
    </ExternalCalendarContext.Provider>
  );
}

export function useExternalCalendars() {
  const ctx = useContext(ExternalCalendarContext);
  if (!ctx) {
    throw new Error('useExternalCalendars must be used inside ExternalCalendarProvider');
  }
  return ctx;
}
