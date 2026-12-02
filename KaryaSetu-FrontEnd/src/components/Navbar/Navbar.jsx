import { useState } from 'react'
import karyaSetuLogo from '../../assets/karyasetu-logo.png'
import './Navbar.css'

const NAV_LINKS = ['Home', 'Find Helpers', 'My Bookings']
const AREAS = ['Kothrud, Pune', 'Baner, Pune', 'Wakad, Pune', 'Viman Nagar, Pune']

function Navbar({
  activeNav = 'Home',
  onNavChange,
  onLoginClick,
  onSignUpClick,
}) {
  const [selectedArea, setSelectedArea] = useState('Choose your area')
  const [isLocationOpen, setIsLocationOpen] = useState(false)

  const handleSelectArea = (area) => {
    setSelectedArea(area)
    setIsLocationOpen(false)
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
              onClick={() => setIsLocationOpen((prev) => !prev)}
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
              <ul className="ks-navbar__location-menu" role="listbox" aria-label="Select area">
                {AREAS.map((area) => (
                  <li key={area}>
                    <button
                      type="button"
                      className={`ks-navbar__location-option${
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
      </div>
    </header>
  )
}

export default Navbar
