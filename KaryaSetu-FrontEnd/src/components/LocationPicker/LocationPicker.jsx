import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet'
import {
  reverseGeocodeLocation,
  searchLocationAddresses,
} from '../../services/api'
import 'leaflet/dist/leaflet.css'
import './LocationPicker.css'

const DEFAULT_POSITION = [18.5204, 73.8567]
const markerIcon = L.divIcon({
  className: 'ks-map-marker',
  html: '<span></span>',
  iconSize: [24, 24],
  iconAnchor: [12, 12],
})

function MapInteraction({ longitude, latitude, onSelect }) {
  const map = useMap()
  useMapEvents({
    click(event) {
      onSelect([event.latlng.lng, event.latlng.lat])
    },
  })

  useEffect(() => {
    if (longitude === null || latitude === null) return
    const center = map.getCenter()
    if (
      Math.abs(center.lat - latitude) > 0.00001
      || Math.abs(center.lng - longitude) > 0.00001
      || map.getZoom() < 14
    ) {
      map.setView([latitude, longitude], Math.max(map.getZoom(), 14))
    }
  }, [map, latitude, longitude])
  return null
}

function LocationPicker({ value, onChange, onClose }) {
  const coordinates = value?.location?.coordinates
  const hasCoordinates = Array.isArray(coordinates) && coordinates.length === 2
  const position = hasCoordinates ? [coordinates[1], coordinates[0]] : DEFAULT_POSITION
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [isSearching, setIsSearching] = useState(false)
  const [isLocating, setIsLocating] = useState(false)
  const [message, setMessage] = useState('')
  const requestId = useRef(0)

  const updatePosition = async (longitude, latitude, address) => {
    const request = ++requestId.current
    setResults([])
    setMessage('')

    if (address) {
      onChange({
        location: { type: 'Point', coordinates: [longitude, latitude] },
        address,
      })
      return
    }

    onChange({
      location: { type: 'Point', coordinates: [longitude, latitude] },
      address: '',
    })
    try {
      const result = await reverseGeocodeLocation(latitude, longitude)
      if (request === requestId.current) {
        onChange({ location: result.location, address: result.address })
      }
    } catch (error) {
      if (request === requestId.current) setMessage(error.message)
    }
  }

  const handleSearch = async () => {
    if (query.trim().length < 3) {
      setMessage('Enter at least 3 characters to search for an address.')
      return
    }
    setIsSearching(true)
    setMessage('')
    try {
      const response = await searchLocationAddresses(query.trim())
      setResults(response.results || [])
      if (!response.results?.length) setMessage('No matching addresses found.')
    } catch (error) {
      setMessage(error.message)
    } finally {
      setIsSearching(false)
    }
  }

  const handleGeolocation = () => {
    if (!navigator.geolocation) {
      setMessage('Geolocation is not supported by this browser.')
      return
    }
    setIsLocating(true)
    setMessage('')
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        updatePosition(coords.longitude, coords.latitude)
          .finally(() => setIsLocating(false))
      },
      () => {
        setIsLocating(false)
        setMessage('Location permission was denied. Select a place on the map instead.')
      },
      { enableHighAccuracy: true, timeout: 10000 },
    )
  }

  return (
    <section className="ks-location-picker" aria-label="Choose a location">
      <div className="ks-location-picker__header">
        <h3>Select task location</h3>
        {onClose && (
          <button
            type="button"
            className="ks-location-picker__close"
            onClick={onClose}
            aria-label="Close location picker"
            title="Close location picker"
          >
            ×
          </button>
        )}
      </div>
      <div className="ks-location-picker__search">
        <label htmlFor="ks-location-search">Search address</label>
        <div className="ks-location-picker__search-row">
          <input
            id="ks-location-search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                handleSearch()
              }
            }}
            placeholder="Search a street, area, or city"
          />
          <button type="button" onClick={handleSearch} disabled={isSearching}>
            {isSearching ? 'Searching...' : 'Search'}
          </button>
        </div>
      </div>

      {results.length > 0 && (
        <ul className="ks-location-picker__results" aria-label="Address search results">
          {results.map((result) => (
            <li key={`${result.location.coordinates.join(',')}-${result.address}`}>
              <button
                type="button"
                onClick={() => updatePosition(
                  result.location.coordinates[0],
                  result.location.coordinates[1],
                  result.address,
                )}
              >
                {result.address}
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="ks-location-picker__map-wrap">
        <MapContainer
          center={position}
          zoom={hasCoordinates ? 14 : 11}
          scrollWheelZoom
          className="ks-location-picker__map"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <MapInteraction
            longitude={hasCoordinates ? coordinates[0] : null}
            latitude={hasCoordinates ? coordinates[1] : null}
            onSelect={(coords) => updatePosition(coords[0], coords[1])}
          />
          <Marker
            position={position}
            icon={markerIcon}
            draggable
            eventHandlers={{
              dragend(event) {
                const { lat, lng } = event.target.getLatLng()
                updatePosition(lng, lat)
              },
            }}
          />
        </MapContainer>
      </div>

      <div className="ks-location-picker__footer">
        <p>
          <strong>Selected address:</strong>{' '}
          {value?.address || 'Click the map or search to select a location.'}
        </p>
        <button
          type="button"
          className="ks-location-picker__geolocate"
          onClick={handleGeolocation}
          disabled={isLocating}
        >
          {isLocating ? 'Finding location...' : 'Use my current location'}
        </button>
      </div>
      {message && <p className="ks-location-picker__message" role="status">{message}</p>}
    </section>
  )
}

export default LocationPicker
