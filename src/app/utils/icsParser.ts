export type ExternalCalendarSource = 'google' | 'teams' | 'ics';

export interface ExternalCalendarMeta {
  id: string;
  source: ExternalCalendarSource;
  name: string;
  color?: string;
  primary?: boolean;
}

export interface ExternalCalendarEvent {
  id: string;
  source: ExternalCalendarSource;
  calendarId: string;
  calendarName: string;
  color?: string;
  title: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM or '' for all-day
  endTime?: string; // HH:MM
  isAllDay: boolean;
  description?: string;
  location?: string;
  meetingUrl?: string;
  htmlLink?: string;
  isTeamsMeeting?: boolean;
  organizer?: string;
}

export function sanitizeExternalHttpUrl(raw?: string | null): string | undefined {
  if (!raw || typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return undefined;
  } catch {
    return undefined;
  }
}

export function formatLocalDateYmd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatLocalTimeHm(d: Date): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function extractMeetingUrlFromText(...candidates: Array<string | undefined | null>): string | undefined {
  for (const raw of candidates) {
    if (!raw) continue;
    const match = raw.match(
      /https:\/\/(?:teams\.microsoft\.com\/l\/meetup-join\/[^\s<>"']+|teams\.live\.com\/meet\/[^\s<>"']+|meet\.google\.com\/[a-z0-9-]+[^\s<>"']*|zoom\.us\/j\/[^\s<>"']+)/i
    );
    if (match?.[0]) {
      const safe = sanitizeExternalHttpUrl(match[0]);
      if (safe) return safe;
    }
  }
  return undefined;
}

function unescapeIcsText(val: string): string {
  return val
    .replace(/\\n/gi, '\n')
    .replace(/\\,/g, ',')
    .replace(/\\;/g, ';')
    .replace(/\\\\/g, '\\')
    .trim();
}

function parseIcsDateValue(raw: string): { date: Date; isAllDay: boolean; ymd?: string } | null {
  const val = raw.trim();
  // Pure date YYYYMMDD
  const dateOnly = val.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (dateOnly) {
    const y = Number(dateOnly[1]);
    const m = Number(dateOnly[2]);
    const d = Number(dateOnly[3]);
    return {
      date: new Date(y, m - 1, d, 0, 0, 0),
      isAllDay: true,
      ymd: `${dateOnly[1]}-${dateOnly[2]}-${dateOnly[3]}`,
    };
  }

  // DateTime YYYYMMDDTHHMMSS(Z)?
  const dtMatch = val.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})?(Z)?$/i);
  if (!dtMatch) return null;

  const y = Number(dtMatch[1]);
  const m = Number(dtMatch[2]);
  const d = Number(dtMatch[3]);
  const hh = Number(dtMatch[4]);
  const mm = Number(dtMatch[5]);
  const ss = Number(dtMatch[6] || '0');
  const isUtc = Boolean(dtMatch[7]);

  const parsed = isUtc
    ? new Date(Date.UTC(y, m - 1, d, hh, mm, ss))
    : new Date(y, m - 1, d, hh, mm, ss);

  if (Number.isNaN(parsed.getTime())) return null;
  return { date: parsed, isAllDay: false };
}

const ICS_DAY_TO_JS: Record<string, number> = {
  SU: 0,
  MO: 1,
  TU: 2,
  WE: 3,
  TH: 4,
  FR: 5,
  SA: 6,
};

function expandRecurringStarts(
  baseStart: Date,
  rruleRaw: string | undefined,
  rangeStart: Date,
  rangeEnd: Date
): Date[] {
  if (!rruleRaw) return [baseStart];

  const parts: Record<string, string> = {};
  for (const segment of rruleRaw.split(';')) {
    const [k, v] = segment.split('=');
    if (k && v) parts[k.trim().toUpperCase()] = v.trim().toUpperCase();
  }

  const freq = parts['FREQ'];
  if (freq !== 'DAILY' && freq !== 'WEEKLY') {
    return [baseStart];
  }

  const interval = Math.max(1, Math.min(52, Number(parts['INTERVAL'] || '1') || 1));
  const maxCount = Math.min(180, Math.max(1, Number(parts['COUNT'] || '180') || 180));
  let untilDate: Date | null = null;
  if (parts['UNTIL']) {
    const u = parseIcsDateValue(parts['UNTIL']);
    if (u) untilDate = u.date;
  }

  const results: Date[] = [];
  const capEnd = untilDate && untilDate.getTime() < rangeEnd.getTime() ? untilDate : rangeEnd;

  if (freq === 'DAILY') {
    let cursor = new Date(baseStart.getTime());
    let count = 0;
    while (cursor.getTime() <= capEnd.getTime() && count < maxCount) {
      if (cursor.getTime() >= rangeStart.getTime()) {
        results.push(new Date(cursor.getTime()));
      }
      count += 1;
      cursor.setDate(cursor.getDate() + interval);
    }
    return results.length > 0 ? results : [baseStart];
  }

  // WEEKLY
  const byDays = (parts['BYDAY'] || '')
    .split(',')
    .map(s => ICS_DAY_TO_JS[s.trim()])
    .filter((n): n is number => typeof n === 'number');
  const allowedDays = byDays.length > 0 ? byDays : [baseStart.getDay()];

  const baseDayMidnight = new Date(baseStart.getFullYear(), baseStart.getMonth(), baseStart.getDate());
  const capDayMidnight = new Date(capEnd.getFullYear(), capEnd.getMonth(), capEnd.getDate());
  const rangeStartMidnight = new Date(rangeStart.getFullYear(), rangeStart.getMonth(), rangeStart.getDate());

  const dayCursor = new Date(baseDayMidnight.getTime());
  let count = 0;
  let safetyLoops = 0;
  while (dayCursor.getTime() <= capDayMidnight.getTime() && count < maxCount && safetyLoops < 1500) {
    safetyLoops += 1;
    const diffDays = Math.round((dayCursor.getTime() - baseDayMidnight.getTime()) / (24 * 60 * 60 * 1000));
    const weekIndex = Math.floor(diffDays / 7);
    if (weekIndex % interval === 0 && allowedDays.includes(dayCursor.getDay())) {
      const occ = new Date(
        dayCursor.getFullYear(),
        dayCursor.getMonth(),
        dayCursor.getDate(),
        baseStart.getHours(),
        baseStart.getMinutes(),
        baseStart.getSeconds()
      );
      if (occ.getTime() >= baseStart.getTime() && (!untilDate || occ.getTime() <= untilDate.getTime())) {
        count += 1;
        if (dayCursor.getTime() >= rangeStartMidnight.getTime()) {
          results.push(occ);
        }
      }
    }
    dayCursor.setDate(dayCursor.getDate() + 1);
  }

  return results;
}

