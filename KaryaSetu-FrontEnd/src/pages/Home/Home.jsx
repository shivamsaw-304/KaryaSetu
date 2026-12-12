import Navbar from '../../components/Navbar/Navbar'
import BookedTasksSection from '../../components/BookedTasksSection/BookedTasksSection'
import TaskCreation from '../TaskCreation/TaskCreation'
import Footer from '../../components/Footer/Footer'
import './Home.css'

const BOOKING_STEPS = [
  { number: '01', text: 'Add your task details' },
  { number: '02', text: 'Nearby Helpers get notified' },
  { number: '03', text: 'Track your task status' },
]

function HomePage({
  activeNav = 'Home',
  isLoggedIn = false,
  userName = 'Client',
  onNavChange,
  onLogin,
  onSignUp,
  onLogout,
  unreadCount,
  onNotificationsClick,
  locationLabel,
  onLocationSelected,
  initialLocation,
}) {
  return (
    <div className="ks-dashboard">
      <Navbar
        activeNav={activeNav}
        isLoggedIn={isLoggedIn}
        userName={userName}
        onNavChange={onNavChange}
        onLoginClick={onLogin}
        onSignUpClick={onSignUp}
        onLogoutClick={onLogout}
        unreadCount={unreadCount}
        onNotificationsClick={onNotificationsClick}
        locationLabel={locationLabel}
        onLocationSelected={onLocationSelected}
      />

      <main className="ks-dashboard__main">
        <section className="ks-hero" aria-labelledby="ks-hero-heading">
          <div className="ks-hero__inner">
            <div className="ks-hero__content">
              <h1 id="ks-hero-heading" className="ks-hero__title">
                Book help for your
                <br />
                everyday tasks.
              </h1>

              <p className="ks-hero__subtitle">
                Choose a service, tell us about your task, and find a helper for your preferred
                date and time.
              </p>

              <ol className="ks-hero__steps">
                {BOOKING_STEPS.map((step) => (
                  <li key={step.number} className="ks-hero__step">
                    <span className="ks-hero__step-num">{step.number}</span>
                    <span>{step.text}</span>
                  </li>
                ))}
              </ol>
            </div>

          </div>
        </section>

        <section className="ks-home-task-section" aria-label="Create a task">
          <TaskCreation
            isLoggedIn={isLoggedIn}
            initialLocation={initialLocation}
            onLogin={onLogin}
            onLocationSelected={onLocationSelected}
          />
        </section>

        <BookedTasksSection />
      </main>

      <Footer />
    </div>
  )
}

export default HomePage
