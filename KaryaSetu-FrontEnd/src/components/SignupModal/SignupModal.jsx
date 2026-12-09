import { useEffect, useState } from 'react'
import passwordVisibilityIcon from '../../assets/login-eye.svg'
import './SignupModal.css'

function SignupModal({ onClose, onSubmit, onSignIn }) {
  const [userType, setUserType] = useState('Helper')
  const [isPasswordVisible, setIsPasswordVisible] = useState(false)

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose()
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  const handleSubmit = (event) => {
    event.preventDefault()
    onSubmit(userType)
  }

  return (
    <div
      className="ks-signup-modal__backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section
        className="ks-signup-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ks-signup-modal-title"
      >
        <header className="ks-signup-modal__header">
          <h1 id="ks-signup-modal-title">Create your account</h1>
          <p>Enter your details, then choose your user type.</p>
        </header>

        <form className="ks-signup-modal__form" onSubmit={handleSubmit}>
          <div className="ks-signup-modal__row">
            <label className="ks-signup-modal__field">
              <span>Full name</span>
              <input
                type="text"
                name="fullName"
                placeholder="Your full name"
                autoComplete="name"
                required
                autoFocus
              />
            </label>

            <label className="ks-signup-modal__field">
              <span>Email address</span>
              <input
                type="email"
                name="email"
                placeholder="you@example.com"
                autoComplete="email"
                required
              />
            </label>
          </div>

          <label className="ks-signup-modal__field">
            <span>Phone number</span>
            <input
              type="tel"
              name="phone"
              placeholder="Enter your phone number"
              autoComplete="tel"
              required
            />
          </label>

          <label className="ks-signup-modal__field">
            <span>Address</span>
            <textarea
              name="address"
              placeholder="Street address, city, state and postal code"
              autoComplete="street-address"
              required
            />
          </label>

          <div className="ks-signup-modal__field">
            <label htmlFor="ks-signup-password">Password</label>
            <span className="ks-signup-modal__password-wrap">
              <input
                id="ks-signup-password"
                type={isPasswordVisible ? 'text' : 'password'}
                name="password"
                placeholder="Create a password"
                autoComplete="new-password"
                minLength={6}
                required
              />
              <button
                type="button"
                className="ks-signup-modal__password-toggle"
                aria-label={isPasswordVisible ? 'Hide password' : 'Show password'}
                aria-pressed={isPasswordVisible}
                onClick={() => setIsPasswordVisible((visible) => !visible)}
              >
                <img src={passwordVisibilityIcon} alt="" />
              </button>
            </span>
          </div>

          <fieldset className="ks-signup-modal__user-type">
            <legend>Choose your user type</legend>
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

          <button type="submit" className="ks-signup-modal__submit">
            Create account
          </button>
        </form>

        <p className="ks-signup-modal__signin">
          <span>Already have an account?</span>
          <button type="button" onClick={onSignIn}>
            Sign in
          </button>
        </p>
      </section>
    </div>
  )
}

export default SignupModal
