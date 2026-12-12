import { useCallback, useEffect, useState } from 'react';
import { CalendarX2, RefreshCw } from 'lucide-react';
import {
  clearSession,
  fetchUpcomingEvents,
  getStoredSession,
  saveSession,
  searchEvents,
} from './api/client';
import AdminPanelView from './components/AdminPanelView';
import AuthView from './components/AuthView';
import BookingModal from './components/BookingModal';
import EventCard from './components/EventCard';
import MyBookingsView from './components/MyBookingsView';
import Navbar from './components/Navbar';
import SearchFilterBar, { EMPTY_FILTERS } from './components/SearchFilterBar';

export default function App() {
  const [session, setSession] = useState(() => getStoredSession());
  const [activeTab, setActiveTab] = useState('events');
  const [events, setEvents] = useState([]);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [isFiltered, setIsFiltered] = useState(false);
  const [loadingEvents, setLoadingEvents] = useState(false);
  const [eventsError, setEventsError] = useState('');
  const [selectedEvent, setSelectedEvent] = useState(null);

  const isAdmin = session.user?.role === 'admin';

  const handleLogout = useCallback(() => {
    clearSession();
    setSession({ token: null, user: null });
    setActiveTab('events');
    setEvents([]);
    setFilters(EMPTY_FILTERS);
    setIsFiltered(false);
    setSelectedEvent(null);
    setEventsError('');
  }, []);

  const loadUpcomingEvents = useCallback(async () => {
    setLoadingEvents(true);
    setEventsError('');
    try {
      const list = await fetchUpcomingEvents();
      setEvents(list);
      setIsFiltered(false);
    } catch (err) {
      if (err.status === 401) {
        handleLogout();
        return;
      }
      setEventsError(err.message || 'Failed to load events');
    } finally {
      setLoadingEvents(false);
    }
  }, [handleLogout]);

  useEffect(() => {
    if (session.token) {
      loadUpcomingEvents();
    }
  }, [session.token, loadUpcomingEvents]);

  function handleAuthenticated(token, user) {
    saveSession(token, user);
    setSession({ token, user });
    setActiveTab('events');
  }

  function handleSelectTab(tab) {
    if (tab === 'admin' && !isAdmin) {
      return;
    }
    setActiveTab(tab);
  }

  async function handleSearch() {
    const hasFilter = Object.values(filters).some((value) => String(value).trim() !== '');
    if (!hasFilter) {
      await loadUpcomingEvents();
      return;
    }

    setLoadingEvents(true);
    setEventsError('');
    try {
      const list = await searchEvents(filters);
      setEvents(list);
      setIsFiltered(true);
    } catch (err) {
      if (err.status === 401) {
        handleLogout();
        return;
      }
      setEventsError(err.message || 'Failed to search events');
    } finally {
      setLoadingEvents(false);
    }
  }

  async function handleClearFilters() {
    setFilters(EMPTY_FILTERS);
    await loadUpcomingEvents();
  }

  function handleBooked(eventId, ticketCount) {
    setEvents((prev) =>
      prev.map((evt) =>
        evt.id === eventId
          ? { ...evt, seatsAvailable: Math.max(0, evt.seatsAvailable - ticketCount) }
          : evt
      )
    );
  }

  const refreshActiveEventsView = isFiltered ? handleSearch : loadUpcomingEvents;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Navbar
        user={session.user}
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        onLogout={handleLogout}
      />

      {!session.token ? (
        <AuthView onAuthenticated={handleAuthenticated} />
      ) : (
        <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          {activeTab === 'bookings' ? (
            <MyBookingsView
              onUnauthorized={handleLogout}
              onBookingsChanged={refreshActiveEventsView}
            />
          ) : activeTab === 'admin' && isAdmin ? (
            <AdminPanelView
              onUnauthorized={handleLogout}
              onEventsMutated={refreshActiveEventsView}
            />
          ) : (
            <div className="space-y-6">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                    Upcoming Events
                  </h1>
                  <p className="mt-1 text-sm text-slate-600">
                    Browse live concerts, conferences, and experiences. Reserve your seats in seconds.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={refreshActiveEventsView}
                  disabled={loadingEvents}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-xs transition hover:bg-slate-50 disabled:opacity-60"
                >
                  <RefreshCw className={`h-4 w-4 ${loadingEvents ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </button>
              </div>

              <SearchFilterBar
                filters={filters}
                onChange={setFilters}
                onSearch={handleSearch}
                onClear={handleClearFilters}
                loading={loadingEvents}
              />

              {eventsError && (
                <div
                  role="alert"
                  className="rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm text-rose-700"
                >
                  {eventsError}
                </div>
              )}

              {loadingEvents ? (
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {[1, 2, 3].map((item) => (
                    <div
                      key={item}
                      className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
                    >
                      <div className="mb-4 h-5 w-24 rounded-full bg-slate-200" />
                      <div className="mb-3 h-6 w-3/4 rounded bg-slate-200" />
                      <div className="space-y-2">
                        <div className="h-4 w-1/2 rounded bg-slate-100" />
                        <div className="h-4 w-2/3 rounded bg-slate-100" />
                        <div className="h-4 w-1/3 rounded bg-slate-100" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : events.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
                  <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500">
                    <CalendarX2 className="h-6 w-6" />
                  </div>
                  <h2 className="text-lg font-semibold text-slate-900">No matching events found</h2>
                  <p className="mt-1 max-w-md text-sm text-slate-500">
                    {isFiltered
                      ? 'Try adjusting or clearing your search filters to see all upcoming events.'
                      : 'There are currently no upcoming events scheduled.'}
                  </p>
                  {isFiltered && (
                    <button
                      type="button"
                      onClick={handleClearFilters}
                      className="mt-4 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
                    >
                      Clear Filters
                    </button>
                  )}
                </div>
              ) : (
                <section aria-label="Events list">
                  <div className="mb-3 text-xs font-medium uppercase tracking-wider text-slate-500">
                    Showing {events.length} {events.length === 1 ? 'event' : 'events'}
                    {isFiltered ? ' (filtered)' : ''}
                  </div>
                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                    {events.map((event) => (
                      <EventCard
                        key={event.id}
                        event={event}
                        onBook={(evt) => setSelectedEvent(evt)}
                      />
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}
        </main>
      )}

      <BookingModal
        event={selectedEvent}
        onClose={() => setSelectedEvent(null)}
        onBooked={handleBooked}
      />
    </div>
  );
}
