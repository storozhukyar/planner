import { Calendar, Clock, ExternalLink, MapPin, User, Video } from 'lucide-react';
import { Modal } from './Modal';
import { useLanguage } from '../i18n/LanguageContext';
import { sanitizeExternalHttpUrl, type ExternalCalendarEvent } from '../utils/icsParser';

export function ExternalEventModal({
  event,
  onClose,
}: {
  event: ExternalCalendarEvent | null;
  onClose: () => void;
}) {
  const { language } = useLanguage();
  const isUk = language === 'uk';

  if (!event) {
    return (
      <Modal isOpen={false} onClose={onClose} title="">
        {null}
      </Modal>
    );
  }

  const safeMeetingUrl = sanitizeExternalHttpUrl(event.meetingUrl);
  const safeHtmlLink = sanitizeExternalHttpUrl(event.htmlLink);
  const sourceLabel =
    event.source === 'teams'
      ? 'Microsoft Teams'
      : event.source === 'google'
        ? 'Google Calendar'
        : 'iCal Feed';

  return (
    <Modal isOpen={Boolean(event)} onClose={onClose} title={event.title}>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-primary/25 bg-accent px-2.5 py-1 font-medium text-primary-ink">
            {event.source === 'teams' || event.isTeamsMeeting ? (
              <Video className="h-3.5 w-3.5" />
            ) : (
              <Calendar className="h-3.5 w-3.5" />
            )}
            <span>{sourceLabel}</span>
          </span>
          <span className="rounded-lg border border-border bg-muted/40 px-2.5 py-1 text-muted-foreground">
            {event.calendarName}
          </span>
        </div>

        <div className="rounded-xl border border-border bg-muted/30 p-3.5 space-y-2 text-xs">
          <div className="flex items-center gap-2 text-foreground">
            <Clock className="h-3.5 w-3.5 text-primary-ink shrink-0" />
            <span className="font-mono tabular-nums">
              {event.date}
              {event.isAllDay
                ? ` · ${isUk ? 'Увесь день' : 'All day'}`
                : event.time
                  ? ` · ${event.time}${event.endTime ? `–${event.endTime}` : ''}`
                  : ''}
            </span>
          </div>

          {event.location && (
            <div className="flex items-start gap-2 text-muted-foreground">
              <MapPin className="h-3.5 w-3.5 text-primary-ink shrink-0 mt-0.5" />
              <span className="break-words">{event.location}</span>
            </div>
          )}

          {event.organizer && (
            <div className="flex items-center gap-2 text-muted-foreground">
              <User className="h-3.5 w-3.5 text-primary-ink shrink-0" />
              <span className="truncate">
                {isUk ? 'Організатор' : 'Organizer'}: {event.organizer}
              </span>
            </div>
          )}
        </div>

        {event.description && (
          <div className="rounded-xl border border-border bg-card p-3.5 text-xs text-muted-foreground whitespace-pre-wrap leading-relaxed max-h-48 overflow-y-auto">
            {event.description}
          </div>
        )}

        <div className="flex flex-wrap gap-2 pt-1">
          {safeMeetingUrl && (
            <a
              href={safeMeetingUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs font-semibold text-primary-foreground hover:bg-primary-hover transition-colors"
            >
              <Video className="h-4 w-4" />
              <span>
                {event.isTeamsMeeting
                  ? isUk
                    ? 'Приєднатися в Teams'
                    : 'Join Teams meeting'
                  : isUk
                    ? 'Приєднатися до зустрічі'
                    : 'Join video meeting'}
              </span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}

          {safeHtmlLink && (
            <a
              href={safeHtmlLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-border px-3.5 py-2.5 text-xs font-medium text-foreground hover:bg-muted/60 transition-colors"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>{isUk ? 'Відкрити в календарі' : 'Open in calendar'}</span>
            </a>
          )}
        </div>
      </div>
    </Modal>
  );
}
