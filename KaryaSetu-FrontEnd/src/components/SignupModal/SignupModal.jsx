import { useEffect, useState } from 'react'
import passwordVisibilityIcon from '../../assets/login-eye.svg'
import {
  registerProfile,
  resendRegistrationCode,
  verifyRegistration,
} from '../../services/api'
import './SignupModal.css'

function SignupModal({ onClose, onSubmit, onSignIn }) {
  const [userType, setUserType] = useState('Client')
  const [phone, setPhone] = useState('')
  const [isPasswordVisible, setIsPasswordVisible] = useState(true)
  const [isConfirmPasswordVisible, setIsConfirmPasswordVisible] = useState(true)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [registrationSessionId, setRegistrationSessionId] = useState('')
  const [pendingEmail, setPendingEmail] = useState('')
  const [resendCooldown, setResendCooldown] = useState(0)

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  useEffect(() => {
    if (resendCooldown === 0) return undefined

    const timer = window.setTimeout(
      () => setResendCooldown((seconds) => Math.max(0, seconds - 1)),
      1000,
    )
    return () => window.clearTimeout(timer)
  }, [resendCooldown])

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setNotice('')

    const values = Object.fromEntries(new FormData(event.currentTarget).entries())
    const form = event.currentTarget

    if (registrationSessionId && !/^\d{6}$/.test(String(values.code || '').trim())) {
      setError('Enter the 6-digit verification code.')
      return
    }

    if (!registrationSessionId) {
      const firstName = String(values.firstName || '').trim()
      const middleName = String(values.middleName || '').trim()
      const lastName = String(values.lastName || '').trim()
      const mobile = String(values.phone || '').trim()
      const password = String(values.password || '')

      if (firstName.length < 2 || lastName.length < 2) {
        setError('First and last names must each contain at least 2 characters.')
        return
      }
      if (middleName.length > 50) {
        setError('Middle name must be 50 characters or fewer.')
        return
      }
      if (!form.elements.email.validity.valid) {
        setError('Enter a valid email address.')
        return
      }
      if (!/^\d{10}$/.test(mobile)) {
        setError('Enter a phone number containing exactly 10 digits.')
        return
      }
      if (password.length < 8 || password.length > 128) {
        setError('Password must be between 8 and 128 characters.')
        return
      }
      if (password !== values.confirmPassword) {
        setError('Passwords do not match.')
        return
      }
    }

    setLoading(true)
    try {
      if (registrationSessionId) {
        const result = await verifyRegistration(
          registrationSessionId,
          String(values.code).trim(),
        )
        onSubmit(
          result.user,
          result.profile_completion_token,
          result.access_token,
        )
      } else {
        const firstName = String(values.firstName).trim()
        const middleName = String(values.middleName || '').trim()
        const lastName = String(values.lastName).trim()
        const email = String(values.email).trim()
        const result = await registerProfile(userType.toLowerCase(), {
          first_name: firstName,
          middle_name: middleName || null,
          last_name: lastName,
          email,
          mobile: String(values.phone).trim(),
          password: values.password,
        })
        setPendingEmail(email)
        setRegistrationSessionId(result.registration_session_id)
        setNotice(result.message)
        setResendCooldown(60)
      }
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }

  const handleResendCode = async () => {
    setError('')
    setNotice('')
    setLoading(true)
    try {
      const result = await resendRegistrationCode(registrationSessionId)
      setNotice(result.message)
      setResendCooldown(60)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }

  const isVerifyingEmail = Boolean(registrationSessionId)

  return (
    <div
      className="ks-signup-modal__backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section className="ks-signup-modal" role="dialog" aria-modal="true" aria-labelledby="ks-signup-modal-title">
        <header className="ks-signup-modal__header">
          <h1 id="ks-signup-modal-title">
            {isVerifyingEmail ? 'Verify your email' : 'Create your account'}
          </h1>
          <p>
            {isVerifyingEmail
              ? `Enter the 6-digit code sent to ${pendingEmail}.`
              : 'Enter your details to register.'}
          </p>
        </header>

        <form className="ks-signup-modal__form" onSubmit={handleSubmit}>
          {!isVerifyingEmail ? (
            <>
              <div className="ks-signup-modal__row ks-signup-modal__name-row">
                <label className="ks-signup-modal__field">
                  <span>First Name *</span>
                  <input
                    type="text"
                    name="firstName"
                    autoComplete="given-name"
                    placeholder="First name"
                    minLength={2}
                    maxLength={50}
                    required
                    autoFocus
                  />
                </label>
                <label className="ks-signup-modal__field">
                  <span>Middle Name</span>
                  <input
                    type="text"
                    name="middleName"
                    autoComplete="additional-name"
                    placeholder="Middle name (optional)"
                    maxLength={50}
                  />
                </label>
                <label className="ks-signup-modal__field">
                  <span>Last Name *</span>
                  <input
                    type="text"
                    name="lastName"
                    autoComplete="family-name"
                    placeholder="Last name"
                    minLength={2}
                    maxLength={50}
                    required
                  />
                </label>
              </div>

              <div className="ks-signup-modal__row">
                <label className="ks-signup-modal__field">
                  <span>Email Address *</span>
                  <input
                    type="email"
                    name="email"
                    placeholder="you@example.com"
                    autoComplete="email"
                    autoCapitalize="none"
                    spellCheck={false}
                    maxLength={254}
                    required
                  />
                </label>

                <label className="ks-signup-modal__field">
                  <span>Mobile Number *</span>
                  <input
                    type="tel"
                    name="phone"
                    placeholder="10-digit mobile number"
                    autoComplete="tel"
                    inputMode="numeric"
                    minLength={10}
                    maxLength={10}
                    pattern="[0-9]{10}"
                    value={phone}
                    onChange={(event) => setPhone(event.target.value.replace(/\D/g, '').slice(0, 10))}
                    title="Enter exactly 10 digits with no spaces or symbols."
                    required
                  />
                </label>
              </div>

              <div className="ks-signup-modal__field">
                <label htmlFor="ks-signup-password">Password *</label>
                <span className="ks-signup-modal__password-wrap">
                  <input
                    id="ks-signup-password"
                    type={isPasswordVisible ? 'text' : 'password'}
                    name="password"
                    autoComplete="new-password"
                    minLength={8}
                    maxLength={128}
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
            </>
          ) : (
            <>
              <label className="ks-signup-modal__field">
                <span>Email verification code</span>
                <input
                  type="text"
                  name="code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  minLength={6}
                  maxLength={6}
                  pattern="[0-9]{6}"
                  title="Enter the 6-digit code sent to your email."
                  required
                  autoFocus
                />
              </label>
              <button
                type="button"
                className="ks-signup-modal__resend"
                onClick={handleResendCode}
                disabled={loading || resendCooldown > 0}
              >
                {resendCooldown > 0
                  ? `Resend code in ${resendCooldown}s`
                  : 'Resend code'}
              </button>
            </>
          )}

          {notice && (
            <p className="ks-signup-modal__verification-notice" role="status">
              {notice}
            </p>
          )}
          {error && <p role="alert">{error}</p>}
          <button type="submit" className="ks-signup-modal__submit" disabled={loading}>
            {loading
              ? (isVerifyingEmail ? 'Verifying email...' : 'Sending code...')
              : (isVerifyingEmail ? 'Verify email and create account' : 'Send verification code')}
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
