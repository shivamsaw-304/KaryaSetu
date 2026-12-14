# Existing routing/API change guide

This is a guide only; no application code was changed for this document. Line numbers below refer to the current files and may shift after later edits.

## First identify which routing you mean

- **Backend API route**: an HTTP endpoint such as `GET /api/tasks/nearby`. Follow Section A.
- **Frontend page navigation**: which screen opens when a navbar item is clicked. Follow Section B.
- These are separate. Changing an API URL does not automatically change frontend page navigation.

## Section A — Change a backend API endpoint

### 1. Define the endpoint contract before editing

Write down:

- HTTP method and complete URL.
- Whether authentication is required and which role may call it.
- Request fields and response shape.
- Expected validation and error responses.

For task request validation, see [`geo.py:38`](./KaryaSetu-BackEnd/app/schemas/geo.py#L38), where `TaskCreate` is defined.

### 2. Find the existing backend route

Open [`tasks.py:17`](./KaryaSetu-BackEnd/app/routers/tasks.py#L17). Its router prefix is `/api/tasks`.

The route decorators currently define:

- [`tasks.py:66`](./KaryaSetu-BackEnd/app/routers/tasks.py#L66) — `POST /api/tasks`
- [`tasks.py:119`](./KaryaSetu-BackEnd/app/routers/tasks.py#L119) — `GET /api/tasks/nearby`
- [`tasks.py:135`](./KaryaSetu-BackEnd/app/routers/tasks.py#L135) — `GET /api/tasks/mine`
- [`tasks.py:157`](./KaryaSetu-BackEnd/app/routers/tasks.py#L157) — `GET /api/tasks/{task_id}`
- [`tasks.py:188`](./KaryaSetu-BackEnd/app/routers/tasks.py#L188) — `POST /api/tasks/{task_id}/accept`

The complete URL is the router prefix plus the decorator path. For example, prefix `/api/tasks` plus decorator `"/nearby"` becomes `/api/tasks/nearby`.

### 3. Update the route and keep its access checks

At the appropriate decorator line in `tasks.py`, change the method/path only if that is the intended API contract. Update the function immediately below it if the behavior or request/response format also changes.

Keep the existing role/authentication dependencies, such as `Depends(require_role("client"))` or `Depends(get_current_user)`. Do not trust a client/helper ID supplied in the request when the authenticated user identity is available.

When adding a fixed path such as `/recent`, place it before the dynamic `/{task_id}` route at [`tasks.py:157`](./KaryaSetu-BackEnd/app/routers/tasks.py#L157), so the dynamic path does not capture the fixed path.

### 4. Update validation schemas if the request shape changes

For task creation, edit or extend `TaskCreate` at [`geo.py:38`](./KaryaSetu-BackEnd/app/schemas/geo.py#L38). Keep validation in the Pydantic schema rather than relying only on frontend validation.

### 5. Register a router only when creating a new router file

Existing API routers are registered in [`main.py:23`](./KaryaSetu-BackEnd/app/main.py#L23) through [`main.py:28`](./KaryaSetu-BackEnd/app/main.py#L28). If you add a new router module:

1. Create it under `KaryaSetu-BackEnd/app/routers/`.
2. Define its `APIRouter` and endpoint decorators there.
3. Import it in `main.py` with the other router imports.
4. Add one `app.include_router(...)` call in the registration list.

If you are changing an endpoint inside an already registered router, do not add another `include_router` call.

### 6. Update the frontend API service

Use [`api.js:1`](./KaryaSetu-FrontEnd/src/services/api.js#L1) for the API base URL and [`api.js:27`](./KaryaSetu-FrontEnd/src/services/api.js#L27) for the shared `apiRequest` function. It builds requests and includes the stored Bearer token.

Update or add the corresponding exported function near the task API functions:

- [`api.js:163`](./KaryaSetu-FrontEnd/src/services/api.js#L163) — create a task
- [`api.js:170`](./KaryaSetu-FrontEnd/src/services/api.js#L170) — get nearby tasks
- [`api.js:174`](./KaryaSetu-FrontEnd/src/services/api.js#L174) — get the current user's tasks
- [`api.js:178`](./KaryaSetu-FrontEnd/src/services/api.js#L178) — get task details
- [`api.js:182`](./KaryaSetu-FrontEnd/src/services/api.js#L182) — accept a task

Match the HTTP method, path, query parameters, and JSON body to the backend contract. Encode IDs used in URL paths, as the existing task-detail helpers do.

### 7. Update the UI that calls the API

Find the affected caller and update it only if the function name, request data, or response shape changed:

- [`TaskCreation.jsx:109`](./KaryaSetu-FrontEnd/src/pages/TaskCreation/TaskCreation.jsx#L109) calls `createTask`.
- [`Tasks.jsx:35`](./KaryaSetu-FrontEnd/src/pages/Tasks/Tasks.jsx#L35) loads nearby or owned tasks.
- [`Tasks.jsx:68`](./KaryaSetu-FrontEnd/src/pages/Tasks/Tasks.jsx#L68) loads task details.
- [`Tasks.jsx:93`](./KaryaSetu-FrontEnd/src/pages/Tasks/Tasks.jsx#L93) accepts a task.
- [`MyBookings.jsx:68`](./KaryaSetu-FrontEnd/src/pages/MyBookings/MyBookings.jsx#L68) loads the Client's tasks.

Prefer calling the shared service in `src/services/api.js`; do not add a separate `fetch` call inside a component.

### 8. Update the API flow documentation

Update [`apiFlow.md:274`](./KaryaSetu-BackEnd/apiFlow.md#L274) and the surrounding endpoint list when an API path, method, role, or behavior changes.

### 9. Verify the change

1. Start the backend and check its OpenAPI page at `http://127.0.0.1:8000/docs`.
2. Confirm the new method/path and request schema appear there.
3. Test an authorized request, an unauthorized request, and invalid input.
4. Test the frontend flow and confirm its request method/path/body match the backend.
5. Confirm the response and error states still render correctly.

## Section B — Change frontend page navigation

The current frontend uses `activeNav` state and conditional rendering; it is not currently using URL-based page routes in `App.jsx`.

1. [`App.jsx:45`](./KaryaSetu-FrontEnd/src/App.jsx#L45) initializes the current navigation state.
2. [`App.jsx:136`](./KaryaSetu-FrontEnd/src/App.jsx#L136) handles navigation clicks and login gating.
3. [`Navbar.jsx:11`](./KaryaSetu-FrontEnd/src/components/Navbar/Navbar.jsx#L11) lists Client navigation items; the Helper list is directly below it.
4. [`Navbar.jsx:311`](./KaryaSetu-FrontEnd/src/components/Navbar/Navbar.jsx#L311) renders the navigation buttons and calls `onNavChange`.
5. [`App.jsx:266`](./KaryaSetu-FrontEnd/src/App.jsx#L266) and the following conditional branches choose which page component to render.

For a new state-based screen, add its navigation label to the correct role's navbar list and add a matching, role-checked render branch in `App.jsx`. Do not change backend API paths for a screen-only navigation change.

If the requirement is a real browser URL such as `/tasks/TSK-123` that supports refresh, bookmarks, and browser Back/Forward, treat that as a separate URL-routing task. Plan it separately from API endpoint changes; the current `activeNav` state alone does not provide those URL behaviors.

## Section C — Current login session and token flow

This section documents what the existing code does. It does not change the authentication implementation.

### Token types in this project

| Value | Purpose | Current behavior |
|---|---|---|
| `access_token` | Authenticated API requests after login or verified registration | A signed JWT; backend expiry is 30 days. The browser stores it in `localStorage`; MongoDB stores its SHA-256 hash in `auth_sessions`. No refresh-token flow is currently implemented. |
| `registration_session_id` | Continue email verification before a profile is created | Temporary random value; only its hash is stored in `registration_sessions`. The pending registration expires after 10 minutes. It is not a login token. |
| `profile_completion_token` | Let an incomplete Helper finish the additional profile step | Separate random token; its hash and expiry are stored with the Helper profile. It expires after 30 minutes and is not the regular API access token. |
| `karyasetu_active_nav` | Remember the selected UI section for the current browser tab | Stored in browser `sessionStorage`; it is navigation state, not an authentication session or token. |

The current login flow uses the project's email/mobile and password backend. It does **not** use a Firebase ID token or a server-side cookie session.

### 1. Login or verify registration to receive an access token

- Login endpoint: [`auth.py:598`](./KaryaSetu-BackEnd/app/routers/auth.py#L598). A successful response includes `access_token` and `token_type: "Bearer"`.
- Email registration verification endpoint: [`auth.py:588`](./KaryaSetu-BackEnd/app/routers/auth.py#L588). After the email code is verified and the profile is created, the response also includes an access token at [`auth.py:297`](./KaryaSetu-BackEnd/app/routers/auth.py#L297).
- The Login form passes the returned user and token to `App` at [`LoginModal.jsx:85`](./KaryaSetu-FrontEnd/src/components/LoginModal/LoginModal.jsx#L85). The registration form does the same after verification at [`SignupModal.jsx:53`](./KaryaSetu-FrontEnd/src/components/SignupModal/SignupModal.jsx#L53).

### 2. Backend creates and stores a revocable JWT session

- `JWT_SECRET` is read from the backend environment at [`core/auth.py:13`](./KaryaSetu-BackEnd/app/core/auth.py#L13). Keep its value private; do not paste it in chat or commit it.
- The access-token lifetime is set to 30 days at [`core/auth.py:20`](./KaryaSetu-BackEnd/app/core/auth.py#L20).
- [`core/auth.py:34`](./KaryaSetu-BackEnd/app/core/auth.py#L34) creates the JWT. Its claims include user identity, role, token ID, token type, issue time, and expiry.
- [`core/auth.py:30`](./KaryaSetu-BackEnd/app/core/auth.py#L30) hashes a token. [`core/auth.py:48`](./KaryaSetu-BackEnd/app/core/auth.py#L48) stores that hash, user ID, role, and expiry in the `auth_sessions` collection—not the raw token.
- The collection indexes are declared at [`core/auth.py:26`](./KaryaSetu-BackEnd/app/core/auth.py#L26) and [`core/auth.py:27`](./KaryaSetu-BackEnd/app/core/auth.py#L27); the expiry index allows MongoDB TTL cleanup.

### 3. Frontend stores and sends the access token

- [`api.js:2`](./KaryaSetu-FrontEnd/src/services/api.js#L2) names the localStorage key `karyasetu_access_token`.
- [`api.js:5`](./KaryaSetu-FrontEnd/src/services/api.js#L5) reads the saved value on startup; [`api.js:13`](./KaryaSetu-FrontEnd/src/services/api.js#L13) writes or removes it.
- [`api.js:27`](./KaryaSetu-FrontEnd/src/services/api.js#L27) adds `Authorization: Bearer <access_token>` to API requests when a token exists.
- [`App.jsx:148`](./KaryaSetu-FrontEnd/src/App.jsx#L148) handles successful login and saves the access token through `setApiAccessToken`.
- This is a Bearer secret stored in localStorage. Do not log it, share it, or put it in source control.

### 4. App restores the login after a page reload

- [`App.jsx:78`](./KaryaSetu-FrontEnd/src/App.jsx#L78) checks whether an access token is already saved.
- If present, [`App.jsx:84`](./KaryaSetu-FrontEnd/src/App.jsx#L84) calls `GET /api/auth/me` through `getCurrentUserSession`.
- The backend `/me` endpoint returns the authenticated profile; it does not issue a replacement access token.
- [`api.js:41`](./KaryaSetu-FrontEnd/src/services/api.js#L41) clears the saved token on an unauthorized API response. [`App.jsx:60`](./KaryaSetu-FrontEnd/src/App.jsx#L60) resets local logged-in state.
- The selected page is stored separately in `sessionStorage` by [`App.jsx:23`](./KaryaSetu-FrontEnd/src/App.jsx#L23) and [`App.jsx:31`](./KaryaSetu-FrontEnd/src/App.jsx#L31). It does not authenticate API requests.

### 5. Backend verifies every protected request

- [`core/auth.py:65`](./KaryaSetu-BackEnd/app/core/auth.py#L65) checks the JWT signature, required claims, and expiry.
- [`core/auth.py:89`](./KaryaSetu-BackEnd/app/core/auth.py#L89) reads the Bearer token, checks its hash against an unexpired `auth_sessions` record, then loads the user profile.
- Route dependencies such as `get_current_user` and `require_role(...)` use this verified profile. A JWT by itself is insufficient if its database session was revoked or expired.

### 6. Logout revokes the backend session and clears the browser token

- Backend logout endpoint: [`auth.py:318`](./KaryaSetu-BackEnd/app/routers/auth.py#L318). It calls [`core/auth.py:59`](./KaryaSetu-BackEnd/app/core/auth.py#L59), which removes the matching token-hash record.
- Frontend logout starts at [`App.jsx:161`](./KaryaSetu-FrontEnd/src/App.jsx#L161), calls `/api/auth/logout`, then clears the token and local account state at [`App.jsx:168`](./KaryaSetu-FrontEnd/src/App.jsx#L168).

### 7. Other temporary tokens are separate from the login session

- Registration begins at [`auth.py:127`](./KaryaSetu-BackEnd/app/routers/auth.py#L127). The backend returns a `registration_session_id`; it stores its hash and the verification-code hash, with a 10-minute expiry, at [`auth.py:168`](./KaryaSetu-BackEnd/app/routers/auth.py#L168). The frontend submits that ID and the code through [`api.js:82`](./KaryaSetu-FrontEnd/src/services/api.js#L82).
- For an incomplete Helper, [`auth.py:103`](./KaryaSetu-BackEnd/app/routers/auth.py#L103) creates a separate profile-completion token with a 30-minute expiry. `App` keeps it in component state at [`App.jsx:50`](./KaryaSetu-FrontEnd/src/App.jsx#L50), and the backend checks it while saving the Helper profile at [`helper_profile.py:54`](./KaryaSetu-BackEnd/app/routers/helper_profile.py#L54).

### Important current-code note

`auth.py` declares `GET /api/auth/me` and `POST /api/auth/logout` twice: first at [`auth.py:306`](./KaryaSetu-BackEnd/app/routers/auth.py#L306) and [`auth.py:318`](./KaryaSetu-BackEnd/app/routers/auth.py#L318), then again at [`auth.py:623`](./KaryaSetu-BackEnd/app/routers/auth.py#L623) and [`auth.py:635`](./KaryaSetu-BackEnd/app/routers/auth.py#L635). They appear to have the same behavior; avoid adding another copy when changing session routes. This is documented only and has not been changed.