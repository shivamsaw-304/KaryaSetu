import { useEffect, useRef, useState } from 'react'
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
}) {
  const [mode, setMode] = useState('login')
  const [isPasswordVisible, setIsPasswordVisible] = useState(false)
  const [isResetPasswordVisible, setIsResetPasswordVisible] = useState(false)
  const [isConfirmResetPasswordVisible, setIsConfirmResetPasswordVisible] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [resetEmail, setResetEmail] = useState('')
  const [resetCode, setResetCode] = useState(Array(6).fill(''))
  const resetCodeInputs = useRef([])
  const [resendCooldown, setResendCooldown] = useState(0)
  const [resendCount, setResendCount] = useState(0)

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

  const showLogin = () => {
    setMode('login')
    setError('')
    setNotice('')
    setResetCode(Array(6).fill(''))
    setResendCooldown(0)
  }

  const handleResetCodeChange = (index, value) => {
    const digits = value.replace(/\D/g, '')
    const nextCode = [...resetCode]

    if (!digits) {
      nextCode[index] = ''
      setResetCode(nextCode)
      return
    }

    digits.slice(0, 6 - index).split('').forEach((digit, offset) => {
      nextCode[index + offset] = digit
    })
    setResetCode(nextCode)
    resetCodeInputs.current[Math.min(index + digits.length, 5)]?.focus()
  }

  const handleResetCodePaste = (event, index) => {
    event.preventDefault()
    const digits = event.clipboardData.getData('text').replace(/\D/g, '')
    if (!digits) return

    const nextCode = [...resetCode]
    digits.slice(0, 6 - index).split('').forEach((digit, offset) => {
      nextCode[index + offset] = digit
    })
    setResetCode(nextCode)
    resetCodeInputs.current[Math.min(index + digits.length, 5)]?.focus()
  }

  const handleResetCodeKeyDown = (event, index) => {
    if (event.key === 'Backspace' && !resetCode[index] && index > 0) {
      resetCodeInputs.current[index - 1]?.focus()
    } else if (event.key === 'ArrowLeft' && index > 0) {
      resetCodeInputs.current[index - 1]?.focus()
    } else if (event.key === 'ArrowRight' && index < 5) {
      resetCodeInputs.current[index + 1]?.focus()
    }
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setNotice('')

    const values = new FormData(event.currentTarget)
    if (mode === 'reset' && resetCode.some((digit) => !/^\d$/.test(digit))) {
      setError('Enter the 6-digit reset code.')
      return
    }
    if (
      mode === 'reset'
      && values.get('password') !== values.get('confirmPassword')
    ) {
      setError('Passwords do not match.')
      return
    }

    setLoading(true)
    try {
      if (mode === 'forgot') {
        const email = String(values.get('email')).trim()
        const result = await requestPasswordReset(email)
        setResetEmail(email)
        setResetCode(Array(6).fill(''))
        setResendCount(0)
        setResendCooldown(60)
        setNotice(result.message)
        setMode('reset')
      } else if (mode === 'reset') {
        const result = await resetPassword(
          resetEmail,
          resetCode.join(''),
          String(values.get('password')),
        )
        setNotice(result.message)
        setResetCode(Array(6).fill(''))
        setMode('login')
        setResendCooldown(0)
      } else {
        const result = await loginProfile(values.get('identifier'), values.get('password'))
        onSubmit(
          result.user,
          result.profile_completion_token,
          result.access_token,
        )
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
      const result = await requestPasswordReset(resetEmail)
      setNotice(result.message)
      setResetCode(Array(6).fill(''))
      setResendCount((count) => count + 1)
      setResendCooldown(60)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }

  const titles = {
    login: 'Welcome back',
    forgot: 'Forgot password?',
    reset: 'Enter code and reset password',
  }
  const descriptions = {
    login: 'Log in with your email or mobile number and password.',
    forgot: 'Enter the email address associated with your account.',
    reset: `Enter the 6-digit code sent to ${resetEmail} and choose a new password.`,
  }
  const submitLabels = {
    login: loading ? 'Logging in...' : 'Log in',
    forgot: loading ? 'Sending code...' : 'Send reset code',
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
                <span>6-digit email code</span>
                <div className="ks-login-modal__code-inputs" role="group" aria-label="6-digit password reset code">
                  {resetCode.map((digit, index) => (
                    <input
                      key={index}
                      ref={(element) => {
                        resetCodeInputs.current[index] = element
                      }}
                      type="text"
                      inputMode="numeric"
                      autoComplete={index === 0 ? 'one-time-code' : 'off'}
                      maxLength={index === 0 ? 6 : 1}
                      pattern="[0-9]"
                      value={digit}
                      aria-label={`Reset code digit ${index + 1}`}
                      onChange={(event) => handleResetCodeChange(index, event.target.value)}
                      onPaste={(event) => handleResetCodePaste(event, index)}
                      onKeyDown={(event) => handleResetCodeKeyDown(event, index)}
                      required
                      autoFocus={index === 0}
                    />
                  ))}
                </div>
              </div>
              <button
                type="button"
                className="ks-login-modal__text-action ks-login-modal__forgot-action"
                onClick={handleResendCode}
                disabled={loading || resendCooldown > 0 || resendCount >= 3}
              >
                {resendCount >= 3
                  ? 'Resend limit reached'
                  : resendCooldown > 0
                    ? `Resend code in ${resendCooldown}s`
                    : 'Resend code'}
              </button>
              <div className="ks-login-modal__field">
                <label htmlFor="ks-reset-password">New password</label>
                <span className="ks-login-modal__password-wrap">
                  <input
                    id="ks-reset-password"
                    type={isResetPasswordVisible ? 'text' : 'password'}
                    name="password"
                    autoComplete="new-password"
                    minLength={8}
                    maxLength={128}
                    required
                  />
                  <button
                    type="button"
                    className="ks-login-modal__password-toggle"
                    aria-label={isResetPasswordVisible ? 'Hide new password' : 'Show new password'}
                    aria-pressed={isResetPasswordVisible}
                    onClick={() => setIsResetPasswordVisible((visible) => !visible)}
                  >
                    <img src={passwordVisibilityIcon} alt="" />
                  </button>
                </span>
              </div>
              <div className="ks-login-modal__field">
                <label htmlFor="ks-confirm-reset-password">Confirm new password</label>
                <span className="ks-login-modal__password-wrap">
                  <input
                    id="ks-confirm-reset-password"
                    type={isConfirmResetPasswordVisible ? 'text' : 'password'}
                    name="confirmPassword"
                    autoComplete="new-password"
                    minLength={8}
                    maxLength={128}
                    required
                  />
                  <button
                    type="button"
                    className="ks-login-modal__password-toggle"
                    aria-label={isConfirmResetPasswordVisible ? 'Hide confirmed password' : 'Show confirmed password'}
                    aria-pressed={isConfirmResetPasswordVisible}
                    onClick={() => setIsConfirmResetPasswordVisible((visible) => !visible)}
                  >
                    <img src={passwordVisibilityIcon} alt="" />
                  </button>
                </span>
              </div>
            </>
          )}

          {error && <p className="ks-login-modal__message" role="alert">{error}</p>}
          {notice && (
            <p className="ks-login-modal__message" role="status">{notice}</p>
          )}
          <button type="submit" className="ks-login-modal__submit" disabled={loading}>
            <span>{submitLabels[mode]}</span>
            {mode === 'login' && <img src={loginArrowIcon} alt="" />}
          </button>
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
