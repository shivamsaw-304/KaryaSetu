import { useEffect, useState } from 'react'
import karyaSetuLogo from '../../assets/karyasetu-logo.png'
import loginArrowIcon from '../../assets/login-arrow.svg'
import passwordVisibilityIcon from '../../assets/login-eye.svg'
import {
  loginProfile,
  requestPasswordReset,
  resetPassword,
} from '../../services/api'
import './LoginModal.css'

function LoginModal({
  onClose,
  onSubmit,
  onSignUp,
  resetToken,
  onResetTokenClear,
}) {
  const [mode, setMode] = useState(resetToken ? 'reset' : 'login')
  const [isPasswordVisible, setIsPasswordVisible] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  const showLogin = () => {
    if (mode === 'reset') onResetTokenClear()
    setMode('login')
    setError('')
    setNotice('')
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setNotice('')

    const values = new FormData(event.currentTarget)
    if (mode === 'reset' && values.get('password') !== values.get('confirmPassword')) {
      setError('Passwords do not match.')
      return
    }

    setLoading(true)
    try {
      if (mode === 'forgot') {
        const result = await requestPasswordReset(String(values.get('email')).trim())
        setNotice(result.message)
        setMode('forgotSent')
      } else if (mode === 'reset') {
        const result = await resetPassword(resetToken, String(values.get('password')))
        setNotice(result.message)
        onResetTokenClear()
        setMode('login')
      } else {
        const profile = await loginProfile(values.get('identifier'), values.get('password'))
        onSubmit(profile)
      }
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }

  const titles = {
    login: 'Welcome back',
    forgot: 'Forgot password?',
    forgotSent: 'Check your email',
    reset: 'Set a new password',
  }
  const descriptions = {
    login: 'Log in with your email or mobile number and password.',
    forgot: 'Enter the email address associated with your account.',
    forgotSent: 'If an account exists for that email, a reset link will be sent.',
    reset: 'Choose a new password for your account.',
  }
  const submitLabels = {
    login: loading ? 'Logging in...' : 'Log in',
    forgot: loading ? 'Sending link...' : 'Send reset link',
    reset: loading ? 'Updating password...' : 'Reset password',
  }

  return (
    <div className="ks-login-modal__backdrop" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose()
    }}>
      <section className="ks-login-modal" role="dialog" aria-modal="true" aria-labelledby="ks-login-modal-title">
        <div className="ks-login-modal__brand">
          <span className="ks-login-modal__logo-box">
            <img src={karyaSetuLogo} alt="" className="ks-login-modal__logo" />
          </span>
          <span className="ks-login-modal__wordmark">
            <span className="ks-login-modal__wordmark-primary">Karya</span>
            <span className="ks-login-modal__wordmark-accent">Sethu</span>
          </span>
        </div>

        <header className="ks-login-modal__welcome">
          <h1 className="ks-login-modal__title" id="ks-login-modal-title">{titles[mode]}</h1>
          <p className="ks-login-modal__description">{descriptions[mode]}</p>
        </header>

        <form className="ks-login-modal__form" onSubmit={handleSubmit}>
          {mode === 'login' && (
            <>
              <label className="ks-login-modal__field">
                <span>Email or mobile number</span>
                <input type="text" name="identifier" autoComplete="username" required autoFocus />
              </label>

              <div className="ks-login-modal__field">
                <label htmlFor="ks-login-password">Password</label>
                <span className="ks-login-modal__password-wrap">
                  <input
                    id="ks-login-password"
                    type={isPasswordVisible ? 'text' : 'password'}
                    name="password"
                    autoComplete="current-password"
                    minLength={8}
                    required
                  />
                  <button type="button" className="ks-login-modal__password-toggle" aria-label="Toggle password" onClick={() => setIsPasswordVisible((visible) => !visible)}>
                    <img src={passwordVisibilityIcon} alt="" />
                  </button>
                </span>
                <button
                  type="button"
                  className="ks-login-modal__text-action ks-login-modal__forgot-action"
                  onClick={() => {
                    setMode('forgot')
                    setError('')
                    setNotice('')
                  }}
                >
                  Forgot password?
                </button>
              </div>
            </>
          )}

          {mode === 'forgot' && (
            <label className="ks-login-modal__field">
              <span>Email address</span>
              <input type="email" name="email" autoComplete="email" required autoFocus />
            </label>
          )}

          {mode === 'reset' && (
            <>
              <div className="ks-login-modal__field">
                <label htmlFor="ks-reset-password">New password</label>
                <input
                  id="ks-reset-password"
                  type={isPasswordVisible ? 'text' : 'password'}
                  name="password"
                  autoComplete="new-password"
                  minLength={8}
                  maxLength={128}
                  required
                  autoFocus
                />
              </div>
              <label className="ks-login-modal__field">
                <span>Confirm new password</span>
                <input
                  type={isPasswordVisible ? 'text' : 'password'}
                  name="confirmPassword"
                  autoComplete="new-password"
                  minLength={8}
                  maxLength={128}
                  required
                />
              </label>
            </>
          )}

          {mode === 'forgotSent' && (
            <p className="ks-login-modal__message" role="status">{notice}</p>
          )}
          {error && <p className="ks-login-modal__message" role="alert">{error}</p>}
          {notice && mode === 'login' && (
            <p className="ks-login-modal__message" role="status">{notice}</p>
          )}
          {mode !== 'forgotSent' && (
            <button type="submit" className="ks-login-modal__submit" disabled={loading}>
              <span>{submitLabels[mode]}</span>
              {mode === 'login' && <img src={loginArrowIcon} alt="" />}
            </button>
          )}
        </form>

        <footer className="ks-login-modal__footer">
          <div className="ks-login-modal__divider" />
          {mode === 'login' ? (
            <p>
              <span>Don’t have an account?</span>
              <button type="button" className="ks-login-modal__text-action" onClick={onSignUp}>Sign up</button>
            </p>
          ) : (
            <p>
              <span>Remember your password?</span>
              <button type="button" className="ks-login-modal__text-action" onClick={showLogin}>Back to log in</button>
            </p>
          )}
        </footer>
      </section>
    </div>
  )
}

export default LoginModal
