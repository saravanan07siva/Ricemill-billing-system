# Backend operations

## Accounts and startup

New accounts are created through the registration page. A clean install no
longer creates the shared `admin` / `1234` account. Existing account records
and their database files are left in place. Keep the backend `.secret_key` file
safe: changing or losing it signs out users and invalidates existing tokens.

## CORS for a hosted frontend

Local development allows the frontend origins at `127.0.0.1:5500` and
`localhost:5500`. When serving the frontend from another origin, set
`RICE_MILL_ALLOWED_ORIGINS` in the backend process environment to a
comma-separated list of exact trusted origins, including scheme and port, for
example `https://billing.example.com`. Do not include URL paths.

## Back up the databases

Run from the project root:

```powershell
python backend/backup_databases.py
```

The script creates a timestamped folder under `backend/backups/`, copies the
central account database and all tenant account databases using SQLite's online
backup API, and checks each copy's integrity. Keep a copy of the backup folder
outside this computer as well. To restore, stop the backend, preserve the
current database files, then copy the desired backup's `database.db` and
`tenant_databases` contents back to their original locations.