export function parseIcsEvents(
  icsText: string,
  options: {
    feedId: string;
    calendarName: string;
    source?: ExternalCalendarSource;
    rangeStart?: Date;
    rangeEnd?: Date;
  }
): ExternalCalendarEvent[] {
  if (!icsText || !icsText.includes('BEGIN:VEVENT')) return [];

  // Unfold RFC 5545 folded lines
  const unfolded = icsText.replace(/\r?\n[ \t]/g, '');
  const lines = unfolded.split(/\r?\n/);

  const now = new Date();
  const rangeStart = options.rangeStart ?? new Date(now.getFullYear(), now.getMonth(), now.getDate() - 14);
  const rangeEnd = options.rangeEnd ?? new Date(now.getFullYear(), now.getMonth(), now.getDate() + 45, 23, 59, 59);

  const events: ExternalCalendarEvent[] = [];
  let inEvent = false;
  let current: Record<string, string> = {};

  const flushEvent = () => {
    const startRaw = current['DTSTART'];
    if (!startRaw) return;
    const parsedStart = parseIcsDateValue(startRaw);
    if (!parsedStart) return;

    const parsedEnd = current['DTEND'] ? parseIcsDateValue(current['DTEND']) : null;
    const durationMs = parsedEnd
      ? Math.max(0, parsedEnd.date.getTime() - parsedStart.date.getTime())
      : parsedStart.isAllDay
        ? 0
        : 60 * 60 * 1000;

    const uid = (current['UID'] || `${options.feedId}-${events.length}`).trim();
    const title = unescapeIcsText(current['SUMMARY'] || '(No title)');
    const description = current['DESCRIPTION'] ? unescapeIcsText(current['DESCRIPTION']) : undefined;
    const location = current['LOCATION'] ? unescapeIcsText(current['LOCATION']) : undefined;
    const meetingUrl =
      sanitizeExternalHttpUrl(current['X-MICROSOFT-SKYPETEAMSMEETINGURL']) ||
      extractMeetingUrlFromText(current['URL'], location, description);
    const htmlLink = sanitizeExternalHttpUrl(current['URL']);
    const isTeamsMeeting = Boolean(
      meetingUrl && /teams\.microsoft\.com|teams\.live\.com/i.test(meetingUrl)
    );

    const starts = current['RECURRENCE-ID']
      ? [parsedStart.date]
      : expandRecurringStarts(parsedStart.date, current['RRULE'], rangeStart, rangeEnd);

    starts.forEach((occStart, idx) => {
      if (occStart.getTime() < rangeStart.getTime() || occStart.getTime() > rangeEnd.getTime()) {
        return;
      }
      const occEnd = new Date(occStart.getTime() + durationMs);
      const ymd =
        parsedStart.isAllDay && starts.length === 1 && parsedStart.ymd
          ? parsedStart.ymd
          : formatLocalDateYmd(occStart);

      events.push({
        id: `${options.feedId}:${uid}:${ymd}:${idx}`,
        source: options.source || 'ics',
        calendarId: options.feedId,
        calendarName: options.calendarName,
        title,
        date: ymd,
        time: parsedStart.isAllDay ? '' : formatLocalTimeHm(occStart),
        endTime: parsedStart.isAllDay ? '' : formatLocalTimeHm(occEnd),
        isAllDay: parsedStart.isAllDay,
        description,
        location,
        meetingUrl,
        htmlLink,
        isTeamsMeeting,
      });
    });
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (trimmed === 'BEGIN:VEVENT') {
      inEvent = true;
      current = {};
      continue;
    }
    if (trimmed === 'END:VEVENT') {
      if (inEvent) flushEvent();
      inEvent = false;
      current = {};
      continue;
    }
    if (!inEvent) continue;

    const colonIdx = trimmed.indexOf(':');
    if (colonIdx <= 0) continue;
    const keyPart = trimmed.slice(0, colonIdx);
    const valuePart = trimmed.slice(colonIdx + 1);
    const propName = keyPart.split(';')[0].trim().toUpperCase();
    if (!(propName in current)) {
      current[propName] = valuePart;
    }
  }

  return events;
}
