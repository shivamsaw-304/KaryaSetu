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
      </main>
    </div>
  )
}

export default HelperDashboard
