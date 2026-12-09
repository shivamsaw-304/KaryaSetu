import { useEffect, useState } from 'react'
import passwordVisibilityIcon from '../../assets/login-eye.svg'
import './SignupModal.css'

function SignupModal({ onClose, onSubmit, onSignIn }) {
  const [userType, setUserType] = useState('Helper')
  const [isPasswordVisible, setIsPasswordVisible] = useState(false)
  const [isConfirmPasswordVisible, setIsConfirmPasswordVisible] = useState(false)
  const [step, setStep] = useState(1)

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose()
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  const handleSubmit = (event) => {
    event.preventDefault()
    if (step === 1) {
      const formData = new FormData(event.currentTarget)
      const password = formData.get('password')
      const confirmPassword = formData.get('confirmPassword')
      const confirmInput = event.currentTarget.elements.confirmPassword

      if (password !== confirmPassword) {
        confirmInput.setCustomValidity('Passwords do not match')
        confirmInput.reportValidity()
        confirmInput.addEventListener('input', () => confirmInput.setCustomValidity(''), { once: true })
        return
      }

      setStep(2)
      return
    }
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
          <p className="ks-signup-modal__step">STEP {step} OF 2</p>
          <h1 id="ks-signup-modal-title">
            {step === 1 ? 'Create your account' : 'Verify your email and phone'}
          </h1>
          {step === 1 ? (
            <p>Enter your email and phone number, then choose your user type.</p>
          ) : (
            <p>Enter both one-time codes to finish creating your account.</p>
          )}
        </header>

        {step === 1 ? (
          <form className="ks-signup-modal__form" onSubmit={handleSubmit}>
            <div className="ks-signup-modal__row">
              <label className="ks-signup-modal__field">
                <span>Email address</span>
                <input
                  type="email"
                  name="email"
                  placeholder="you@example.com"
                  autoComplete="email"
                  required
                  autoFocus
                />
              </label>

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
            </div>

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

            <div className="ks-signup-modal__field">
              <label htmlFor="ks-signup-confirm-password">Confirm password</label>
              <span className="ks-signup-modal__password-wrap">
                <input
                  id="ks-signup-confirm-password"
                  type={isConfirmPasswordVisible ? 'text' : 'password'}
                  name="confirmPassword"
                  placeholder="Re-enter your password"
                  autoComplete="new-password"
                  minLength={6}
                  required
                />
                <button
                  type="button"
                  className="ks-signup-modal__password-toggle"
                  aria-label={isConfirmPasswordVisible ? 'Hide confirm password' : 'Show confirm password'}
                  aria-pressed={isConfirmPasswordVisible}
                  onClick={() => setIsConfirmPasswordVisible((visible) => !visible)}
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
              Next
            </button>
          </form>
        ) : (
          <form className="ks-signup-modal__form" onSubmit={handleSubmit}>
            <label className="ks-signup-modal__field">
              <span>Email verification code</span>
              <small>Check your inbox for the code sent to your email address.</small>
              <input
                type="text"
                name="emailCode"
                placeholder="Enter email code"
                inputMode="numeric"
                required
                autoFocus
              />
            </label>

            <label className="ks-signup-modal__field">
              <span>SMS verification code</span>
              <small>Check your text messages for the code sent to your phone number.</small>
              <input
                type="text"
                name="smsCode"
                placeholder="Enter SMS code"
                inputMode="numeric"
                required
              />
            </label>

            <button type="submit" className="ks-signup-modal__submit">
              Verify and create account
            </button>

            <button
              type="button"
              className="ks-signup-modal__back"
              onClick={() => setStep(1)}
            >
              Back to registration
            </button>
          </form>
        )}

        {step === 1 && (
          <p className="ks-signup-modal__signin">
            <span>Already have an account?</span>
            <button type="button" onClick={onSignIn}>
              Sign in
            </button>
          </p>
        )}
      </section>
    </div>
  )
}

export default SignupModal
