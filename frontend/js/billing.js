/* =========================================================
   SARAVANAN RICE MILL
   NEW BILL - BILLING.JS
   FASTAPI + LOCAL STORAGE
   ========================================================= */

"use strict";


/* =========================================================
   API
   ========================================================= */

const API_URL = "http://127.0.0.1:8000";


/* =========================================================
   STORAGE KEYS
   ========================================================= */

const SERVICE_KEY = "riceMillServices";
const CUSTOMER_KEY = "riceMillCustomers";
const BILL_KEY = "riceMillBills";
const CURRENT_BILL_KEY = "currentBill";
const STOCK_KEY = "riceMillStock";


/* =========================================================
   DEFAULT SERVICES
   ========================================================= */

const DEFAULT_SERVICES = [
    {
        id: 1,
        name: "Cow Feed Powder",
        tamil: "மாட்டுத் தீவனப் பொடி",
        rate: 3,
        unit: "Kg"
    },
    {
        id: 2,
        name: "Rice Cutter",
        tamil: "அரிசி கட்டர்",
        rate: 2.50,
        unit: "Kg"
    },
    {
        id: 3,
        name: "Wheat Flour",
        tamil: "கோதுமை மாவு",
        rate: 10,
        unit: "Kg"
    },
    {
        id: 4,
        name: "Oil Machine",
        tamil: "எண்ணெய் இயந்திரம்",
        rate: 0,
        unit: "Kg"
    },
    {
        id: 5,
        name: "50 kg Bag",
        tamil: "50 கிலோ மூட்டை",
        rate: 0,
        unit: "Bag"
    }
];


/* =========================================================
   SAFE LOCAL STORAGE
   ========================================================= */

function readStorage(key, defaultValue) {

    try {

        const saved = localStorage.getItem(key);

        if (saved === null) {
            return defaultValue;
        }

        return JSON.parse(saved);

    } catch (error) {

        console.error(
            "Storage read error:",
            key,
            error
        );

        return defaultValue;
    }
}


function writeStorage(key, value) {

    try {

        localStorage.setItem(
            key,
            JSON.stringify(value)
        );

        return true;

    } catch (error) {

        console.error(
            "Storage write error:",
            key,
            error
        );

        return false;
    }
}


/* =========================================================
   SERVICES
   ========================================================= */

function getServices() {

    let services = readStorage(
        SERVICE_KEY,
        null
    );

    if (!Array.isArray(services)) {

        services = DEFAULT_SERVICES.map(
            function (service) {

                return {
                    ...service
                };

            }
        );

        writeStorage(
            SERVICE_KEY,
            services
        );
    }

    return services;
}


/* =========================================================
   STOCK
   ========================================================= */

function getStock() {

    const stock = readStorage(
        STOCK_KEY,
        []
    );

    return Array.isArray(stock)
        ? stock
        : [];
}


function saveStock(stock) {

    return writeStorage(
        STOCK_KEY,
        stock
    );
}


/* =========================================================
   CUSTOMERS
   ========================================================= */

function getCustomers() {

    const customers = readStorage(
        CUSTOMER_KEY,
        []
    );

    return Array.isArray(customers)
        ? customers
        : [];
}


function saveCustomers(customers) {

    return writeStorage(
        CUSTOMER_KEY,
        customers
    );
}


/* =========================================================
   BILLS
   ========================================================= */

function getBills() {

    const bills = readStorage(
        BILL_KEY,
        []
    );

    return Array.isArray(bills)
        ? bills
        : [];
}


function saveBills(bills) {

    return writeStorage(
        BILL_KEY,
        bills
    );
}


/* =========================================================
   FIND SERVICE
   ========================================================= */

function findService(serviceId) {

    const services = getServices();

    return (
        services.find(
            function (service) {

                return (
                    String(service.id) ===
                    String(serviceId)
                );

            }
        ) || null
    );
}


/* =========================================================
   FIND STOCK PRODUCT
   ========================================================= */

function findStockProduct(stockId) {

    const stock = getStock();

    return (
        stock.find(
            function (product) {

                return (
                    String(product.id) ===
                    String(stockId)
                );

            }
        ) || null
    );
}


/* =========================================================
   LOAD SERVICES + STOCK
   ========================================================= */

async function syncServicesAndStockFromBackend() {
    try {
        const [servRes, stockRes] = await Promise.all([
            fetch("http://127.0.0.1:8000/services"),
            fetch("http://127.0.0.1:8000/stock")
        ]);
        if (servRes.ok) {
            const servData = await servRes.json();
            writeStorage(SERVICE_KEY, servData);
        }
        if (stockRes.ok) {
            const stockData = await stockRes.json();
            const mappedStock = stockData.map(item => ({
                id: item.id,
                name: item.name,
                tamilName: item.tamil_name,
                tamil: item.tamil_name,
                quantity: item.quantity,
                unit: item.unit,
                rate: item.rate,
                minimumStock: item.minimum_stock,
                createdAt: item.created_at
            }));
            writeStorage(STOCK_KEY, mappedStock);
        }
        loadServices();
    } catch (e) {
        console.warn("Backend sync in billing fallback to local storage:", e);
    }
}

