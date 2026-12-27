import Navbar from '../../components/Navbar/Navbar'
import './HelperDashboard.css'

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
}) {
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
