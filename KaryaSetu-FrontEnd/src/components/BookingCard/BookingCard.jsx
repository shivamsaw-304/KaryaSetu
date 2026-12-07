import './BookingCard.css'

function BookingCard({
  status,
  statusVariant = 'confirmed',
  title,
  schedule,
  helper,
  actionLabel,
  actionVariant = 'details',
  onActionClick,
}) {
  return (
    <article className="ks-booking-card">
      <span className={`ks-booking-card__status ks-booking-card__status--${statusVariant}`}>
        {status}
      </span>
      <h3 className="ks-booking-card__title">{title}</h3>
      <p className="ks-booking-card__schedule">{schedule}</p>
      <p className="ks-booking-card__helper">Helper: {helper}</p>
      <button
        type="button"
        className={`ks-booking-card__action ks-booking-card__action--${actionVariant}`}
        onClick={onActionClick}
      >
        {actionLabel}
      </button>
    </article>
  )
}

export default BookingCard