function loadServices() {

    const rawServices = getServices();
    const rawStock = getStock();

    // Deduplicate services
    const seenNames = new Set();
    const services = [];
    rawServices.forEach(function (s) {
        const nameKey = (s.name || "").trim().toLowerCase();
        if (nameKey && !seenNames.has(nameKey)) {
            seenNames.add(nameKey);
            services.push(s);
        }
    });

    // Deduplicate stock items so none repeats
    const stock = [];
    rawStock.forEach(function (p) {
        const nameKey = (p.name || "").trim().toLowerCase();
        if (nameKey && !seenNames.has(nameKey)) {
            seenNames.add(nameKey);
            stock.push(p);
        }
    });

    const dropdowns =
        document.querySelectorAll(".service");


    dropdowns.forEach(
        function (select) {

            const currentValue =
                select.value;


            /* CLEAR */

            select.innerHTML = "";


            /* DEFAULT OPTION */

            const defaultOption =
                document.createElement("option");

            defaultOption.value = "";

            defaultOption.textContent =
                "Select Service / Item";

            select.appendChild(
                defaultOption
            );


            /* SERVICES */

            if (services.length > 0) {
                const serviceGroup =
                    document.createElement("optgroup");

                serviceGroup.label =
                    "Services";


                services.forEach(
                    function (service) {

                        const option =
                            document.createElement("option");

                        option.value =
                            "service_" +
                            String(service.id);

                        const serviceTamil = service.tamil || service.tamilName || service.tamil_name || "";
                        const hasDiffTamil = serviceTamil && serviceTamil !== service.name;
                        option.textContent = hasDiffTamil
                            ? `${serviceTamil} (${service.name})`
                            : service.name;

                        option.dataset.type =
                            "service";

                        option.dataset.id =
                            String(service.id);

                        option.dataset.name =
                            service.name;

                        option.dataset.tamil = serviceTamil || service.name;

                        option.dataset.unit =
                            service.unit ||
                            "Kg";

                        option.dataset.rate =
                            Number(service.rate) || 0;

                        serviceGroup.appendChild(
                            option
                        );
                    }
                );


                select.appendChild(
                    serviceGroup
                );
            }


            /* STOCK ITEMS */

            if (stock.length > 0) {

                const stockGroup =
                    document.createElement("optgroup");

                stockGroup.label =
                    "Stock Items";


                stock.forEach(
                    function (product) {

                        const option =
                            document.createElement("option");

                        option.value =
                            "stock_" +
                            String(product.id);

                        const stockQty = Number(product.quantity || 0).toFixed(2);
                        const stockUnit = product.unit || "Kg";
                        const productTamil = product.tamil || product.tamilName || product.tamil_name || "";
                        const hasDiffTamil = productTamil && productTamil !== product.name;
                        const labelName = hasDiffTamil
                            ? `${productTamil} (${product.name})`
                            : product.name;

                        option.textContent =
                            `${labelName} — [Qty: ${stockQty} ${stockUnit}]`;

                        option.dataset.type =
                            "stock";

                        option.dataset.id =
                            String(product.id);

                        option.dataset.name =
                            product.name;

                        option.dataset.tamil = productTamil || product.name;

                        option.dataset.unit =
                            product.unit ||
                            "Kg";

                        option.dataset.rate =
                            Number(product.rate) || 0;

                        stockGroup.appendChild(
                            option
                        );
                    }
                );


                select.appendChild(
                    stockGroup
                );
            }


            /* RESTORE VALUE */

            const exists =
                Array.from(
                    select.options
                ).some(
                    function (option) {

                        return (
                            String(option.value) ===
                            String(currentValue)
                        );

                    }
                );


            if (exists) {

                select.value =
                    currentValue;
            }

        }
    );
}


/* =========================================================
   GET SELECTED ITEM
   ========================================================= */

