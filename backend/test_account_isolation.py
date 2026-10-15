"""Integration check for authenticated, per-account business data isolation.

Run from the backend directory with:
    python -m unittest test_account_isolation -v

All SQLite files are created in a temporary directory and removed afterward.
"""

import os
import sys
import tempfile
import unittest

from pathlib import Path

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

import database
import models
from main import app


class AccountIsolationTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        # Keep disposable SQLite files inside the writable project workspace;
        # the system temp folder may be sandboxed on Windows.
        cls.temp_dir = tempfile.TemporaryDirectory(
            prefix="rice_mill_isolation_",
            dir=Path(__file__).parent,
        )
        cls.temp_path = Path(cls.temp_dir.name)

        cls.original_session_local = database.SessionLocal
        cls.original_tenant_dir = database.TENANT_DIR
        cls.original_tenant_makers = database._tenant_sessionmakers

        auth_engine = create_engine(
            f"sqlite:///{cls.temp_path / 'auth.db'}",
            connect_args={"check_same_thread": False},
        )
        models.Base.metadata.create_all(bind=auth_engine)
        database.SessionLocal = sessionmaker(
            autocommit=False,
            autoflush=False,
            bind=auth_engine,
        )
        database.TENANT_DIR = str(cls.temp_path / "tenants")
        database._tenant_sessionmakers = {}
        cls.auth_engine = auth_engine
        cls.client = TestClient(app)

    @classmethod
    def tearDownClass(cls):
        cls.client.close()
        cls.auth_engine.dispose()
        for maker in database._tenant_sessionmakers.values():
            bind = maker.kw.get("bind")
            if bind is not None:
                bind.dispose()
        database.SessionLocal = cls.original_session_local
        database.TENANT_DIR = cls.original_tenant_dir
        database._tenant_sessionmakers = cls.original_tenant_makers
        cls.temp_dir.cleanup()

    def register(self, username, mill_name):
        response = self.client.post("/auth/register", json={
            "owner_name": f"Owner {username}",
            "email": f"{username}@example.test",
            "phone": "9876543210",
            "mill_name": mill_name,
            "username": username,
            "password": "secure-test-password",
        })
        self.assertEqual(response.status_code, 200, response.text)
        return response.json()

    def test_accounts_have_independent_records_and_require_auth(self):
        self.assertEqual(self.client.get("/customers").status_code, 401)

        # A clean installation must not silently create the old admin/1234 login.
        self.assertEqual(self.client.post("/auth/login", json={
            "username": "admin",
            "password": "1234",
        }).status_code, 400)

        account_a = self.register("mill_a_test", "Mill A Test")
        account_b = self.register("mill_b_test", "Mill B Test")
        self.assertEqual(account_a["user_id"], 1)
        self.assertEqual(account_b["user_id"], 2)
        token_a = account_a["access_token"]
        token_b = account_b["access_token"]
        headers_a = {"Authorization": f"Bearer {token_a}"}
        headers_b = {"Authorization": f"Bearer {token_b}"}

        # New accounts begin with empty inventory and service lists.
        self.assertEqual(self.client.get("/stock", headers=headers_a).json(), [])
        self.assertEqual(self.client.get("/stock", headers=headers_b).json(), [])
        self.assertEqual(self.client.get("/services", headers=headers_a).json(), [])
        self.assertEqual(self.client.get("/services", headers=headers_b).json(), [])

        customer = self.client.post("/customers", headers=headers_a, json={
            "name": "Customer A",
            "phone": "9000000001",
            "address": "Mill A address",
        })
        self.assertEqual(customer.status_code, 200, customer.text)

        service = self.client.post("/services", headers=headers_a, json={
            "name": "Milling A",
            "tamil_name": "அரைவை A",
            "rate": 25,
            "unit": "Kg",
        })
        self.assertEqual(service.status_code, 200, service.text)

        stock = self.client.post("/stock", headers=headers_a, json={
            "name": "Rice A",
            "quantity": 20,
            "unit": "Kg",
            "rate": 40,
            "minimumStock": 2,
        })
        self.assertEqual(stock.status_code, 200, stock.text)

        bill = self.client.post("/bills", headers=headers_a, json={
            "customer_id": customer.json()["id"],
            "customer_name": "Customer A",
            "customer_phone": "9000000001",
            "total_amount": 100,
            "paid_amount": 25,
            "items": [{
                "service_name": "Milling A",
                "gross_qty": 4,
                "deduction": 0,
                "net_qty": 4,
                "rate": 25,
                "amount": 100,
            }],
        })
        self.assertEqual(bill.status_code, 200, bill.text)

        # Account A can see its records; account B sees none of them.
        self.assertEqual(len(self.client.get("/customers", headers=headers_a).json()), 1)
        self.assertEqual(self.client.get("/customers", headers=headers_b).json(), [])
        self.assertEqual(len(self.client.get("/services", headers=headers_a).json()), 1)
        self.assertEqual(self.client.get("/services", headers=headers_b).json(), [])
        self.assertEqual(len(self.client.get("/stock", headers=headers_a).json()), 1)
        self.assertEqual(self.client.get("/stock", headers=headers_b).json(), [])

        bills_a = self.client.get("/bills", headers=headers_a)
        bills_b = self.client.get("/bills", headers=headers_b)
        self.assertEqual(bills_a.status_code, 200, bills_a.text)
        self.assertEqual(bills_b.status_code, 200, bills_b.text)
        self.assertEqual(len(bills_a.json()), 1)
        self.assertEqual(bills_b.json(), [])

        settings_a = self.client.get("/settings", headers=headers_a).json()
        settings_b = self.client.get("/settings", headers=headers_b).json()
        self.assertEqual(settings_a["mill_name"], "Mill A Test")
        self.assertEqual(settings_b["mill_name"], "Mill B Test")


if __name__ == "__main__":
    unittest.main(verbosity=2)
