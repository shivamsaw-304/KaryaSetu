import { useState } from 'react'
import HomePage from './pages/Home/Home'
import './App.css'
import MyBookings from './pages/MyBookings/MyBookings'

function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(false)
  const [activeNav, setActiveNav] = useState('Home')

  return (
    activeNav === 'My Bookings' ? (
      <MyBookings
        activeNav={activeNav}
        isLoggedIn={isLoggedIn}
        onNavChange={setActiveNav}
        onLogin={() => setIsLoggedIn(true)}
        onLogout={() => setIsLoggedIn(false)}
      />
    ) : (
      <HomePage
        activeNav={activeNav}
        isLoggedIn={isLoggedIn}
        onNavChange={setActiveNav}
        onLogin={() => setIsLoggedIn(true)}
        onLogout={() => setIsLoggedIn(false)}
      />
    )
  )
}

export default App