function getSelectedItem(select) {

    if (!select) {
        return null;
    }


    const value =
        String(select.value || "");


    if (value === "") {
        return null;
    }


    const selectedOption =
        select.selectedOptions && select.selectedOptions.length > 0
            ? select.selectedOptions[0]
            : null;


    /* STOCK */

    if (value.startsWith("stock_")) {

        const stockId =
            value.replace(
                "stock_",
                ""
            );


        const product =
            findStockProduct(
                stockId
            );


        if (product) {
            return {

                type: "stock",

                id:
                    product.id,

                name:
                    product.name,

                tamil:
                    product.tamil ||
                    product.tamilName ||
                    product.tamil_name ||
                    product.name,

                unit:
                    product.unit ||
                    "Kg",

                rate:
                    Number(product.rate) || 0,

                availableQty:
                    Number(product.quantity || 0),

                minimumStock:
                    Number(product.minimumStock || 0),

                stockId:
                    product.id
            };
        }

        if (selectedOption && selectedOption.dataset && selectedOption.dataset.name) {
            return {
                type: "stock",
                id: stockId,
                name: selectedOption.dataset.name,
                tamil: selectedOption.dataset.tamil || selectedOption.dataset.name,
                unit: selectedOption.dataset.unit || "Kg",
                rate: Number(selectedOption.dataset.rate) || 0,
                availableQty: 999999,
                minimumStock: 0,
                stockId: stockId
            };
        }

        return null;
    }


    /* SERVICE */

    if (value.startsWith("service_")) {

        const serviceId =
            value.replace(
                "service_",
                ""
            );


        const service =
            findService(
                serviceId
            );


        if (service) {
            return {

                type: "service",

                id:
                    service.id,

                name:
                    service.name,

                tamil:
                    service.tamil ||
                    service.tamilName ||
                    service.tamil_name ||
                    service.name,

                unit:
                    service.unit ||
                    "Kg",

                rate:
                    Number(service.rate) || 0,

                stockId:
                    null
            };
        }

        if (selectedOption && selectedOption.dataset && selectedOption.dataset.name) {
            return {
                type: "service",
                id: serviceId,
                name: selectedOption.dataset.name,
                tamil: selectedOption.dataset.tamil || selectedOption.dataset.name,
                unit: selectedOption.dataset.unit || "Kg",
                rate: Number(selectedOption.dataset.rate) || 0,
                stockId: null
            };
        }

        return null;
    }


    return null;
}


/* =========================================================
   VALIDATE QUANTITY
   ========================================================= */

function validateQuantity(input) {

    if (!input) {
        return;
    }


    let value =
        String(input.value || "");


    value =
        value.replace(
            /[^0-9.]/g,
            ""
        );


    const firstDot =
        value.indexOf(".");


    if (firstDot !== -1) {

        value =
            value.substring(
                0,
                firstDot + 1
            ) +
            value
                .substring(
                    firstDot + 1
                )
                .replace(
                    /\./g,
                    ""
                );
    }


    input.value =
        value;
}


/* =========================================================
   SERVICE / ITEM CHANGED
   ========================================================= */

function serviceChanged(select) {

    if (!select) {
        return;
    }


    const row =
        select.closest(
            ".bill-item"
        );


    if (!row) {
        return;
    }


    const selectedItem =
        getSelectedItem(
            select
        );


    const rateInput =
        row.querySelector(
            ".rate"
        );


    if (!rateInput) {
        return;
    }


    if (selectedItem) {

        rateInput.value =
            Number(
                selectedItem.rate || 0
            ).toFixed(2);

    } else {

        rateInput.value =
            "";
    }

    // Display Available Stock Qty Badge
    let stockBadge = row.querySelector(".stock-info-badge");
    if (!stockBadge) {
        stockBadge = document.createElement("div");
        stockBadge.className = "stock-info-badge mt-1";
        select.parentElement.appendChild(stockBadge);
    }

    if (selectedItem && selectedItem.type === "stock") {
        const avail = Number(selectedItem.availableQty || 0);
        const u = selectedItem.unit || "Kg";
        const minS = Number(selectedItem.minimumStock || 0);
        if (avail <= 0) {
            stockBadge.innerHTML = `<span class="badge bg-danger">❌ Out of Stock: 0.00 ${u}</span>`;
        } else if (minS > 0 && avail <= minS) {
            stockBadge.innerHTML = `<span class="badge bg-warning text-dark">⚠️ Low Stock: ${avail.toFixed(2)} ${u} available</span>`;
        } else {
            stockBadge.innerHTML = `<span class="badge bg-success">📦 Available Qty: ${avail.toFixed(2)} ${u}</span>`;
        }
    } else {
        stockBadge.innerHTML = "";
    }

    calculateAmount(
        select
    );
}


/* =========================================================
   CALCULATE ITEM AMOUNT
   ========================================================= */

function calculateAmount(input) {

    if (!input) {
        return;
    }


    const row =
        input.closest(
            ".bill-item"
        );


    if (!row) {
        return;
    }


    const grossInput =
        row.querySelector(
            ".grossQty"
        );


    const deductionInput =
        row.querySelector(
            ".deduction"
        );


    const netInput =
        row.querySelector(
            ".netQty"
        );


    const rateInput =
        row.querySelector(
            ".rate"
        );


    const amountInput =
        row.querySelector(
            ".amount"
        );


    if (
        !grossInput ||
        !deductionInput ||
        !netInput ||
        !rateInput ||
        !amountInput
    ) {
        return;
    }


    const gross =
        parseFloat(
            grossInput.value
        ) || 0;


    const deduction =
        parseFloat(
            deductionInput.value
        ) || 0;


    const rate =
        parseFloat(
            rateInput.value
        ) || 0;


    let net =
        gross - deduction;


    if (net < 0) {
        net = 0;
    }


    const amount =
        net * rate;


    netInput.value =
        net.toFixed(2);


    amountInput.value =
        amount.toFixed(2);


    calculateBillTotal();

    calculatePendingAmount();
}


