from sqlalchemy.orm import Session
import models
def seed_database(db: Session, include_demo_data: bool = False):
    """Ensure default settings exist; optionally add demo inventory.

    Account creation is handled by the registration flow. Never create a
    predictable default login during startup.
    """

    # 2. Seed Default Mill Settings
    default_settings = {
        "mill_name": "SARAVANAN RICE MILL",
        "mill_tamil_name": "சரவணன் ரைஸ் மில்",
        "phone": "9876543210",
        "address": "Main Road, Ariyalur, Tamil Nadu",
        "gst_number": "",
        "receipt_header": "Quality Rice & Flour Milling Services",
        "receipt_footer": "Thank you! Visit Again!",
        "currency_symbol": "₹"
    }

    for key, value in default_settings.items():
        existing = db.query(models.MillSetting).filter(models.MillSetting.key == key).first()
        if not existing:
            db.add(models.MillSetting(key=key, value=value, description=f"Default {key}"))

    # 3. Seed sample inventory only when explicitly requested for a demo.
    # Newly registered mill accounts start with their own empty inventory.
    stock_count = db.query(models.StockItem).count()
    if include_demo_data and stock_count == 0:
        default_stock = [
            {"name": "Boiled Rice (புழுங்கல் அரிசி)", "quantity": 500.0, "unit": "Kg", "rate": 45.0, "minimum_stock": 50.0},
            {"name": "Raw Rice (பச்சரிசி)", "quantity": 300.0, "unit": "Kg", "rate": 50.0, "minimum_stock": 50.0},
            {"name": "Rice Bran (தவிடு)", "quantity": 150.0, "unit": "Kg", "rate": 18.0, "minimum_stock": 30.0},
            {"name": "Broken Rice (குருணை)", "quantity": 100.0, "unit": "Kg", "rate": 28.0, "minimum_stock": 20.0},
            {"name": "Paddy Bag (நெல் மூட்டை)", "quantity": 50.0, "unit": "Bag", "rate": 1400.0, "minimum_stock": 10.0}
        ]
        for item_data in default_stock:
            item = models.StockItem(**item_data)
            db.add(item)
            db.flush()
            # Initial stock movement
            db.add(models.StockTransaction(
                stock_id=item.id,
                transaction_type="IN",
                quantity=item.quantity,
                balance_after=item.quantity,
                reference_id="INIT",
                notes="Initial inventory setup"
            ))

    # 4. Seed sample storage only for the original demo/admin database.
    storage_count = db.query(models.StorageStockItem).count()
    if include_demo_data and storage_count == 0:
        default_storage = [
            {
                "name": "Ponni Paddy (பொன்னி நெல்)",
                "tamil_name": "பொன்னி நெல்",
                "bags_qty": 120.0,
                "gross_qty": 9000.0,
                "deduction": 180.0,
                "net_qty": 8820.0,
                "unit": "Kg",
                "rate": 24.50,
                "minimum_gross_qty": 2000.0,
                "godown_location": "Godown A - Bay 1"
            },
            {
                "name": "CR 1009 Paddy (CR 1009 நெல்)",
                "tamil_name": "CR 1009 நெல்",
                "bags_qty": 80.0,
                "gross_qty": 6000.0,
                "deduction": 120.0,
                "net_qty": 5880.0,
                "unit": "Kg",
                "rate": 22.00,
                "minimum_gross_qty": 1500.0,
                "godown_location": "Godown A - Bay 2"
            },
            {
                "name": "BPT 5204 Paddy (BPT நெல்)",
                "tamil_name": "BPT நெல்",
                "bags_qty": 15.0,
                "gross_qty": 1125.0,
                "deduction": 25.0,
                "net_qty": 1100.0,
                "unit": "Kg",
                "rate": 26.00,
                "minimum_gross_qty": 2000.0,  # Below min (alert trigger sample)
                "godown_location": "Godown B - Bay 1"
            },
            {
                "name": "ADT 37 Paddy (ADT 37 நெல்)",
                "tamil_name": "ADT 37 நெல்",
                "bags_qty": 50.0,
                "gross_qty": 3750.0,
                "deduction": 75.0,
                "net_qty": 3675.0,
                "unit": "Kg",
                "rate": 21.50,
                "minimum_gross_qty": 1000.0,
                "godown_location": "Godown B - Bay 2"
            }
        ]
        for item_data in default_storage:
            item = models.StorageStockItem(**item_data)
            db.add(item)
            db.flush()
            db.add(models.StorageStockTransaction(
                storage_id=item.id,
                transaction_type="IN",
                bags_qty=item.bags_qty,
                gross_qty=item.gross_qty,
                net_qty=item.net_qty,
                balance_gross_after=item.gross_qty,
                balance_bags_after=item.bags_qty,
                reference_id="INIT",
                notes="Initial paddy storage stock"
            ))

    db.commit()
