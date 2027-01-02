import { useCallback, useEffect, useState } from 'react'
import HomePage from './pages/Home/Home'
import './App.css'
import MyBookings from './pages/MyBookings/MyBookings'
import LoginModal from './components/LoginModal/LoginModal'
import SignupModal from './components/SignupModal/SignupModal'
import HelperRegistrationPage from './pages/HelperRegistration/HelperRegistration'
import HelperDashboard from './pages/HelperDashboard/HelperDashboard'
import LocationSettings from './pages/LocationSettings/LocationSettings'
import Tasks from './pages/Tasks/Tasks'
import NotificationsPanel from './components/NotificationsPanel/NotificationsPanel'
import {
  getApiAccessToken,
  getCurrentUserSession,
  getNotifications,
  logoutProfile,
  markNotificationRead,
  setApiAccessToken,
  setUnauthorizedHandler,
} from './services/api'

const ACTIVE_NAV_STORAGE_KEY = 'karyasetu_active_nav'

function readStoredNav() {
  try {
    return window.sessionStorage.getItem(ACTIVE_NAV_STORAGE_KEY) || 'Home'
  } catch {
    return 'Home'
  }
}

function writeStoredNav(nav) {
  try {
    if (nav && nav !== 'Home') {
      window.sessionStorage.setItem(ACTIVE_NAV_STORAGE_KEY, nav)
    } else {
      window.sessionStorage.removeItem(ACTIVE_NAV_STORAGE_KEY)
    }
  } catch {
    // Ignore storage errors in restricted browser contexts.
  }
}