/* =========================================================
   CALCULATE BILL TOTAL
   ========================================================= */

function calculateBillTotal() {

    const amountInputs =
        document.querySelectorAll(
            ".amount"
        );


    let total = 0;


    amountInputs.forEach(
        function (input) {

            total +=
                parseFloat(
                    input.value
                ) || 0;

        }
    );


    const totalElement =
        document.getElementById(
            "billTotal"
        );


    if (totalElement) {

        totalElement.textContent =
            "₹" +
            total.toFixed(2);
    }


    return total;
}


/* =========================================================
   ADD BILL ITEM
   ========================================================= */

function addBillItem() {

    const container =
        document.getElementById(
            "billItems"
        );


    const firstItem =
        document.querySelector(
            ".bill-item"
        );


    if (
        !container ||
        !firstItem
    ) {

        alert(
            "Bill item section not found."
        );

        return;
    }


    const newItem =
        firstItem.cloneNode(
            true
        );


    /* SERVICE */

    const service =
        newItem.querySelector(
            ".service"
        );

    if (service) {
        service.value = "";
    }


    /* GROSS */

    const gross =
        newItem.querySelector(
            ".grossQty"
        );

    if (gross) {
        gross.value = "";
    }


    /* DEDUCTION */

    const deduction =
        newItem.querySelector(
            ".deduction"
        );

    if (deduction) {
        deduction.value = "0";
    }


    /* NET */

    const net =
        newItem.querySelector(
            ".netQty"
        );

    if (net) {
        net.value = "0.00";
    }


    /* RATE */

    const rate =
        newItem.querySelector(
            ".rate"
        );

    if (rate) {
        rate.value = "";
    }


    /* AMOUNT */

    const amount =
        newItem.querySelector(
            ".amount"
        );

    if (amount) {
        amount.value = "0.00";
    }


    container.appendChild(
        newItem
    );


    /* Reload only the new dropdown */

    loadServices();


    calculateBillTotal();

    calculatePendingAmount();
}


/* =========================================================
   REMOVE BILL ITEM
   ========================================================= */

function removeBillItem(button) {

    const items =
        document.querySelectorAll(
            ".bill-item"
        );


    if (items.length <= 1) {

        alert(
            "At least one item is required."
        );

        return;
    }


    const row =
        button.closest(
            ".bill-item"
        );


    if (row) {
        row.remove();
    }


    calculateBillTotal();

    calculatePendingAmount();
}


/* =========================================================
   PAYMENT METHOD
   ========================================================= */

function paymentMethodChanged() {

    const methodElement =
        document.getElementById(
            "paymentMethod"
        );


    const transactionBox =
        document.getElementById(
            "transactionIdBox"
        );


    if (
        !methodElement ||
        !transactionBox
    ) {
        return;
    }


    const method =
        methodElement.value;


    if (
        method === "UPI" ||
        method === "Card" ||
        method === "Cheque"
    ) {

        transactionBox.style.display =
            "block";

    } else {

        transactionBox.style.display =
            "none";
    }
}


/* =========================================================
   CALCULATE PENDING AMOUNT
   ========================================================= */

function calculatePendingAmount() {

    const total =
        calculateBillTotal();


    const paidInput =
        document.getElementById(
            "paidAmount"
        );


    const pendingInput =
        document.getElementById(
            "pendingAmount"
        );


    if (
        !paidInput ||
        !pendingInput
    ) {
        return;
    }


    let paid =
        parseFloat(
            paidInput.value
        ) || 0;


    if (paid < 0) {

        paid = 0;

        paidInput.value =
            "0";
    }


    if (paid > total) {

        paid = total;

        paidInput.value =
            total.toFixed(2);
    }


    const pending =
        Math.max(
            total - paid,
            0
        );


    pendingInput.value =
        "₹" +
        pending.toFixed(2);
}


/* =========================================================
   SAVE CUSTOMER FROM BILL
   ========================================================= */

function saveCustomerFromBill(
    name,
    phone,
    address
) {

    name =
        String(
            name || ""
        ).trim();


    phone =
        String(
            phone || ""
        ).trim();


    address =
        String(
            address || ""
        ).trim();


    if (
        name === "" &&
        phone === "" &&
        address === ""
    ) {
        return;
    }


    const customers =
        getCustomers();


    let customer =
        null;


    /* SEARCH PHONE */

    if (phone !== "") {

        customer =
            customers.find(
                function (item) {

                    return (
                        String(
                            item.phone || ""
                        ) === phone
                    );

                }
            ) || null;
    }


    /* SEARCH NAME */

    if (
        !customer &&
        name !== ""
    ) {

        customer =
            customers.find(
                function (item) {

                    return (
                        String(
                            item.name || ""
                        )
                            .trim()
                            .toLowerCase() ===
                        name.toLowerCase()
                    );

                }
            ) || null;
    }


    /* UPDATE */

    if (customer) {

        customer.name =
            name ||
            customer.name ||
            "";


        customer.phone =
            phone ||
            customer.phone ||
            "";


        customer.address =
            address ||
            customer.address ||
            "";


        saveCustomers(
            customers
        );

        return;
    }


    /* CREATE */

    const newId =
        customers.length > 0

            ? Math.max(
                ...customers.map(
                    function (item) {

                        return (
                            Number(
                                item.id
                            ) || 0
                        );

                    }
                )
            ) + 1

            : 1;


    customers.push({

        id:
            newId,

        name:
            name,

        phone:
            phone,

        address:
            address,

        createdAt:
            new Date().toISOString()
    });


    saveCustomers(
        customers
    );
}


