# KaryaSethu Backend

KaryaSethu is a Python backend currently containing two separate web-framework
setups:

- **FastAPI** for the MongoDB-backed API under `app/`
- **Django** for the Django project under `KaryaSethu/`

The project is under development. The FastAPI application is the primary API
implementation visible in this repository, while the Django configuration is
also present and should be treated as a separate server.

## Table of Contents

- [Technology Stack](#technology-stack)
- [Repository Structure](#repository-structure)
- [Prerequisites](#prerequisites)
- [Windows Setup](#windows-setup)
- [Environment Variables](#environment-variables)
- [Run the FastAPI Server](#run-the-fastapi-server)
- [Run the Django Server](#run-the-django-server)
- [FastAPI Endpoints](#fastapi-endpoints)
- [MongoDB Setup](#mongodb-setup)
- [Authentication and User Registration](#authentication-and-user-registration)
- [Development Workflow](#development-workflow)
- [Database and Migration Notes](#database-and-migration-notes)
- [Security Notes](#security-notes)
- [Troubleshooting](#troubleshooting)
- [Known Limitations](#known-limitations)
- [Suggested Next Development Steps](#suggested-next-development-steps)

## Technology Stack

| Technology | Purpose |
| --- | --- |
| Python 3.14 | Application runtime |
| FastAPI | API framework |
| Uvicorn | ASGI server for FastAPI |
| Django 6.1 | Separate Django project |
| Django REST Framework | Django API support |
| PyMongo | MongoDB Atlas/database access |
| MongoDB | User and application data |
| Pydantic | Request schema and validation |
| Pydantic EmailStr | Email-format validation |
| pwdlib / Argon2 | Password hashing |
| python-dotenv | Loading environment variables |
| SQLite | Django development database |
| django-cors-headers | Django CORS configuration |

The existing virtual environment is in `venv/` and was created with Python
3.14.8. The virtual environment is currently tracked in the working tree by
the local setup; it should normally be excluded from Git using `.gitignore`.

## Repository Structure

```text
KaryaSetu-BackEnd/
|-- README.md
|-- db.sqlite3                 # SQLite database used by Django
|-- manage.py                  # Django management entry point
|-- requirements.txt           # Python dependencies
|
|-- app/                       # FastAPI application
|   |-- main.py                # FastAPI app, root route, health route
|   |-- core/
|   |   |-- config.py          # Reserved for application configuration
|   |   `-- security.py        # Reserved for authentication/security helpers
|   |-- databse/
|   |   |-- connection.py      # MongoDB client and database connection
|   |   `-- playground-1.mongodb.js
|   |-- models/
|   |   `-- __init__.py
|   |-- routers/
|   |   |-- __init__.py
|   |   `-- auth.py           # Client/helper registration routes
|   |-- schemas/
|   |   |-- __init__.py
|   |   `-- user.py           # Pydantic registration schemas
|   `-- services/
|       `-- __init__.py
|
`-- KaryaSethu/                # Django project
    |-- settings.py
    |-- urls.py
    |-- asgi.py
    `-- wsgi.py
```

**Note:** `databse` is intentionally shown here because that is the real
directory name in the repository. It is misspelled (`database` would be the
correct spelling). Existing imports depend on `app.databse`, so rename it only
after updating every import.

## Prerequisites

Install or prepare:

- Python 3.14
- MongoDB Atlas account and cluster, or a MongoDB server
- Git
- A terminal such as PowerShell
- An API testing tool such as Swagger UI, Postman, Insomnia, or `curl`

MongoDB credentials and URIs must not be committed to Git.

## Windows Setup

Open PowerShell inside the backend directory:

```powershell
cd D:\KaryaSetu\KaryaSetu-BackEnd
```

### Use the existing virtual environment

```powershell
.\venv\Scripts\Activate.ps1
python --version
python -m pip --version
```

If PowerShell blocks activation, allow scripts for the current user:

```powershell
Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned
.\venv\Scripts\Activate.ps1
```

If script activation is inconvenient, activate with Command Prompt:

```bat
venv\Scripts\activate.bat
```

### Recreate the virtual environment

Only recreate the environment if `venv/` is unavailable or broken:

```powershell
deactivate
Remove-Item -Recurse -Force venv
py -3.14 -m venv venv
.\venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
```

Do not run `Remove-Item -Recurse -Force venv` unless you are certain the
environment can be rebuilt.

## Environment Variables

FastAPI reads these variables from a `.env` file in the backend directory:

```dotenv
MONGODB_URI=mongodb+srv://USERNAME:PASSWORD@CLUSTER.mongodb.net/?retryWrites=true&w=majority
MONGODB_DATABASE=KaryaSetu
```

Create the file locally:

```powershell
New-Item -ItemType File -Path .env
notepad .env
```

Example values:

```text
MONGODB_URI=mongodb+srv://your-user:your-password@your-cluster.example.mongodb.net/?retryWrites=true&w=majority
MONGODB_DATABASE=KaryaSetu
```

Database behavior:

- `MONGODB_URI` is passed to `MongoClient`.
- `MONGODB_DATABASE` selects the database object.
- PyMongo uses a 5-second server-selection timeout.
- Both values must be non-empty; `MONGODB_URI` must use `mongodb://` or
  `mongodb+srv://` and include a host. Startup reports a clear configuration
  error when they are missing or malformed.
- `load_dotenv()` is called when `app/databse/connection.py` is imported.

Add at least `.env`, `venv/`, `.pyc` files, `__pycache__/`, and local IDE state
to `.gitignore`. Never put a real password in this README or source files.

## Run the FastAPI Server

Start Uvicorn from the backend root:

```powershell
cd D:\KaryaSetu\KaryaSetu-BackEnd
.\venv\Scripts\Activate.ps1
uvicorn app.main:app --reload
```

The server normally runs at:

- API root: http://127.0.0.1:8000/
- Swagger UI: http://127.0.0.1:8000/docs
- ReDoc: http://127.0.0.1:8000/redoc
- OpenAPI JSON: http://127.0.0.1:8000/openapi.json
- Health check: http://127.0.0.1:8000/health

Run on a specific host or port:

```powershell
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

After making changes to route registration or startup code, restart Uvicorn.
Swagger UI should be used as the source of truth for the routes currently
exposed by the running FastAPI process.

## Run the Django Server

Django 6.1.4 is configured for its own development server:

```powershell
cd D:\KaryaSetu\KaryaSetu-BackEnd
.\venv\Scripts\Activate.ps1
python manage.py migrate
python manage.py runserver
```

Django normally runs at http://127.0.0.1:8000/.

Do not run Django and FastAPI at the same time on port `8000`. Use a separate
port for one of them, for example:

```powershell
python manage.py runserver 127.0.0.1:8001
```

Useful Django commands:

```powershell
python manage.py check
python manage.py makemigrations
python manage.py migrate
python manage.py createsuperuser
python manage.py shell
python manage.py test
```

## FastAPI Endpoints

The endpoints currently registered in `app/main.py` are:

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/` | Returns a welcome JSON response |
| `GET` | `/health` | Pings MongoDB and reports connection status |

Example welcome request:

```powershell
curl.exe http://127.0.0.1:8000/
```

Example response:

```json
{
  "message": "Welcome to KaryaSetu API"
}
```

Example health request:

```powershell
curl.exe http://127.0.0.1:8000/health
```

A successful response resembles:

```json
{
  "status": "success",
  "database": "MongoDB Atlas Connected"
}
```

The health route currently returns HTTP 200 even when the database ping fails.
It places the error inside the JSON `database` field. A future implementation
should generally use a 503 Service Unavailable status for a failed dependency
check.

## MongoDB Setup

1. Create a MongoDB Atlas cluster.
2. Create a database user with a strong password.
3. Add the development machine or network range to the Atlas IP access list.
4. Copy the connection string.
5. Replace the placeholder username, password, and cluster host.
6. Set `MONGODB_URI` and `MONGODB_DATABASE` in `.env`.
7. Start FastAPI.
8. Open `/health` and verify a successful MongoDB ping.

PyMongo selects a database and collection using:

```python
database = client[DATABASE_NAME]
users_collection = database["users"]
```

The authentication module creates unique indexes on email and mobile:

```python
users_collection.create_index("email", unique=True)
users_collection.create_index("mobile", unique=True)
```

These indexes are created when `app.routers.auth` is imported and prevent duplicate
profiles even if two registration requests race.

The `app/databse/playground-1.mongodb.js` file contains example MongoDB shell
commands. It creates a `users` collection and inserts a sample client document.
It is a development scratch/playground file, not an automated migration.

## Authentication and User Registration

The `app/routers/auth.py` module defines:

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` | `/api/auth/register` | Check email/mobile and create a Client or Helper profile |
| `POST` | `/api/auth/login` | Verify email/password and return an existing profile |

The router is included from `app/main.py`. No Firebase token or OTP is used.

### Client registration body

```json
{
  "full_name": "Example Client",
  "email": "client@example.com",
  "mobile": "9876543210",
  "role": "client",
  "password": "StrongPassword123"
}
```

### Login body

```json
{
  "email": "client@example.com",
  "password": "StrongPassword123"
}
```

Request validation:

- `full_name`: required, 3–100 characters
- `email`: required valid email address
- `mobile`: required, 8–20 characters
- `role`: `client` or `helper`
- `password`: required, 8–128 characters
- The signup form confirms the password before sending it to the API.
- MongoDB stores only the password hash, never the raw password.

The server:

1. Normalizes the email and mobile number.
2. Checks MongoDB for an existing email or mobile number.
3. Hashes the password.
4. Inserts the user profile with the selected role.
5. Returns public profile fields after MongoDB insertion succeeds.

Example success response:

```json
{
  "user_id": "<MongoDB ObjectId>",
  "name": "Example Client",
  "email": "client@example.com",
  "mobile": "+919876543210",
  "role": "client"
}
```

Duplicate email/mobile returns HTTP 409. Login with an incorrect email/password
returns HTTP 401. Login does not accept a role, so it cannot change the saved role.

## Development Workflow

Before opening a change:

```powershell
git -C D:\KaryaSetu status
git -C D:\KaryaSetu branch --show-current
git -C D:\KaryaSetu pull --ff-only
```

Create a branch:

```powershell
git -C D:\KaryaSetu switch -c feature/your-feature-name
```

Run FastAPI checks:

```powershell
python -m compileall app
python -m pip check
```

Run Django checks:

```powershell
python manage.py check
python manage.py test
```

Before committing:

```powershell
git diff --stat
git diff -- README.md
git diff -- app
git diff -- KaryaSethu
```

Commit with a meaningful message:

```powershell
git add README.md app KaryaSethu
git commit -m "Add authentication feature"
```

Push:

```powershell
git push -u origin feature/your-feature-name
```

## Database and Migration Notes

### MongoDB

MongoDB document changes do not use Django migrations. Schema changes should be
implemented in Pydantic schemas and coordinated with index and data-migration
scripts. Before adding or changing indexes, consider:

- existing duplicate values
- collection size
- rollout and rollback behavior
- unique index creation failures

### Django SQLite

The Django project uses `db.sqlite3` by default. Django migrations can be
checked and applied with:

```powershell
python manage.py makemigrations
python manage.py migrate
```

Use SQLite only for local or low-scale development unless an intentional
database migration to another database engine is performed.

## Security Notes

The following items need attention before public deployment:

- Move Django `SECRET_KEY` into an environment variable.
- Set `DEBUG = False` outside development.
- Configure a real `ALLOWED_HOSTS` list.
- Replace the committed development Django secret key.
- Restrict CORS origins to known frontend domains.
- Store MongoDB credentials in environment variables or a secret manager.
- Add `.env` and virtual environments to `.gitignore`.
- Add authentication and authorization to protected routes.
- Return password validation errors without exposing sensitive details.
- Add rate limiting to registration and future login routes.
- Validate mobile numbers consistently at the schema level.
- Avoid logging database URIs or credentials.
- Configure HTTPS and production secret management.
- Use a production ASGI server and process manager.
- Add request-size limits and operational monitoring.

The Django settings currently:

- use `DEBUG = True`
- allow no hosts in `ALLOWED_HOSTS`
- use a hard-coded development secret key
- allow CORS from localhost and `127.0.0.1` ports 5500
- use the console email backend

These settings are suitable for local development, not production.

## Troubleshooting

### MongoDB health check fails

Check:

1. `.env` exists in the backend root.
2. `MONGODB_URI` is not blank and contains a valid `mongodb://` or
   `mongodb+srv://` URI with a host.
3. `MONGODB_URI` contains the correct username and password.
4. The database user has access.
5. The client IP or network is allowed in MongoDB Atlas.
6. DNS/network access is available.
7. The cluster name and credentials are correct.

Run the connection function directly:

```powershell
python -c "from app.databse.connection import check_database_connection; print(check_database_connection())"
```

Do not share the full printed URI or credentials.

### `MongoClient` or database name is missing

Verify environment values:

```powershell
python -c "import os; print(bool(os.getenv('MONGODB_URI'))); print(bool(os.getenv('MONGODB_DATABASE'))) "
```

The second print only reports whether a value exists; it does not expose it.

### Uvicorn says the module or app cannot be imported

Run commands from the repository root and confirm the virtual environment:

```powershell
cd D:\KaryaSetu\KaryaSetu-BackEnd
.\venv\Scripts\Activate.ps1
python -c "import app.main; print('FastAPI import OK')"
```

Check for misspelled module names. Imports intentionally use `app.databse`
because the folder is currently named `databse`.

### Swagger does not show auth routes

The auth router is defined but is not included in `app/main.py`. Add
`app.include_router(auth_router)` and restart Uvicorn.

### Django says `home` or `home.urls` is missing

The Django settings reference the `home` app and `KaryaSethu.urls` includes
`home.urls`, but no `home/` Django app or `home.urls` module appears in the
current repository snapshot. This must be resolved before Django routes can
load. Either create and configure the app or remove the missing app/include.

### Port 8000 is already in use

Start the server on another port:

```powershell
uvicorn app.main:app --reload --port 8002
python manage.py runserver 127.0.0.1:8001
```

### Dependency installation fails

Update pip and retry:

```powershell
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
python -m pip check
```

If Python 3.14 has compatibility problems with a dependency, document the
issue and use the oldest supported runtime known to work instead of silently
changing package versions.

## Known Limitations

- Authentication uses email/password and MongoDB. Firebase/OTP/SMTP registration
  is not part of the current flow.
- Django and FastAPI are not fully wired into a unified application.
- The Django project references a missing `home` app and URL module.
- Django configuration contains development-only secrets and settings.
- There is no test suite in the current repository snapshot.
- There is no `.gitignore` file in the visible project structure.
- Core configuration and security modules are currently empty.
- The MongoDB database spelling is inconsistent: `databse` versus `database`.
- The health endpoint does not return an HTTP failure status.
- Mobile validation is only a required string with no phone-format rules.
- No logging, migrations for MongoDB, Docker setup, CI workflow, or deployment
  configuration is present.
- The repository includes a virtual environment and IDE state that should
  normally be excluded from source control.

## Suggested Next Development Steps

Use this order for a stable first implementation milestone:

1. Add and verify a `.gitignore`.
2. Remove credentials and secrets from source control and Git history.
3. Register `app.routers.auth.router` in `app/main.py`.
4. Add login endpoints and short-lived access tokens.
5. Add password reset and refresh-token support if required.
6. Add protected-route dependencies in `app/core/security.py`.
7. Move MongoDB settings into validated Pydantic settings in `app/core/config.py`.
8. Rename `app/databse` to `app/database` and update imports.
9. Correct or remove missing Django `home` app references.
10. Add tests for schemas, duplicate registration, password hashing, health
    checks, and route authorization.
11. Add a FastAPI exception handler for consistent JSON errors.
12. Move production settings to environment variables.
13. Add Docker support for repeatable local and production environments.
14. Add MongoDB indexes and migrations using a script or migration tool.
15. Add CI checks for tests, formatting, linting, dependency security, and
    Django/FastAPI startup.

## Commands Quick Reference

```powershell
# Activate environment
.\venv\Scripts\Activate.ps1

# Install dependencies
python -m pip install -r requirements.txt

# Verify dependencies
python -m pip check

# Run FastAPI
uvicorn app.main:app --reload

# Check MongoDB connection
python -c "from app.databse.connection import check_database_connection; print(check_database_connection())"

# Run Django checks and server
python manage.py check
python manage.py migrate
python manage.py runserver

# Syntax-check Python
python -m compileall app KaryaSethu
```
