import { useRef, useState } from 'react'
import { getPincodeOptions, saveHelperProfile } from '../../services/api'
import './HelperRegistration.css'

const languageOptions = [
  'English',
  'Hindi',
  'Bengali',
  'Bhojpuri',
  'Gujarati',
  'Kannada',
  'Malayalam',
  'Marathi',
  'Odia',
  'Punjabi',
  'Tamil',
  'Telugu',
  'Urdu',
  'Other',
]

const skillOptions = [
  'Cooking',
  'House cleaning',
  'Laundry & ironing',
  'Child care',
  'Elderly care',
  'Other',
]

const weekdayOptions = [
  ['Mon', 'Monday'],
  ['Tue', 'Tuesday'],
  ['Wed', 'Wednesday'],
  ['Thu', 'Thursday'],
  ['Fri', 'Friday'],
  ['Sat', 'Saturday'],
  ['Sun', 'Sunday'],
]

function localDate() {
  const date = new Date()
  const offset = date.getTimezoneOffset()
  return new Date(date.getTime() - offset * 60_000).toISOString().slice(0, 10)
}

function HelperRegistrationPage({ user, token, onSaved }) {
  const existingProfile = user?.helper_profile || {}
  const lookupVersion = useRef(0)
  const [pincode, setPincode] = useState(existingProfile.pincode || '')
  const [mobile, setMobile] = useState(
    (existingProfile.mobile || user?.mobile || '').replace(/\D/g, '').slice(-10),
  )
  const [offices, setOffices] = useState([])
  const [city, setCity] = useState(existingProfile.city || '')
  const [state, setState] = useState(existingProfile.state || '')
  const [area, setArea] = useState(existingProfile.area || '')
  const [manualLocation, setManualLocation] = useState(false)
  const [locationLoading, setLocationLoading] = useState(false)
  const [locationMessage, setLocationMessage] = useState('')
  const [selectedLanguages, setSelectedLanguages] = useState(
    existingProfile.languages || [],
  )
  const [selectedSkills, setSelectedSkills] = useState(
    existingProfile.skills || [],
  )
  const [errorMessage, setErrorMessage] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  const districts = [...new Set(offices.map((office) => office.district))]
  const states = [...new Set(offices.map((office) => office.state))]
  const areas = offices.filter(
    (office) => office.district === city && office.state === state,
  )

  const handlePincodeChange = (event) => {
    const value = event.currentTarget.value.replace(/\D/g, '').slice(0, 6)
    setPincode(value)
    setCity('')
    setState('')
    setArea('')
    setOffices([])
    setManualLocation(false)
    setLocationMessage('')
    const requestVersion = ++lookupVersion.current

    if (value.length !== 6) {
      setLocationLoading(false)
      return
    }

    setLocationLoading(true)
    getPincodeOptions(value)
      .then((result) => {
        if (requestVersion !== lookupVersion.current) return
        setOffices(result.offices)
        setLocationMessage('Choose your city, state and area from the results.')
      })
      .catch((error) => {
        if (requestVersion !== lookupVersion.current) return
        setManualLocation(true)
        setLocationMessage(
          `${error.message} You can enter your location manually.`,
        )
      })
      .finally(() => {
        if (requestVersion === lookupVersion.current) {
          setLocationLoading(false)
        }
      })
  }

  const handleCityChange = (event) => {
    const value = event.currentTarget.value
    setCity(value)
    setArea('')
    const matchingStates = [
      ...new Set(
        offices
          .filter((office) => office.district === value)
          .map((office) => office.state),
      ),
    ]
    setState(matchingStates.length === 1 ? matchingStates[0] : '')
  }

  const handleSkillChange = (event) => {
    const { checked, value } = event.currentTarget
    setSelectedSkills((current) => (
      checked
        ? [...current, value]
        : current.filter((skill) => skill !== value)
    ))
  }

  const handleLanguageChange = (event) => {
    const { checked, value } = event.currentTarget
    setSelectedLanguages((current) => (
      checked
        ? [...current, value]
        : current.filter((language) => language !== value)
    ))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setErrorMessage('')

    if (!token) {
      setErrorMessage('Your setup session has expired. Sign in again to continue.')
      return
    }
    if (selectedLanguages.length === 0) {
      setErrorMessage('Select at least one language.')
      return
    }
    if (selectedSkills.length === 0) {
      setErrorMessage('Select at least one skill.')
      return
    }

    const formData = new FormData(event.currentTarget)
    const profile = {
      full_name: formData.get('full_name').trim(),
      mobile: formData.get('mobile').trim(),
      languages: selectedLanguages,
      email: formData.get('email').trim() || null,
      pincode,
      city: city.trim(),
      state: state.trim(),
      area: area.trim(),
      skills: selectedSkills,
      work_experience: formData.get('work_experience'),
      other_skills: formData.get('other_skills').trim() || null,
      preferred_work_type: formData.get('preferred_work_type'),
      available_from: formData.get('available_from'),
      available_days: formData.getAll('available_days'),
    }

    if (profile.available_days.length === 0) {
      setErrorMessage('Choose at least one day you are available to work.')
      return
    }
    if (selectedSkills.includes('Other') && !profile.other_skills) {
      setErrorMessage('Describe your other skills to continue.')
      return
    }

    setIsSaving(true)
    try {
      const result = await saveHelperProfile(token, profile)
      onSaved(result.user)
    } catch (error) {
      setErrorMessage(error.message)
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <main className="helper-registration">
      <div className="helper-registration__topbar">
        <a className="helper-registration__brand" href="/" aria-label="KaryaSetu home">
          Karya<span>Setu</span>
        </a>
        <span className="helper-registration__secure">Helper registration</span>
      </div>

      <div className="helper-registration__content">
        <header className="helper-registration__intro">
          <span className="helper-registration__eyebrow">WELCOME TO KARYASETU</span>
          <h1>Set up your helper profile</h1>
          <p>Tell us a little about yourself so clients can find the right help.</p>
        </header>

        <form className="helper-registration__card" onSubmit={handleSubmit}>
          <div className="helper-registration__progress">
            <span>HELPER PROFILE</span>
            <span>Step 1 of 1</span>
          </div>

          {errorMessage && (
            <div className="helper-registration__alert" role="alert">
              {errorMessage}
            </div>
          )}

          <section className="helper-registration__section">
            <div className="helper-registration__section-heading">
              <span className="helper-registration__step">01</span>
              <div>
                <h2>Personal details</h2>
                <p>Share the best way for clients to reach you.</p>
              </div>
            </div>
            <div className="helper-registration__fields">
              <label className="helper-registration__field helper-registration__field--full">
                <span>Full name <b>*</b></span>
                <input
                  type="text"
                  name="full_name"
                  autoComplete="name"
                  defaultValue={existingProfile.full_name || user?.name || ''}
                  placeholder="Enter your full name"
                  minLength="2"
                  maxLength="120"
                  required
                />
              </label>
              <label className="helper-registration__field">
                <span>Mobile number <b>*</b></span>
                <input
                  type="tel"
                  name="mobile"
                  inputMode="numeric"
                  autoComplete="tel"
                  value={mobile}
                  onChange={(event) => setMobile(event.target.value.replace(/\D/g, '').slice(0, 10))}
                  placeholder="10-digit mobile number"
                  minLength="10"
                  pattern="[0-9]{10}"
                  maxLength="10"
                  title="Enter exactly 10 digits with no spaces or symbols."
                  required
                />
              </label>
              <label className="helper-registration__field">
                <span>Email address <small>Optional</small></span>
                <input
                  type="email"
                  name="email"
                  autoComplete="email"
                  defaultValue={existingProfile.email || user?.email || ''}
                  placeholder="you@example.com"
                  maxLength="254"
                />
              </label>
              <div className="helper-registration__field helper-registration__field--full">
                <span>Languages you speak <b>*</b></span>
                <details className="helper-registration__language-picker">
                  <summary>
                    {selectedLanguages.length
                      ? selectedLanguages.join(', ')
                      : 'Select languages'}
                  </summary>
                  <div className="helper-registration__options">
                    {languageOptions.map((language) => (
                      <label key={language}>
                        <input
                          type="checkbox"
                          value={language}
                          checked={selectedLanguages.includes(language)}
                          onChange={handleLanguageChange}
                        />
                        <span>{language}</span>
                      </label>
                    ))}
                  </div>
                </details>
              </div>
            </div>
          </section>

          <section className="helper-registration__section">
            <div className="helper-registration__section-heading">
              <span className="helper-registration__step">02</span>
              <div>
                <h2>Residential details</h2>
                <p>Enter your PIN code to find your local area.</p>
              </div>
            </div>
            <div className="helper-registration__fields">
              <label className="helper-registration__field helper-registration__field--full">
                <span>PIN code <b>*</b></span>
                <input
                  type="text"
                  name="pincode"
                  inputMode="numeric"
                  autoComplete="postal-code"
                  value={pincode}
                  onChange={handlePincodeChange}
                  placeholder="6-digit PIN code"
                  pattern="\d{6}"
                  maxLength="6"
                  required
                />
                <small className="helper-registration__hint" aria-live="polite">
                  {locationLoading ? 'Finding matching areas…' : locationMessage}
                </small>
              </label>
              {manualLocation ? (
                <>
                  <label className="helper-registration__field">
                    <span>City / district <b>*</b></span>
                    <input
                      type="text"
                      value={city}
                      onChange={(event) => setCity(event.currentTarget.value)}
                      placeholder="Enter your city"
                      minLength="2"
                      maxLength="100"
                      required
                    />
                  </label>
                  <label className="helper-registration__field">
                    <span>State <b>*</b></span>
                    <input
                      type="text"
                      value={state}
                      onChange={(event) => setState(event.currentTarget.value)}
                      placeholder="Enter your state"
                      minLength="2"
                      maxLength="100"
                      required
                    />
                  </label>
                  <label className="helper-registration__field helper-registration__field--full">
                    <span>Area / locality <b>*</b></span>
                    <input
                      type="text"
                      value={area}
                      onChange={(event) => setArea(event.currentTarget.value)}
                      placeholder="Enter your area or locality"
                      minLength="2"
                      maxLength="100"
                      required
                    />
                  </label>
                </>
              ) : (
                <>
                  <label className="helper-registration__field">
                    <span>City / district <b>*</b></span>
                    <select
                      value={city}
                      onChange={handleCityChange}
                      disabled={districts.length === 0}
                      required
                    >
                      <option value="">Select city or district</option>
                      {districts.map((district) => (
                        <option key={district} value={district}>{district}</option>
                      ))}
                    </select>
                  </label>
                  <label className="helper-registration__field">
                    <span>State <b>*</b></span>
                    <select
                      value={state}
                      onChange={(event) => {
                        setState(event.currentTarget.value)
                        setArea('')
                      }}
                      disabled={states.length === 0}
                      required
                    >
                      <option value="">Select state</option>
                      {states.map((item) => (
                        <option key={item} value={item}>{item}</option>
                      ))}
                    </select>
                  </label>
                  <label className="helper-registration__field helper-registration__field--full">
                    <span>Area / locality <b>*</b></span>
                    <select
                      value={area}
                      onChange={(event) => setArea(event.currentTarget.value)}
                      disabled={areas.length === 0}
                      required
                    >
                      <option value="">Select area or locality</option>
                      {areas.map((office) => (
                        <option key={office.name} value={office.name}>
                          {office.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </>
              )}
            </div>
          </section>

          <section className="helper-registration__section">
            <div className="helper-registration__section-heading">
              <span className="helper-registration__step">03</span>
              <div>
                <h2>Skills &amp; experience</h2>
                <p>Choose the services you are comfortable providing.</p>
              </div>
            </div>
            <div className="helper-registration__fields">
              <fieldset className="helper-registration__skill-group">
                <legend>What work can you do? <b>*</b></legend>
                <div className="helper-registration__skills">
                  {skillOptions.map((skill) => (
                    <label className="helper-registration__choice" key={skill}>
                      <input
                        type="checkbox"
                        name="skills"
                        value={skill}
                        checked={selectedSkills.includes(skill)}
                        onChange={handleSkillChange}
                      />
                      <span>{skill}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <label className="helper-registration__field">
                <span>Work experience <b>*</b></span>
                <select
                  name="work_experience"
                  defaultValue={existingProfile.work_experience || ''}
                  required
                >
                  <option value="" disabled>Select your experience</option>
                  <option>No experience</option>
                  <option>Less than 1 year</option>
                  <option>1-3 years</option>
                  <option>3-5 years</option>
                  <option>5+ years</option>
                </select>
              </label>
              <label className="helper-registration__field helper-registration__field--full">
                <span>Other skills <small>Optional</small></span>
                <input
                  type="text"
                  name="other_skills"
                  defaultValue={existingProfile.other_skills || ''}
                  placeholder="Add any other skills you have"
                  maxLength="300"
                  // required={selectedSkills.includes('Other')}
                />
              </label>
            </div>
          </section>

          <section className="helper-registration__section helper-registration__section--last">
            <div className="helper-registration__section-heading">
              <span className="helper-registration__step">04</span>
              <div>
                <h2>Work preferences</h2>
                <p>Let us know when and how you would like to work.</p>
              </div>
            </div>
            <div className="helper-registration__fields">
              <label className="helper-registration__field">
                <span>Preferred work type <b>*</b></span>
                <select
                  name="preferred_work_type"
                  defaultValue={existingProfile.preferred_work_type || ''}
                  required
                >
                  <option value="" disabled>Select work type</option>
                  <option>Full-time</option>
                  <option>Part-time</option>
                  <option>One-time jobs</option>
                  <option>Flexible</option>
                </select>
              </label>
              <label className="helper-registration__field">
                <span>Available from <b>*</b></span>
                <input
                  type="date"
                  name="available_from"
                  min={localDate()}
                  defaultValue={existingProfile.available_from || localDate()}
                  required
                />
              </label>
              <fieldset className="helper-registration__availability">
                <legend>Days you are available <b>*</b></legend>
                <div className="helper-registration__days">
                  {weekdayOptions.map(([value, label]) => (
                    <label className="helper-registration__day" key={value}>
                      <input
                        type="checkbox"
                        name="available_days"
                        value={value}
                        defaultChecked={
                          existingProfile.available_days?.includes(value) || false
                        }
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            </div>
          </section>

          <div className="helper-registration__footer">
            <p>Your details help us connect you with suitable work.</p>
            <button type="submit" disabled={isSaving}>
              {isSaving ? 'Saving your profile…' : 'Save and continue'}
            </button>
          </div>
        </form>
      </div>
    </main>
  )
}

export default HelperRegistrationPage