/* =========================================================
   VALIDATE STOCK FOR BILL
   ========================================================= */

function validateStockForBill(items) {

    const stock =
        getStock();


    for (
        let i = 0;
        i < items.length;
        i++
    ) {

        const item =
            items[i];


        if (
            item.itemType !==
            "stock"
        ) {
            continue;
        }


        const product =
            stock.find(
                function (stockItem) {

                    return (
                        String(
                            stockItem.id
                        ) ===
                        String(
                            item.stockId
                        )
                    );

                }
            );


        if (!product) {

            alert(
                `Stock product "${item.serviceName}" was not found.`
            );

            return false;
        }


        const available =
            Number(
                product.quantity
            ) || 0;


        const required =
            Number(
                item.netQty
            ) || 0;


        if (
            required >
            available
        ) {

            alert(
                `Insufficient stock for "${product.name}".\n\n` +
                `Available: ${available} ${product.unit || "Kg"}\n` +
                `Required: ${required} ${product.unit || "Kg"}`
            );

            return false;
        }
    }


    return true;
}


/* =========================================================
   DEDUCT STOCK
   ========================================================= */

function deductStockForBill(items) {

    const stock =
        getStock();


    let stockChanged =
        false;


    items.forEach(
        function (item) {

            if (
                item.itemType !==
                "stock"
            ) {
                return;
            }


            const product =
                stock.find(
                    function (stockItem) {

                        return (
                            String(
                                stockItem.id
                            ) ===
                            String(
                                item.stockId
                            )
                        );

                    }
                );


            if (!product) {
                return;
            }


            const oldQuantity =
                Number(
                    product.quantity
                ) || 0;


            const quantityUsed =
                Number(
                    item.netQty
                ) || 0;


            product.quantity =
                Math.max(
                    oldQuantity -
                    quantityUsed,
                    0
                );


            product.updatedAt =
                new Date().toISOString();


            stockChanged =
                true;
        }
    );


    if (!stockChanged) {
        return true;
    }


    return saveStock(
        stock
    );
}


/* =========================================================
   BUILD BILL ITEMS
   ========================================================= */

function buildBillItems(rows) {

    const items = [];


    for (
        let i = 0;
        i < rows.length;
        i++
    ) {

        const row =
            rows[i];


        const serviceSelect =
            row.querySelector(
                ".service"
            );


        const grossInput =
            row.querySelector(
                ".grossQty"
            );


        const deductionInput =
            row.querySelector(
                ".deduction"
            );


        const rateInput =
            row.querySelector(
                ".rate"
            );


        if (
            !serviceSelect ||
            !grossInput ||
            !deductionInput ||
            !rateInput
        ) {

            alert(
                `Bill item ${i + 1} is invalid.`
            );

            return null;
        }


        const selectedItem =
            getSelectedItem(
                serviceSelect
            );


        if (!selectedItem) {

            alert(
                `Please select service / item for item ${i + 1}.`
            );

            return null;
        }


        const gross =
            parseFloat(
                grossInput.value
            ) || 0;


        const deduction =
            parseFloat(
                deductionInput.value
            ) || 0;


        const rate =
            parseFloat(
                rateInput.value
            ) || 0;


        if (gross <= 0) {

            alert(
                `Please enter gross quantity for item ${i + 1}.`
            );

            return null;
        }


        if (deduction < 0) {

            alert(
                "Deduction cannot be negative."
            );

            return null;
        }


        if (
            deduction >
            gross
        ) {

            alert(
                `Deduction cannot be greater than gross quantity for item ${i + 1}.`
            );

            return null;
        }


        const net =
            Math.max(
                gross - deduction,
                0
            );


        const amount =
            net * rate;


        items.push({

            itemType:
                selectedItem.type,

            serviceId:
                selectedItem.id,

            stockId:
                selectedItem.stockId,

            serviceName:
                selectedItem.name,

            serviceTamil:
                selectedItem.tamil,

            unit:
                selectedItem.unit,

            grossQty:
                gross,

            deduction:
                deduction,

            netQty:
                net,

            rate:
                rate,

            amount:
                Number(
                    amount.toFixed(2)
                )
        });
    }


    return items;
}


/* =========================================================
   SAVE BILL
   FASTAPI + LOCAL STORAGE
   ========================================================= */

