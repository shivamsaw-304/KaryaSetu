import { useEffect, useState } from 'react'
import passwordVisibilityIcon from '../../assets/login-eye.svg'
import { registerProfile } from '../../services/api'
import './SignupModal.css'

function SignupModal({ onClose, onSubmit, onSignIn }) {
  const [userType, setUserType] = useState('Client')
  const [isPasswordVisible, setIsPasswordVisible] = useState(false)
  const [isConfirmPasswordVisible, setIsConfirmPasswordVisible] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')

    const values = Object.fromEntries(new FormData(event.currentTarget).entries())
    const confirmInput = event.currentTarget.elements.confirmPassword

    if (values.password !== values.confirmPassword) {
      confirmInput.setCustomValidity('Passwords do not match')
      confirmInput.reportValidity()
      confirmInput.addEventListener('input', () => confirmInput.setCustomValidity(''), { once: true })
      return
    }

    setLoading(true)
    try {
      const result = await registerProfile(userType.toLowerCase(), {
        first_name: values.firstName.trim(),
        middle_name: values.middleName.trim() || null,
        last_name: values.lastName.trim(),
        email: values.email.trim() || null,
        mobile: values.phone.trim(),
        password: values.password,
      })
      onSubmit(result.user)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className="ks-signup-modal__backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section className="ks-signup-modal" role="dialog" aria-modal="true" aria-labelledby="ks-signup-modal-title">
        <header className="ks-signup-modal__header">
          <h1 id="ks-signup-modal-title">Create your account</h1>
          <p>Enter your details to register.</p>
        </header>

        <form className="ks-signup-modal__form" onSubmit={handleSubmit}>
          <div className="ks-signup-modal__row ks-signup-modal__name-row">
            <label className="ks-signup-modal__field">
              <span>First Name *</span>
              <input name="firstName" placeholder="First name" minLength={2} maxLength={50} required autoFocus />
            </label>
            <label className="ks-signup-modal__field">
              <span>Middle Name</span>
              <input name="middleName" placeholder="Middle name (optional)" maxLength={50} />
            </label>
            <label className="ks-signup-modal__field">
              <span>Last Name *</span>
              <input name="lastName" placeholder="Last name" minLength={2} maxLength={50} required />
            </label>
          </div>

          <div className="ks-signup-modal__row">
            <label className="ks-signup-modal__field">
              <span>Email Address (optional)</span>
              <input type="email" name="email" placeholder="you@example.com" autoComplete="email" />
            </label>

            <label className="ks-signup-modal__field">
              <span>Mobile Number *</span>
              <input type="tel" name="phone" placeholder="+91XXXXXXXXXX" autoComplete="tel" required />
            </label>
          </div>

          <div className="ks-signup-modal__field">
            <label htmlFor="ks-signup-password">Password *</label>
            <span className="ks-signup-modal__password-wrap">
              <input
                id="ks-signup-password"
                type={isPasswordVisible ? 'text' : 'password'}
                name="password"
                minLength={8}
                maxLength={128}
                autoComplete="new-password"
                required
              />
              <button type="button" className="ks-signup-modal__password-toggle" aria-label="Toggle password" onClick={() => setIsPasswordVisible((visible) => !visible)}>
                <img src={passwordVisibilityIcon} alt="" />
              </button>
            </span>
          </div>

          <div className="ks-signup-modal__field">
            <label htmlFor="ks-signup-confirm-password">Confirm Password *</label>
            <span className="ks-signup-modal__password-wrap">
              <input
                id="ks-signup-confirm-password"
                type={isConfirmPasswordVisible ? 'text' : 'password'}
                name="confirmPassword"
                minLength={8}
                maxLength={128}
                autoComplete="new-password"
                required
              />
              <button type="button" className="ks-signup-modal__password-toggle" aria-label="Toggle confirm password" onClick={() => setIsConfirmPasswordVisible((visible) => !visible)}>
                <img src={passwordVisibilityIcon} alt="" />
              </button>
            </span>
          </div>

          <fieldset className="ks-signup-modal__user-type">
            <legend>Role *</legend>
            <div className="ks-signup-modal__segmented">
              {['Client', 'Helper'].map((type) => (
                <button
                  key={type}
                  type="button"
                  className={userType === type ? 'is-selected' : ''}
                  aria-pressed={userType === type}
                  onClick={() => setUserType(type)}
                >
                  {type}
                </button>
              ))}
            </div>
          </fieldset>

          {error && <p role="alert">{error}</p>}
          <button type="submit" className="ks-signup-modal__submit" disabled={loading}>
            {loading ? 'Creating account...' : 'Create account'}
          </button>
        </form>

        <p className="ks-signup-modal__signin">
          <span>Already have an account?</span>
          <button type="button" onClick={onSignIn}>Sign in</button>
        </p>
      </section>
    </div>
  )
}

export default SignupModal
