import { useEffect, useRef, useState } from 'react'
import LocationPicker from '../../components/LocationPicker/LocationPicker'
import { createTask, getProfileLocation } from '../../services/api'
import './TaskCreation.css'

const CATEGORIES = [
  'House cleaning',
  'Cooking',
  'Gardening',
  'Loading/unloading',
  'General helper',
  'Skilled maintenance',
  'Deep cleaning',
  'Other',
]
const PAYOUT_POLICIES = {
  'House cleaning': { basis: 'hourly', minimum: 100, maximum: 150 },
  Cooking: { basis: 'hourly', minimum: 120, maximum: 180 },
  Gardening: { basis: 'hourly', minimum: 100, maximum: 150 },
  'Loading/unloading': { basis: 'daily', minimum: 600, maximum: 900 },
  'General helper': { basis: 'daily', minimum: 550, maximum: 750 },
  'Skilled maintenance': { basis: 'hourly', minimum: 150, maximum: 250 },
  'Deep cleaning': { basis: 'per_task', minimum: 500, maximum: 1200 },
  Other: { basis: 'hourly', minimum: 150, maximum: null },
}

function getPayoutUnit(basis) {
  if (basis === 'daily') return 'day'
  if (basis === 'per_task') return 'task'
  return 'hour'
}

function todayAsInputValue() {
  const date = new Date()
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset())
  return date.toISOString().slice(0, 10)
}

