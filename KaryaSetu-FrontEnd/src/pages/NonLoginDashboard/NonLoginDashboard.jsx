import { useState } from 'react'
import Navbar from '../../components/Navbar/Navbar'
import BookTaskForm from '../../components/BookTaskForm/BookTaskForm'
import BookedTasksSection from '../../components/BookedTasksSection/BookedTasksSection'
import Footer from '../../components/Footer/Footer'
import './NonLoginDashboard.css'

const BOOKING_STEPS = [
  { number: '01', text: 'Add your task details' },
  { number: '02', text: 'Choose an available helper' },
  { number: '03', text: 'Review and confirm your booking' },
]

function NonLoginDashboard() {
  const [activeNav, setActiveNav] = useState('Home')

  return (
    <div className="ks-dashboard">
      <Navbar activeNav={activeNav} onNavChange={setActiveNav} />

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

            <div className="ks-hero__form-wrap">
              <BookTaskForm />
            </div>
          </div>
        </section>

        <BookedTasksSection />
      </main>

      <Footer />
    </div>
  )
}

export default NonLoginDashboard
