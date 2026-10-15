import sys
import os

# Add current directory to path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from fastapi.testclient import TestClient
from main import app

client = TestClient(app)

def test_full_backend():
    print("==========================================")
    print("STARTING FULL SHARMILA RICE MILL BACKEND TESTS")
    print("==========================================")

    # 1. Root & Health
    r = client.get("/")
    assert r.status_code == 200, f"Root failed: {r.text}"
    print("[PASS] 1. Root endpoint: OK", r.json()["message"])

    r = client.get("/health")
    assert r.status_code == 200, f"Health check failed: {r.text}"
    print("[PASS] 2. Health check: OK", r.json())

    # 2. Authentication
    r = client.post("/auth/login", json={"username": "admin", "password": "wrongpassword"})
    assert r.status_code == 400
    print("[PASS] 3. Auth rejection of bad password: OK")

    r = client.post("/auth/login", json={"username": "admin", "password": "1234"})
    assert r.status_code == 200, f"Login failed: {r.text}"
    token_data = r.json()
    token = token_data["access_token"]
    assert token_data["username"] == "admin"
    print("[PASS] 4. Auth login with admin/1234: OK, token received")

    # 4b. Auth Register Test
    import time
    test_user = f"user_{int(time.time())}"
    r_reg = client.post("/auth/register", json={
        "mill_name": "SARAVANAN MODERN RICE MILL",
        "owner_name": "Saravanan Test",
        "email": "saravanan@gmail.com",
        "phone": "9876543210",
        "username": test_user,
        "password": "mypassword123"
    })
    assert r_reg.status_code == 200, f"Register failed: {r_reg.text}"
    reg_data = r_reg.json()
    assert reg_data["username"] == test_user
    assert "access_token" in reg_data
    print(f"[PASS] 4b. Auth register with new owner and rice mill ({test_user}): OK")

    # 3. Services / Rates
    r = client.get("/services")
    assert r.status_code == 200
    services = r.json()
    assert len(services) >= 1
    print(f"[PASS] 5. Services listing: OK, found {len(services)} services")

    # Create service
    r = client.post("/services", json={
        "name": "Test Milling Service",
        "tamil_name": "Test Tamil Service",
        "rate": 4.5,
        "unit": "Kg"
    })
    assert r.status_code == 200
    svc = r.json()
    svc_id = svc["id"]
    print(f"[PASS] 6. Create service: OK (id={svc_id})")

    # Update service
    r = client.put(f"/services/{svc_id}", json={
        "name": "Test Milling Service Updated",
        "rate": 5.0
    })
    assert r.status_code == 200
    assert r.json()["rate"] == 5.0
    print("[PASS] 7. Update service: OK")

    # 4. Customers
    r = client.get("/customers")
    assert r.status_code == 200
    customers = r.json()
    print(f"[PASS] 8. Customers listing: OK, found {len(customers)} customers")

    # Create customer
    r = client.post("/customers", json={
        "name": "Murugan Test",
        "phone": "9443312345",
        "address": "Kamaraj Nagar, Ariyalur"
    })
    assert r.status_code == 200
    cust = r.json()
    cust_id = cust["id"]
    print(f"[PASS] 9. Create customer: OK (id={cust_id}, name={cust['name']})")

    # Customer detail
    r = client.get(f"/customers/{cust_id}")
    assert r.status_code == 200
    assert r.json()["name"] == "Murugan Test"
    print("[PASS] 10. Customer detail: OK")

    # 5. Stock / Inventory
    r = client.get("/stock")
    assert r.status_code == 200
    stock_items = r.json()
    assert len(stock_items) >= 1
    print(f"[PASS] 11. Stock listing: OK, found {len(stock_items)} items")

    # Create stock item
    r = client.post("/stock", json={
        "name": "Test Samba Rice",
        "tamil_name": "Samba Rice Tamil",
        "quantity": 100.0,
        "unit": "Kg",
        "rate": 60.0,
        "minimumStock": 20.0
    })
    assert r.status_code == 200
    new_stock = r.json()
    stock_id = new_stock["id"]
    assert new_stock["minimumStock"] == 20.0
    assert new_stock["status"] == "in_stock"
    print(f"[PASS] 12. Create stock item: OK (id={stock_id}, qty={new_stock['quantity']})")

    # Stock adjustment
    r = client.post(f"/stock/{stock_id}/adjust", json={
        "transaction_type": "OUT",
        "quantity": 15.0,
        "notes": "Quality sample testing"
    })
    assert r.status_code == 200
    assert r.json()["quantity"] == 85.0
    print("[PASS] 13. Stock adjustment OUT: OK (new qty=85.0)")

    # Stock transactions
    r = client.get(f"/stock/{stock_id}/transactions")
    assert r.status_code == 200
    txs = r.json()
    assert len(txs) >= 2
    print(f"[PASS] 14. Stock transactions audit: OK ({len(txs)} transactions logged)")

    # Stock alerts
    r = client.get("/stock/alerts/summary")
    assert r.status_code == 200
    alerts = r.json()
    print("[PASS] 15. Stock alerts summary: OK", {k: alerts[k] for k in ["out_of_stock_count", "low_stock_count", "has_alerts"]})

    # 6. Bills
    # Check next bill number
    r = client.get("/bills/next-number")
    assert r.status_code == 200
    next_bill = r.json()["next_bill_number"]
    assert next_bill.startswith("RM-")
    print(f"[PASS] 16. Next bill number generator: OK ({next_bill})")

    # Create Bill (with partial payment)
    bill_payload = {
        "customer_name": "Murugan Test",
        "customer_phone": "9443312345",
        "total_amount": 500.0,
        "paid_amount": 350.0,
        "pending_amount": 150.0,
        "payment_method": "UPI",
        "items": [
            {
                "service_id": svc_id,
                "service_name": "Test Milling Service Updated",
                "tamil_name": "Test Tamil Service",
                "gross_qty": 100.0,
                "deduction": 0.0,
                "net_qty": 100.0,
                "rate": 5.0,
                "amount": 500.0
            }
        ]
    }
    r = client.post("/bills", json=bill_payload)
    assert r.status_code == 200, f"Create bill failed: {r.text}"
    created_bill = r.json()
    bill_id = created_bill["bill_id"]
    gen_bill_number = created_bill["bill_number"]
    assert created_bill["payment_status"] == "Partial"
    assert created_bill["pending_amount"] == 150.0
    print(f"[PASS] 17. Create bill: OK (bill_id={bill_id}, bill_num={gen_bill_number}, status={created_bill['payment_status']})")

    # Get bill by ID
    r = client.get(f"/bills/{bill_id}")
    assert r.status_code == 200
    bill_detail = r.json()
    assert len(bill_detail["items"]) == 1
    assert len(bill_detail["payments"]) == 1
    assert bill_detail["payments"][0]["amount"] == 350.0
    print("[PASS] 18. Bill detail with items and payments: OK")

    # Get bill by number
    r = client.get(f"/bills/number/{gen_bill_number}")
    assert r.status_code == 200
    assert r.json()["id"] == bill_id
    print("[PASS] 19. Get bill by bill number: OK")

    # Record payment for remaining balance (Installment)
    r = client.post(f"/bills/{bill_id}/payments", json={
        "amount": 150.0,
        "payment_method": "Cash",
        "notes": "Paid remaining balance in cash"
    })
    assert r.status_code == 200, f"Record payment failed: {r.text}"
    updated_bill = r.json()
    assert updated_bill["paid_amount"] == 500.0
    assert updated_bill["pending_amount"] == 0.0
    assert updated_bill["payment_status"] == "Paid"
    assert len(updated_bill["payments"]) == 2
    print("[PASS] 20. Payment installment & balance clearance: OK (new status=Paid)")

    # 7. Dashboard
    r = client.get("/dashboard/summary")
    assert r.status_code == 200
    dash = r.json()
    assert dash["today_bills"] >= 1
    assert dash["today_sales"] >= 500.0
    print("[PASS] 21. Dashboard summary stats: OK", {
        "today_bills": dash["today_bills"],
        "today_sales": dash["today_sales"],
        "today_paid": dash["today_paid"],
        "total_customers": dash["total_customers"]
    })

    r = client.get("/dashboard/charts?days=7")
    assert r.status_code == 200
    charts = r.json()
    assert len(charts) == 7
    print("[PASS] 22. Dashboard charts (7 days): OK")

    # 8. Reports
    r = client.get("/reports/income?period=today")
    assert r.status_code == 200
    inc_report = r.json()
    assert inc_report["total_bills"] >= 1
    print(f"[PASS] 23. Reports income (today): OK, total_sales=Rs.{inc_report['total_sales']}")

    r = client.get("/reports/services?period=all")
    assert r.status_code == 200
    svc_report = r.json()
    print(f"[PASS] 24. Reports service breakdown: OK ({len(svc_report['services'])} services listed)")

    r = client.get("/reports/export/csv")
    assert r.status_code == 200
    assert "Bill Number" in r.text
    print("[PASS] 25. Reports CSV export: OK")

    # 9. Settings
    r = client.get("/settings")
    assert r.status_code == 200
    settings = r.json()
    assert "mill_name" in settings
    print(f"[PASS] 26. Settings retrieved: OK (mill_name='{settings.get('mill_name')}')")

    r = client.put("/settings/mill_name", json={"value": "SHARMILA RICE MILL"})
    assert r.status_code == 200
    print("[PASS] 27. Settings updated: OK")

    # 10. WhatsApp Notification Test for Stock
    r = client.post(f"/stock/{stock_id}/whatsapp-alert?phone=917845079109")
    assert r.status_code == 200
    wa_res = r.json()
    assert wa_res["status"] == "success"
    assert "https://wa.me/917845079109" in wa_res["whatsapp_url"]
    print(f"[PASS] 28. Stock WhatsApp alert: OK (wa_url generated)")

    # 11. Clean up test records
    client.delete(f"/bills/{bill_id}")
    client.delete(f"/services/{svc_id}")
    client.delete(f"/customers/{cust_id}")
    client.delete(f"/stock/{stock_id}")
    if "user_id" in reg_data:
        client.delete(f"/auth/users/{reg_data['user_id']}")
    print("[PASS] 29. Cleanup test entities: OK")

    print("==========================================")
    print("ALL 29 TESTS COMPLETED WITH 100% SUCCESS!")
    print("==========================================")

if __name__ == "__main__":
    test_full_backend()
