import { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, PlusCircle, RefreshCw, Trash2 } from 'lucide-react';
import {
  addEventSeats,
  createEvent,
  deleteEvent,
  searchEvents,
  updateEvent,
} from '../api/client';
import { formatCurrency, formatEventDateTime } from '../utils/formatters';
import EditEventModal from './EditEventModal';

const EMPTY_CREATE_FORM = {
  eventCode: '',
  name: '',
  venue: '',
  category: '',
  dateTime: '',
  ticketPrice: '',
  seatsAvailable: '',
};

export default function AdminPanelView({ onUnauthorized, onEventsMutated }) {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [createForm, setCreateForm] = useState(EMPTY_CREATE_FORM);
  const [creating, setCreating] = useState(false);
  const [seatInputs, setSeatInputs] = useState({});
  const [addingSeatsId, setAddingSeatsId] = useState(null);
  const [editingEvent, setEditingEvent] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [alert, setAlert] = useState(null);

  const loadAllEvents = useCallback(async () => {
    setLoading(true);
    try {
      const list = await searchEvents({});
      setEvents(list);
    } catch (err) {
      if (err.status === 401) {
        onUnauthorized();
        return;
      }
      setAlert({ type: 'error', message: err.message || 'Failed to load events' });
    } finally {
      setLoading(false);
    }
  }, [onUnauthorized]);

  useEffect(() => {
    loadAllEvents();
  }, [loadAllEvents]);

  function handleCreateFieldChange(field) {
    return (e) => {
      setCreateForm((prev) => ({ ...prev, [field]: e.target.value }));
    };
  }

  async function handleCreateSubmit(e) {
    e.preventDefault();
    setAlert(null);
    setCreating(true);

    try {
      const created = await createEvent({
        eventCode: createForm.eventCode.trim(),
        name: createForm.name.trim(),
        venue: createForm.venue.trim(),
        category: createForm.category.trim(),
        dateTime: new Date(createForm.dateTime).toISOString(),
        ticketPrice: Number(createForm.ticketPrice),
        seatsAvailable: Number(createForm.seatsAvailable),
      });

      setEvents((prev) => [...prev, created]);
      setCreateForm(EMPTY_CREATE_FORM);
      setAlert({
        type: 'success',
        message: `Event "${created.name}" (${created.eventCode}) created successfully.`,
      });
      onEventsMutated?.();
    } catch (err) {
      if (err.status === 401) {
        onUnauthorized();
        return;
      }
      setAlert({ type: 'error', message: err.message || 'Failed to create event' });
    } finally {
      setCreating(false);
    }
  }

  async function handleSaveEdit(eventId, payload) {
    setAlert(null);
    setSavingEdit(true);

    try {
      const updated = await updateEvent(eventId, payload);
      setEvents((prev) => prev.map((evt) => (evt.id === eventId ? updated : evt)));
      setEditingEvent(null);
      setAlert({
        type: 'success',
        message: `Event "${updated.name}" (${updated.eventCode}) updated.`,
      });
      onEventsMutated?.();
    } catch (err) {
      if (err.status === 401) {
        onUnauthorized();
        return;
      }
      setAlert({ type: 'error', message: err.message || 'Failed to update event' });
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleDelete(eventId) {
    setAlert(null);
    setDeletingId(eventId);

    try {
      await deleteEvent(eventId);
      setEvents((prev) => prev.filter((evt) => evt.id !== eventId));
      setConfirmDeleteId(null);
      setAlert({ type: 'success', message: 'Event deleted successfully.' });
      onEventsMutated?.();
    } catch (err) {
      if (err.status === 401) {
        onUnauthorized();
        return;
      }
      setAlert({ type: 'error', message: err.message || 'Failed to delete event' });
    } finally {
      setDeletingId(null);
    }
  }

  async function handleAddSeats(eventId) {
    const rawSeats = seatInputs[eventId];
    const seats = Number(rawSeats);
    setAlert(null);
    setAddingSeatsId(eventId);

    try {
      const updated = await addEventSeats(eventId, seats);
      setEvents((prev) => prev.map((evt) => (evt.id === eventId ? updated : evt)));
      setSeatInputs((prev) => ({ ...prev, [eventId]: '' }));
      setAlert({
        type: 'success',
        message: `Added ${seats} seats to "${updated.name}". Total available: ${updated.seatsAvailable}.`,
      });
      onEventsMutated?.();
    } catch (err) {
      if (err.status === 401) {
        onUnauthorized();
        return;
      }
      setAlert({ type: 'error', message: err.message || 'Failed to add seats' });
    } finally {
      setAddingSeatsId(null);
    }
  }

  return (
    <section className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Admin Panel
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Create new events, adjust seat inventory, update event details, or remove events.
          </p>
        </div>

        <button
          type="button"
          onClick={loadAllEvents}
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

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="mb-4 flex items-center gap-2">
          <PlusCircle className="h-5 w-5 text-indigo-600" />
          <h2 className="text-lg font-bold text-slate-900">Create New Event</h2>
        </div>

        <form onSubmit={handleCreateSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="create-code" className="mb-1 block text-xs font-medium text-slate-600">
              Event Code
            </label>
            <input
              id="create-code"
              type="text"
              required
              value={createForm.eventCode}
              onChange={handleCreateFieldChange('eventCode')}
              placeholder="EVT-2026"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div>
            <label htmlFor="create-name" className="mb-1 block text-xs font-medium text-slate-600">
              Event Name
            </label>
            <input
              id="create-name"
              type="text"
              required
              value={createForm.name}
              onChange={handleCreateFieldChange('name')}
              placeholder="Indie Rock Live"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div>
            <label htmlFor="create-venue" className="mb-1 block text-xs font-medium text-slate-600">
              Venue
            </label>
            <input
              id="create-venue"
              type="text"
              required
              value={createForm.venue}
              onChange={handleCreateFieldChange('venue')}
              placeholder="Grand Arena"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div>
            <label htmlFor="create-category" className="mb-1 block text-xs font-medium text-slate-600">
              Category
            </label>
            <input
              id="create-category"
              type="text"
              required
              value={createForm.category}
              onChange={handleCreateFieldChange('category')}
              placeholder="Music"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div className="sm:col-span-2 lg:col-span-2">
            <label htmlFor="create-datetime" className="mb-1 block text-xs font-medium text-slate-600">
              Date &amp; Time
            </label>
            <input
              id="create-datetime"
              type="datetime-local"
              required
              value={createForm.dateTime}
              onChange={handleCreateFieldChange('dateTime')}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div>
            <label htmlFor="create-price" className="mb-1 block text-xs font-medium text-slate-600">
              Ticket Price ($)
            </label>
            <input
              id="create-price"
              type="number"
              min="0"
              step="0.01"
              required
              value={createForm.ticketPrice}
              onChange={handleCreateFieldChange('ticketPrice')}
              placeholder="49.99"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div>
            <label htmlFor="create-seats" className="mb-1 block text-xs font-medium text-slate-600">
              Initial Seats
            </label>
            <input
              id="create-seats"
              type="number"
              min="0"
              step="1"
              required
              value={createForm.seatsAvailable}
              onChange={handleCreateFieldChange('seatsAvailable')}
              placeholder="150"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div className="sm:col-span-2 lg:col-span-4 flex justify-end pt-1">
            <button
              type="submit"
              disabled={creating}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 disabled:opacity-60"
            >
              <PlusCircle className="h-4 w-4" />
              <span>{creating ? 'Creating Event...' : 'Create Event'}</span>
            </button>
          </div>
        </form>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-5 py-4 sm:px-6">
          <h2 className="text-lg font-bold text-slate-900">Manage Events ({events.length})</h2>
        </div>

        {loading ? (
          <div className="p-6 text-sm text-slate-500">Loading events...</div>
        ) : events.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No events created yet. Use the form above to publish your first event.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Event</th>
                  <th className="px-4 py-3">Venue &amp; Date</th>
                  <th className="px-4 py-3">Price</th>
                  <th className="px-4 py-3">Seats</th>
                  <th className="px-4 py-3">Add Seats</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {events.map((event) => {
                  const isAdding = addingSeatsId === event.id;
                  const isDeleting = deletingId === event.id;
                  const isConfirmingDelete = confirmDeleteId === event.id;

                  return (
                    <tr key={event.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3.5 align-top">
                        <div className="font-semibold text-slate-900">{event.name}</div>
                        <div className="mt-1 flex items-center gap-2">
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-600">
                            {event.eventCode}
                          </span>
                          <span className="text-xs font-medium text-indigo-700">
                            {event.category}
                          </span>
                        </div>
                      </td>

                      <td className="px-4 py-3.5 align-top text-slate-600">
                        <div>{event.venue}</div>
                        <div className="mt-0.5 text-xs text-slate-500">
                          {formatEventDateTime(event.dateTime)}
                        </div>
                      </td>

                      <td className="px-4 py-3.5 align-top font-semibold text-slate-900">
                        {formatCurrency(event.ticketPrice)}
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            event.seatsAvailable === 0
                              ? 'bg-rose-100 text-rose-700'
                              : 'bg-emerald-100 text-emerald-700'
                          }`}
                        >
                          {event.seatsAvailable}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min="1"
                            step="1"
                            aria-label={`Seats to add for ${event.name}`}
                            value={seatInputs[event.id] ?? ''}
                            onChange={(e) =>
                              setSeatInputs((prev) => ({ ...prev, [event.id]: e.target.value }))
                            }
                            placeholder="+Seats"
                            className="w-20 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                          />
                          <button
                            type="button"
                            disabled={isAdding || !seatInputs[event.id]}
                            onClick={() => handleAddSeats(event.id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            <span>{isAdding ? 'Adding...' : 'Add'}</span>
                          </button>
                        </div>
                      </td>

                      <td className="px-4 py-3.5 align-top text-right">
                        <div className="inline-flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingEvent(event)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            <span>Edit</span>
                          </button>

                          {isConfirmingDelete ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={isDeleting}
                                onClick={() => handleDelete(event.id)}
                                className="rounded-lg bg-rose-600 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-rose-700 disabled:opacity-60"
                              >
                                {isDeleting ? 'Deleting...' : 'Confirm'}
                              </button>
                              <button
                                type="button"
                                disabled={isDeleting}
                                onClick={() => setConfirmDeleteId(null)}
                                className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(event.id)}
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>Delete</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <EditEventModal
        event={editingEvent}
        onClose={() => setEditingEvent(null)}
        onSave={handleSaveEdit}
        saving={savingEdit}
      />
    </section>
  );
}
