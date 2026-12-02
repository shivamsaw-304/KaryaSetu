import { useState } from 'react'
import NonLoginDashboard from './pages/Home/Home'
import './App.css'

function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(false)

  return (
    <NonLoginDashboard
      isLoggedIn={isLoggedIn}
      onLogin={() => setIsLoggedIn(true)}
      onLogout={() => setIsLoggedIn(false)}
    />
  )
}

export default App
