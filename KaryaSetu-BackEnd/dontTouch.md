# KaryaSetu API Flow

The current authentication flow is direct email/password registration and login.
React sends the account details to FastAPI; FastAPI checks MongoDB and stores only
a password hash. Firebase, SMS OTP, email OTP, and SMTP are not used.

## Architecture

```text
React signup/login modal
  -> src/services/api.js
  -> FastAPI /api/auth/register or /api/auth/login
  -> Pydantic request validation
  -> MongoDB users collection
```

## Registration

### Endpoint

`POST /api/auth/register`

### Request body

```json
{
  "full_name": "Example User",
  "email": "user@example.com",
  "mobile": "9876543210",
  "role": "client",
  "password": "AtLeast8Characters"
}
```

The signup UI asks for confirm password too, checks that both values match, then
sends only one password to the backend. The user selects Client or Helper; new
signup defaults to Client.

### Backend behavior

1. `ProfileRegistration` validates name, email, mobile, role, and password.
2. FastAPI lowercases email and normalizes a local mobile number to `+91...`.
3. FastAPI checks MongoDB for an existing email or mobile.
4. Duplicate details return HTTP 409.
5. FastAPI hashes the password with `pwdlib`.
6. FastAPI inserts the profile in MongoDB.
7. The success response is returned only after insertion succeeds.

MongoDB unique indexes on email and mobile also protect against concurrent
duplicate requests.

## Login

### Endpoint

`POST /api/auth/login`

### Request body

```json
{
  "email": "user@example.com",
  "password": "AtLeast8Characters"
}
```

FastAPI looks up the user by email and verifies the password against the stored
hash. Invalid credentials return HTTP 401. The login request does not accept a
role, so it cannot change the saved Client/Helper role.

## Stored MongoDB profile

```text
full_name
email
mobile
role
password_hash
created_at
updated_at
```

Raw passwords are never stored. Firebase UID, OTP codes, and temporary
registration sessions are not part of this flow.

## Source file guide

| File | Responsibility |
| --- | --- |
| `app/main.py` | Creates FastAPI and includes the auth router |
| `app/schemas/user.py` | Validates registration and login request bodies |
| `app/routers/auth.py` | Checks duplicates, hashes passwords, inserts profiles, verifies login |
| `app/databse/connection.py` | Loads MongoDB settings from backend `.env` |
| `src/services/api.js` | Sends JSON requests to FastAPI and reports API errors |
| `src/components/SignupModal/SignupModal.jsx` | Collects signup data, checks password confirmation and role |
| `src/components/LoginModal/LoginModal.jsx` | Collects email/password and displays login errors |
| `src/App.jsx` | Stores the profile returned by FastAPI in app state |

## Environment

Keep the local backend `.env` with:

```dotenv
MONGODB_URI=<MongoDB Atlas connection string>
MONGODB_DATABASE=KaryaSetu
```

The frontend `.env` may define `VITE_API_BASE_URL`. Both environment files are
ignored by Git and remain local. SMTP and OTP settings are no longer required.

## Run locally

```powershell
cd D:\KaryaSetu\KaryaSetu-BackEnd
venv\Scripts\python.exe -m pip install -r requirements.txt
venv\Scripts\python.exe -m uvicorn app.main:app --reload
```

```powershell
cd D:\KaryaSetu\KaryaSetu-FrontEnd
npm install
npm run dev
```

## Manual checks

- Register with a new email/mobile and verify the profile appears in MongoDB.
- Register again with the same email or mobile; expect HTTP 409.
- Log in with the right password; expect the saved profile and role.
- Log in with the wrong password; expect HTTP 401.
- Confirm MongoDB contains `password_hash`, not the original password.
