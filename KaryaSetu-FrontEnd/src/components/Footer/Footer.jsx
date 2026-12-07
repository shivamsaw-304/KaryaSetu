import './Footer.css'

const FOOTER_LINKS = ['About', 'Contact', 'Privacy Policy', 'Terms of Service']

function Footer({ onLinkClick }) {
  return (
    <footer className="ks-footer">
      <div className="ks-footer__inner">
        <div className="ks-footer__brand">
          <p className="ks-footer__name">KaryaSetu</p>
          <p className="ks-footer__tagline">Connecting Needs with Helping Hands.</p>
        </div>

        <nav className="ks-footer__links" aria-label="Footer navigation">
          {FOOTER_LINKS.map((label) => (
            <a
              key={label}
              href={`#${label.toLowerCase().replace(/\s+/g, '-')}`}
              className="ks-footer__link"
              onClick={(event) => {
                if (onLinkClick) {
                  event.preventDefault()
                  onLinkClick(label)
                }
              }}
            >
              {label}
            </a>
          ))}
        </nav>
      </div>
    </footer>
  )
}

export default Footer