async function saveBill() {

    try {

        console.log(
            "Save Bill button clicked"
        );


        /* CUSTOMER */

        const customerName =
            document.getElementById(
                "customerName"
            )?.value.trim() || "";


        const customerPhone =
            document.getElementById(
                "customerPhone"
            )?.value.trim() || "";


        const customerAddress =
            document.getElementById(
                "customerAddress"
            )?.value.trim() || "";


        /* BILL ROWS */

        const rows =
            document.querySelectorAll(
                ".bill-item"
            );


        if (rows.length === 0) {

            alert(
                "Please add at least one bill item."
            );

            return;
        }


        /* BUILD ITEMS */

        const localItems =
            buildBillItems(
                rows
            );


        if (!localItems) {
            return;
        }


        /* STOCK CHECK */

        if (
            !validateStockForBill(
                localItems
            )
        ) {
            return;
        }


        /* TOTAL */

        const total =
            localItems.reduce(
                function (sum, item) {

                    return (
                        sum +
                        Number(
                            item.amount || 0
                        )
                    );

                },
                0
            );


        /* PAID */

        const paidInput =
            document.getElementById(
                "paidAmount"
            );


        let paidAmount =
            parseFloat(
                paidInput?.value
            ) || 0;


        if (paidAmount < 0) {

            alert(
                "Paid amount cannot be negative."
            );

            return;
        }


        if (
            paidAmount >
            total
        ) {

            alert(
                "Paid amount cannot be greater than bill total."
            );

            return;
        }


        /* PENDING */

        const pendingAmount =
            Math.max(
                total -
                paidAmount,
                0
            );


        /* PAYMENT */

        const paymentMethod =
            document.getElementById(
                "paymentMethod"
            )?.value ||
            "Cash";


        const transactionId =
            document.getElementById(
                "transactionId"
            )?.value.trim() ||
            "";


        /* SAVE CUSTOMER */

        saveCustomerFromBill(
            customerName,
            customerPhone,
            customerAddress
        );


        /* API ITEMS */

        const apiItems =
            localItems.map(
                function (item) {

                    return {

                        service_id:
                            item.itemType ===
                            "service"

                                ? Number(
                                    item.serviceId
                                )

                                : null,

                        service_name:
                            item.serviceName,

                        tamil_name:
                            item.serviceTamil ||
                            null,

                        gross_qty:
                            Number(
                                item.grossQty
                            ),

                        deduction:
                            Number(
                                item.deduction
                            ),

                        net_qty:
                            Number(
                                item.netQty
                            ),

                        rate:
                            Number(
                                item.rate
                            ),

                        amount:
                            Number(
                                item.amount
                            )
                    };
                }
            );


        /* API BILL DATA */

        const billData = {

            customer_id:
                Number(document.getElementById("customerName")?.dataset.customerId) ||
                null,

            customer_name:
                customerName ||
                null,

            customer_phone:
                customerPhone ||
                null,

            customer_address:
                customerAddress ||
                null,

            total_amount:
                Number(
                    total.toFixed(2)
                ),

            paid_amount:
                Number(
                    paidAmount.toFixed(2)
                ),

            pending_amount:
                Number(
                    pendingAmount.toFixed(2)
                ),

            payment_method:
                paymentMethod ||
                "Cash",

            transaction_id:
                transactionId ||
                null,

            deduct_stock: true,

            items:
                apiItems
        };


        console.log(
            "Sending bill to FastAPI:",
            billData
        );


        /* SEND TO FASTAPI */

        const response =
            await fetch(
                `${API_URL}/bills`,
                {

                    method:
                        "POST",

                    headers: {

                        "Content-Type":
                            "application/json"
                    },

                    body:
                        JSON.stringify(
                            billData
                        )
                }
            );


        /* API ERROR */

        if (!response.ok) {

            let errorMessage =
                "Failed to save bill.";


            try {

                const errorData =
                    await response.json();


                errorMessage =
                    errorData.detail ||
                    errorMessage;

            } catch (error) {

                console.error(
                    "API error response:",
                    error
                );
            }


            throw new Error(
                errorMessage
            );
        }


        /* API RESULT */

        const result =
            await response.json();


        console.log(
            "FastAPI response:",
            result
        );


        /* CHECK BILL NUMBER */

        if (
            !result.bill_number
        ) {

            throw new Error(
                "FastAPI did not return a bill number."
            );
        }


        /* DEDUCT STOCK */

        const stockDeducted =
            deductStockForBill(
                localItems
            );


        if (!stockDeducted) {

            console.warn(
                "Bill saved, but local stock cache could not be updated."
            );
        }


        /* LOCAL BILL */

        const localBill = {

            id:
                result.bill_id,

            billNumber:
                result.bill_number,

            date:
                new Date().toISOString(),

            customer: {

                name:
                    customerName,

                phone:
                    customerPhone,

                address:
                    customerAddress
            },

            items:
                localItems,

            total:
                Number(
                    total.toFixed(2)
                ),

            paidAmount:
                Number(
                    paidAmount.toFixed(2)
                ),

            pendingAmount:
                Number(
                    pendingAmount.toFixed(2)
                ),

            paymentMethod:
                paymentMethod,

            transactionId:
                transactionId
        };


        /* CURRENT BILL */

        writeStorage(
            CURRENT_BILL_KEY,
            localBill
        );


        /* LOCAL BILL HISTORY */

        const bills =
            getBills();


        bills.unshift(
            localBill
        );


        saveBills(
            bills
        );


        /* DIRECT TO PRINT PAGE (NO ALERT POPUP) */

        window.location.href =
            `bill-preview.html?billNumber=${encodeURIComponent(result.bill_number || localBill.billNumber)}`;


    } catch (error) {

        console.error(
            "Save bill error:",
            error
        );


        alert(
            "Unable to save bill.\n\n" +
            error.message
        );
    }
}


