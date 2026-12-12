import { useEffect, useState } from 'react';
import { Calendar, CheckCircle2, MapPin, Minus, Plus, Ticket, X } from 'lucide-react';
import { bookEventTickets } from '../api/client';
import { formatCurrency, formatEventDateTime } from '../utils/formatters';

export default function BookingModal({ event, onClose, onBooked }) {
  const [tickets, setTickets] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [confirmation, setConfirmation] = useState(null);

  useEffect(() => {
    setTickets(1);
    setError('');
    setConfirmation(null);
  }, [event]);

  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === 'Escape') {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  if (!event) {
    return null;
  }

  const maxSeats = event.seatsAvailable;
  const totalPrice = Number(event.ticketPrice) * tickets;

  function updateTicketCount(nextCount) {
    const clamped = Math.max(1, Math.min(maxSeats, nextCount));
    setTickets(clamped);
  }

  async function handleConfirmBooking(e) {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const booking = await bookEventTickets(event.id, tickets);
      setConfirmation(booking);
      onBooked(event.id, tickets, booking);
    } catch (err) {
      setError(err.message || 'Unable to complete booking');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-start justify-between border-b border-slate-100 px-6 py-4">
          <div>
            <span className="font-mono text-xs font-semibold text-indigo-600">
              {event.eventCode}
            </span>
            <h2 id="booking-modal-title" className="text-lg font-bold text-slate-900">
              {event.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-6 py-5">
          {confirmation ? (
            <div className="space-y-4 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                <CheckCircle2 className="h-7 w-7" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900">Booking Confirmed!</h3>
                <p className="mt-1 text-sm text-slate-600">
                  Reserved{' '}
                  <strong>
                    {confirmation.tickets} {confirmation.tickets === 1 ? 'ticket' : 'tickets'}
                  </strong>{' '}
                  for {event.name}.
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 p-4 text-left text-sm">
                <div className="flex justify-between py-1">
                  <span className="text-slate-500">Booking ID</span>
                  <span className="font-mono font-semibold text-slate-900">
                    #{confirmation.id}
                  </span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-slate-500">Status</span>
                  <span className="font-semibold capitalize text-emerald-700">
                    {confirmation.status}
                  </span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-2 mt-2">
                  <span className="font-medium text-slate-700">Total Paid</span>
                  <span className="font-bold text-slate-900">
                    {formatCurrency(confirmation.totalPrice)}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
              >
                Done
              </button>
            </div>
          ) : (
            <form onSubmit={handleConfirmBooking} className="space-y-5">
              <div className="space-y-2 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
                <div className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-slate-400" />
                  <span>{event.venue}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-slate-400" />
                  <span>{formatEventDateTime(event.dateTime)}</span>
                </div>
                <div className="flex items-center justify-between pt-1 text-xs font-medium text-slate-500">
                  <span>{formatCurrency(event.ticketPrice)} per ticket</span>
                  <span>{maxSeats} seats remaining</span>
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
                >
                  {error}
                </div>
              )}

              <div>
                <label
                  htmlFor="booking-ticket-count"
                  className="mb-2 block text-sm font-medium text-slate-700"
                >
                  Number of Tickets
                </label>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => updateTicketCount(tickets - 1)}
                    disabled={tickets <= 1 || loading}
                    aria-label="Decrease tickets"
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-300 text-slate-700 transition hover:bg-slate-50 disabled:opacity-40"
                  >
                    <Minus className="h-4 w-4" />
                  </button>

                  <input
                    id="booking-ticket-count"
                    type="number"
                    min={1}
                    max={maxSeats}
                    value={tickets}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10);
                      if (!Number.isNaN(val)) {
                        updateTicketCount(val);
                      }
                    }}
                    className="h-10 w-24 rounded-xl border border-slate-300 text-center text-base font-semibold text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />

                  <button
                    type="button"
                    onClick={() => updateTicketCount(tickets + 1)}
                    disabled={tickets >= maxSeats || loading}
                    aria-label="Increase tickets"
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-300 text-slate-700 transition hover:bg-slate-50 disabled:opacity-40"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-indigo-100 bg-indigo-50/60 px-4 py-3">
                <span className="text-sm font-medium text-indigo-900">Total Amount</span>
                <span className="text-xl font-bold text-indigo-700">
                  {formatCurrency(totalPrice)}
                </span>
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={loading}
                  className="flex-1 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading || maxSeats === 0}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60"
                >
                  <Ticket className="h-4 w-4" />
                  <span>{loading ? 'Booking...' : 'Confirm Booking'}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