function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(false)
  const [activeNav, setActiveNav] = useState('Home')
  const [isLoginOpen, setIsLoginOpen] = useState(false)
  const [pendingNav, setPendingNav] = useState(null)
  const [isSignupOpen, setIsSignupOpen] = useState(false)
  const [currentUser, setCurrentUser] = useState(null)
  const [profileCompletionToken, setProfileCompletionToken] = useState(null)
  const [locationLabel, setLocationLabel] = useState('Choose your area')
  const [selectedTaskId, setSelectedTaskId] = useState(null)
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false)
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [notificationError, setNotificationError] = useState('')
  const [selectedLocation, setSelectedLocation] = useState(null)

  useEffect(() => {
    const resetLocalSession = () => {
      setIsLoggedIn(false)
      setCurrentUser(null)
      setProfileCompletionToken(null)
      setLocationLabel('Choose your area')
      setSelectedLocation(null)
      setApiAccessToken(null)
      writeStoredNav('Home')
      setIsNotificationsOpen(false)
      setNotifications([])
      setUnreadCount(0)
      setNotificationError('')
      setSelectedTaskId(null)
      setActiveNav('Home')
    }

    setUnauthorizedHandler(resetLocalSession)

    const existingToken = getApiAccessToken()
    if (!existingToken) {
      return () => setUnauthorizedHandler(null)
    }

    let active = true
    getCurrentUserSession()
      .then((result) => {
        if (!active) return
        setIsLoggedIn(true)
        setCurrentUser(result.user)
        setProfileCompletionToken(result.profile_completion_token || null)
        const savedNav = readStoredNav()
        if (savedNav && savedNav !== 'Home') {
          setActiveNav(savedNav)
        }
      })
      .catch(() => {
        if (active) resetLocalSession()
      })

    return () => {
      active = false
      setUnauthorizedHandler(null)
    }
  }, [])

  useEffect(() => {
    if (isLoggedIn) {
      writeStoredNav(activeNav)
    }
  }, [isLoggedIn, activeNav])

  useEffect(() => {
    if (!isLoggedIn) return undefined

    let active = true
    const refresh = async () => {
      try {
        const result = await getNotifications()
        if (!active) return
        setNotifications(result.notifications || [])
        setUnreadCount(result.unread_count || 0)
        setNotificationError('')
      } catch (error) {
        if (active) setNotificationError(error.message)
      }
    }

    refresh()
    const timer = window.setInterval(refresh, 30000)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [isLoggedIn, currentUser?.user_id])

  // this line checks  if user is not login it will redirect to login page
  const handleNavChange = (destination) => {
    if (!isLoggedIn && destination !== 'Home') {
      setPendingNav(destination)
      setIsLoginOpen(true)
      return
    }

    setSelectedTaskId(null)
    setActiveNav(destination)
    if (isLoggedIn) writeStoredNav(destination)
  }

  const handleLogin = (profile, completionToken, accessToken) => {
    setIsLoggedIn(true)
    setCurrentUser(profile)
    setProfileCompletionToken(completionToken || null)
    setApiAccessToken(accessToken)
    const nextNav = profile.role === 'helper' ? 'Home' : (pendingNav || 'Home')
    setActiveNav(nextNav)
    writeStoredNav(nextNav)
    setSelectedTaskId(null)
    setPendingNav(null)
    setIsLoginOpen(false)
  }

  const handleLogout = () => {
    if (getApiAccessToken()) {
      logoutProfile().catch(() => {})
    }
    setIsLoggedIn(false)
    setCurrentUser(null)
    setProfileCompletionToken(null)
    setApiAccessToken(null)
    setLocationLabel('Choose your area')
    setSelectedLocation(null)
    writeStoredNav('Home')
    setIsNotificationsOpen(false)
    setNotifications([])
    setUnreadCount(0)
    setNotificationError('')
    setSelectedTaskId(null)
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

  const handleSignup = (profile, completionToken, accessToken) => {
    setIsLoggedIn(true)
    setCurrentUser(profile)
    setProfileCompletionToken(completionToken || null)
    setApiAccessToken(accessToken)
    const nextNav = profile.role === 'helper' ? 'Home' : (pendingNav || 'Home')
    setActiveNav(nextNav)
    writeStoredNav(nextNav)
    setPendingNav(null)
    setIsSignupOpen(false)
  }

  const handleLocationSelected = useCallback((selection) => {
    if (selection?.location && selection?.address) {
      setSelectedLocation({
        location: selection.location,
        address: selection.address,
      })
    }
    if (selection?.label || selection?.address) {
      setLocationLabel(selection.label || selection.address)
    }
  }, [])

  const refreshNotifications = async () => {
    try {
      const result = await getNotifications()
      setNotifications(result.notifications || [])
      setUnreadCount(result.unread_count || 0)
      setNotificationError('')
    } catch (error) {
      setNotificationError(error.message)
    }
  }

  const openNotificationTask = (taskId) => {
    setIsNotificationsOpen(false)
    setSelectedTaskId(taskId)
    setActiveNav(currentUser?.role === 'helper' ? 'Find Tasks' : 'My Tasks')
  }

  const openHomeNotification = async (notification) => {
    if (!notification.is_read) {
      try {
        await markNotificationRead(notification.notification_id)
        await refreshNotifications()
      } catch (error) {
        setNotificationError(error.message)
        return
      }
    }
    openNotificationTask(notification.task_id)
  }

  const handleHelperProfileSaved = (profile) => {
    setCurrentUser((current) => ({ ...current, ...profile }))
    setProfileCompletionToken(null)
  }

  const needsHelperProfile = (
    isLoggedIn
    && currentUser?.role === 'helper'
    && !currentUser.helper_profile_completed
  )
  const isHelperUser = isLoggedIn && currentUser?.role === 'helper'
  const helperName = (
    currentUser?.name?.trim()
    || currentUser?.helper_profile?.full_name?.trim()
    || 'Helper'
  )
  const pageProps = {
    activeNav,
    userName: currentUser?.name || currentUser?.role || 'Client',
    locationLabel,
    onLocationSelected: handleLocationSelected,
    unreadCount,
    onNavChange: handleNavChange,
    onLogout: handleLogout,
    onClearSelectedTask: () => setSelectedTaskId(null),
    onNotificationsClick: () => setIsNotificationsOpen(true),
  }

  return (
    <>
      {needsHelperProfile ? (
        <HelperRegistrationPage
          user={currentUser}
          token={profileCompletionToken}
          onSaved={handleHelperProfileSaved}
        />
      ) : isHelperUser && activeNav === 'Location' ? (
        <LocationSettings role="helper" {...pageProps} />
      ) : isHelperUser && (activeNav === 'Find Tasks' || activeNav === 'My Tasks') ? (
        <Tasks
          role="helper"
          mode={activeNav === 'Find Tasks' ? 'nearby' : 'mine'}
          selectedTaskId={selectedTaskId}
          {...pageProps}
        />
      ) : isHelperUser ? (
        <HelperDashboard
          activeNav={activeNav}
          userName={helperName}
          onNavChange={handleNavChange}
          onLogout={handleLogout}
          unreadCount={unreadCount}
          onNotificationsClick={pageProps.onNotificationsClick}
          locationLabel={locationLabel}
          onLocationSelected={handleLocationSelected}
          notifications={notifications}
          notificationError={notificationError}
          onNotificationClick={openHomeNotification}
          onTaskClick={openNotificationTask}
        />
      ) : isLoggedIn && activeNav === 'Location' ? (
        <LocationSettings role="client" {...pageProps} />
      ) : isLoggedIn && activeNav === 'My Tasks' ? (
        <Tasks
          role="client"
          mode="mine"
          selectedTaskId={selectedTaskId}
          {...pageProps}
        />
      ) : activeNav === 'My Bookings' ? (
        <MyBookings
          activeNav={activeNav}
          isLoggedIn={isLoggedIn}
          userName={currentUser?.name || currentUser?.role || 'Client'}
          onNavChange={handleNavChange}
          onLogin={() => setIsLoginOpen(true)}
          onSignUp={openSignup}
          onLogout={handleLogout}
          unreadCount={unreadCount}
          onNotificationsClick={pageProps.onNotificationsClick}
          locationLabel={locationLabel}
          onLocationSelected={handleLocationSelected}
          onCardAction={(task) => {
            setSelectedTaskId(task.task_id)
            setActiveNav('My Tasks')
            writeStoredNav('My Tasks')
          }}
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
          unreadCount={unreadCount}
          onNotificationsClick={pageProps.onNotificationsClick}
          locationLabel={locationLabel}
          onLocationSelected={handleLocationSelected}
          initialLocation={selectedLocation}
        />
      )}
      {isNotificationsOpen && (
        <NotificationsPanel
          notifications={notifications}
          refreshError={notificationError}
          onClose={() => setIsNotificationsOpen(false)}
          onChanged={refreshNotifications}
          onOpenTask={openNotificationTask}
        />
      )}
      {isLoginOpen && (
        <LoginModal
          onClose={closeLogin}
          onSubmit={handleLogin}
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