/* =========================================================
   INITIALIZE BILLING PAGE
   ========================================================= */

function initializeBillingPage() {

    console.log(
        "SARAVANAN RICE MILL - billing.js loaded successfully"
    );


    /* LOAD SERVICES & STOCK */

    loadServices();
    syncServicesAndStockFromBackend();


    /* INITIAL CALCULATIONS */

    calculateBillTotal();

    calculatePendingAmount();

    paymentMethodChanged();

    prefillCustomerFromQuery();


    /* =====================================================
       ADD ITEM BUTTON
       ===================================================== */

    const addItemBtn =
        document.getElementById(
            "addItemBtn"
        );


    if (addItemBtn) {

        addItemBtn.addEventListener(
            "click",
            function () {

                addBillItem();

            }
        );
    }


    /* =====================================================
       REMOVE ITEM BUTTON
       EVENT DELEGATION

       This also works for newly added rows.
       ===================================================== */

    document.addEventListener(
        "click",
        function (event) {

            const removeButton =
                event.target.closest(
                    ".remove-item-btn"
                );


            if (!removeButton) {
                return;
            }


            removeBillItem(
                removeButton
            );
        }
    );


    /* =====================================================
       SERVICE CHANGE

       Rate automatically loads.
       ===================================================== */

    document.addEventListener(
        "change",
        function (event) {

            if (
                event.target.classList.contains(
                    "service"
                )
            ) {

                serviceChanged(
                    event.target
                );
            }


            /* PAYMENT METHOD */

            if (
                event.target.id ===
                "paymentMethod"
            ) {

                paymentMethodChanged();
            }

        }
    );


    /* =====================================================
       INPUT EVENTS

       Gross Qty
       Deduction
       Paid Amount
       ===================================================== */

    document.addEventListener(
        "input",
        function (event) {

            /* GROSS / DEDUCTION */

            if (
                event.target.classList.contains(
                    "grossQty"
                ) ||
                event.target.classList.contains(
                    "deduction"
                )
            ) {

                validateQuantity(
                    event.target
                );

                calculateAmount(
                    event.target
                );
            }


            /* PAID AMOUNT */

            if (
                event.target.id ===
                "paidAmount"
            ) {

                validateQuantity(
                    event.target
                );

                calculatePendingAmount();
            }

        }
    );


    /* =====================================================
       SAVE / PRINT BUTTON
       ===================================================== */

    const saveBtn =
        document.getElementById(
            "saveBillBtn"
        );


    if (saveBtn) {

        saveBtn.addEventListener(
            "click",
            function () {

                saveBill();

            }
        );
    }

}

async function prefillCustomerFromQuery() {
    const customerId = new URLSearchParams(window.location.search).get("customerId");
    if (!customerId || !/^\d+$/.test(customerId)) return;

    try {
        const response = await fetch(`${API_URL}/customers/${encodeURIComponent(customerId)}`);
        if (!response.ok) throw new Error("Could not load customer details.");
        const customer = await response.json();
        const nameInput = document.getElementById("customerName");
        const phoneInput = document.getElementById("customerPhone");
        const addressInput = document.getElementById("customerAddress");
        if (nameInput) {
            nameInput.value = customer.name || "";
            nameInput.dataset.customerId = String(customer.id);
            if (!nameInput.dataset.customerIdChangeBound) {
                nameInput.addEventListener("input", () => { delete nameInput.dataset.customerId; });
                nameInput.dataset.customerIdChangeBound = "true";
            }
        }
        if (phoneInput) phoneInput.value = customer.phone || "";
        if (addressInput) addressInput.value = customer.address || "";
    } catch (error) {
        console.error("Unable to prefill customer for new bill:", error);
        alert("Customer details could not be loaded. Please enter the customer details before saving the bill.");
    }
}


/* =========================================================
   MAKE FUNCTIONS AVAILABLE TO HTML
   ========================================================= */

window.loadServices =
    loadServices;

window.validateQuantity =
    validateQuantity;

window.serviceChanged =
    serviceChanged;

window.calculateAmount =
    calculateAmount;

window.calculateBillTotal =
    calculateBillTotal;

window.addBillItem =
    addBillItem;

