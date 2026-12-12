# KaryaSetu Registration and Login Flow

The app uses MongoDB-backed password authentication. Registration and login do
not use Firebase or OTP. Brevo is used only to deliver password-reset links.

## Registration form

Required:

- First name
- Last name
- Mobile number
- Password
- Confirm password
- Role (`Client` or `Helper`)

Optional:

- Middle name
- Email address

The signup form defaults to Client. It checks that password and confirm password
match, then submits the profile and one password to FastAPI.

## Register endpoints

The signup role selection determines which endpoint the frontend calls:

- Client: `POST /api/auth/register/client`
- Helper: `POST /api/auth/register/helper`

```json
{
  "first_name": "Asha",
  "middle_name": null,
  "last_name": "Kumar",
  "email": null,
  "mobile": "9876543210",
  "password": "AtLeast8Characters"
}
```

FastAPI validates the fields, normalizes mobile and email, checks MongoDB for a
duplicate mobile and (when provided) duplicate email, hashes the password, then
inserts into `users`. The endpoint sets the role; clients cannot choose or
change it through the request body. Each profile receives a unique `CLI-...` or
`HLP-...` user ID, enforced by a unique sparse MongoDB index. Email has a unique
sparse index so multiple profiles can omit email while supplied addresses
remain unique. Mobile always has a unique index.

MongoDB stores `first_name`, optional `middle_name`, `last_name`, optional
`email`, normalized `mobile`, `role`, `password_hash`, and timestamps. It never
stores the raw password. Successful registration returns `{ "success": true,
"message": "...", "user": { ... } }`; the frontend passes the nested `user`
profile to the rest of the app.

## Login endpoint

`POST /api/auth/login`

```json
{
  "identifier": "9876543210",
  "password": "AtLeast8Characters"
}
```

`identifier` may be an email address or mobile number. FastAPI searches the
matching field and verifies the password hash. Incorrect credentials return
HTTP 401. Login does not accept a role, so it cannot change the saved role.

## Password recovery

The login modal's **Forgot password?** action asks for an email address and
calls `POST /api/auth/password/forgot`:

```json
{
  "email": "asha@example.com"
}
```

Only profiles with that email can receive a link. The API returns the same
generic response whether or not an account matches, to avoid disclosing which
emails are registered. Reset requests are limited to one per account per
minute. The link expires after 20 minutes.

The email link opens the frontend with a `reset_token` query parameter. The app
shows the new-password form and submits the token and new password to
`POST /api/auth/password/reset`:

```json
{
  "token": "token-from-the-email-link",
  "password": "AtLeast8Characters"
}
```

The backend stores only a SHA-256 hash of the token on the user profile. The
token is checked for expiry and consumed atomically with the password update,
so it cannot be reused. Passwords continue to be stored as password hashes.
Profiles without an email address cannot use this recovery method.

The backend sends reset email through Brevo SMTP using the existing
`SMTP_USERNAME`, `SMTP_PASSWORD`, `SMTP_PORT`, `SMTP_FROM`, and `SMTP_USE_TLS`
settings in `.env`. Keep those existing settings unchanged. `SMTP_HOST` is
optional and defaults to `smtp-relay.brevo.com`.

Add `FRONTEND_BASE_URL=http://127.0.0.1:5173` to the backend `.env` for local
development. In production, set it to the deployed frontend URL. The API
returns HTTP 503 if required SMTP settings or `FRONTEND_BASE_URL` are missing.

## Request path

```text
SignupModal / LoginModal
  -> src/services/api.js
  -> FastAPI routes in app/routers/auth.py
  -> Pydantic schemas in app/schemas/user.py
  -> MongoDB users collection

Forgot password email delivery:
  app/routers/auth.py
  -> app/services/password_reset_email.py
  -> Brevo SMTP server
```

## Main implementation files

- `app/schemas/user.py`: registration/login validation.
- `app/routers/auth.py`: duplicate checking, password hashing, profile insert,
  password verification, and password-reset token lifecycle.
- `app/services/password_reset_email.py`: Brevo reset email delivery.
- `src/components/SignupModal/SignupModal.jsx`: registration fields, password
  confirmation, role selection and loading/errors.
- `src/components/LoginModal/LoginModal.jsx`: email/mobile login, forgot
  password and reset-password forms.
- `src/App.jsx`: opens the reset form when a reset-link token is present.
- `src/services/api.js`: frontend-to-FastAPI requests.

## Verification

Tested against MongoDB:

- Multiple users can register without email.
- Duplicate mobile and duplicate supplied email return HTTP 409.
- Login by mobile and by email both succeed for matching credentials.
- Passwords are stored as hashes.
- Frontend production build and backend compilation pass.
