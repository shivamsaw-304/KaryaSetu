import Navbar from '../../components/Navbar/Navbar'
import { useEffect, useState } from 'react'
import { getNearbyTasks } from '../../services/api'
import './HelperDashboard.css'

function formatRupees(amount) {
  return `Rs. ${Number(amount).toLocaleString('en-IN', {
    maximumFractionDigits: 2,
  })}`
}

function getPayoutUnit(basis) {
  if (basis === 'hourly') return 'hour'
  if (basis === 'daily') return 'day'
  if (basis === 'per_task') return 'task'
  return ''
}

function HelperDashboard({
  activeNav = 'Home',
  userName = 'Helper',
  onNavChange,
  onLogout,
  unreadCount,
  onNotificationsClick,
  locationLabel,
  onLocationSelected,
  notifications = [],
  notificationError = '',
  onNotificationClick,
  onTaskClick,
}) {
  const [requestedTasks, setRequestedTasks] = useState([])
  const [isTasksLoading, setIsTasksLoading] = useState(true)
  const [requestedTasksError, setRequestedTasksError] = useState('')

  useEffect(() => {
    let active = true

    const refreshTasks = async () => {
      try {
        const response = await getNearbyTasks()
        if (active) {
          setRequestedTasks(response.tasks || [])
          setRequestedTasksError('')
        }
      } catch (error) {
        if (active) setRequestedTasksError(error.message)
      } finally {
        if (active) setIsTasksLoading(false)
      }
    }

    refreshTasks()
    const timer = window.setInterval(refreshTasks, 30000)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [])

  return (
    <div className="helper-dashboard">
      <Navbar
        variant="helper"
        activeNav={activeNav}
        isLoggedIn
        userName={userName}
        onNavChange={onNavChange}
        onLogoutClick={onLogout}
        unreadCount={unreadCount}
        onNotificationsClick={onNotificationsClick}
        locationLabel={locationLabel}
        onLocationSelected={onLocationSelected}
      />
      <main className="helper-dashboard__main">
        <section
          className="helper-dashboard__introduction"
          aria-labelledby="helper-dashboard-heading"
        >
          <h1 id="helper-dashboard-heading">Helper Dashboard</h1>
          <p>Discover tasks and manage your accepted work.</p>
        </section>
        <section
          className="helper-dashboard__requested"
          aria-labelledby="helper-dashboard-requested-heading"
        >
          <div className="helper-dashboard__requested-header">
            <div>
              <h2 id="helper-dashboard-requested-heading">Requested tasks near you</h2>
              <p>Review available requests with their task type and price.</p>
            </div>
            <button type="button" onClick={() => onNavChange?.('Find Tasks')}>
              View all tasks
            </button>
          </div>
          {requestedTasksError && (
            <p className="helper-dashboard__requested-error" role="alert">
              Could not refresh requested tasks: {requestedTasksError}
            </p>
          )}
          {isTasksLoading ? (
            <p className="helper-dashboard__requested-empty" role="status">
              Loading requested tasks...
            </p>
          ) : requestedTasks.length === 0 ? (
            <p className="helper-dashboard__requested-empty">
              No requested tasks are available near you yet.
            </p>
          ) : (
            <div className="helper-dashboard__requested-list">
              {requestedTasks.slice(0, 6).map((task) => {
                const payoutUnit = getPayoutUnit(task.payout_basis)
                return (
                  <article
                    className="helper-dashboard__requested-card"
                    key={task.task_id}
                  >
                    <div>
                      <span className="helper-dashboard__requested-type">
                        {task.category}
                      </span>
                      <h3>{task.title}</h3>
                      <p>{task.required_date} · {task.required_time}</p>
                      {task.distance_km !== undefined && (
                        <p>About {task.distance_km} km away</p>
                      )}
                    </div>
                    <div className="helper-dashboard__requested-price">
                      <strong>
                        {formatRupees(task.payout_rate ?? task.budget)}
                        {payoutUnit ? ` / ${payoutUnit}` : ''}
                      </strong>
                      <button
                        type="button"
                        onClick={() => onTaskClick?.(task.task_id)}
                      >
                        View task
                      </button>
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </section>
        <section
          className="helper-dashboard__notifications"
          aria-labelledby="helper-dashboard-notifications-heading"
        >
          <div className="helper-dashboard__notifications-header">
            <div>
              <h2 id="helper-dashboard-notifications-heading">New tasks near you</h2>
              <p>Tasks matching your location and availability show up here.</p>
            </div>
            <button type="button" onClick={() => onNavChange?.('Find Tasks')}>
              View nearby tasks
            </button>
          </div>
          {notificationError && (
            <p className="helper-dashboard__notification-error" role="alert">
              Could not refresh notifications: {notificationError}
            </p>
          )}
          {notifications.length === 0 ? (
            <p className="helper-dashboard__notifications-empty">
              No new task notifications yet. We’ll show matching tasks here.
            </p>
          ) : (
            <ul className="helper-dashboard__notification-list">
              {notifications.slice(0, 5).map((notification) => (
                <li key={notification.notification_id}>
                  <button
                    type="button"
                    className={`helper-dashboard__notification${
                      notification.is_read ? '' : ' is-unread'
                    }`}
                    onClick={() => onNotificationClick?.(notification)}
                  >
                    <strong>{notification.title}</strong>
                    <span>{notification.message}</span>
                    <time dateTime={notification.created_at}>
                      {new Date(notification.created_at).toLocaleString()}
                    </time>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  )
}

export default HelperDashboard
