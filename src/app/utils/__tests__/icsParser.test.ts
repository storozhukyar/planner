import { describe, expect, it } from 'vitest';
import {
  extractMeetingUrlFromText,
  parseIcsEvents,
  sanitizeExternalHttpUrl,
} from '../icsParser';

describe('icsParser', () => {
  it('sanitizes URLs and blocks unsafe schemes', () => {
    expect(sanitizeExternalHttpUrl('https://teams.microsoft.com/l/meetup-join/abc')).toBe(
      'https://teams.microsoft.com/l/meetup-join/abc'
    );
    expect(sanitizeExternalHttpUrl('javascript:alert(1)')).toBeUndefined();
    expect(sanitizeExternalHttpUrl('data:text/html,hi')).toBeUndefined();
  });

  it('extracts Microsoft Teams and Google Meet URLs from description/location', () => {
    expect(
      extractMeetingUrlFromText('Room 4', 'Join here: https://teams.microsoft.com/l/meetup-join/19%3ameeting')
    ).toBe('https://teams.microsoft.com/l/meetup-join/19%3ameeting');

    expect(
      extractMeetingUrlFromText('https://meet.google.com/abc-defg-hij')
    ).toBe('https://meet.google.com/abc-defg-hij');
  });

  it('parses folded lines, timed events, all-day events, and meeting links', () => {
    const sampleIcs = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'BEGIN:VEVENT',
      'UID:evt-1',
      'DTSTART:20261214T093000',
      'DTEND:20261214T103000',
      'SUMMARY:Sprint Planning\\, Team A',
      'DESCRIPTION:Agenda item 1\\nJoin:',
      '  https://teams.microsoft.com/l/meetup-join/sprint-123',
      'LOCATION:Microsoft Teams',
      'END:VEVENT',
      'BEGIN:VEVENT',
      'UID:evt-2',
      'DTSTART;VALUE=DATE:20261215',
      'DTEND;VALUE=DATE:20261216',
      'SUMMARY:Company Day',
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');

    const events = parseIcsEvents(sampleIcs, {
      feedId: 'feed-1',
      calendarName: 'Work Teams',
      source: 'teams',
      rangeStart: new Date(2026, 11, 1),
      rangeEnd: new Date(2026, 11, 31, 23, 59, 59),
    });

    expect(events).toHaveLength(2);
    expect(events[0]).toMatchObject({
      title: 'Sprint Planning, Team A',
      date: '2026-12-14',
      time: '09:30',
      endTime: '10:30',
      isAllDay: false,
      isTeamsMeeting: true,
      meetingUrl: 'https://teams.microsoft.com/l/meetup-join/sprint-123',
    });
    expect(events[1]).toMatchObject({
      title: 'Company Day',
      date: '2026-12-15',
      time: '',
      isAllDay: true,
    });
  });

  it('expands weekly RRULE within requested range', () => {
    const recurringIcs = [
      'BEGIN:VCALENDAR',
      'BEGIN:VEVENT',
      'UID:weekly-sync',
      'DTSTART:20261207T110000',
      'DTEND:20261207T113000',
      'RRULE:FREQ=WEEKLY;INTERVAL=1;COUNT=3',
      'SUMMARY:Weekly Sync',
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\n');

    const events = parseIcsEvents(recurringIcs, {
      feedId: 'feed-2',
      calendarName: 'Syncs',
      rangeStart: new Date(2026, 11, 1),
      rangeEnd: new Date(2026, 11, 31, 23, 59, 59),
    });

    expect(events.map(e => e.date)).toEqual(['2026-12-07', '2026-12-14', '2026-12-21']);
  });
});
