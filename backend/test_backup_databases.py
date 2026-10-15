"""Safety check for the SQLite backup helper using only disposable databases."""

from pathlib import Path
from contextlib import closing
import sqlite3
import tempfile
import unittest

from backup_databases import collect_databases, backup_database


class DatabaseBackupTest(unittest.TestCase):
    def test_backs_up_central_and_tenant_databases_with_integrity(self):
        with tempfile.TemporaryDirectory(
            prefix="rice_mill_backup_", dir=Path(__file__).parent
        ) as temp:
            root = Path(temp)
            source_dir = root / "source"
            tenant_dir = source_dir / "tenant_databases"
            tenant_dir.mkdir(parents=True)

            sources = [source_dir / "database.db", tenant_dir / "account_2.db"]
            for index, source in enumerate(sources, start=1):
                with closing(sqlite3.connect(source)) as db:
                    db.execute("CREATE TABLE sample (value TEXT)")
                    db.execute("INSERT INTO sample VALUES (?)", (f"db-{index}",))
                    db.commit()

            self.assertEqual(collect_databases(source_dir), sources)
            backup_root = root / "backup"
            for source in sources:
                destination = backup_root / source.relative_to(source_dir)
                backup_database(source, destination)
                with closing(sqlite3.connect(destination)) as db:
                    self.assertEqual(db.execute("PRAGMA integrity_check").fetchone()[0], "ok")
                    self.assertEqual(db.execute("SELECT value FROM sample").fetchone()[0],
                                     f"db-{sources.index(source) + 1}")


if __name__ == "__main__":
    unittest.main(verbosity=2)
