import { useState } from 'react'
import { markNotificationRead } from '../../services/api'
import './NotificationsPanel.css'

function NotificationsPanel({
  notifications,
  refreshError,
  onClose,
  onChanged,
  onOpenTask,
}) {
  const [error, setError] = useState('')

  const handleNotificationClick = async (notification) => {
    if (!notification.is_read) {
      setError('')
      try {
        await markNotificationRead(notification.notification_id)
        onChanged()
      } catch (requestError) {
        setError(requestError.message)
        return
      }
    }
    onOpenTask(notification.task_id)
  }

  return (
    <div className="ks-notifications-backdrop" onMouseDown={onClose}>
      <section
        className="ks-notifications"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ks-notifications-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="ks-notifications__header">
          <div>
            <h2 id="ks-notifications-title">Notifications</h2>
            <p>Updates refresh about every 30 seconds; notifications are not WebSocket real-time.</p>
          </div>
          <button type="button" aria-label="Close notifications" onClick={onClose}>×</button>
        </header>
        {refreshError && (
          <p className="ks-notifications__error" role="alert">
            Could not refresh notifications: {refreshError}
          </p>
        )}
        {error && <p className="ks-notifications__error" role="alert">{error}</p>}
        {notifications.length === 0 ? (
          <p className="ks-notifications__empty">No notifications yet.</p>
        ) : (
          <ul className="ks-notifications__list">
            {notifications.map((notification) => (
              <li key={notification.notification_id}>
                <button
                  type="button"
                  className={`ks-notifications__item${notification.is_read ? '' : ' is-unread'}`}
                  onClick={() => handleNotificationClick(notification)}
                >
                  <span className="ks-notifications__item-title">{notification.title}</span>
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
    </div>
  )
}

export default NotificationsPanel
