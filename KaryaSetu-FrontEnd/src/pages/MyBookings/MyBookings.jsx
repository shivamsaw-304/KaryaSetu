import { useEffect, useMemo, useState } from 'react'
import Navbar from '../../components/Navbar/Navbar'
import { getMyTasks } from '../../services/api'
import './MyBookings.css'

const STATUS_FILTERS = [
  { id: 'all', label: 'All tasks' },
  { id: 'open', label: 'Open' },
  { id: 'assigned', label: 'Assigned' },
  { id: 'in_progress', label: 'In progress' },
  { id: 'completed', label: 'Completed' },
  { id: 'cancelled', label: 'Cancelled' },
]

const DATE_FILTERS = [
  { id: 'all', label: 'All dates' },
  { id: 'today', label: 'Today' },
  { id: 'tomorrow', label: 'Tomorrow' },
  { id: 'past', label: 'Past bookings' },
]

function matchesStatus(task, statusFilter) {
  return statusFilter === 'all' || task.status === statusFilter
}

function localDateKey(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function matchesDate(task, dateFilter) {
  if (dateFilter === 'all') return true
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const requiredDate = new Date(`${task.required_date}T00:00:00`)
  if (Number.isNaN(requiredDate.getTime())) return false
  if (dateFilter === 'past') return requiredDate < today
  if (dateFilter === 'today') return localDateKey(requiredDate) === localDateKey(today)
  const tomorrow = new Date(today)
  tomorrow.setDate(tomorrow.getDate() + 1)
  return localDateKey(requiredDate) === localDateKey(tomorrow)
}

function MyBookings({
  activeNav = 'My Bookings',
  isLoggedIn = false,
  userName = 'Client',
  onNavChange,
  onLogin,
  onSignUp,
  onLogout,
  onCardAction,
  unreadCount,
  onNotificationsClick,
  locationLabel,
  onLocationSelected,
}) {
  const [tasks, setTasks] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [dateFilter, setDateFilter] = useState('all')
  useEffect(() => {
    if (!isLoggedIn) return undefined
    let active = true
    getMyTasks()
      .then((response) => {
        if (active) setTasks(response.tasks || [])
      })
      .catch((requestError) => {
        if (active) setError(requestError.message)
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })
    return () => { active = false }
  }, [isLoggedIn])

  const visibleTasks = useMemo(
    () =>
      tasks.filter(
        (task) =>
          matchesStatus(task, statusFilter) && matchesDate(task, dateFilter),
      ),
    [dateFilter, statusFilter, tasks],
  )

  const taskCounts = useMemo(
    () => STATUS_FILTERS.reduce((counts, filter) => {
      counts[filter.id] = filter.id === 'all'
        ? tasks.length
        : tasks.filter((task) => task.status === filter.id).length
      return counts
    }, {}),
    [tasks],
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
        unreadCount={unreadCount}
        onNotificationsClick={onNotificationsClick}
        locationLabel={locationLabel}
        onLocationSelected={onLocationSelected}
      />

      <main className="ks-my-bookings__main">
        <div className="ks-my-bookings__inner">
          <header className="ks-my-bookings__header">
            <h1 className="ks-my-bookings__title">My Bookings</h1>
            <p className="ks-my-bookings__subtitle">
              Your tasks and their latest status.
            </p>
          </header>

          <section aria-label="Filter tasks">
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
                    <span className="ks-my-bookings__count">{taskCounts[filter.id]}</span>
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
            Showing {visibleTasks.length} {visibleTasks.length === 1 ? 'task' : 'tasks'}
          </p>

          {!isLoggedIn ? (
            <p className="ks-my-bookings__empty">Sign in to see your tasks.</p>
          ) : error ? (
            <p className="ks-my-bookings__error" role="alert">{error}</p>
          ) : isLoading ? (
            <p className="ks-my-bookings__empty" role="status">Loading your tasks...</p>
          ) : visibleTasks.length > 0 ? (
            <div className="ks-my-bookings__results">
              {visibleTasks.map((task) => (
                <article className="ks-my-bookings__card" key={task.task_id}>
                  <div className="ks-my-bookings__summary">
                    <span
                      className={`ks-my-bookings__booking-status ks-my-bookings__booking-status--${task.status.replace(/_/g, '-')}`}
                    >
                      {task.status.replace(/_/g, ' ')}
                    </span>
                    <h2 className="ks-my-bookings__booking-title">{task.title}</h2>
                  </div>

                  <div className="ks-my-bookings__details">
                    <p className="ks-my-bookings__schedule">
                      {task.required_date} · {task.required_time}
                    </p>
                    <p className="ks-my-bookings__helper">
                      {task.category} · Rs. {Number(task.budget).toLocaleString('en-IN')}
                    </p>
                  </div>

                  <button
                    type="button"
                    className="ks-my-bookings__action ks-my-bookings__action--details"
                    onClick={() => onCardAction?.(task)}
                  >
                    View details
                  </button>
                </article>
              ))}
            </div>
          ) : (
            <p className="ks-my-bookings__empty">
              {tasks.length
                ? 'No tasks match these filters.'
                : 'No tasks yet. Post a task and it will appear here.'}
            </p>
          )}
        </div>
      </main>
    </div>
  )
}

export default MyBookings
