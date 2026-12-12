import { useMemo, useState } from 'react'
import Navbar from '../../components/Navbar/Navbar'
import { DEFAULT_BOOKINGS } from '../../components/BookedTasksSection/BookedTasksSection'
import './MyBookings.css'

const STATUS_FILTERS = [
  { id: 'all', label: 'All bookings' },
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'in-progress', label: 'In progress' },
  { id: 'completed', label: 'Completed' },
]

const DATE_FILTERS = [
  { id: 'all', label: 'All dates' },
  { id: 'today', label: 'Today' },
  { id: 'tomorrow', label: 'Tomorrow' },
  { id: 'past', label: 'Past bookings' },
]

function matchesStatus(booking, statusFilter) {
  if (statusFilter === 'all') return true
  if (statusFilter === 'upcoming') return booking.statusVariant === 'confirmed'
  return booking.statusVariant === statusFilter
}

function matchesDate(booking, dateFilter) {
  if (dateFilter === 'all') return true
  if (dateFilter === 'past') return booking.dateGroup === 'yesterday'
  return booking.dateGroup === dateFilter
}

function MyBookings({
  activeNav = 'My Bookings',
  isLoggedIn = false,
  userName = 'Client',
  onNavChange,
  onLogin,
  onSignUp,
  onLogout,
  bookings = DEFAULT_BOOKINGS,
  onCardAction,
}) {
  const [statusFilter, setStatusFilter] = useState('all')
  const [dateFilter, setDateFilter] = useState('all')
  const visibleBookings = useMemo(
    () =>
      bookings.filter(
        (booking) =>
          matchesStatus(booking, statusFilter) && matchesDate(booking, dateFilter),
      ),
    [bookings, dateFilter, statusFilter],
  )

  const bookingCounts = useMemo(
    () => ({
      all: bookings.length,
      upcoming: bookings.filter((booking) => booking.statusVariant === 'confirmed').length,
      'in-progress': bookings.filter((booking) => booking.statusVariant === 'in-progress').length,
      completed: bookings.filter((booking) => booking.statusVariant === 'completed').length,
    }),
    [bookings],
  )

  return (
    <div className="ks-my-bookings">
      <Navbar
        activeNav={activeNav}
        isLoggedIn={isLoggedIn}
        userName={userName}
        onNavChange={onNavChange}
        onLoginClick={onLogin}
        onSignUpClick={onSignUp}
        onLogoutClick={onLogout}
      />

      <main className="ks-my-bookings__main">
        <div className="ks-my-bookings__inner">
          <header className="ks-my-bookings__header">
            <h1 className="ks-my-bookings__title">My Bookings</h1>
            <span className="ks-my-bookings__sample-tag">SAMPLE BOOKINGS</span>
            <p className="ks-my-bookings__subtitle">
              All your bookings, organized by status.
            </p>
          </header>

          <section aria-label="Filter bookings">
            <div className="ks-my-bookings__filters">
              <div className="ks-my-bookings__status-filters" role="group" aria-label="Booking status">
                {STATUS_FILTERS.map((filter) => (
                  <button
                    key={filter.id}
                    type="button"
                    className={`ks-my-bookings__status-filter${
                      statusFilter === filter.id ? ' is-selected' : ''
                    }`}
                    aria-pressed={statusFilter === filter.id}
                    onClick={() => setStatusFilter(filter.id)}
                  >
                    <span>{filter.label}</span>
                    <span className="ks-my-bookings__count">
                      {bookingCounts[filter.id]}
                    </span>
                  </button>
                ))}
              </div>

              <span className="ks-my-bookings__filter-spacer" aria-hidden="true" />

              <label className="ks-my-bookings__date-filter">
                <span className="ks-my-bookings__visually-hidden">Filter by date</span>
                <select
                  value={dateFilter}
                  onChange={(event) => setDateFilter(event.target.value)}
                >
                  {DATE_FILTERS.map((filter) => (
                    <option key={filter.id} value={filter.id}>
                      {filter.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </section>

          <p className="ks-my-bookings__results-count" aria-live="polite">
            Showing {visibleBookings.length} {visibleBookings.length === 1 ? 'booking' : 'bookings'}
          </p>

          {visibleBookings.length > 0 ? (
            <div className="ks-my-bookings__results">
              {visibleBookings.map((booking) => (
                <article className="ks-my-bookings__card" key={booking.id}>
                  <div className="ks-my-bookings__summary">
                    <span
                      className={`ks-my-bookings__booking-status ks-my-bookings__booking-status--${booking.statusVariant}`}
                    >
                      {booking.status}
                    </span>
                    <h2 className="ks-my-bookings__booking-title">{booking.title}</h2>
                  </div>

                  <div className="ks-my-bookings__details">
                    <p className="ks-my-bookings__schedule">{booking.schedule}</p>
                    <p className="ks-my-bookings__helper">Helper: {booking.helper}</p>
                  </div>

                  <button
                    type="button"
                    className={`ks-my-bookings__action ks-my-bookings__action--${booking.actionVariant}`}
                    onClick={() => onCardAction?.(booking)}
                  >
                    {booking.actionLabel}
                  </button>
                </article>
              ))}
            </div>
          ) : (
            <p className="ks-my-bookings__empty">No bookings match these filters.</p>
          )}
        </div>
      </main>
    </div>
  )
}

export default MyBookings
