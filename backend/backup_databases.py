"""Create consistent, integrity-checked SQLite backups for the mill app.

Run from any directory with:
    python backend/backup_databases.py

Optional paths make it possible to exercise the script against disposable data:
    python backend/backup_databases.py --source-dir PATH --output-dir PATH
"""

import argparse
from contextlib import closing
from datetime import datetime
from pathlib import Path
import sqlite3
import sys


BACKEND_DIR = Path(__file__).resolve().parent


def backup_database(source: Path, destination: Path) -> None:
    """Use SQLite's online backup API so live/WAL databases are copied safely."""
    destination.parent.mkdir(parents=True, exist_ok=True)
    with closing(sqlite3.connect(str(source))) as source_connection:
        with closing(sqlite3.connect(str(destination))) as destination_connection:
            source_connection.backup(destination_connection)
            result = destination_connection.execute("PRAGMA integrity_check").fetchone()
            if not result or result[0] != "ok":
                raise RuntimeError(f"Integrity check failed for backup: {destination}")


def collect_databases(source_dir: Path) -> list[Path]:
    databases = []
    central = source_dir / "database.db"
    if central.is_file():
        databases.append(central)
    tenant_dir = source_dir / "tenant_databases"
    if tenant_dir.is_dir():
        databases.extend(sorted(tenant_dir.glob("account_*.db")))
    return databases


def main() -> int:
    parser = argparse.ArgumentParser(description="Back up the mill app's SQLite databases.")
    parser.add_argument("--source-dir", type=Path, default=BACKEND_DIR)
    parser.add_argument("--output-dir", type=Path, default=BACKEND_DIR / "backups")
    args = parser.parse_args()

    source_dir = args.source_dir.resolve()
    output_dir = args.output_dir.resolve()
    databases = collect_databases(source_dir)
    if not databases:
        print(f"No database.db or tenant account databases found in {source_dir}", file=sys.stderr)
        return 1

    backup_set = output_dir / datetime.now().strftime("%Y%m%d_%H%M%S_%f")
    for source in databases:
        relative = source.relative_to(source_dir)
        backup_database(source, backup_set / relative)

    print(f"Backed up {len(databases)} database(s) to {backup_set}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
