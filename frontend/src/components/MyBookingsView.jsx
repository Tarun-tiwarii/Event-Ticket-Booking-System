import { useCallback, useEffect, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Clock,
  MapPin,
  RefreshCw,
  Ticket,
  XCircle,
} from 'lucide-react';
import { cancelBooking, fetchMyBookings } from '../api/client';
import { formatCurrency, formatEventDateTime, isEventPast } from '../utils/formatters';

export default function MyBookingsView({ onUnauthorized, onBookingsChanged }) {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [cancellingId, setCancellingId] = useState(null);
  const [alert, setAlert] = useState(null);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchMyBookings();
      setBookings(list);
    } catch (err) {
      if (err.status === 401) {
        onUnauthorized();
        return;
      }
      setAlert({ type: 'error', message: err.message || 'Failed to load bookings' });
    } finally {
      setLoading(false);
    }
  }, [onUnauthorized]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  async function handleCancel(bookingId) {
    setAlert(null);
    setCancellingId(bookingId);
    try {
      const updated = await cancelBooking(bookingId);
      setBookings((prev) =>
        prev.map((item) => (item.id === bookingId ? { ...item, status: updated.status } : item))
      );
      setAlert({
        type: 'success',
        message: `Booking #${bookingId} cancelled and tickets returned to availability.`,
      });
      onBookingsChanged?.();
    } catch (err) {
      if (err.status === 401) {
        onUnauthorized();
        return;
      }
      setAlert({ type: 'error', message: err.message || 'Unable to cancel booking' });
    } finally {
      setCancellingId(null);
    }
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            My Bookings
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            View your reserved tickets, total payments, and manage upcoming cancellations.
          </p>
        </div>

        <button
          type="button"
          onClick={loadBookings}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-xs transition hover:bg-slate-50 disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {alert && (
        <div
          role="alert"
          className={`flex items-center justify-between gap-3 rounded-2xl border px-5 py-3.5 text-sm ${
            alert.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-700'
          }`}
        >
          <span>{alert.message}</span>
          <button
            type="button"
            onClick={() => setAlert(null)}
            className="text-xs font-semibold underline opacity-80 hover:opacity-100"
          >
            Dismiss
          </button>
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((item) => (
            <div
              key={item}
              className="h-36 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
            />
          ))}
        </div>
      ) : bookings.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500">
            <Ticket className="h-6 w-6" />
          </div>
          <h2 className="text-lg font-semibold text-slate-900">No bookings yet</h2>
          <p className="mt-1 max-w-md text-sm text-slate-500">
            Head over to the Events tab to browse upcoming events and book your first ticket.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {bookings.map((booking) => {
            const event = booking.event || {};
            const isConfirmed = booking.status === 'confirmed';
            const eventStarted = isEventPast(event.dateTime);
            const canCancel = isConfirmed && !eventStarted;
            const isCancelling = cancellingId === booking.id;

            return (
              <article
                key={booking.id}
                className="flex flex-col justify-between gap-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center"
              >
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${
                        isConfirmed
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                          : 'border-rose-200 bg-rose-50 text-rose-700'
                      }`}
                    >
                      {isConfirmed ? (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      ) : (
                        <XCircle className="h-3.5 w-3.5" />
                      )}
                      {booking.status}
                    </span>

                    <span className="rounded-lg bg-slate-100 px-2 py-0.5 font-mono text-xs font-medium text-slate-600">
                      {event.eventCode || `EVT-${booking.eventId}`}
                    </span>

                    <span className="text-xs text-slate-400">Booking #{booking.id}</span>
                  </div>

                  <h3 className="text-lg font-bold text-slate-900">
                    {event.name || 'Event'}
                  </h3>

                  <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-slate-600">
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="h-4 w-4 text-slate-400" />
                      {event.venue || 'TBD'}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-4 w-4 text-slate-400" />
                      Event: {formatEventDateTime(event.dateTime)}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="h-4 w-4 text-slate-400" />
                      Booked: {formatEventDateTime(booking.bookedAt)}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4 sm:flex-col sm:items-end sm:border-t-0 sm:pt-0">
                  <div className="sm:text-right">
                    <div className="text-xs font-medium text-slate-500">
                      {booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'}
                    </div>
                    <div className="text-xl font-bold text-slate-900">
                      {formatCurrency(booking.totalPrice)}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={!canCancel || isCancelling}
                    onClick={() => handleCancel(booking.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-semibold text-rose-700 transition hover:bg-rose-100 focus:outline-none focus:ring-2 focus:ring-rose-500/30 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-400"
                  >
                    <XCircle className="h-4 w-4" />
                    <span>{isCancelling ? 'Cancelling...' : 'Cancel Booking'}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
