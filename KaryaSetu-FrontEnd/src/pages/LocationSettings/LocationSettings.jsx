import { useEffect, useState } from 'react'
import Navbar from '../../components/Navbar/Navbar'
import LocationPicker from '../../components/LocationPicker/LocationPicker'
import {
  getProfileLocation,
  saveProfileLocation,
  updateHelperAvailability,
} from '../../services/api'
import './LocationSettings.css'

const SERVICE_RADII = [2, 5, 10, 20]

function LocationSettings({
  role,
  activeNav,
  userName,
  unreadCount,
  onNavChange,
  onLogout,
  onNotificationsClick,
  locationLabel,
  onLocationSelected,
}) {
  const [location, setLocation] = useState(null)
  const [serviceRadius, setServiceRadius] = useState(5)
  const [isAvailable, setIsAvailable] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const isHelper = role === 'helper'

  useEffect(() => {
    let active = true
    getProfileLocation()
      .then((profileLocation) => {
        if (!active) return
        setLocation({
          location: profileLocation.location,
          address: profileLocation.address || '',
        })
        if (profileLocation.service_radius_km) {
          setServiceRadius(profileLocation.service_radius_km)
        }
        setIsAvailable(Boolean(profileLocation.is_available))
      })
      .catch((requestError) => {
        if (active) setError(requestError.message)
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })
    return () => { active = false }
  }, [])

  const handleSaveLocation = async (event) => {
    event.preventDefault()
    setError('')
    setMessage('')
    if (!location?.location?.coordinates || !location.address?.trim()) {
      setError('Choose a map location and confirm its address before saving.')
      return
    }

    setIsSaving(true)
    try {
      const payload = {
        ...location,
        ...(isHelper ? { service_radius_km: serviceRadius } : {}),
      }
      await saveProfileLocation(payload)
      setMessage('Location saved successfully.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setIsSaving(false)
    }
  }

  const handleAvailabilityChange = async (event) => {
    const nextValue = event.target.checked
    setError('')
    setMessage('')
    try {
      const result = await updateHelperAvailability(nextValue)
      setIsAvailable(result.is_available)
      setMessage(result.is_available ? 'You are now available for tasks.' : 'You are now unavailable.')
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  return (
    <div className="ks-location-settings">
      <Navbar
        variant={isHelper ? 'helper' : 'client'}
        activeNav={activeNav}
        isLoggedIn
        userName={userName}
        unreadCount={unreadCount}
        onNavChange={onNavChange}
        onLogoutClick={onLogout}
        onNotificationsClick={onNotificationsClick}
        locationLabel={locationLabel}
        onLocationSelected={onLocationSelected}
      />
      <main className="ks-location-settings__main">
        <header className="ks-location-settings__header">
          <div>
            <h1>{isHelper ? 'Service location' : 'Your default location'}</h1>
            <p>
              {isHelper
                ? 'Set where you work and how far you are willing to travel.'
                : 'Save your usual task location. You can choose a different place for each task.'}
            </p>
          </div>
        </header>

        <form className="ks-location-settings__card" onSubmit={handleSaveLocation}>
          {isLoading ? (
            <p role="status">Loading your saved location...</p>
          ) : (
            <>
              {isHelper && (
                <div className="ks-location-settings__helper-controls">
                  <label>
                    Service radius
                    <select
                      value={serviceRadius}
                      onChange={(event) => setServiceRadius(Number(event.target.value))}
                    >
                      {SERVICE_RADII.map((radius) => (
                        <option key={radius} value={radius}>{radius} km</option>
                      ))}
                    </select>
                  </label>
                  <label className="ks-location-settings__availability">
                    <input
                      type="checkbox"
                      checked={isAvailable}
                      onChange={handleAvailabilityChange}
                    />
                    <span>Available for nearby tasks</span>
                  </label>
                </div>
              )}
              <LocationPicker value={location} onChange={setLocation} />
              <button
                className="ks-location-settings__save"
                type="submit"
                disabled={isSaving}
              >
                {isSaving ? 'Saving...' : location?.address ? 'Update location' : 'Save location'}
              </button>
            </>
          )}
          {message && <p className="ks-location-settings__success" role="status">{message}</p>}
          {error && <p className="ks-location-settings__error" role="alert">{error}</p>}
        </form>
      </main>
    </div>
  )
}

export default LocationSettings