window.removeBillItem =
    removeBillItem;

window.paymentMethodChanged =
    paymentMethodChanged;

window.calculatePendingAmount =
    calculatePendingAmount;

window.saveCustomerFromBill =
    saveCustomerFromBill;

window.saveBill =
    saveBill;

window.getSelectedItem =
    getSelectedItem;


/* =========================================================
   START
   ========================================================= */

if (
    document.readyState ===
    "loading"
) {

    document.addEventListener(
        "DOMContentLoaded",
        initializeBillingPage
    );

} else {

    initializeBillingPage();
}


window.initializeBillingPage =
    initializeBillingPage;


/* =========================================================
   MILLING YIELD / RECOVERY CALCULATOR
   ========================================================= */

function openYieldCalculatorModal() {
    const modalEl = document.getElementById("millingYieldModal");
    if (!modalEl) return;
    let modal = bootstrap.Modal.getInstance(modalEl);
    if (!modal) modal = new bootstrap.Modal(modalEl);
    calculateMillingYield();
    modal.show();
}
window.openYieldCalculatorModal = openYieldCalculatorModal;

function updateBagsToTotalKg() {
    const bags = parseFloat(document.getElementById("yieldBagCount")?.value || 0);
    const weightPerBag = parseFloat(document.getElementById("yieldBagWeight")?.value || 0);
    const totalKgInput = document.getElementById("yieldTotalPaddyKg");
    if (totalKgInput) {
        totalKgInput.value = (bags * weightPerBag).toFixed(1);
    }
    calculateMillingYield();
}
window.updateBagsToTotalKg = updateBagsToTotalKg;

function calculateMillingYield() {
    const paddyType = document.getElementById("yieldPaddyType")?.value || "boiled";
    const totalPaddy = parseFloat(document.getElementById("yieldTotalPaddyKg")?.value || 0);

    // Standard recovery percentages
    let ricePct = 66.0;
    let brokenPct = 4.0;
    let branPct = 8.5;
    let huskPct = 21.5;

    if (paddyType === "raw") {
        ricePct = 64.0;
        brokenPct = 5.5;
        branPct = 8.0;
        huskPct = 22.5;
    } else if (paddyType === "steam") {
        ricePct = 67.0;
        brokenPct = 3.5;
        branPct = 8.5;
        huskPct = 21.0;
    } else if (paddyType === "bpt") {
        ricePct = 65.5;
        brokenPct = 4.5;
        branPct = 8.0;
        huskPct = 22.0;
    }

    const riceKg = (totalPaddy * (ricePct / 100)).toFixed(1);
    const brokenKg = (totalPaddy * (brokenPct / 100)).toFixed(1);
    const branKg = (totalPaddy * (branPct / 100)).toFixed(1);
    const huskKg = (totalPaddy * (huskPct / 100)).toFixed(1);

    if (document.getElementById("resRiceKg")) document.getElementById("resRiceKg").innerHTML = `${riceKg} <small class="fs-6">Kg</small>`;
    if (document.getElementById("resRicePct")) document.getElementById("resRicePct").textContent = `${ricePct}%`;

    if (document.getElementById("resBrokenKg")) document.getElementById("resBrokenKg").innerHTML = `${brokenKg} <small class="fs-6">Kg</small>`;
    if (document.getElementById("resBrokenPct")) document.getElementById("resBrokenPct").textContent = `${brokenPct}%`;

    if (document.getElementById("resBranKg")) document.getElementById("resBranKg").innerHTML = `${branKg} <small class="fs-6">Kg</small>`;
    if (document.getElementById("resBranPct")) document.getElementById("resBranPct").textContent = `${branPct}%`;

    if (document.getElementById("resHuskKg")) document.getElementById("resHuskKg").innerHTML = `${huskKg} <small class="fs-6">Kg</small>`;
    if (document.getElementById("resHuskPct")) document.getElementById("resHuskPct").textContent = `${huskPct}%`;
}
window.calculateMillingYield = calculateMillingYield;

function applyYieldToCurrentBill() {
    const totalPaddy = parseFloat(document.getElementById("yieldTotalPaddyKg")?.value || 0);
    const riceKg = parseFloat(document.getElementById("resRiceKg")?.innerText || 0);

    const firstItem = document.querySelector(".bill-item");
    if (firstItem) {
        const grossInput = firstItem.querySelector(".grossQty");
        const deductionInput = firstItem.querySelector(".deduction");
        if (grossInput) {
            grossInput.value = totalPaddy > 0 ? totalPaddy : "";
            if (deductionInput) {
                const diff = Math.max(0, totalPaddy - riceKg);
                deductionInput.value = diff > 0 ? diff.toFixed(1) : "0";
            }
            calculateAmount(grossInput);
        }
    }

    const modalEl = document.getElementById("millingYieldModal");
    if (modalEl) {
        const modal = bootstrap.Modal.getInstance(modalEl);
        if (modal) modal.hide();
    }
}
window.applyYieldToCurrentBill = applyYieldToCurrentBill;
