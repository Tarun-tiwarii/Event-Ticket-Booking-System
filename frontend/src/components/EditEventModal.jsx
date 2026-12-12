import { useEffect, useState } from 'react';
import { Save, X } from 'lucide-react';
import { toDateTimeLocalInput } from '../utils/formatters';

export default function EditEventModal({ event, onClose, onSave, saving }) {
  const [form, setForm] = useState({
    eventCode: '',
    name: '',
    venue: '',
    category: '',
    dateTime: '',
    ticketPrice: '',
    seatsAvailable: '',
  });

  useEffect(() => {
    if (event) {
      setForm({
        eventCode: event.eventCode || '',
        name: event.name || '',
        venue: event.venue || '',
        category: event.category || '',
        dateTime: toDateTimeLocalInput(event.dateTime),
        ticketPrice: String(event.ticketPrice ?? ''),
        seatsAvailable: String(event.seatsAvailable ?? ''),
      });
    }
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

  function handleChange(field) {
    return (e) => {
      setForm((prev) => ({ ...prev, [field]: e.target.value }));
    };
  }

  function handleSubmit(e) {
    e.preventDefault();
    onSave(event.id, {
      eventCode: form.eventCode.trim(),
      name: form.name.trim(),
      venue: form.venue.trim(),
      category: form.category.trim(),
      dateTime: new Date(form.dateTime).toISOString(),
      ticketPrice: Number(form.ticketPrice),
      seatsAvailable: Number(form.seatsAvailable),
    });
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-event-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <h2 id="edit-event-title" className="text-lg font-bold text-slate-900">
            Edit Event ({event.eventCode})
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="edit-code" className="mb-1 block text-xs font-medium text-slate-600">
                Event Code
              </label>
              <input
                id="edit-code"
                type="text"
                required
                value={form.eventCode}
                onChange={handleChange('eventCode')}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div>
              <label htmlFor="edit-category" className="mb-1 block text-xs font-medium text-slate-600">
                Category
              </label>
              <input
                id="edit-category"
                type="text"
                required
                value={form.category}
                onChange={handleChange('category')}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="edit-name" className="mb-1 block text-xs font-medium text-slate-600">
                Event Name
              </label>
              <input
                id="edit-name"
                type="text"
                required
                value={form.name}
                onChange={handleChange('name')}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="edit-venue" className="mb-1 block text-xs font-medium text-slate-600">
                Venue
              </label>
              <input
                id="edit-venue"
                type="text"
                required
                value={form.venue}
                onChange={handleChange('venue')}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="edit-datetime" className="mb-1 block text-xs font-medium text-slate-600">
                Date &amp; Time
              </label>
              <input
                id="edit-datetime"
                type="datetime-local"
                required
                value={form.dateTime}
                onChange={handleChange('dateTime')}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div>
              <label htmlFor="edit-price" className="mb-1 block text-xs font-medium text-slate-600">
                Ticket Price ($)
              </label>
              <input
                id="edit-price"
                type="number"
                min="0"
                step="0.01"
                required
                value={form.ticketPrice}
                onChange={handleChange('ticketPrice')}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div>
              <label htmlFor="edit-seats" className="mb-1 block text-xs font-medium text-slate-600">
                Seats Available
              </label>
              <input
                id="edit-seats"
                type="number"
                min="0"
                step="1"
                required
                value={form.seatsAvailable}
                onChange={handleChange('seatsAvailable')}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="flex-1 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              <span>{saving ? 'Saving...' : 'Save Changes'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
