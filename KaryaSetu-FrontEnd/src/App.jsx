import { useState } from 'react'
import HomePage from './pages/Home/Home'
import './App.css'
import MyBookings from './pages/MyBookings/MyBookings'
import LoginModal from './components/LoginModal/LoginModal'
import SignupModal from './components/SignupModal/SignupModal'

function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(false)
  const [activeNav, setActiveNav] = useState('Home')
  const [passwordResetToken, setPasswordResetToken] = useState(
    () => new URLSearchParams(window.location.search).get('reset_token'),
  )
  const [isLoginOpen, setIsLoginOpen] = useState(() => Boolean(
    new URLSearchParams(window.location.search).get('reset_token'),
  ))
  const [pendingNav, setPendingNav] = useState(null)
  const [isSignupOpen, setIsSignupOpen] = useState(false)
  const [currentUser, setCurrentUser] = useState(null)
  

  // this line checks  if user is not login it will redirect to login page
  const handleNavChange = (destination) => {
    if (!isLoggedIn && destination !== 'Home') {
      setPendingNav(destination)
      setIsLoginOpen(true)
      return
    }

    setActiveNav(destination)
  }

  const handleLogin = (profile) => {
    setIsLoggedIn(true)
    setCurrentUser(profile)
    if (pendingNav) setActiveNav(pendingNav)
    setPendingNav(null)
    setIsLoginOpen(false)
  }

  const handleLogout = () => {
    setIsLoggedIn(false)
    setCurrentUser(null)
    setActiveNav('Home')
  }

  const closeLogin = () => {
    setPendingNav(null)
    setIsLoginOpen(false)
  }

  const openSignup = () => {
    setIsLoginOpen(false)
    setIsSignupOpen(true)
  }

  const closeSignup = () => {
    setIsSignupOpen(false)
  }

  const clearPasswordResetToken = () => {
    setPasswordResetToken(null)
    const url = new URL(window.location.href)
    url.searchParams.delete('reset_token')
    window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`)
  }

  const handleSignup = (profile) => {
    setIsLoggedIn(true)
    setCurrentUser(profile)
    setIsSignupOpen(false)
  }

  return (
    <>
      {activeNav === 'My Bookings' ? (
        <MyBookings
          activeNav={activeNav}
          isLoggedIn={isLoggedIn}
          userName={currentUser?.name || currentUser?.role || 'Client'}
          onNavChange={handleNavChange}
          onLogin={() => setIsLoginOpen(true)}
          onSignUp={openSignup}
          onLogout={handleLogout}
        />
      ) : (
        <HomePage
          activeNav={activeNav}
          isLoggedIn={isLoggedIn}
          userName={currentUser?.name || currentUser?.role || 'Client'}
          onNavChange={handleNavChange}
          onLogin={() => setIsLoginOpen(true)}
          onSignUp={openSignup}
          onLogout={handleLogout}
        />
      )}
      {isLoginOpen && (
        <LoginModal
          onClose={closeLogin}
          onSubmit={handleLogin}
          onSignUp={openSignup}
          resetToken={passwordResetToken}
          onResetTokenClear={clearPasswordResetToken}
        />
      )}
      {isSignupOpen && (
        <SignupModal
          onClose={closeSignup}
          onSubmit={handleSignup}
          onSignIn={() => {
            setIsSignupOpen(false)
            setIsLoginOpen(true)
          }}
        />
      )}
    </>
  )
}

export default App
