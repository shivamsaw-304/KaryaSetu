22# KaryaSetu Backend

The backend is a Python API built with FastAPI and served by Uvicorn. Dependency versions are pinned in `requirements.txt`; install them from this directory.

## Frameworks and libraries

| Package | Pinned version | Purpose |
|---|---:|---|
| `fastapi` | `0.165.2` | HTTP API framework, routing, request handling, and CORS middleware |
| `uvicorn` | `0.55.0` | ASGI server for running the FastAPI application |
| `pydantic[email]` | `2.14.4` | Request/schema validation and email validation |
| `pymongo[srv]` | `4.20.2` | MongoDB Atlas access; SRV support for `mongodb+srv` connection strings |
| `PyJWT` | `2.15.1` | Signing and verifying backend access tokens |
| `pwdlib[argon2]` | `0.4.2` | Password hashing, with the Argon2 password-hashing backend |
| `python-dotenv` | `1.2.4` | Loads settings from the backend `.env` file |

The application also uses Python standard-library modules for SMTP (`smtplib`), HTTP requests (`urllib`), hashing, and date/time handling. These do not need separate pip dependencies. The backend currently does not use Firebase Admin SDK.

## Install and run

Run these commands from `KaryaSetu-BackEnd`:

```powershell
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --reload
```

The API documentation is available at `http://127.0.0.1:8000/docs` while the server is running.

## Client and Helper API design

The API uses one authenticated user profile with a `role` of `client` or `helper`. It does not duplicate every endpoint for each role. Authentication identifies the user; route dependencies and role-aware handlers decide which actions that user may perform.

### Shared authentication

| Endpoint | Access | Purpose |
|---|---|---|
| `POST /api/auth/register/client` | Public | Start Client registration and email verification |
| `POST /api/auth/register/helper` | Public | Start Helper registration and email verification |
| `POST /api/auth/register/verify` | Registration session | Verify the email code, create the profile, and return a Bearer access token |
| `POST /api/auth/login` | Public | Authenticate with email/mobile and password; return a Bearer access token |
| `GET /api/auth/me` | Authenticated | Return the profile for the authenticated token |
| `POST /api/auth/logout` | Authenticated when a token is supplied | Revoke the current token session |

Protected requests send `Authorization: Bearer <access_token>`. The backend resolves the token to the user profile and role; it does not trust a `client_id` or `helper_id` supplied by the frontend.

### Role-specific and shared endpoints

| Endpoint | Client | Helper | Design |
|---|---:|---:|---|
| `GET /api/profile/location` | Yes | Yes | Shared endpoint; returns the Client's default location or the Helper's service location and settings |
| `PUT /api/profile/location` | Yes | Yes | Shared endpoint; saves Client location at profile root and Helper location under `helper_profile` |
| `PUT /api/helper/availability` | No | Yes | Helper-only; availability can be enabled only after a service location is saved |
| `PUT /api/helpers/profile` | No | Incomplete Helper | Saves the additional Helper profile using the profile-completion authorization |
| `POST /api/tasks` | Yes | No | Creates a task using the authenticated Client as its owner; frontend-supplied owner IDs are not trusted |
| `GET /api/tasks/nearby` | No | Yes | Returns open tasks matched to the authenticated, available Helper |
| `GET /api/tasks/mine` | Yes | Yes | Shared endpoint; returns the Client's created tasks or the Helper's assigned tasks based on role |
| `GET /api/tasks/{task_id}` | Owner only | Matched or assigned Helper | Task access is checked against ownership, match, assignment, and status |
| `POST /api/tasks/{task_id}/accept` | No | Matching Helper | Helper acceptance changes an open task to assigned; it does not assign tasks during matching |
| `POST /api/tasks/{task_id}/start-otp` | Task owner | No | Generates a short-lived start OTP for an assigned task |
| `POST /api/tasks/{task_id}/completion-otp` | Task owner | No | Generates a short-lived completion OTP for an in-progress task |
| `POST /api/tasks/{task_id}/start` | No | Assigned Helper | Verifies the Client's start OTP and changes the task to in progress |
| `POST /api/tasks/{task_id}/complete` | No | Assigned Helper | Verifies the Client's completion OTP and completes the task |
| `POST /api/tasks/{task_id}/cancel` | Task owner | No | Cancels an open or accepted task; cancellation notifies the assigned Helper |
| `GET /api/notifications` | Yes | Yes | Returns notifications for the authenticated recipient |
| `PATCH /api/notifications/{notification_id}/read` | Yes | Yes | Marks only the recipient's own notification as read |

The unauthenticated `GET /api/helpers/pincodes/{pincode}` endpoint provides postal-area lookup for location selection.

### Request flow and data ownership

1. The frontend calls API helper functions in `KaryaSetu-FrontEnd/src/services/api.js`; the shared request helper adds the Bearer token.
2. FastAPI dependencies validate the token and load the current user. `require_role(...)` is used for actions restricted to one role.
3. Route handlers derive owner/recipient IDs from that authenticated user and validate request bodies with Pydantic schemas.
4. MongoDB stores users, tasks, and notifications separately. Helper-specific profile/location data is nested under `helper_profile`; task and notification access is scoped to the current user.
5. Task matching finds eligible Helpers and notifies them, but assignment happens only when an eligible Helper accepts the task.
6. After acceptance, the Client generates separate start and completion OTPs. The assigned Helper must submit each code to transition the task from assigned to in progress and then completed. OTPs expire after 10 minutes and allow five attempts before regeneration.

## Environment variables

Configure required values in the backend `.env` file. The application requires `MONGODB_URI`, `MONGODB_DATABASE`, and `JWT_SECRET`. Email delivery also requires the SMTP settings used by the project. Keep secret values out of source control and logs.

### I used OpenStreetMap for maps:

Leaflet + React Leaflet for displaying and interacting with the map
OpenStreetMap tiles for map rendering
Nominatim for address search and reverse geocoding
Browser Geolocation API for “Use my current location”
GeoJSON Points for storing longitude and latitude
MongoDB geospatial indexes for location-based matching

### The matchmaking algorithm uses MongoDB geospatial matching.

Task location is stored as a GeoJSON Point: [longitude, latitude]

MongoDB $geoNear searches for helpers nearest to the task
Only helpers who are:
Assigned the helper role
Currently available
Containing a valid GeoJSON helper location
Search is limited to a maximum of 20 km
The helper’s selected service radius—2, 5, 10, or 20 km—is checked against the actual distance
MongoDB returns helpers sorted by nearest distance
The task stores matched helper IDs and rounded distances
Matching does not assign the task; a helper must accept it later
Implementation: task_matching.p