import { useState } from 'react'
import karyaSetuLogo from '../../assets/karyasetu-logo.png'
import notificationBellIcon from '../../assets/notification-bell.svg'
import './Navbar.css'

const NAV_LINKS = ['Home', 'Find Helpers', 'My Bookings']
const AREAS = ['Kothrud, Pune', 'Baner, Pune', 'Wakad, Pune', 'Viman Nagar, Pune']

function Navbar({
  activeNav = 'Home',
  isLoggedIn = false,
  userName = 'Client',
  onNavChange,
  onLoginClick,
  onSignUpClick,
  onLogoutClick,
  onNotificationsClick,
}) {
  const [selectedArea, setSelectedArea] = useState('Choose your area')
  const [isLocationOpen, setIsLocationOpen] = useState(false)
  const [isProfileOpen, setIsProfileOpen] = useState(false)

  const avatarInitial = userName.trim().charAt(0).toUpperCase() || 'C'

  const handleSelectArea = (area) => {
    setSelectedArea(area)
    setIsLocationOpen(false)
  }

  const handleLogout = () => {
    setIsProfileOpen(false)
    onLogoutClick?.()
  }

  return (
    <header className="ks-navbar">
      <div className="ks-navbar__inner">
        <div className="ks-navbar__left">
          <a href="#home" className="ks-navbar__brand" aria-label="KaryaSetu Home">
            <span className="ks-navbar__logo-box">
              <img
                src={karyaSetuLogo}
                alt="KaryaSetu symbol"
                className="ks-navbar__logo-img"
              />
            </span>
            <span className="ks-navbar__wordmark">
              <span className="ks-navbar__wordmark-primary">Karya</span>
              <span className="ks-navbar__wordmark-accent">Sethu</span>
            </span>
          </a>

          <div className="ks-navbar__location-wrap">
            <button
              type="button"
              className="ks-navbar__location"
              aria-expanded={isLocationOpen}
              aria-haspopup="listbox"
              onClick={() => {
                setIsLocationOpen((prev) => !prev)
                setIsProfileOpen(false)
              }}
            >
              <span className="ks-navbar__location-title">Select location</span>
              <span className="ks-navbar__location-row">
                <span className="ks-navbar__location-sub">{selectedArea}</span>
                <span className="ks-navbar__location-caret" aria-hidden="true">
                  ▾
                </span>
              </span>
            </button>

            {isLocationOpen && (
              <ul className="ks-navbar__dropdown-menu" role="listbox" aria-label="Select area">
                {AREAS.map((area) => (
                  <li key={area}>
                    <button
                      type="button"
                      className={`ks-navbar__dropdown-option${
                        selectedArea === area ? ' is-selected' : ''
                      }`}
                      onClick={() => handleSelectArea(area)}
                    >
                      {area}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <nav className="ks-navbar__links" aria-label="Primary navigation">
          {NAV_LINKS.map((item) => {
            const isActive = activeNav === item
            return (
              <button
                key={item}
                type="button"
                className={`ks-navbar__link${isActive ? ' is-active' : ''}`}
                onClick={() => onNavChange?.(item)}
              >
                {item}
              </button>
            )
          })}
        </nav>

        {isLoggedIn ? (
          <div className="ks-navbar__actions ks-navbar__actions--auth">
            <button
              type="button"
              className="ks-navbar__bell-btn"
              aria-label="Notifications"
              onClick={onNotificationsClick}
            >
              <img
                src={notificationBellIcon}
                alt=""
                width="24"
                height="24"
                className="ks-navbar__bell-icon"
              />
            </button>

            <div className="ks-navbar__profile-wrap">
              <button
                type="button"
                className="ks-navbar__profile-btn"
                aria-expanded={isProfileOpen}
                aria-haspopup="menu"
                onClick={() => {
                  setIsProfileOpen((prev) => !prev)
                  setIsLocationOpen(false)
                }}
              >
                <span className="ks-navbar__avatar" aria-hidden="true">
                  {avatarInitial}
                </span>
                <span className="ks-navbar__profile-label">{userName}</span>
                <span className="ks-navbar__profile-caret" aria-hidden="true">
                  ▾
                </span>
              </button>

              {isProfileOpen && (
                <ul
                  className="ks-navbar__dropdown-menu ks-navbar__dropdown-menu--right"
                  role="menu"
                  aria-label="Client profile menu"
                >
                  <li role="none">
                    <button
                      type="button"
                      role="menuitem"
                      className="ks-navbar__dropdown-option"
                      onClick={handleLogout}
                    >
                      Log out
                    </button>
                  </li>
                </ul>
              )}
            </div>
          </div>
        ) : (
          <div className="ks-navbar__actions">
            <button
              type="button"
              className="ks-navbar__btn ks-navbar__btn--login"
              onClick={onLoginClick}
            >
              Login
            </button>
            <button
              type="button"
              className="ks-navbar__btn ks-navbar__btn--signup"
              onClick={onSignUpClick}
            >
              Sign Up
            </button>
          </div>
        )}
      </div>
    </header>
  )
}

export default Navbar
