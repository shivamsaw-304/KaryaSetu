import BookingCard from '../BookingCard/BookingCard'
import './BookedTasksSection.css'

export const DEFAULT_BOOKINGS = [
  {
    id: 'home-cleaning',
    status: 'Confirmed',
    statusVariant: 'confirmed',
    dateGroup: 'tomorrow',
    title: 'Home cleaning',
    schedule: 'Tomorrow · 10:00 AM',
    helper: 'Anjali S.',
    actionLabel: 'View details',
    actionVariant: 'details',
  },
  {
    id: 'cooking-assistance',
    status: 'In progress',
    statusVariant: 'in-progress',
    dateGroup: 'today',
    title: 'Cooking assistance',
    schedule: 'Today · 12:00 PM',
    helper: 'Priya M.',
    actionLabel: 'View details',
    actionVariant: 'details',
  },
  {
    id: 'garden-maintenance',
    status: 'Completed',
    statusVariant: 'completed',
    dateGroup: 'yesterday',
    title: 'Garden maintenance',
    schedule: 'Yesterday · 9:00 AM',
    helper: 'Rahul K.',
    actionLabel: 'Book again',
    actionVariant: 'rebook',
  },
]

function BookedTasksSection({ bookings = DEFAULT_BOOKINGS, onCardAction }) {
  return (
    <section className="ks-booked-tasks" aria-labelledby="ks-booked-tasks-heading">
      <div className="ks-booked-tasks__inner">
        <div className="ks-booked-tasks__header">
          <div>
            <h2 id="ks-booked-tasks-heading" className="ks-booked-tasks__title">
              Your booked tasks
            </h2>
            <p className="ks-booked-tasks__subtitle">
              Track your upcoming, ongoing and completed bookings.
            </p>
          </div>
          <span className="ks-booked-tasks__sample-tag">SAMPLE BOOKINGS</span>
        </div>

        <div className="ks-booked-tasks__grid">
          {bookings.map((booking) => (
            <BookingCard
              key={booking.id}
              status={booking.status}
              statusVariant={booking.statusVariant}
              title={booking.title}
              schedule={booking.schedule}
              helper={booking.helper}
              actionLabel={booking.actionLabel}
              actionVariant={booking.actionVariant}
              onActionClick={() => onCardAction?.(booking)}
            />
          ))}
        </div>
      </div>
    </section>
  )
}

export default BookedTasksSection
