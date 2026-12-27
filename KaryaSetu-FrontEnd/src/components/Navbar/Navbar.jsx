import { useEffect, useRef, useState } from 'react'
import karyaSetuLogo from '../../assets/karyasetu-logo.png'
import notificationBellIcon from '../../assets/notification-bell.svg'
import {
  getPincodeOptions,
  getProfileLocation,
  reverseGeocodeLocation,
  saveProfileLocation,
  searchLocationAddresses,
} from '../../services/api'
import './Navbar.css'

const NAV_LINKS = ['Home', 'My Tasks', 'My Bookings', 'Location']
const HELPER_NAV_LINKS = ['Home', 'Find Tasks', 'My Tasks', 'Location']

function Navbar({
  variant = 'client',
  activeNav = 'Home',
  isLoggedIn = false,
  userName = 'Client',
  onNavChange,
  onLoginClick,
  onSignUpClick,
  onLogoutClick,
  onNotificationsClick,
  unreadCount = 0,
  locationLabel = 'Choose your area',
  onLocationSelected,
}) {
  const [isLocationOpen, setIsLocationOpen] = useState(false)
  const [isProfileOpen, setIsProfileOpen] = useState(false)
  const [pincode, setPincode] = useState('')
  const [postalOffices, setPostalOffices] = useState([])
  const [geocodedAddresses, setGeocodedAddresses] = useState([])
  const [selectedOffice, setSelectedOffice] = useState(null)
  const [isSearchingPincode, setIsSearchingPincode] = useState(false)
  const [isSearchingAddress, setIsSearchingAddress] = useState(false)
  const [isLocating, setIsLocating] = useState(false)
  const [isSavingLocation, setIsSavingLocation] = useState(false)
  const [locationMessage, setLocationMessage] = useState('')
  const requestId = useRef(0)

  const isHelper = variant === 'helper'
  const navLinks = isHelper ? HELPER_NAV_LINKS : NAV_LINKS
  const fullProfileName = userName.trim() || (isHelper ? 'Helper' : 'Client')
  const nameParts = fullProfileName.split(/\s+/)
  const firstNameInitial = nameParts[0].charAt(0).toUpperCase()
  const lastNameFinal = nameParts[nameParts.length-1].slice(0,1).toUpperCase()
  const profileLabel = isHelper
    ? (nameParts.length > 1
      ? `${firstNameInitial}…${lastNameFinal}`
      : firstNameInitial)
    : fullProfileName
  const avatarInitial = firstNameInitial

  useEffect(() => {
    if (!isLoggedIn) return undefined
    let active = true
    getProfileLocation()
      .then((savedLocation) => {
        if (active && savedLocation.address) {
          onLocationSelected?.({
            location: savedLocation.location,
            address: savedLocation.address,
            label: savedLocation.address,
          })
        }
      })
      .catch((error) => {
        if (active) setLocationMessage(error.message)
      })
    return () => { active = false }
  }, [isLoggedIn, onLocationSelected])

  const saveQuickLocation = async (location, address, label = address) => {
    setLocationMessage('')
    setIsSavingLocation(true)
    try {
      if (isLoggedIn) await saveProfileLocation({ location, address })
      onLocationSelected?.({ location, address, label })
      setIsLocationOpen(false)
      setPostalOffices([])
      setGeocodedAddresses([])
      setSelectedOffice(null)
      setLocationMessage(isLoggedIn ? 'Location saved to your profile.' : 'Location selected for this session.')
    } catch (error) {
      setLocationMessage(error.message)
    } finally {
      setIsSavingLocation(false)
    }
  }

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      setLocationMessage('Geolocation is not supported by this browser.')
      return
    }
    setLocationMessage('')
    setIsLocating(true)
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        try {
          const result = await reverseGeocodeLocation(coords.latitude, coords.longitude)
          await saveQuickLocation(result.location, result.address)
        } catch (error) {
          setLocationMessage(error.message)
        } finally {
          setIsLocating(false)
        }
      },
      () => {
        setIsLocating(false)
        setLocationMessage('Location permission was denied. Enter a PIN code instead.')
      },
      { enableHighAccuracy: true, timeout: 10000 },
    )
  }

  const handlePincodeChange = (event) => {
    requestId.current += 1
    setPincode(event.target.value.replace(/\D/g, '').slice(0, 6))
    setPostalOffices([])
    setGeocodedAddresses([])
    setSelectedOffice(null)
    setLocationMessage('')
  }

  const handlePincodeSearch = async (event) => {
    event.preventDefault()
    requestId.current += 1
    if (!/^\d{6}$/.test(pincode)) {
      setLocationMessage('Enter a valid 6-digit PIN code.')
      return
    }
    setIsSearchingPincode(true)
    setLocationMessage('')
    try {
      const result = await getPincodeOptions(pincode)
      setPostalOffices(result.offices || [])
      if (!result.offices?.length) setLocationMessage('No postal areas were found for this PIN code.')
    } catch (error) {
      setLocationMessage(error.message)
    } finally {
      setIsSearchingPincode(false)
    }
  }

  const handleOfficeSelect = async (office) => {
    const request = ++requestId.current
    setSelectedOffice(office)
    setGeocodedAddresses([])
    setIsSearchingAddress(true)
    setLocationMessage('')
    try {
      const query = `${office.name}, ${office.district}, ${office.state}, ${pincode}, India`
      const result = await searchLocationAddresses(query)
      if (request !== requestId.current) return
      setGeocodedAddresses(result.results || [])
      if (!result.results?.length) {
        setLocationMessage('No map location found. Try another postal area or use the Location page map.')
      }
    } catch (error) {
      if (request === requestId.current) setLocationMessage(error.message)
    } finally {
      if (request === requestId.current) setIsSearchingAddress(false)
    }
  }

  const handleLogout = () => {
    setIsProfileOpen(false)
    onLogoutClick?.()
  }
  

  return (
    <header className={`ks-navbar${isHelper ? ' ks-navbar--helper' : ''}`}>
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
              <span className="ks-navbar__wordmark-accent">Setu</span>
            </span>
          </a>

          <div className="ks-navbar__location-wrap">
            <button
              type="button"
              className="ks-navbar__location"
              aria-expanded={isLocationOpen}
              aria-haspopup="dialog"
              onClick={() => {
                setIsLocationOpen((prev) => {
                  if (!prev) setLocationMessage('')
                  return !prev
                })
                setIsProfileOpen(false)
              }}
            >
              <span className="ks-navbar__location-title">Select location</span>
              <span className="ks-navbar__location-row">
                <span className="ks-navbar__location-sub">{locationLabel}</span>
                <span className="ks-navbar__location-caret" aria-hidden="true">
                  ▾
                </span>
              </span>
            </button>

            {isLocationOpen && (
              <section
                className="ks-navbar__location-panel"
                role="dialog"
                aria-label="Choose your location"
              >
                <div className="ks-navbar__location-panel-heading">
                  <strong>Set your location</strong>
                  <span>{isLoggedIn ? 'Saved to your profile' : 'For this session'}</span>
                </div>
                <button
                  type="button"
                  className="ks-navbar__location-current"
                  onClick={handleUseCurrentLocation}
                  disabled={isLocating || isSavingLocation}
                >
                  {isLocating ? 'Finding your location...' : 'Use my current location'}
                </button>
                <form className="ks-navbar__pincode-form" onSubmit={handlePincodeSearch}>
                  <label htmlFor="ks-navbar-pincode">Or enter your PIN code</label>
                  <div className="ks-navbar__pincode-row">
                    <input
                      id="ks-navbar-pincode"
                      type="text"
                      inputMode="numeric"
                      autoComplete="postal-code"
                      maxLength={6}
                      pattern="[0-9]{6}"
                      aria-label="6-digit PIN code"
                      placeholder="6-digit PIN code"
                      value={pincode}
                      onChange={handlePincodeChange}
                    />
                    <button type="submit" disabled={isSearchingPincode}>
                      {isSearchingPincode ? 'Finding...' : 'Find'}
                    </button>
                  </div>
                </form>

                {postalOffices.length > 0 && (
                  <div className="ks-navbar__postal-results" aria-label="Postal areas">
                    <span className="ks-navbar__location-result-label">Choose postal area</span>
                    {postalOffices.map((office) => {
                      const officeKey = `${office.name}-${office.district}-${office.state}`
                      return (
                        <button
                          key={officeKey}
                          type="button"
                          className={selectedOffice === office ? 'is-selected' : ''}
                          onClick={() => handleOfficeSelect(office)}
                        >
                          {office.name}, {office.district}, {office.state}
                        </button>
                      )
                    })}
                  </div>
                )}

                {isSearchingAddress && (
                  <p className="ks-navbar__location-message" role="status">
                    Finding map locations for this postal area...
                  </p>
                )}
                {geocodedAddresses.length > 0 && (
                  <div className="ks-navbar__postal-results" aria-label="Map location results">
                    <span className="ks-navbar__location-result-label">Choose map location</span>
                    {geocodedAddresses.map((result) => (
                      <button
                        key={`${result.location.coordinates.join(',')}-${result.address}`}
                        type="button"
                        disabled={isSavingLocation}
                        onClick={() => saveQuickLocation(
                          result.location,
                          result.address,
                          `${selectedOffice.name}, ${selectedOffice.district}`,
                        )}
                      >
                        {result.address}
                      </button>
                    ))}
                  </div>
                )}
                {locationMessage && (
                  <p className="ks-navbar__location-message" role="status">
                    {locationMessage}
                  </p>
                )}
                {isLoggedIn && (
                  <button
                    type="button"
                    className="ks-navbar__location-manage"
                    onClick={() => {
                      setIsLocationOpen(false)
                      onNavChange?.('Location')
                    }}
                  >
                    Open map and service settings
                  </button>
                )}
              </section>
            )}
          </div>
        </div>

        <nav className="ks-navbar__links" aria-label="Primary navigation">
          {navLinks.map((item) => {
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
              {unreadCount > 0 && (
                <span className="ks-navbar__notification-count">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </button>

            <div className="ks-navbar__profile-wrap">
              <button
                type="button"
                className="ks-navbar__profile-btn"
                aria-label={`${fullProfileName} profile menu`}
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
                <span className="ks-navbar__profile-label" title={fullProfileName}>
                  {profileLabel}
                </span>
                <span className="ks-navbar__profile-caret" aria-hidden="true">
                  ▾
                </span>
              </button>

              {isProfileOpen && (
                <ul
                  className="ks-navbar__dropdown-menu ks-navbar__dropdown-menu--right"
                  role="menu"
                  aria-label={`${fullProfileName} profile menu`}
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
