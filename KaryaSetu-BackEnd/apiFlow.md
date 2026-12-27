# KaryaSetu Registration and Login Flow

## Current flow snapshot — 2026-12-12 09:02:39 IST

1. A Client or Helper registers through the role-specific endpoint. FastAPI
   sends a 6-digit email verification code through the existing Brevo SMTP
   configuration; the MongoDB user profile is created only after verification.
2. Both roles can then log in with email/mobile and password. The stored role
   remains unchanged during login.
3. After verification, a Helper is sent to the helper-only profile form. The
   form collects contact details, languages, PIN/location, skills, experience,
   work preference, and availability. Its save request uses a short-lived
   bearer token; FastAPI saves details under `users.helper_profile` and consumes
   the token. Clients bypass this step.
4. After profile completion, Helpers see the Helper Dashboard at [Figma node
   69:43](https://www.figma.com/design/VxGMeWGWJIWGYa9ar5snVD/KARYA-SETU-DESIGN-PAGES?node-id=69-43).
5. PIN lookup uses the India Post postal API. If lookup fails or finds no
   result, the Helper can enter the location manually.

The app uses MongoDB-backed password authentication. Registration and password
recovery verify email with a 6-digit code delivered through the existing Brevo
SMTP settings. Firebase is not used.

## Registration form

Required:

- First name
- Last name
- Email address
- Mobile number
- Password
- Confirm password
- Role (`Client` or `Helper`)

Optional:

- Middle name

The signup form defaults to Client. It checks that password and confirm password
match, then requests an email verification code from FastAPI.

## Register endpoints

The signup role selection determines which endpoint the frontend calls:

- Client: `POST /api/auth/register/client`
- Helper: `POST /api/auth/register/helper`

Registration start sends:

```json
{
  "first_name": "Asha",
  "middle_name": null,
  "last_name": "Kumar",
  "email": "asha@example.com",
  "mobile": "9876543210",
  "password": "AtLeast8Characters"
}
```

The selected role determines the Client or Helper endpoint. FastAPI checks for
duplicate email/mobile values, stores a temporary registration session, hashes
the password and code, and emails the code. It does not create a profile yet.
The temporary session expires after 10 minutes; codes allow 5 attempts, with a
60-second resend cooldown and at most 3 resends.

The frontend verifies the code with `POST /api/auth/register/verify`:

```json
{
  "registration_session_id": "session-id-returned-by-registration-start",
  "code": "123456"
}
```

Only after verification succeeds does FastAPI create the MongoDB profile with
`email_verified: true`. It returns the nested user profile plus a Bearer access
token and `token_type: "Bearer"`; the frontend passes the profile and token to
the app.
The temporary session stores only hashes of the code and password, never their
plaintext values. MongoDB enforces unique email, mobile and user ID values.

After a Helper registers, the app opens the helper profile form. The verify
response includes a random, 30-minute `profile_completion_token`; only its
SHA-256 hash and expiry are stored on the Helper profile. Clients do not receive
this token.

`POST /api/auth/register/resend` accepts `registration_session_id` to resend
the code, subject to the cooldown and resend limit.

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
Successful login also returns an opaque Bearer access token for protected APIs.
For an incomplete Helper, login also returns a fresh
`profile_completion_token`, allowing the helper to resume profile setup.

## Helper profile completion

The Helper-only onboarding form collects contact details, languages, PIN code
and residential location, skills and experience, work type, availability date,
and available weekdays. Contact details are stored in the nested
`users.helper_profile` field; they do not overwrite the account's verified
email/mobile or role.

`GET /api/helpers/pincodes/{pincode}` looks up Indian postal areas for a
six-digit PIN code. If the external postal lookup is unavailable or has no
results, the form allows manual city, state, and area entry.

`PUT /api/helpers/profile` accepts the form data and requires the one-time token
as an `Authorization: Bearer <profile_completion_token>` header. FastAPI
validates the token, role, expiry, and incomplete status, then stores the
profile and consumes the token. An expired or missing token is rejected with
HTTP 401. Re-login issues a new token only while profile completion is pending.
After a successful save, React routes the Helper to the Helper Dashboard rather
than the Client home page.

## Password recovery

The login modal's **Forgot password?** action asks for an email address and
calls `POST /api/auth/password/forgot`. If an account exists, the backend sends
a 6-digit code; the response is generic to avoid revealing registered emails.
The same endpoint resends the code, subject to a 60-second cooldown and a
maximum of 4 sends in a 30-minute window.

```json
{
  "email": "asha@example.com"
}
```

The user enters the code, new password and confirmation in the login modal.
The frontend submits the email, code and new password to
`POST /api/auth/password/reset`:

```json
{
  "email": "asha@example.com",
  "code": "123456",
  "password": "AtLeast8Characters"
}
```

The code expires after 10 minutes, allows 5 attempts, and is stored only as a
password hash on the profile. A successful reset atomically changes the
password hash and removes the reset-code fields, making the code single-use.
Profiles without an email address cannot use this recovery method.

The backend sends reset email through Brevo SMTP using the existing
`SMTP_USERNAME`, `SMTP_PASSWORD`, `SMTP_PORT`, `SMTP_FROM`, and `SMTP_USE_TLS`
settings in `.env`. Keep those existing settings unchanged. `SMTP_HOST` is
optional and defaults to `smtp-relay.brevo.com`.

The API returns HTTP 503 if required SMTP settings are missing.

## Request path

```text
SignupModal / LoginModal
  -> src/services/api.js
  -> FastAPI routes in app/routers/auth.py
  -> Pydantic schemas in app/schemas/user.py
  -> MongoDB users collection

Forgot password email delivery:
  app/routers/auth.py
  -> app/services/smtp_email.py
  -> Brevo SMTP server

Helper profile:
  HelperRegistration page
  -> src/services/api.js
  -> app/routers/helper_profile.py
  -> MongoDB users.helper_profile
  -> India Post PIN-code API (location options only)

Registration verification email:
  app/routers/auth.py
  -> app/services/smtp_email.py
  -> Brevo SMTP server
```

## Main implementation files

- `app/schemas/user.py`: registration, verification, login and reset validation.
- `app/routers/auth.py`: duplicate checking, password hashing, profile insert,
  email verification, login, helper completion-token issuance, and
  password-reset token lifecycle.
- `app/routers/helper_profile.py`: PIN lookup and one-time authorized helper
  profile completion.
- `app/services/pincode_lookup.py`: India Post API adapter with manual-entry
  fallback support.
- `src/pages/HelperRegistration/HelperRegistration.jsx`: helper-only onboarding
  form and profile submission.
- `src/pages/HelperRegistration/HelperRegistration.css`: responsive form
  styling.
- `app/services/smtp_email.py`: Brevo SMTP delivery for registration codes and
  password-reset codes.
- `src/components/SignupModal/SignupModal.jsx`: registration fields, password
  confirmation, role selection, email-code verification and loading/errors.
- `src/components/LoginModal/LoginModal.jsx`: email/mobile login, forgot
  password and reset-password forms.
- `src/services/api.js`: frontend-to-FastAPI requests.

## Registration verification checks

With SMTP configured, verify these behaviors manually:

1. Start a Client and Helper registration; each receives a 6-digit email code.
2. Before code verification, confirm neither profile exists in `users`.
3. Submit an incorrect code and confirm the profile is not created.
4. Submit the correct, unexpired code and confirm exactly one profile is created
   with `email_verified: true` and the selected role.
5. Reuse the code, exceed the attempt limit, or submit after expiry; each must be
   rejected without creating another profile.
6. Try an existing email/mobile and confirm registration returns HTTP 409.

The code is stored as a password hash in `registration_sessions`; the password
is also hashed while registration is pending. No plaintext password or
verification code is stored in MongoDB.

## Location-based tasks and notifications

### Flow snapshot — 2026-12-12 09:32:36 +05:30

1. Login or verified registration returns an opaque Bearer access token. React
   keeps it in memory and `src/services/api.js` adds it to protected requests.
2. FastAPI hashes each token with SHA-256 and stores only that hash and its
   expiry in `auth_sessions`. Protected dependencies validate the token,
   reload the MongoDB user, and enforce Client/Helper roles. Tokens expire
   after 30 days. JWT is a possible future replacement; JWT is not used now.
3. Clients and Helpers open **Location** to search with OpenStreetMap
   geocoding, use browser geolocation, click or drag the Leaflet marker, and
   save a GeoJSON Point. Helpers additionally choose a 2/5/10/20 km service
   radius and can toggle availability. A Client may choose a different task
   location when posting each task.
4. A Client posts a task with title, description, category, date, time, budget,
   address, and coordinates. FastAPI derives `client_id` from the authenticated
   account; it does not trust a submitted user ID.
5. MongoDB `$geoNear` searches available Helpers using
   `helper_profile.location`, then applies each Helper's own service radius.
   The task remains `open`; matches are saved and each matching Helper gets a
   database notification. Creating a task does not assign it.
6. Helpers see only open tasks matched to them. Accept uses a conditional
   `status: "open"` update inside a MongoDB transaction; a competing acceptance
   cannot claim the task. The transaction also adds a notification for the
   Client.
7. After acceptance, the Client generates a start OTP from their task page.
   The Helper enters it to move the task from `assigned` to `in_progress`.
   Once work is in progress, the Client generates a separate completion OTP;
   the Helper enters it to move the task to `completed`. Codes expire after
   10 minutes, are stored as keyed hashes, and allow at most five attempts
   before the Client must generate a new code.
8. React polls the notification API every 30 seconds, displays the unread
   count, and lets the recipient mark a notification as read. This is
   database-backed polling, **not WebSocket or real-time delivery**.

### Location and task APIs

- `GET /api/profile/location`: return the signed-in user's saved location.
- `PUT /api/profile/location`: save the signed-in Client's default or Helper's
  service location; Helper payloads may include `service_radius_km`.
- `PUT /api/helper/availability`: Helper-only availability toggle.
- `GET /api/location/search?q=...` and
  `GET /api/location/reverse?latitude=...&longitude=...`: address search and
  selected-coordinate lookup through the backend.
- `POST /api/tasks`: Client-only task creation and nearby Helper matching.
- `GET /api/tasks/nearby`: Helper-only matching open tasks.
- `GET /api/tasks/mine`: only the Client's own tasks or the Helper's accepted
  tasks.
- `GET /api/tasks/{task_id}`: only the owning Client, a matched Helper for an
  open task, or its assigned Helper can view details.
- `POST /api/tasks/{task_id}/accept`: matched Helper acceptance; a task can
  only be accepted once.
- `POST /api/tasks/{task_id}/start-otp` and
  `POST /api/tasks/{task_id}/completion-otp`: Client-only; generate the current
  phase's verification code for an owned task.
- `POST /api/tasks/{task_id}/start` and `POST /api/tasks/{task_id}/complete`:
  assigned Helper-only; verify the Client-generated OTP and transition the
  task to `in_progress` or `completed`.
- `POST /api/tasks/{task_id}/cancel`: Client-only; cancel an open or accepted
  task. Cancelling an accepted task notifies its assigned Helper.
- `GET /api/notifications`: return the signed-in recipient's notifications
  and unread count.
- `PATCH /api/notifications/{notification_id}/read`: mark only the signed-in
  recipient's notification as read.

Task inputs are validated with Pydantic, including coordinate ranges,
GeoJSON coordinate order `[longitude, latitude]`, allowed categories/radii,
positive budget, and non-past task dates. Unassigned Helpers receive an
approximate distance and not the task's exact address or coordinates.

MongoDB startup adds 2dsphere indexes for Client, Helper, and task locations,
plus task matching and notification lookup indexes. Existing user profile
fields are preserved; location fields are additive. Task creation and
acceptance and cancellation use transactions, so verify that the configured MongoDB deployment
supports transactions (MongoDB Atlas replica sets do).

The Helper geo index is partial and covers documents whose
`helper_profile.location.type` is `Point`; the `$geoNear` query includes this
same predicate so MongoDB can use that index.

### Frontend components and flow

- `src/components/LocationPicker/LocationPicker.jsx`: Leaflet/OSM map, address
  search, draggable/clickable marker, browser geolocation, and reverse address
  display.
- `src/pages/LocationSettings/LocationSettings.jsx`: role-specific saved
  location settings, Helper radius, and availability controls.
- `src/pages/TaskCreation/TaskCreation.jsx`: task form with a per-task
  LocationPicker; reuses a saved Client location when one is available.
- `src/pages/Tasks/Tasks.jsx`: Helper nearby tasks, acceptance, OTP start and
  completion actions; Client task list, cancellation, and OTP generation.
- `src/components/NotificationsPanel/NotificationsPanel.jsx`: notification
  panel and mark-read action; `App.jsx` refreshes its count every 30 seconds.
- `src/services/api.js`: carries the existing access token and exposes the
  location, task, and notification API calls.

The backend geocoder currently throttles Nominatim calls per application
process. Its rate limit is not shared across multiple backend worker processes.
Real Atlas transactions, external Nominatim requests, and end-to-end browser
flows still require environment-backed integration testing; mocked workflow
checks do not replace those checks.

### Local development CORS

The API explicitly allows `http://localhost:5173` and
`http://127.0.0.1:5173`, with `GET`, `POST`, `PUT`, `PATCH`, `DELETE`, and
`OPTIONS` methods and `Accept`, `Authorization`, and `Content-Type` request
headers. Credentialed CORS is disabled because authentication uses Bearer
headers rather than cookies. CORS wraps the complete ASGI application so
allowed-origin error responses also retain their CORS headers.
