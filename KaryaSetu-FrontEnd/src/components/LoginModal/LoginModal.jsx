import { useEffect, useState } from 'react'
import karyaSetuLogo from '../../assets/karyasetu-logo.png'
import loginArrowIcon from '../../assets/login-arrow.svg'
import passwordVisibilityIcon from '../../assets/login-eye.svg'
import './LoginModal.css'

function LoginModal({ onClose, onSubmit }) {
  const [isPasswordVisible, setIsPasswordVisible] = useState(false)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose()
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  const handleSubmit = (event) => {
    event.preventDefault()
    onSubmit()
  }

  return (
    <div
      className="ks-login-modal__backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section
        className="ks-login-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ks-login-modal-title"
      >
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
          <h1 className="ks-login-modal__title" id="ks-login-modal-title">
            Welcome back
          </h1>
          <p className="ks-login-modal__description">
            Log in to continue to your account.
          </p>
        </header>

        <form className="ks-login-modal__form" onSubmit={handleSubmit}>
          <label className="ks-login-modal__field">
            <span>Email / Phone number</span>
            <input
              type="text"
              name="identifier"
              autoComplete="username"
              required
              autoFocus
            />
          </label>

          <div className="ks-login-modal__field">
            <label htmlFor="ks-login-password">Password</label>
            <span className="ks-login-modal__password-wrap">
              <input
                id="ks-login-password"
                type={isPasswordVisible ? 'text' : 'password'}
                name="password"
                autoComplete="current-password"
                minLength={6}
                defaultValue=""
                required
              />
              <button
                type="button"
                className="ks-login-modal__password-toggle"
                aria-label={isPasswordVisible ? 'Hide password' : 'Show password'}
                aria-pressed={isPasswordVisible}
                onClick={() => setIsPasswordVisible((visible) => !visible)}
              >
                <img src={passwordVisibilityIcon} alt="" />
              </button>
            </span>
          </div>

          <div className="ks-login-modal__preferences">
            <label className="ks-login-modal__remember">
              <input type="checkbox" name="remember" />
              <span>Remember me</span>
            </label>
            <button
              type="button"
              className="ks-login-modal__text-action"
              onClick={() => setNotice('Password reset is not available in this demo.')}
            >
              Forgot password?
            </button>
          </div>

          <button type="submit" className="ks-login-modal__submit">
            <span>Log in</span>
            <img src={loginArrowIcon} alt="" />
          </button>
          {notice && (
            <p className="ks-login-modal__notice" role="status">
              {notice}
            </p>
          )}
        </form>

        <footer className="ks-login-modal__footer">
          <div className="ks-login-modal__divider" />
          <p>
            <span>Don’t have an account?</span>
            <button
              type="button"
              className="ks-login-modal__text-action"
              onClick={() => setNotice('Account creation is not available in this demo.')}
            >
              Sign up
            </button>
          </p>
        </footer>
      </section>
    </div>
  )
}

export default LoginModal
