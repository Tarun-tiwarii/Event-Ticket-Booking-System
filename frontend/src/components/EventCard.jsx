import { Calendar, MapPin, Tag, Ticket, Users } from 'lucide-react';
import { formatCurrency, formatEventDateTime, isEventPast } from '../utils/formatters';

const CATEGORY_STYLES = {
  music: 'bg-violet-100 text-violet-800 border-violet-200',
  conference: 'bg-sky-100 text-sky-800 border-sky-200',
  sports: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  theater: 'bg-rose-100 text-rose-800 border-rose-200',
  tech: 'bg-indigo-100 text-indigo-800 border-indigo-200',
  comedy: 'bg-amber-100 text-amber-800 border-amber-200',
};

function getCategoryStyle(category = '') {
  return (
    CATEGORY_STYLES[category.trim().toLowerCase()] ||
    'bg-slate-100 text-slate-700 border-slate-200'
  );
}

export default function EventCard({ event, onBook }) {
  const soldOut = event.seatsAvailable === 0;
  const pastEvent = isEventPast(event.dateTime);
  const disabled = soldOut || pastEvent;

  let buttonLabel = 'Book Tickets';
  if (soldOut) {
    buttonLabel = 'Sold Out';
  } else if (pastEvent) {
    buttonLabel = 'Event Passed';
  }

  return (
    <article className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md">
      <div>
        <div className="mb-3 flex items-center justify-between gap-2">
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${getCategoryStyle(
              event.category
            )}`}
          >
            <Tag className="h-3 w-3" />
            {event.category}
          </span>

          <span className="rounded-lg bg-slate-100 px-2 py-0.5 font-mono text-xs font-medium text-slate-600">
            {event.eventCode}
          </span>
        </div>

        <h3 className="text-lg font-bold tracking-tight text-slate-900 group-hover:text-indigo-700">
          {event.name}
        </h3>

        <dl className="mt-4 space-y-2.5 text-sm text-slate-600">
          <div className="flex items-start gap-2">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
            <dd>{event.venue}</dd>
          </div>
          <div className="flex items-start gap-2">
            <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
            <dd>{formatEventDateTime(event.dateTime)}</dd>
          </div>
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 shrink-0 text-slate-400" />
            <dd>
              {soldOut ? (
                <span className="font-semibold text-rose-600">0 seats left (Sold Out)</span>
              ) : (
                <span>
                  <strong className="font-semibold text-slate-800">{event.seatsAvailable}</strong>{' '}
                  {event.seatsAvailable === 1 ? 'seat' : 'seats'} available
                </span>
              )}
            </dd>
          </div>
        </dl>
      </div>

      <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
        <div>
          <span className="block text-[11px] font-medium uppercase tracking-wider text-slate-400">
            Ticket Price
          </span>
          <span className="text-xl font-bold text-slate-900">
            {formatCurrency(event.ticketPrice)}
          </span>
        </div>

        <button
          type="button"
          disabled={disabled}
          onClick={() => onBook(event)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 disabled:shadow-none"
        >
          <Ticket className="h-4 w-4" />
          <span>{buttonLabel}</span>
        </button>
      </div>
    </article>
  );
}