function TaskCreation({
  isLoggedIn,
  initialLocation,
  onLogin,
  onLocationSelected,
}) {
  const [form, setForm] = useState({
    title: '',
    description: '',
    category: '',
    required_date: todayAsInputValue(),
    required_time: '',
    budget: '',
  })
  const [savedLocation, setSavedLocation] = useState(null)
  const [mapLocation, setMapLocation] = useState(null)
  const [isSelectingDifferentLocation, setIsSelectingDifferentLocation] = useState(false)
  const [isLocationPickerClosed, setIsLocationPickerClosed] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [createdTask, setCreatedTask] = useState(null)
  const [locationNotice, setLocationNotice] = useState('')
  const mapChoiceTouched = useRef(false)
  const defaultLocation = initialLocation || savedLocation
  const useMapLocation = (
    isSelectingDifferentLocation
    || (!defaultLocation && !isLocationPickerClosed)
  )
  const payoutPolicy = PAYOUT_POLICIES[form.category]
  const payoutUnit = payoutPolicy ? getPayoutUnit(payoutPolicy.basis) : ''

  useEffect(() => {
    if (!isLoggedIn) return undefined
    let active = true
    getProfileLocation()
      .then((savedLocation) => {
        if (active && savedLocation.location && savedLocation.address) {
          const selection = {
            location: savedLocation.location,
            address: savedLocation.address,
          }
          setSavedLocation(selection)
          onLocationSelected?.({ ...selection, label: selection.address })
          if (!mapChoiceTouched.current) {
            setIsSelectingDifferentLocation(false)
          }
        }
      })
      .catch((requestError) => {
        if (active) {
          setLocationNotice(`${requestError.message} Choose the task location on the map.`)
        }
      })
    return () => { active = false }
  }, [isLoggedIn, onLocationSelected])

  const updateForm = (field) => (event) => {
    const value = event.target.value
    setForm((current) => ({
      ...current,
      [field]: value,
      ...(field === 'category'
        ? { budget: value ? String(PAYOUT_POLICIES[value].minimum) : '' }
        : {}),
    }))
    setError('')
  }

  const handleMapLocationChange = (nextLocation) => {
    mapChoiceTouched.current = true
    setMapLocation(nextLocation)
    setIsSelectingDifferentLocation(true)
  }

  const handleDifferentLocationChange = (event) => {
    mapChoiceTouched.current = true
    setIsSelectingDifferentLocation(event.target.checked)
    if (event.target.checked) setIsLocationPickerClosed(false)
  }

  const handleCloseLocationPicker = () => {
    mapChoiceTouched.current = true
    setIsSelectingDifferentLocation(false)
    setIsLocationPickerClosed(true)
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setCreatedTask(null)
    if (!isLoggedIn) {
      setError('Sign in before posting a task.')
      onLogin?.()
      return
    }
    const taskLocation = useMapLocation ? mapLocation : defaultLocation
    if (!taskLocation?.location?.coordinates || !taskLocation.address?.trim()) {
      setError('Select the task location on the map before posting.')
      return
    }

    setIsSubmitting(true)
    try {
      const response = await createTask({
        ...form,
        budget: Number(form.budget),
        location: taskLocation.location,
        address: taskLocation.address,
      })
      setCreatedTask(response.task)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <section className="ks-task-creation" aria-labelledby="ks-task-creation-heading">
      <header className="ks-task-creation__header">
        <h1 id="ks-task-creation-heading">Post a task</h1>
        <p>Share the details and nearby available Helpers will be notified.</p>
      </header>
        <form className="ks-task-creation__card" onSubmit={handleSubmit}>
          <div className="ks-task-creation__grid">
            <label>
              Task title
              <input
                value={form.title}
                onChange={updateForm('title')}
                required
                minLength="3"
                maxLength="120"
                placeholder="For example, clean my apartment"
              />
            </label>
            <label>
              Category
              <select value={form.category} onChange={updateForm('category')} required>
                <option value="">Choose a service</option>
                {CATEGORIES.map((category) => (
                  <option value={category} key={category}>{category}</option>
                ))}
              </select>
            </label>
            <label className="ks-task-creation__wide">
              Description
              <textarea
                value={form.description}
                onChange={updateForm('description')}
                required
                minLength="10"
                maxLength="3000"
                rows="4"
                placeholder="Describe the work and any important details."
              />
            </label>
            <label>
              Required date
              <input
                type="date"
                value={form.required_date}
                min={todayAsInputValue()}
                onChange={updateForm('required_date')}
                required
              />
            </label>
            <label>
              Preferred time
              <input
                type="time"
                value={form.required_time}
                onChange={updateForm('required_time')}
                required
              />
            </label>
            <label>
              Budget (Rs./{payoutUnit || 'unit'})
              <input
                type="number"
                inputMode="decimal"
                value={form.budget}
                onChange={updateForm('budget')}
                required
                min={payoutPolicy?.minimum ?? 1}
                max={payoutPolicy?.maximum ?? 10000000}
                step="1"
                placeholder={payoutPolicy?.minimum ?? '150'}
              />
              {payoutPolicy && (
                <small className="ks-task-creation__budget-hint">
                  {payoutPolicy.maximum
                    ? `Choose Rs. ${payoutPolicy.minimum}-${payoutPolicy.maximum} per ${payoutUnit}. `
                    : `Minimum Rs. ${payoutPolicy.minimum} per ${payoutUnit}. `}
                  Final payout is based on verified task duration.
                </small>
              )}
            </label>
          </div>

          <section className="ks-task-creation__location">
            <h2>Task location</h2>
            {defaultLocation && !useMapLocation ? (
              <>
                <p>
                  This task will use your navbar location: <strong>{defaultLocation.address}</strong>
                </p>
                <label className="ks-task-creation__change-location">
                  <input
                    type="checkbox"
                    checked={isSelectingDifferentLocation}
                    onChange={handleDifferentLocationChange}
                  />
                  Choose a different location on the map
                </label>
              </>
            ) : (
              <p>Select the task location on the map. Your saved navbar location will not be changed.</p>
            )}
            {locationNotice && (
              <p className="ks-task-creation__location-notice" role="status">{locationNotice}</p>
            )}
            {useMapLocation && (
              <LocationPicker
                value={mapLocation}
                onChange={handleMapLocationChange}
                onClose={handleCloseLocationPicker}
              />
            )}
            {!useMapLocation && !defaultLocation && isLocationPickerClosed && (
              <button
                type="button"
                className="ks-task-creation__open-location"
                onClick={() => {
                  mapChoiceTouched.current = true
                  setIsLocationPickerClosed(false)
                  setIsSelectingDifferentLocation(true)
                }}
              >
                Choose location on the map
              </button>
            )}
          </section>

          {error && <p className="ks-task-creation__error" role="alert">{error}</p>}
          {createdTask && (
            <div className="ks-task-creation__success" role="status">
              <strong>Task posted successfully.</strong>
              <span>
                {createdTask.matching_helper_count
                  ? `${createdTask.matching_helper_count} nearby Helper(s) were notified.`
                  : 'No Helpers currently match this location and availability.'}
              </span>
            </div>
          )}
          <button className="ks-task-creation__submit" type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Posting task...' : 'Post task'}
          </button>
        </form>
    </section>
  )
}

export default TaskCreation
