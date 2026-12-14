import { getApps, initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  type User,
} from 'firebase/auth';
import firebaseAppletConfig from '../../../firebase-applet-config.json';
import {
  extractMeetingUrlFromText,
  formatLocalDateYmd,
  formatLocalTimeHm,
  sanitizeExternalHttpUrl,
  type ExternalCalendarEvent,
  type ExternalCalendarMeta,
} from './icsParser';

export const SCOPES = ['https://www.googleapis.com/auth/calendar.readonly'];

const WORKSPACE_APP_NAME = 'nexos-workspace-oauth';

const workspaceApp =
  getApps().find(app => app.name === WORKSPACE_APP_NAME) ??
  initializeApp(firebaseAppletConfig, WORKSPACE_APP_NAME);

const workspaceAuth = getAuth(workspaceApp);

const provider = new GoogleAuthProvider();
SCOPES.forEach(scope => provider.addScope(scope));
provider.setCustomParameters({ prompt: 'select_account' });

// Strict in-memory token cache (never persisted to localStorage or sessionStorage)
let isSigningIn = false;
let cachedAccessToken: string | null = null;

export class GoogleCalendarAuthError extends Error {
  status: number;
  constructor(message: string, status = 401) {
    super(message);
    this.name = 'GoogleCalendarAuthError';
    this.status = status;
  }
}

export function initGoogleCalendarAuth(
  onAuthSuccess?: (user: User, accessToken: string) => void,
  onAuthFailure?: () => void
) {
  return onAuthStateChanged(workspaceAuth, (user: User | null) => {
    if (user && cachedAccessToken) {
      onAuthSuccess?.(user, cachedAccessToken);
    } else if (!user || !isSigningIn) {
      cachedAccessToken = null;
      onAuthFailure?.();
    }
  });
}

export async function signInGoogleCalendar(): Promise<{
  user: User;
  accessToken: string;
}> {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(workspaceAuth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Failed to retrieve Google Calendar access token');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
}

export async function disconnectGoogleCalendar(): Promise<void> {
  cachedAccessToken = null;
  try {
    await workspaceAuth.signOut();
  } catch {
    // Ignore sign-out errors if session already cleared
  }
}

export function getGoogleCalendarToken(): string | null {
  return cachedAccessToken;
}

export function clearGoogleCalendarToken(): void {
  cachedAccessToken = null;
}

export async function fetchGoogleCalendarList(
  accessToken: string
): Promise<ExternalCalendarMeta[]> {
  const resp = await fetch(
    'https://www.googleapis.com/calendar/v3/users/me/calendarList?maxResults=100',
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (resp.status === 401 || resp.status === 403) {
    if (resp.status === 401) cachedAccessToken = null;
    throw new GoogleCalendarAuthError(
      resp.status === 401
        ? 'Google Calendar authorization expired. Please sign in again.'
        : 'Google Calendar permission denied.',
      resp.status
    );
  }
  if (!resp.ok) {
    throw new Error(`Google Calendar list failed (HTTP ${resp.status})`);
  }

  const data = (await resp.json()) as {
    items?: Array<{
      id: string;
      summary?: string;
      primary?: boolean;
      backgroundColor?: string;
      hidden?: boolean;
    }>;
  };

  return (data.items || [])
    .filter(item => !item.hidden)
    .map(item => ({
      id: item.id,
      source: 'google' as const,
      name: item.summary || item.id,
      color: item.backgroundColor,
      primary: Boolean(item.primary),
    }));
}

export async function fetchGoogleCalendarEvents(
  accessToken: string,
  calendar: ExternalCalendarMeta,
  timeMinIso: string,
  timeMaxIso: string
): Promise<ExternalCalendarEvent[]> {
  const qs = new URLSearchParams({
    timeMin: timeMinIso,
    timeMax: timeMaxIso,
    singleEvents: 'true',
    orderBy: 'startTime',
    maxResults: '250',
  });
  const resp = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendar.id)}/events?${qs.toString()}`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (resp.status === 401) {
    cachedAccessToken = null;
    throw new GoogleCalendarAuthError('Google Calendar session expired. Please sign in again.', 401);
  }
  if (!resp.ok) {
    return [];
  }

  const data = (await resp.json()) as {
    items?: Array<{
      id: string;
      status?: string;
      summary?: string;
      description?: string;
      location?: string;
      htmlLink?: string;
      hangoutLink?: string;
      conferenceData?: {
        entryPoints?: Array<{ entryPointType?: string; uri?: string }>;
      };
      organizer?: { displayName?: string; email?: string };
      start?: { date?: string; dateTime?: string };
      end?: { date?: string; dateTime?: string };
    }>;
  };

  const results: ExternalCalendarEvent[] = [];
  for (const item of data.items || []) {
    if (item.status === 'cancelled') continue;
    const isAllDay = Boolean(item.start?.date && !item.start?.dateTime);
    let dateStr = '';
    let timeStr = '';
    let endTimeStr = '';

    if (isAllDay && item.start?.date) {
      dateStr = item.start.date.slice(0, 10);
    } else if (item.start?.dateTime) {
      const startDt = new Date(item.start.dateTime);
      if (Number.isNaN(startDt.getTime())) continue;
      dateStr = formatLocalDateYmd(startDt);
      timeStr = formatLocalTimeHm(startDt);
      if (item.end?.dateTime) {
        const endDt = new Date(item.end.dateTime);
        if (!Number.isNaN(endDt.getTime())) {
          endTimeStr = formatLocalTimeHm(endDt);
        }
      }
    } else {
      continue;
    }

    const confVideo = item.conferenceData?.entryPoints?.find(
      ep => ep.entryPointType === 'video' && ep.uri
    )?.uri;
    const meetingUrl =
      sanitizeExternalHttpUrl(item.hangoutLink) ||
      sanitizeExternalHttpUrl(confVideo) ||
      extractMeetingUrlFromText(item.location, item.description);

    results.push({
      id: `google:${calendar.id}:${item.id}`,
      source: 'google',
      calendarId: calendar.id,
      calendarName: calendar.name,
      color: calendar.color,
      title: (item.summary || '(No title)').trim(),
      date: dateStr,
      time: timeStr,
      endTime: endTimeStr,
      isAllDay,
      description: item.description?.trim(),
      location: item.location?.trim(),
      meetingUrl,
      htmlLink: sanitizeExternalHttpUrl(item.htmlLink),
      isTeamsMeeting: Boolean(meetingUrl && /teams\.microsoft\.com|teams\.live\.com/i.test(meetingUrl)),
      organizer: item.organizer?.displayName || item.organizer?.email,
    });
  }

  return results;
}
