import { useState } from 'react'
import HomePage from './pages/Home/Home'
import './App.css'
import MyBookings from './pages/MyBookings/MyBookings'
import LoginModal from './components/LoginModal/LoginModal'
import SignupModal from './components/SignupModal/SignupModal'

function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(false)
  const [activeNav, setActiveNav] = useState('Home')
  const [isLoginOpen, setIsLoginOpen] = useState(false)
  const [pendingNav, setPendingNav] = useState(null)
  const [isSignupOpen, setIsSignupOpen] = useState(false)
  

  // this line checks  if user is not login it will redirect to login page
  const handleNavChange = (destination) => {
    if (!isLoggedIn && destination !== 'Home') {
      setPendingNav(destination)
      setIsLoginOpen(true)
      return
    }

    setActiveNav(destination)
  }

  const handleDemoLogin = () => {
    setIsLoggedIn(true)
    if (pendingNav) setActiveNav(pendingNav)
    setPendingNav(null)
    setIsLoginOpen(false)
  }

  const handleLogout = () => {
    setIsLoggedIn(false)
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

  const handleSignup = () => {
    setIsLoggedIn(true)
    setIsSignupOpen(false)
  }

  return (
    <>
      {activeNav === 'My Bookings' ? (
        <MyBookings
          activeNav={activeNav}
          isLoggedIn={isLoggedIn}
          onNavChange={handleNavChange}
          onLogin={() => setIsLoginOpen(true)}
          onSignUp={openSignup}
          onLogout={handleLogout}
        />
      ) : (
        <HomePage
          activeNav={activeNav}
          isLoggedIn={isLoggedIn}
          onNavChange={handleNavChange}
          onLogin={() => setIsLoginOpen(true)}
          onSignUp={openSignup}
          onLogout={handleLogout}
        />
      )}
      {isLoginOpen && (
        <LoginModal
          onClose={closeLogin}
          onSubmit={handleDemoLogin}
          onSignUp={openSignup}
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
