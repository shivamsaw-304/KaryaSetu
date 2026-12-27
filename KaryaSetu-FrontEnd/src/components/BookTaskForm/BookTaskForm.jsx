import { useState } from 'react'
import './BookTaskForm.css'

const SERVICE_OPTIONS = [
  'Home cleaning',
  'Cooking assistance',
  'Garden maintenance',
  'Plumbing',
  'Electrical',
  'Carpentry',
]

const TIME_OPTIONS = [
  'Morning (8:00 AM - 12:00 PM)',
  'Afternoon (12:00 PM - 4:00 PM)',
  'Evening (4:00 PM - 8:00 PM)',
]

function BookTaskForm({ isLoggedIn = false, onSubmit }) {
  const [formData, setFormData] = useState({
    service: '',
    details: '',
    preferredDate: '',
    preferredTime: '',
  })
  const [statusMessage, setStatusMessage] = useState('')

  const handleChange = (field) => (event) => {
    setFormData((prev) => ({ ...prev, [field]: event.target.value }))
    if (statusMessage) {
      setStatusMessage('')
    }
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    if (!formData.service) {
      setStatusMessage('Please select a service to continue.')
      return
    }
    setStatusMessage(
      isLoggedIn
        ? 'Continue to choose the task location and post your request.'
        : 'Please log in or sign up to add a location and post your task.'
    )
    onSubmit?.(formData)
  }

  return (
    <form className="ks-booking-form" onSubmit={handleSubmit} noValidate>
      <div className="ks-booking-form__header">
        <h2 className="ks-booking-form__title">Book a task</h2>
        <p className="ks-booking-form__subtitle">Tell us what you need help with.</p>
      </div>

      <div className="ks-booking-form__field">
        <label htmlFor="ks-service" className="ks-booking-form__label">
          Service
        </label>
        <div className="ks-booking-form__select-wrap">
          <select
            id="ks-service"
            className={`ks-booking-form__control ks-booking-form__select${
              formData.service ? ' has-value' : ''
            }`}
            value={formData.service}
            onChange={handleChange('service')}
          >
            <option value="">Select a service</option>
            {SERVICE_OPTIONS.map((service) => (
              <option key={service} value={service}>
                {service}
              </option>
            ))}
          </select>
          <span className="ks-booking-form__caret" aria-hidden="true">
            ▾
          </span>
        </div>
      </div>

      <div className="ks-booking-form__field">
        <label htmlFor="ks-details" className="ks-booking-form__label">
          Task details
        </label>
        <textarea
          id="ks-details"
          className="ks-booking-form__control ks-booking-form__textarea"
          placeholder="Describe the work you need help with…"
          value={formData.details}
          onChange={handleChange('details')}
        />
      </div>

      <div className="ks-booking-form__row">
        <div className="ks-booking-form__field">
          <label htmlFor="ks-date" className="ks-booking-form__label">
            Preferred date
          </label>
          <input
            id="ks-date"
            type="text"
            className="ks-booking-form__control"
            placeholder="DD / MM / YYYY"
            value={formData.preferredDate}
            onChange={handleChange('preferredDate')}
          />
        </div>

        <div className="ks-booking-form__field">
          <label htmlFor="ks-time" className="ks-booking-form__label">
            Preferred time
          </label>
          <div className="ks-booking-form__select-wrap">
            <select
              id="ks-time"
              classNagit add .
git rebase --continue              id="ks-time"me={`ks-booking-form__control ks-booking-form__select${
  
                formData.preferredTime ? ' has-value' : ''
              }`}
              value={formData.preferredTime}
              onChange={handleChange('preferredTime')}
            >
              <option value="">Select time</option>
              {TIME_OPTIONS.map((slot) => (
                <option key={slot} value={slot}>
                  {slot}
                </option>
              ))}
            </select>
            <span className="ks-booking-form__caret" aria-hidden="true">
              ▾
            </span>
          </div>
        </div>
      </div>

      <button type="submit" className="ks-booking-form__submit">
        Continue to booking
      </button>

      <p className="ks-booking-form__reassurance">
        {statusMessage || 'Choose a service, then add a location and budget to post your task.'}
      </p>
    </form>
  )
}

export default BookTaskForm
