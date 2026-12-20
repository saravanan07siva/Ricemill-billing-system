import sys
import os
from datetime import datetime

# Add current directory to path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from fastapi.testclient import TestClient
from main import app
from database import engine, Base, run_migrations
import routers.auth as auth_router

client = TestClient(app)

def test_full_backend():
    run_migrations()
    Base.metadata.create_all(bind=engine)
    print("==========================================")
    print("STARTING FULL SARAVANAN RICE MILL BACKEND TESTS")
    print("==========================================")

    # 1. Root & Health
    r = client.get("/", follow_redirects=False)
    assert r.status_code in (200, 307), f"Root failed: {r.status_code}"
    print("[PASS] 1. Root endpoint: OK (redirects to index)")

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
    client.headers = {"Authorization": f"Bearer {token}"}
    assert token_data["username"] == "admin"
    print("[PASS] 4. Auth login with admin/1234: OK, token received")

    # 4b. Auth Register Test
    import time
    test_user = f"user_{int(time.time())}"
    test_email = f"{test_user}@gmail.com"
    r_reg = client.post("/auth/register", json={
        "mill_name": "SARAVANAN MODERN RICE MILL",
        "owner_name": "Saravanan Test",
        "email": test_email,
        "phone": "9876543210",
        "username": test_user,
        "password": "mypassword123"
    })
    assert r_reg.status_code == 200, f"Register failed: {r_reg.text}"
    reg_data = r_reg.json()
    assert reg_data["username"] == test_user
    assert "access_token" in reg_data
    print(f"[PASS] 4b. Auth register with new owner and rice mill ({test_user}): OK")

    # 4c. Auth Forgot Password & Email Reset Code Test
    captured_reset = {}
    orig_is_smtp = auth_router.is_smtp_configured
    orig_send_email = auth_router.send_password_reset_email
    try:
        auth_router.is_smtp_configured = lambda: True

        def _fake_send(to_email, username, mill_name, reset_code):
            captured_reset["to"] = to_email
            captured_reset["username"] = username
            captured_reset["code"] = reset_code

        auth_router.send_password_reset_email = _fake_send

        r_unknown_forgot = client.post("/auth/forgot-password", json={"email": "not-registered@example.com"})
        assert r_unknown_forgot.status_code == 404, f"Expected 404 for unknown email, got {r_unknown_forgot.status_code}"

        r_forgot = client.post("/auth/forgot-password", json={"email": test_email})
        assert r_forgot.status_code == 200, f"Forgot password failed: {r_forgot.text}"
        assert captured_reset.get("to") == test_email
        assert captured_reset.get("username") == test_user
        assert len(captured_reset.get("code", "")) == 6

        r_bad_reset = client.post("/auth/reset-password", json={
            "email": test_email,
            "code": "000000" if captured_reset["code"] != "000000" else "111111",
            "new_password": "newpassword123"
        })
        assert r_bad_reset.status_code == 400

        r_good_reset = client.post("/auth/reset-password", json={
            "email": test_email,
            "code": captured_reset["code"],
            "new_password": "newpassword123"
        })
        assert r_good_reset.status_code == 200, f"Reset password failed: {r_good_reset.text}"

        r_new_login = client.post("/auth/login", json={
            "username": test_user,
            "password": "newpassword123"
        })
        assert r_new_login.status_code == 200, f"Login with reset password failed: {r_new_login.text}"
        print(f"[PASS] 4c. Forgot password email code & reset ({test_email}): OK")
    finally:
        auth_router.is_smtp_configured = orig_is_smtp
        auth_router.send_password_reset_email = orig_send_email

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
    test_stock_name = f"Test Samba Rice {int(time.time())}"
    r = client.post("/stock", json={
        "name": test_stock_name,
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

    # 8.1 Daily Closing Summary Report
    r_closing = client.get("/reports/closing")
    assert r_closing.status_code == 200
    closing_data = r_closing.json()
    assert "cash_in_drawer" in closing_data
    assert "total_collected_today" in closing_data
    assert "whatsapp_summary_text" in closing_data
    print(f"[PASS] 25.1. Daily Closing & Cash Drawer summary: OK (Cash=Rs.{closing_data['cash_in_drawer']}, Total=Rs.{closing_data['total_collected_today']})")

    # 9. Settings
    r = client.get("/settings")
    assert r.status_code == 200
    settings = r.json()
    assert "mill_name" in settings
    print(f"[PASS] 26. Settings retrieved: OK (mill_name='{settings.get('mill_name')}')")

    r = client.put("/settings/mill_name", json={"value": "SARAVANAN RICE MILL"})
    assert r.status_code == 200
    print("[PASS] 27. Settings updated: OK")

    # 10. WhatsApp Notification Test for Stock
    r = client.post(f"/stock/{stock_id}/whatsapp-alert?phone=917845079109")
    assert r.status_code == 200
    wa_res = r.json()
    assert wa_res["status"] == "success"
    assert "https://wa.me/917845079109" in wa_res["whatsapp_url"]
    print(f"[PASS] 28. Stock WhatsApp alert: OK (wa_url generated)")

    # 10.1 Database Backup Test
    r_backup = client.get("/settings/backup/download")
    assert r_backup.status_code == 200
    assert len(r_backup.content) > 1000
    print(f"[PASS] 28.1. Database 1-click backup: OK ({len(r_backup.content)} bytes)")

    # 10.2 Stock Auto-Restoration on Bill Cancel Test
    import time
    cancel_ts = int(time.time())
    test_stock_ponni = f"Ponni Rice Test {cancel_ts}"
    r_stock_test = client.post("/stock", json={
        "name": test_stock_ponni,
        "tamil_name": "பொன்னி அரிசி டெஸ்ட்",
        "quantity": 50.0,
        "unit": "Kg",
        "rate": 60.0,
        "minimumStock": 5.0
    })
    assert r_stock_test.status_code == 200, f"Create test stock failed: {r_stock_test.text}"
    temp_stock_id = r_stock_test.json()["id"]

    # Create bill that deducts 15 Kg
    r_cancel_bill = client.post("/bills", json={
        "customer_name": "Murugan Test",
        "customer_phone": "9443312345",
        "total_amount": 900.0,
        "paid_amount": 900.0,
        "pending_amount": 0.0,
        "payment_method": "Cash",
        "deduct_stock": True,
        "items": [{
            "service_id": svc_id,
            "service_name": test_stock_ponni,
            "tamil_name": "பொன்னி அரிசி டெஸ்ட்",
            "gross_qty": 15.0,
            "deduction": 0.0,
            "net_qty": 15.0,
            "unit": "Kg",
            "rate": 60.0,
            "amount": 900.0
        }]
    })
    assert r_cancel_bill.status_code == 200, f"Create cancel bill failed: {r_cancel_bill.text}"
    cancel_bill_data = r_cancel_bill.json()
    cancel_bill_id = cancel_bill_data["bill_id"]

    # Check stock was deducted from 50.0 to 35.0
    r_stock_chk = client.get(f"/stock/{temp_stock_id}")
    assert r_stock_chk.status_code == 200
    assert r_stock_chk.json()["quantity"] == 35.0, f"Expected 35.0, got {r_stock_chk.json()['quantity']}"

    # Cancel the bill
    r_cancelled = client.post(f"/bills/{cancel_bill_id}/cancel", json={
        "reason": "Test operator cancellation"
    })
    assert r_cancelled.status_code == 200, f"Cancel bill failed: {r_cancelled.text}"
    assert r_cancelled.json()["payment_status"] == "Cancelled"

    # Check stock was restored from 35.0 back to 50.0
    r_stock_restored = client.get(f"/stock/{temp_stock_id}")
    assert r_stock_restored.status_code == 200
    assert r_stock_restored.json()["quantity"] == 50.0, f"Expected 50.0, got {r_stock_restored.json()['quantity']}"

    # Verify Stock Transactions audit log
    r_txs = client.get(f"/stock/{temp_stock_id}/transactions")
    assert r_txs.status_code == 200
    tx_types = [t["transaction_type"] for t in r_txs.json()]
    assert "BILL_DEDUCTION" in tx_types
    assert "BILL_CANCEL_RESTORE" in tx_types
    print(f"[PASS] 28.2. Stock auto-restoration on bill cancel: OK (restored 15.0 Kg -> 50.0 Kg, audited)")

    # 10.3 Automatic Labour IN Time Test
    # A. Get registered labours
    r_workers = client.get("/labour/workers")
    assert r_workers.status_code == 200
    workers = r_workers.json()
    assert len(workers) >= 1
    test_labour = workers[0]
    test_labour_id = test_labour["id"]

    # B. Attempt IN without labour_id -> must fail
    r_no_labour = client.post("/labour/attendance/in", json={"labour_id": 0})
    assert r_no_labour.status_code == 400

    # Clean any prior today test record for test_labour to make test idempotent
    from database import SessionLocal
    import models as m
    s_clean = SessionLocal()
    today_clean_str = datetime.now().strftime("%Y-%m-%d")
    s_clean.query(m.LabourAttendance).filter(
        m.LabourAttendance.labour_id == test_labour_id,
        m.LabourAttendance.attendance_date == today_clean_str
    ).delete()
    s_clean.commit()
    s_clean.close()

    # C. Record Automatic IN Time
    r_in = client.post("/labour/attendance/in", json={
        "labour_id": test_labour_id,
        "device_timestamp": datetime.now().isoformat()
    })
    assert r_in.status_code == 200, f"Labour IN punch failed: {r_in.text}"
    att_data = r_in.json()
    assert att_data["labour_name"] == test_labour["name"]
    assert att_data["status"] == "Present"
    assert att_data["in_time"] is not None

    # D. Duplicate IN check -> must reject with exact message
    r_dup_in = client.post("/labour/attendance/in", json={
        "labour_id": test_labour_id,
        "device_timestamp": datetime.now().isoformat()
    })
    assert r_dup_in.status_code == 400
    assert r_dup_in.json()["detail"] == "Labour has already checked in today."

    # E. Verify in Today's Attendance list
    r_today_att = client.get("/labour/attendance/today")
    assert r_today_att.status_code == 200
    today_list = r_today_att.json()
    assert any(a["labour_id"] == test_labour_id for a in today_list)

    # F. Record Automatic OUT Time
    r_out = client.post("/labour/attendance/out", json={
        "labour_id": test_labour_id,
        "device_timestamp": datetime.now().isoformat()
    })
    assert r_out.status_code == 200, f"Labour OUT punch failed: {r_out.text}"
    out_data = r_out.json()
    assert out_data["out_time"] is not None
    assert out_data["status"] == "Completed"

    # G. Duplicate OUT check -> must reject
    r_dup_out = client.post("/labour/attendance/out", json={
        "labour_id": test_labour_id
    })
    assert r_dup_out.status_code == 400
    assert r_dup_out.json()["detail"] == "Labour has already checked out today."
    print(f"[PASS] 28.3. Automatic Labour IN & OUT Time: OK ({test_labour['name']} IN & OUT recorded)")

    # Clean up cancel test bill and stock
    client.delete(f"/bills/{cancel_bill_id}")
    client.delete(f"/stock/{temp_stock_id}")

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
