/* =========================================================
   SARAVANAN RICE MILL
   BILL HISTORY & INCOME
   ========================================================= */

const BILL_KEY = "riceMillBills";
const BILLS_API_URL = "http://127.0.0.1:8000/bills";

async function syncBillsFromBackend() {
    try {
        const response = await fetch(BILLS_API_URL);
        if (response.ok) {
            const data = await response.json();
            const mapped = data.map(b => ({
                id: b.id,
                billNumber: b.bill_number,
                date: b.created_at,
                customer_name: b.customer_name || "",
                customerName: b.customer_name || "",
                customer: {
                    name: b.customer_name || "",
                    phone: b.customer_phone || "",
                    address: b.customer_address || ""
                },
                total: b.total_amount,
                paidAmount: b.paid_amount,
                pendingAmount: b.pending_amount,
                paymentMethod: b.payment_method || "Cash",
                paymentStatus: b.payment_status || "Paid",
                transactionId: b.transaction_id,
                items: (b.items || []).map(it => ({
                    id: it.id,
                    serviceId: it.service_id,
                    serviceName: it.service_name,
                    name: it.service_name,
                    serviceTamil: it.tamil_name || it.service_name,
                    tamil_name: it.tamil_name || it.service_name,
                    grossQty: it.gross_qty,
                    deduction: it.deduction,
                    netQty: it.net_qty,
                    rate: it.rate,
                    amount: it.amount,
                    unit: "Kg"
                }))
            }));
            saveBills(mapped);
            currentHistoryBills = mapped;
            updateIncomeSummary();
            displayBillHistory();
        }
    } catch (e) {
        console.warn("Backend bills sync failed, using localStorage:", e);
    }
}

let selectedPaymentBillIndex = null;
let incomeChart = null;

let currentHistoryBills = [];
let currentHistoryPage = 1;

const HISTORY_PAGE_SIZE = 10;


/* =========================================================
   GET BILLS
========================================================= */

function getBills() {

    try {

        const data = localStorage.getItem(BILL_KEY);

        if (!data) {
            return [];
        }

        const bills = JSON.parse(data);

        return Array.isArray(bills) ? bills : [];

    } catch (error) {

        console.error("Error reading bills:", error);

        return [];
    }
}


/* =========================================================
   SAVE BILLS
========================================================= */

function saveBills(bills) {

    localStorage.setItem(
        BILL_KEY,
        JSON.stringify(bills)
    );
}


/* =========================================================
   GET BILL DATE
========================================================= */

function getBillDateValue(bill) {

    return (
        bill.date ||
        bill.billDate ||
        bill.createdAt ||
        bill.createdDate ||
        ""
    );
}


function getBillDateObject(bill) {

    const value = getBillDateValue(bill);

    if (!value) {
        return null;
    }

    const date = new Date(value);

    if (isNaN(date.getTime())) {
        return null;
    }

    return date;
}


/* =========================================================
   FORMAT DATE
========================================================= */

function formatDate(value) {

    if (!value) {
        return "-";
    }

    const date = new Date(value);

    if (isNaN(date.getTime())) {
        return value;
    }

    return date.toLocaleDateString("en-IN");
}


/* =========================================================
   FORMAT DATE + TIME
========================================================= */

function formatDateTime(value) {

    if (!value) {
        return "-";
    }

    const date = new Date(value);

    if (isNaN(date.getTime())) {
        return value;
    }

    return date.toLocaleString("en-IN");
}


/* =========================================================
   BILL NUMBER
========================================================= */

function getBillNumber(bill) {

    return String(
        bill.billNumber ||
        bill.number ||
        bill.id ||
        "-"
    );
}


/* =========================================================
   CUSTOMER NAME
========================================================= */

function getCustomerName(bill) {
    if (!bill) return "Walk-in Customer";

    // If customer is an object { name, phone, address }
    if (bill.customer && typeof bill.customer === "object") {
        if (bill.customer.name && String(bill.customer.name).trim()) {
            return String(bill.customer.name).trim();
        }
    }

    // Direct properties
    if (bill.customer_name && String(bill.customer_name).trim()) {
        return String(bill.customer_name).trim();
    }

    if (bill.customerName && String(bill.customerName).trim()) {
        return String(bill.customerName).trim();
    }

    if (typeof bill.customer === "string" && bill.customer.trim()) {
        return bill.customer.trim();
    }

    if (bill.name && String(bill.name).trim()) {
        return String(bill.name).trim();
    }

    return "Walk-in Customer";
}


/* =========================================================
   GET ITEMS
========================================================= */

function getBillItems(bill) {
    if (!bill) return [];

    if (Array.isArray(bill.items) && bill.items.length > 0) {
        return bill.items;
    }

    if (Array.isArray(bill.services) && bill.services.length > 0) {
        return bill.services;
    }

    if (bill.item) {
        return [bill.item];
    }

    if (bill.service) {
        return [bill.service];
    }

    return [];
}


/* =========================================================
   GET ITEM NAME
========================================================= */

function getItemName(item) {
    if (!item) return "-";

    if (typeof item === "string") {
        return item;
    }

    // Prefer service_name / serviceName / name / tamil_name
    return (
        item.service_name ||
        item.serviceName ||
        item.itemName ||
        item.name ||
        item.tamil_name ||
        item.serviceTamil ||
        item.service ||
        item.item ||
        "-"
    );
}


/* =========================================================
   GET BILL TOTAL
========================================================= */

function getBillTotal(bill) {

    if (
        bill.totalAmount !== undefined &&
        bill.totalAmount !== null
    ) {

        return Number(bill.totalAmount) || 0;
    }


    if (
        bill.total !== undefined &&
        bill.total !== null
    ) {

        return Number(bill.total) || 0;
    }


    if (
        bill.amount !== undefined &&
        bill.amount !== null
    ) {

        return Number(bill.amount) || 0;
    }


    const items = getBillItems(bill);


    let total = 0;


    items.forEach(function (item) {

        total += Number(
            item.amount ||
            item.total ||
            0
        );

    });


    return total;
}


/* =========================================================
   GET PAID AMOUNT
========================================================= */

function getBillPaid(bill) {

    return Number(
        bill.paidAmount ||
        bill.paid ||
        0
    ) || 0;
}


/* =========================================================
   GET PENDING AMOUNT
========================================================= */

function getBillPending(bill) {

    const total =
        getBillTotal(bill);

    const paid =
        getBillPaid(bill);

    /*
       IMPORTANT:

       Always calculate pending again.

       Do NOT use old saved pendingAmount.
    */

    return Math.max(
        0,
        total - paid
    );
}


/* =========================================================
   ESCAPE HTML
========================================================= */

function escapeHTML(value) {

    if (
        value === null ||
        value === undefined
    ) {
        return "";
    }

    return String(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}


/* =========================================================
   ITEM NAMES ONLY
========================================================= */

function getItemNames(bill) {

    const items =
        getBillItems(bill);


    if (!items.length) {

        return "No item";
    }


    return items
        .map(function (item) {

            return getItemName(item);

        })
        .join(", ");
}


/* =========================================================
   FULL ITEMS FOR A4 REPORT
========================================================= */

function getDetailedItems(bill) {

    const items =
        getBillItems(bill);


    if (!items.length) {

        return "No item";
    }


    return items
        .map(function (item) {

            const name =
                getItemName(item);


            const grossQty =
                Number(
                    item.grossQty ||
                    item.grossQuantity ||
                    item.qty ||
                    item.quantity ||
                    0
                );


            const deduction =
                Number(
                    item.deduction ||
                    item.deduct ||
                    0
                );


            const netQty =
                Number(
                    item.netQty ||
                    item.netQuantity ||
                    (grossQty - deduction)
                );


            const rate =
                Number(
                    item.rate || 0
                );


            const amount =
                Number(
                    item.amount ||
                    item.total ||
                    (netQty * rate)
                );


            const unit =
                item.unit || "Kg";


            return `
                <div style="margin-bottom:6px;">
                    <strong>
                        ${escapeHTML(name)}
                    </strong>
                    -
                    Gross: ${grossQty} ${escapeHTML(unit)},
                    Deduction: ${deduction} ${escapeHTML(unit)},
                    Net: ${netQty} ${escapeHTML(unit)},
                    Rate: ₹${rate.toFixed(2)},
                    Amount: ₹${amount.toFixed(2)}
                </div>
            `;

        })
        .join("");
}


/* =========================================================
   TODAY RANGE
========================================================= */

function getTodayRange() {

    const today = new Date();


    const start = new Date(today);

    start.setHours(
        0,
        0,
        0,
        0
    );


    const end = new Date(today);

    end.setHours(
        23,
        59,
        59,
        999
    );


    return {
        start: start,
        end: end
    };
}


/* =========================================================
   WEEK RANGE
========================================================= */

function getWeekRange(date) {

    const selected =
        new Date(date);


    const day =
        selected.getDay();


    const difference =
        day === 0
            ? -6
            : 1 - day;


    const start =
        new Date(selected);


    start.setDate(
        selected.getDate() + difference
    );


    start.setHours(
        0,
        0,
        0,
        0
    );


    const end =
        new Date(start);


    end.setDate(
        start.getDate() + 6
    );


    end.setHours(
        23,
        59,
        59,
        999
    );


    return {
        start: start,
        end: end
    };
}


/* =========================================================
   MONTH RANGE
========================================================= */

function getMonthRange(date) {

    const start =
        new Date(
            date.getFullYear(),
            date.getMonth(),
            1
        );


    start.setHours(
        0,
        0,
        0,
        0
    );


    const end =
        new Date(
            date.getFullYear(),
            date.getMonth() + 1,
            0
        );


    end.setHours(
        23,
        59,
        59,
        999
    );


    return {
        start: start,
        end: end
    };
}


/* =========================================================
   YEAR RANGE
========================================================= */

function getYearRange(date) {

    const start =
        new Date(
            date.getFullYear(),
            0,
            1
        );


    start.setHours(
        0,
        0,
        0,
        0
    );


    const end =
        new Date(
            date.getFullYear(),
            11,
            31
        );


    end.setHours(
        23,
        59,
        59,
        999
    );


    return {
        start: start,
        end: end
    };
}


/* =========================================================
   BILLS BETWEEN DATES
========================================================= */

function getBillsBetween(
    start,
    end
) {

    return getBills().filter(
        function (bill) {

            const date =
                getBillDateObject(bill);


            if (!date) {
                return false;
            }


            return (
                date >= start &&
                date <= end
            );

        }
    );
}


/* =========================================================
   TOTAL INCOME
========================================================= */

function calculateIncome(bills) {

    let total = 0;


    bills.forEach(function (bill) {

        total +=
            getBillTotal(bill);

    });


    return total;
}


/* =========================================================
   UPDATE TOP SUMMARY
========================================================= */

function updateIncomeSummary() {

    const now = new Date();


    /* TODAY */

    const todayRange =
        getTodayRange();


    const todayBills =
        getBillsBetween(
            todayRange.start,
            todayRange.end
        );


    const todayIncome =
        calculateIncome(
            todayBills
        );


    const dailyIncome =
        document.getElementById(
            "dailyIncome"
        );


    const dailyBills =
        document.getElementById(
            "dailyBills"
        );


    if (dailyIncome) {

        dailyIncome.textContent =
            `₹${todayIncome.toFixed(2)}`;
    }


    if (dailyBills) {

        dailyBills.textContent =
            `${todayBills.length} bills`;
    }


    /* WEEK */

    const weekRange =
        getWeekRange(now);


    const weekBills =
        getBillsBetween(
            weekRange.start,
            weekRange.end
        );


    const weekIncome =
        calculateIncome(
            weekBills
        );


    const weeklyIncome =
        document.getElementById(
            "weeklyIncome"
        );


    const weeklyBills =
        document.getElementById(
            "weeklyBills"
        );


    if (weeklyIncome) {

        weeklyIncome.textContent =
            `₹${weekIncome.toFixed(2)}`;
    }


    if (weeklyBills) {

        weeklyBills.textContent =
            `${weekBills.length} bills`;
    }


    /* MONTH */

    const monthRange =
        getMonthRange(now);


    const monthBills =
        getBillsBetween(
            monthRange.start,
            monthRange.end
        );


    const monthIncome =
        calculateIncome(
            monthBills
        );


    const monthlyIncome =
        document.getElementById(
            "monthlyIncome"
        );


    const monthlyBills =
        document.getElementById(
            "monthlyBills"
        );


    if (monthlyIncome) {

        monthlyIncome.textContent =
            `₹${monthIncome.toFixed(2)}`;
    }


    if (monthlyBills) {

        monthlyBills.textContent =
            `${monthBills.length} bills`;
    }


    /* YEAR */

    const yearRange =
        getYearRange(now);


    const yearBills =
        getBillsBetween(
            yearRange.start,
            yearRange.end
        );


    const yearIncome =
        calculateIncome(
            yearBills
        );


    const yearlyIncome =
        document.getElementById(
            "yearlyIncome"
        );


    const yearlyBills =
        document.getElementById(
            "yearlyBills"
        );


    if (yearlyIncome) {

        yearlyIncome.textContent =
            `₹${yearIncome.toFixed(2)}`;
    }


    if (yearlyBills) {

        yearlyBills.textContent =
            `${yearBills.length} bills`;
    }
}


/* =========================================================
   DISPLAY BILL HISTORY
========================================================= */

function displayBillHistory(
    bills = null
) {

    const table =
        document.getElementById(
            "billHistoryTable"
        );


    const noBillsMessage =
        document.getElementById(
            "noBillsMessage"
        );


    if (!table) {
        return;
    }


    if (bills === null) {

        currentHistoryBills =
            getBills();

    } else {

        currentHistoryBills =
            bills.slice();
    }


    /* LATEST FIRST */

    currentHistoryBills.sort(
        function (a, b) {

            const dateA =
                getBillDateObject(a);


            const dateB =
                getBillDateObject(b);


            if (
                dateA &&
                dateB &&
                dateB.getTime() !== dateA.getTime()
            ) {

                return (
                    dateB.getTime() -
                    dateA.getTime()
                );
            }

            const numA = parseInt(String(getBillNumber(a) || '').replace(/\D/g, '') || '0', 10);
            const numB = parseInt(String(getBillNumber(b) || '').replace(/\D/g, '') || '0', 10);
            return numB - numA;
        }
    );


    const totalPages =
        Math.max(
            1,
            Math.ceil(
                currentHistoryBills.length /
                HISTORY_PAGE_SIZE
            )
        );


    if (
        currentHistoryPage >
        totalPages
    ) {

        currentHistoryPage =
            totalPages;
    }


    table.innerHTML = "";


    if (
        currentHistoryBills.length === 0
    ) {

        if (noBillsMessage) {

            noBillsMessage.style.display =
                "block";
        }


        renderPagination(0);

        return;
    }


    if (noBillsMessage) {

        noBillsMessage.style.display =
            "none";
    }


    const start =
        (
            currentHistoryPage - 1
        ) *
        HISTORY_PAGE_SIZE;


    const end =
        start +
        HISTORY_PAGE_SIZE;


    const pageBills =
        currentHistoryBills.slice(
            start,
            end
        );


    pageBills.forEach(
        function (bill) {

            const total =
                getBillTotal(bill);


            const paid =
                getBillPaid(bill);


            const pending =
                getBillPending(bill);


            const billNumber =
                getBillNumber(bill);


            const row =
                document.createElement(
                    "tr"
                );


            row.innerHTML = `

                <td>
                    <strong>
                        ${escapeHTML(
                            billNumber
                        )}
                    </strong>
                </td>

                <td>
                    ${escapeHTML(
                        formatDateTime(
                            getBillDateValue(
                                bill
                            )
                        )
                    )}
                </td>

                <td>
                    ${escapeHTML(
                        getCustomerName(
                            bill
                        )
                    )}
                </td>

                <td>
                    ${escapeHTML(
                        getItemNames(
                            bill
                        )
                    )}
                </td>

                <td>
                    ₹${total.toFixed(2)}
                </td>

                <td>
                    ₹${paid.toFixed(2)}
                </td>

                <td>
                    <strong>
                        ₹${pending.toFixed(2)}
                    </strong>
                </td>

                <td>

                    <button
                        type="button"
                        class="btn btn-sm btn-success me-1"
                        onclick="openPayment('${escapeHTML(
                            billNumber
                        )}')"
                    >
                        Pay
                    </button>

                    <button
                        type="button"
                        class="btn btn-sm btn-danger"
                        onclick="deleteBill('${escapeHTML(
                            billNumber
                        )}')"
                    >
                        Delete
                    </button>

                </td>

            `;


            table.appendChild(row);

        }
    );


    renderPagination(
        totalPages
    );
}


/* =========================================================
   PAGINATION
========================================================= */

function renderPagination(
    totalPages
) {

    let pagination =
        document.getElementById(
            "billHistoryPagination"
        );


    if (!pagination) {

        const table =
            document.getElementById(
                "billHistoryTable"
            );


        if (!table) {
            return;
        }


        pagination =
            document.createElement(
                "div"
            );


        pagination.id =
            "billHistoryPagination";


        pagination.className =
            "d-flex justify-content-center align-items-center gap-3 mt-3";


        table.closest(".card-body")
            ?.appendChild(
                pagination
            );
    }


    if (
        !currentHistoryBills.length
    ) {

        pagination.innerHTML = "";

        return;
    }


    pagination.innerHTML = `

        <button
            type="button"
            class="btn btn-outline-secondary btn-sm"
            onclick="changeHistoryPage(-1)"
            ${currentHistoryPage <= 1
                ? "disabled"
                : ""}
        >
            Previous
        </button>

        <span class="fw-semibold">
            Page ${currentHistoryPage}
            of ${totalPages}
        </span>

        <button
            type="button"
            class="btn btn-outline-secondary btn-sm"
            onclick="changeHistoryPage(1)"
            ${currentHistoryPage >= totalPages
                ? "disabled"
                : ""}
        >
            Next
        </button>

    `;
}


/* =========================================================
   CHANGE PAGE
========================================================= */

function changeHistoryPage(
    direction
) {

    const totalPages =
        Math.max(
            1,
            Math.ceil(
                currentHistoryBills.length /
                HISTORY_PAGE_SIZE
            )
        );


    currentHistoryPage +=
        direction;


    if (
        currentHistoryPage < 1
    ) {

        currentHistoryPage = 1;
    }


    if (
        currentHistoryPage >
        totalPages
    ) {

        currentHistoryPage =
            totalPages;
    }


    displayBillHistory(
        currentHistoryBills
    );
}


/* =========================================================
   SEARCH
========================================================= */

function searchBills() {

    const searchInput =
        document.getElementById(
            "searchBill"
        );


    const dateInput =
        document.getElementById(
            "historyDate"
        );


    const search =
        searchInput
            ? searchInput.value
                .trim()
                .toLowerCase()
            : "";


    const filterDate =
        dateInput
            ? dateInput.value
            : "";


    let bills =
        getBills();


    /* SEARCH */

    if (search) {

        bills =
            bills.filter(
                function (bill) {

                    const billNumber =
                        getBillNumber(
                            bill
                        ).toLowerCase();


                    const customer =
                        getCustomerName(
                            bill
                        ).toLowerCase();


                    const items =
                        getItemNames(
                            bill
                        ).toLowerCase();


                    return (
                        billNumber.includes(
                            search
                        ) ||

                        customer.includes(
                            search
                        ) ||

                        items.includes(
                            search
                        )
                    );
                }
            );
    }


    /* DATE */

    if (filterDate) {

        const selected =
            new Date(
                filterDate
            );


        selected.setHours(
            0,
            0,
            0,
            0
        );


        bills =
            bills.filter(
                function (bill) {

                    const date =
                        getBillDateObject(
                            bill
                        );


                    if (!date) {
                        return false;
                    }


                    return (
                        date.getFullYear() ===
                            selected.getFullYear() &&

                        date.getMonth() ===
                            selected.getMonth() &&

                        date.getDate() ===
                            selected.getDate()
                    );
                }
            );
    }


    currentHistoryPage = 1;


    displayBillHistory(
        bills
    );
}


/* =========================================================
   CLEAR SEARCH
========================================================= */

function clearHistoryFilter() {

    const searchInput =
        document.getElementById(
            "searchBill"
        );


    const dateInput =
        document.getElementById(
            "historyDate"
        );


    if (searchInput) {

        searchInput.value = "";
    }


    if (dateInput) {

        dateInput.value = "";
    }


    currentHistoryPage = 1;


    displayBillHistory();
}


/* =========================================================
   PAY FULL PENDING AMOUNT
========================================================= */

function openPayment(billNumber) {

    const bills = getBills();

    const index = bills.findIndex(function (bill) {
        return getBillNumber(bill) === String(billNumber);
    });

    if (index === -1) {
        alert("Bill not found.");
        return;
    }

    const bill = bills[index];

    const total = getBillTotal(bill);
    const oldPaid = getBillPaid(bill);
    const pending = getBillPending(bill);

    if (pending <= 0) {
        alert("This bill is already fully paid.");
        return;
    }

    /* AUTOMATICALLY PAY FULL PENDING */

    const newPaid = total;
    const newPending = 0;

    bill.paidAmount = newPaid;
    bill.pendingAmount = newPending;
    bill.paymentUpdatedAt = new Date().toISOString();

    bills[index] = bill;

    saveBills(bills);

    /* REFRESH PAGE DATA */

    updateIncomeSummary();
    displayBillHistory();
    updateReport();

    /* SUCCESS MESSAGE */

    alert(
        "Payment completed successfully!\n\n" +
        "Bill No: " + getBillNumber(bill) + "\n" +
        "Total: ₹" + total.toFixed(2) + "\n" +
        "Previous Paid: ₹" + oldPaid.toFixed(2) + "\n" +
        "Payment Added: ₹" + pending.toFixed(2) + "\n" +
        "Total Paid: ₹" + newPaid.toFixed(2) + "\n" +
        "Pending: ₹0.00"
    );
}

/* =========================================================
   SAVE PAYMENT
========================================================= */

function savePayment() {

    if (selectedPaymentBillIndex === null) {

        alert("No bill selected.");
        return;
    }

    const bills = getBills();

    const bill =
        bills[selectedPaymentBillIndex];

    if (!bill) {

        alert("Bill not found.");
        return;
    }

    const paymentInput =
        document.getElementById("paymentAmount");

    if (!paymentInput) {

        alert("Payment input not found.");
        return;
    }

    const paymentText =
        paymentInput.value.trim();

    if (paymentText === "") {

        alert("Please enter payment amount.");
        return;
    }

    const payment =
        Number(paymentText);

    if (
        isNaN(payment) ||
        payment <= 0
    ) {

        alert("Please enter a valid payment amount.");
        return;
    }

    const total =
        getBillTotal(bill);

    const oldPaid =
        getBillPaid(bill);

    const oldPending =
        Math.max(
            0,
            total - oldPaid
        );

    /* PAYMENT CANNOT BE MORE THAN PENDING */

    if (payment > oldPending) {

        alert(
            `Payment cannot be greater than pending amount.\n\n` +
            `Pending Amount: ₹${oldPending.toFixed(2)}`
        );

        return;
    }

    /* ADD NEW PAYMENT TO OLD PAID */

    const newPaid =
        oldPaid + payment;

    /* CALCULATE NEW PENDING */

    const newPending =
        Math.max(
            0,
            total - newPaid
        );

    /* SAVE */

    bill.paidAmount =
        newPaid;

    bill.pendingAmount =
        newPending;

    bill.paymentUpdatedAt =
        new Date().toISOString();

    bills[selectedPaymentBillIndex] =
        bill;

    saveBills(bills);

    if (bill.id) {
        fetch(`${BILLS_API_URL}/${bill.id}/payments`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ amount: payment, payment_method: "Cash", notes: "Payment from history" })
        }).catch(err => console.warn("Backend payment update error:", err));
    }

    /* CLOSE MODAL */

    const modalElement =
        document.getElementById("paymentModal");

    if (
        modalElement &&
        typeof bootstrap !== "undefined"
    ) {

        const modal =
            bootstrap.Modal.getInstance(
                modalElement
            );

        if (modal) {

            modal.hide();
        }
    }

    /* RESET */

    selectedPaymentBillIndex = null;

    paymentInput.value = "";

    /* REFRESH */

    updateIncomeSummary();

    displayBillHistory();

    updateReport();

    /* MESSAGE */

    if (newPending === 0) {

        alert(
            "Payment completed successfully!\n\n" +
            "Total: ₹" +
            total.toFixed(2) +
            "\n" +
            "Paid: ₹" +
            newPaid.toFixed(2) +
            "\n" +
            "Pending: ₹0.00"
        );

    } else {

        alert(
            "Payment saved successfully!\n\n" +
            "Payment Added: ₹" +
            payment.toFixed(2) +
            "\n" +
            "Total Paid: ₹" +
            newPaid.toFixed(2) +
            "\n" +
            "Remaining Pending: ₹" +
            newPending.toFixed(2)
        );
    }
}
/* =========================================================
   DELETE BILL
========================================================= */

function deleteBill(
    billNumber
) {

    const bills =
        getBills();


    const index =
        bills.findIndex(
            function (bill) {

                return (
                    getBillNumber(bill) ===
                    String(billNumber)
                );

            }
        );


    if (index === -1) {

        alert(
            "Bill not found."
        );

        return;
    }


    const bill =
        bills[index];


    const confirmed =
        confirm(
            `Are you sure you want to delete ${getBillNumber(bill)}?`
        );


    if (!confirmed) {
        return;
    }


    bills.splice(
        index,
        1
    );


    saveBills(bills);

    if (bill.id) {
        fetch(`${BILLS_API_URL}/${bill.id}`, { method: "DELETE" })
            .catch(err => console.warn("Backend bill delete error:", err));
    }


    currentHistoryPage = 1;


    updateIncomeSummary();

    displayBillHistory();

    updateReport();


    alert(
        "Bill deleted successfully."
    );
}


/* =========================================================
   GET REPORT DATA
========================================================= */

function getReportData(
    type,
    selectedDate
) {

    const date =
        new Date(selectedDate);


    if (isNaN(date.getTime())) {

        return [];
    }


    if (type === "daily") {

        const start =
            new Date(date);


        start.setHours(
            0,
            0,
            0,
            0
        );


        const end =
            new Date(date);


        end.setHours(
            23,
            59,
            59,
            999
        );


        return getBillsBetween(
            start,
            end
        );
    }


    if (type === "weekly") {

        const range =
            getWeekRange(date);


        return getBillsBetween(
            range.start,
            range.end
        );
    }


    if (type === "monthly") {

        const range =
            getMonthRange(date);


        return getBillsBetween(
            range.start,
            range.end
        );
    }


    if (type === "yearly") {

        const range =
            getYearRange(date);


        return getBillsBetween(
            range.start,
            range.end
        );
    }


    return [];
}


/* =========================================================
   REPORT TITLE
========================================================= */

function getReportTitle(
    type,
    selectedDate
) {

    const date =
        new Date(selectedDate);


    if (type === "daily") {

        return (
            "Daily Income Report - " +
            date.toLocaleDateString(
                "en-IN"
            )
        );
    }


    if (type === "weekly") {

        const range =
            getWeekRange(date);


        return (
            "Weekly Income Report - " +
            range.start.toLocaleDateString(
                "en-IN"
            ) +
            " to " +
            range.end.toLocaleDateString(
                "en-IN"
            )
        );
    }


    if (type === "monthly") {

        return (
            "Monthly Income Report - " +
            date.toLocaleDateString(
                "en-IN",
                {
                    month: "long",
                    year: "numeric"
                }
            )
        );
    }


    if (type === "yearly") {

        return (
            "Yearly Income Report - " +
            date.getFullYear()
        );
    }


    return "Income Report";
}


/* =========================================================
   UPDATE REPORT
========================================================= */

function updateReport() {

    const reportType =
        document.getElementById(
            "reportType"
        );


    const reportDate =
        document.getElementById(
            "reportDate"
        );


    if (!reportType) {
        return;
    }


    let selectedDate =
        reportDate
            ? reportDate.value
            : "";


    if (!selectedDate) {

        selectedDate =
            new Date()
                .toISOString()
                .split("T")[0];
    }


    const type =
        reportType.value;


    const bills =
        getReportData(
            type,
            selectedDate
        );


    const title =
        document.getElementById(
            "reportTitle"
        );


    const billCount =
        document.getElementById(
            "reportBillCount"
        );


    const income =
        document.getElementById(
            "reportIncome"
        );


    const reportResult =
        document.getElementById(
            "reportResult"
        );


    const noReportMessage =
        document.getElementById(
            "noReportMessage"
        );


    if (title) {

        title.innerHTML = `
            <h5 class="fw-bold">
                ${escapeHTML(
                    getReportTitle(
                        type,
                        selectedDate
                    )
                )}
            </h5>
        `;
    }


    if (billCount) {

        billCount.textContent =
            bills.length;
    }


    const totalIncome =
        calculateIncome(bills);


    if (income) {

        income.textContent =
            `₹${totalIncome.toFixed(2)}`;
    }


    displayReportTable(
        bills
    );


    if (reportResult) {

        /*
           Keep report hidden until
           user changes report / prints.
        */
    }


    if (noReportMessage) {

        noReportMessage.style.display =
            bills.length === 0
                ? "block"
                : "none";
    }


    createIncomeChart(
        bills,
        type,
        selectedDate
    );
}


/* =========================================================
   DISPLAY REPORT TABLE
========================================================= */

function displayReportTable(
    bills
) {

    const table =
        document.getElementById(
            "generatedReportTable"
        );


    const noMessage =
        document.getElementById(
            "noReportMessage"
        );


    if (!table) {
        return;
    }


    table.innerHTML = "";


    if (!bills.length) {

        if (noMessage) {

            noMessage.style.display =
                "block";
        }

        return;
    }


    if (noMessage) {

        noMessage.style.display =
            "none";
    }


    bills.sort(
        function (a, b) {

            const dateA =
                getBillDateObject(a);


            const dateB =
                getBillDateObject(b);


            if (
                dateA &&
                dateB &&
                dateB.getTime() !== dateA.getTime()
            ) {

                return (
                    dateB.getTime() -
                    dateA.getTime()
                );
            }

            const numA = parseInt(String(getBillNumber(a) || '').replace(/\D/g, '') || '0', 10);
            const numB = parseInt(String(getBillNumber(b) || '').replace(/\D/g, '') || '0', 10);
            return numB - numA;
        }
    );


    bills.forEach(
        function (bill) {

            const total =
                getBillTotal(bill);


            const paid =
                getBillPaid(bill);


            const pending =
                getBillPending(bill);


            const row =
                document.createElement(
                    "tr"
                );


            const isCancelled = (bill.paymentStatus || bill.payment_status) === "Cancelled";
            const bNum = getBillNumber(bill) || "";
            const billNumDisplay = isCancelled
                ? `<span class="text-decoration-line-through text-muted">${escapeHTML(bNum)}</span> <span class="badge bg-danger small ms-1">CANCELLED</span>`
                : `<strong class="text-primary">${escapeHTML(bNum)}</strong>`;

            const pendingDisplay = isCancelled
                ? `<span class="text-muted">₹0.00</span>`
                : (pending > 0.01 ? `<strong class="text-danger">₹${pending.toFixed(2)}</strong>` : `<span class="text-success">₹0.00</span>`);

            row.innerHTML = `

                <td>
                    ${billNumDisplay}
                </td>

                <td>
                    ${escapeHTML(
                        formatDateTime(
                            getBillDateValue(
                                bill
                            )
                        )
                    )}
                </td>

                <td>
                    ${escapeHTML(
                        getCustomerName(
                            bill
                        )
                    )}
                </td>

                <td>
                    ${escapeHTML(
                        getItemNames(
                            bill
                        )
                    )}
                </td>

                <td>
                    ₹${total.toFixed(2)}
                </td>

                <td>
                    ₹${paid.toFixed(2)}
                </td>

                <td>
                    ${pendingDisplay}
                </td>

            `;


            table.appendChild(row);

        }
    );
}


/* =========================================================
   INCOME BAR CHART
========================================================= */

function createIncomeChart(
    bills,
    type,
    selectedDate
) {

    const canvas =
        document.getElementById(
            "incomeChart"
        );


    if (!canvas) {
        return;
    }


    if (incomeChart) {

        incomeChart.destroy();

        incomeChart = null;
    }


    let labels = [];

    let values = [];


    const date =
        new Date(selectedDate);


    /* =====================================================
       DAILY
    ===================================================== */

    if (type === "daily") {

        for (
            let hour = 0;
            hour < 24;
            hour++
        ) {

            labels.push(
                `${String(hour).padStart(2, "0")}:00`
            );


            values.push(0);
        }


        bills.forEach(
            function (bill) {

                const billDate =
                    getBillDateObject(
                        bill
                    );


                if (!billDate) {
                    return;
                }


                const hour =
                    billDate.getHours();


                values[hour] +=
                    getBillTotal(bill);

            }
        );
    }


    /* =====================================================
       WEEKLY
    ===================================================== */

    else if (type === "weekly") {

        labels = [
            "Monday",
            "Tuesday",
            "Wednesday",
            "Thursday",
            "Friday",
            "Saturday",
            "Sunday"
        ];


        values =
            new Array(7).fill(0);


        bills.forEach(
            function (bill) {

                const billDate =
                    getBillDateObject(
                        bill
                    );


                if (!billDate) {
                    return;
                }


                let day =
                    billDate.getDay();


                day =
                    day === 0
                        ? 6
                        : day - 1;


                values[day] +=
                    getBillTotal(bill);

            }
        );
    }


    /* =====================================================
       MONTHLY
    ===================================================== */

    else if (type === "monthly") {

        const year =
            date.getFullYear();


        const month =
            date.getMonth();


        const days =
            new Date(
                year,
                month + 1,
                0
            ).getDate();


        for (
            let day = 1;
            day <= days;
            day++
        ) {

            labels.push(
                String(day)
            );


            values.push(0);
        }


        bills.forEach(
            function (bill) {

                const billDate =
                    getBillDateObject(
                        bill
                    );


                if (!billDate) {
                    return;
                }


                const day =
                    billDate.getDate();


                values[day - 1] +=
                    getBillTotal(bill);

            }
        );
    }


    /* =====================================================
       YEARLY
    ===================================================== */

    else if (type === "yearly") {

        labels = [
            "Jan",
            "Feb",
            "Mar",
            "Apr",
            "May",
            "Jun",
            "Jul",
            "Aug",
            "Sep",
            "Oct",
            "Nov",
            "Dec"
        ];


        values =
            new Array(12).fill(0);


        bills.forEach(
            function (bill) {

                const billDate =
                    getBillDateObject(
                        bill
                    );


                if (!billDate) {
                    return;
                }


                const month =
                    billDate.getMonth();


                values[month] +=
                    getBillTotal(bill);

            }
        );
    }


    if (
        typeof Chart === "undefined"
    ) {

        console.error(
            "Chart.js is not loaded."
        );

        return;
    }


    /*
       BAR CHART
    */

    incomeChart =
        new Chart(
            canvas,
            {

                type: "bar",


                data: {

                    labels: labels,


                    datasets: [

                        {

                            label:
                                "Income",


                            data:
                                values,


                            borderWidth:
                                1

                        }

                    ]

                },


                options: {

                    responsive: true,

                    maintainAspectRatio: false,


                    scales: {

                        y: {

                            beginAtZero: true,


                            title: {

                                display: true,

                                text:
                                    "Income (₹)"

                            }

                        }

                    },


                    plugins: {

                        legend: {

                            display: true

                        },


                        tooltip: {

                            callbacks: {

                                label:
                                    function (
                                        context
                                    ) {

                                        return (
                                            "₹" +
                                            Number(
                                                context.raw
                                            ).toFixed(2)
                                        );
                                    }

                            }

                        }

                    }

                }

            }
        );
}


/* =========================================================
   PRINT A4 REPORT
========================================================= */

function printA4Report() {

    const accountMillName = getMillSettings().millName || "SARAVANAN RICE MILL";

    const reportType =
        document.getElementById(
            "reportType"
        );


    const reportDate =
        document.getElementById(
            "reportDate"
        );


    const type =
        reportType
            ? reportType.value
            : "monthly";


    let selectedDate =
        reportDate
            ? reportDate.value
            : "";


    if (!selectedDate) {

        selectedDate =
            new Date()
                .toISOString()
                .split("T")[0];
    }


    const bills =
        getReportData(
            type,
            selectedDate
        );


    let totalIncome = 0;

    let totalPaid = 0;

    let totalPending = 0;


    bills.forEach(
        function (bill) {

            totalIncome +=
                getBillTotal(bill);


            totalPaid +=
                getBillPaid(bill);


            totalPending +=
                getBillPending(bill);

        }
    );


    let rows = "";


    bills.forEach(
        function (bill) {

            rows += `

                <tr>

                    <td>
                        ${escapeHTML(
                            getBillNumber(
                                bill
                            )
                        )}
                    </td>

                    <td>
                        ${escapeHTML(
                            formatDateTime(
                                getBillDateValue(
                                    bill
                                )
                            )
                        )}
                    </td>

                    <td>
                        ${escapeHTML(
                            getCustomerName(
                                bill
                            )
                        )}
                    </td>

                    <td>
                        ${getDetailedItems(
                            bill
                        )}
                    </td>

                    <td>
                        ₹${getBillTotal(
                            bill
                        ).toFixed(2)}
                    </td>

                    <td>
                        ₹${getBillPaid(
                            bill
                        ).toFixed(2)}
                    </td>

                    <td>
                        ₹${getBillPending(
                            bill
                        ).toFixed(2)}
                    </td>

                </tr>

            `;
        }
    );


    const printWindow =
        window.open(
            "",
            "_blank"
        );


    if (!printWindow) {

        alert(
            "Please allow pop-ups for printing."
        );

        return;
    }


    printWindow.document.write(`

        <!DOCTYPE html>

        <html>

        <head>

            <title>${escapeHTML(accountMillName)} - Income Report</title>


            <style>

                @page {

                    size: A4;

                    margin: 12mm;

                }


                body {

                    font-family:
                        Arial,
                        sans-serif;

                    margin: 0;

                    color: #111;

                }


                h1 {

                    text-align: center;

                    margin-bottom: 5px;

                }


                h2 {

                    text-align: center;

                    margin-bottom: 20px;

                }


                .summary {

                    display: flex;

                    gap: 10px;

                    margin-bottom: 20px;

                }


                .box {

                    flex: 1;

                    border:
                        1px solid #333;

                    padding: 10px;

                    text-align: center;

                }


                table {

                    width: 100%;

                    border-collapse:
                        collapse;

                }


                th,
                td {

                    border:
                        1px solid #333;

                    padding: 6px;

                    font-size: 10px;

                    vertical-align:
                        top;

                }


                th {

                    background:
                        #eeeeee;

                }


                .footer {

                    margin-top: 25px;

                    text-align: center;

                    font-size: 12px;

                }

            </style>

        </head>


        <body>

            <h1>${escapeHTML(accountMillName)}</h1>


            <h2>
                ${escapeHTML(
                    getReportTitle(
                        type,
                        selectedDate
                    )
                )}
            </h2>


            <div class="summary">

                <div class="box">

                    <strong>
                        Total Bills
                    </strong>

                    <br>

                    ${bills.length}

                </div>


                <div class="box">

                    <strong>
                        Total Income
                    </strong>

                    <br>

                    ₹${totalIncome.toFixed(2)}

                </div>


                <div class="box">

                    <strong>
                        Paid
                    </strong>

                    <br>

                    ₹${totalPaid.toFixed(2)}

                </div>


                <div class="box">

                    <strong>
                        Pending
                    </strong>

                    <br>

                    ₹${totalPending.toFixed(2)}

                </div>

            </div>


            <table>

                <thead>

                    <tr>

                        <th>
                            Bill No
                        </th>

                        <th>
                            Date
                        </th>

                        <th>
                            Customer
                        </th>

                        <th>
                            Items
                        </th>

                        <th>
                            Total
                        </th>

                        <th>
                            Paid
                        </th>

                        <th>
                            Pending
                        </th>

                    </tr>

                </thead>


                <tbody>

                    ${rows}

                </tbody>

                <tfoot>

                    <tr style="background: #eeeeee; font-weight: bold;">

                        <td colspan="4" style="text-align: right;">
                            Total Amount:
                        </td>

                        <td>
                            ₹${totalIncome.toFixed(2)}
                        </td>

                        <td>
                            ₹${totalPaid.toFixed(2)}
                        </td>

                        <td>
                            ₹${totalPending.toFixed(2)}
                        </td>

                    </tr>

                </tfoot>

            </table>


            <div class="footer">

                © 2026 Saravanan Rice Mill

            </div>


        </body>

        </html>

    `);


    printWindow.document.close();


    printWindow.focus();


    setTimeout(
        function () {

            printWindow.print();

        },
        500
    );
}


/* =========================================================
   INITIALIZE
========================================================= */

document.addEventListener(
    "DOMContentLoaded",
    function () {


        /* DATE */

        const reportDate =
            document.getElementById(
                "reportDate"
            );


        if (
            reportDate &&
            !reportDate.value
        ) {

            const today =
                new Date()
                    .toISOString()
                    .split("T")[0];


            reportDate.value =
                today;
        }


        /* SUMMARY */
        updateIncomeSummary();

        /* SYNC FROM BACKEND */
        syncBillsFromBackend();


        /* HISTORY */

        currentHistoryPage = 1;

        displayBillHistory();


        /* REPORT */

        updateReport();


        /*
           Show report when
           Report Type or Date changes.
        */

        const reportType =
            document.getElementById(
                "reportType"
            );


        if (reportType) {

            reportType.addEventListener(
                "change",
                function () {

                    const result =
                        document.getElementById(
                            "reportResult"
                        );


                    if (result) {

                        result.style.display =
                            "block";
                    }


                    updateReport();

                }
            );
        }


        if (reportDate) {

            reportDate.addEventListener(
                "change",
                function () {

                    const result =
                        document.getElementById(
                            "reportResult"
                        );


                    if (result) {

                        result.style.display =
                            "block";
                    }


                    updateReport();

                }
            );
        }


        /* SEARCH */

        const searchBill =
            document.getElementById(
                "searchBill"
            );


        if (searchBill) {

            searchBill.addEventListener(
                "input",
                function () {

                    searchBills();

                }
            );
        }


        /* DATE FILTER */

        const historyDate =
            document.getElementById(
                "historyDate"
            );


        if (historyDate) {

            historyDate.addEventListener(
                "change",
                function () {

                    searchBills();

                }
            );
        }

    }
);
/* =========================================================
   PRINT BILL RECEIPT FROM HISTORY
========================================================= */

async function printBillReceipt(billNumber) {
    try {
        const bills = getBills();
        let bill = bills.find(b => (b.billNumber || b.bill_number) === billNumber);

        // Fetch from API if items missing or local not populated
        if (!bill || !bill.items || !bill.items.length) {
            try {
                const res = await fetch(`http://127.0.0.1:8000/bills/number/${encodeURIComponent(billNumber)}`);
                if (res.ok) {
                    const data = await res.json();
                    bill = {
                        id: data.id,
                        billNumber: data.bill_number,
                        date: data.created_at,
                        customer: {
                            name: data.customer_name || "",
                            phone: data.customer_phone || "",
                            address: data.customer_address || ""
                        },
                        items: (data.items || []).map(item => ({
                            serviceName: item.service_name,
                            serviceTamil: item.tamil_name || item.service_name,
                            grossQty: item.gross_qty,
                            deduction: item.deduction,
                            netQty: item.net_qty,
                            rate: item.rate,
                            amount: item.amount,
                            unit: "Kg"
                        })),
                        total: data.total_amount,
                        paidAmount: data.paid_amount,
                        pendingAmount: data.pending_amount,
                        paymentMethod: data.payment_method,
                        transactionId: data.transaction_id
                    };
                }
            } catch (e) {
                console.warn("Backend fetch failed for bill print:", e);
            }
        }

        if (bill) {
            localStorage.setItem("currentBill", JSON.stringify(bill));
            window.open(`bill-preview.html?billNumber=${encodeURIComponent(billNumber)}`, "_blank");
        } else {
            alert(`Bill ${billNumber} details not found.`);
        }
    } catch (err) {
        console.error("Print bill error:", err);
        alert("Error loading bill for printing: " + err.message);
    }
}
window.printBillReceipt = printBillReceipt;


/* =========================================================
   EXPORT GENERATED REPORT TO EXCEL
========================================================= */

function exportReportToExcel() {
    const reportType = document.getElementById("reportType");
    const reportDate = document.getElementById("reportDate");
    const type = reportType ? reportType.value : "monthly";
    let selectedDate = reportDate ? reportDate.value : "";
    if (!selectedDate) {
        selectedDate = new Date().toISOString().split("T")[0];
    }

    const bills = getReportData(type, selectedDate);
    if (!bills || bills.length === 0) {
        alert("No bills found for the selected period to export.");
        return;
    }

    const millName = "SARAVANAN RICE MILL";
    const now = new Date();
    const dateStr = now.toLocaleDateString("en-IN");
    const timeStr = now.toLocaleTimeString("en-IN");

    let csv = "\uFEFF"; // Byte Order Mark for Excel UTF-8 support
    csv += `"${millName} - INCOME REPORT"\n`;
    csv += `"Report Period:","${type.toUpperCase()}"\n`;
    csv += `"Selected Date:","${selectedDate}"\n`;
    csv += `"Generated On:","${dateStr} ${timeStr}"\n`;
    csv += `"Total Bills:","${bills.length}"\n\n`;

    // Table Headers
    csv += `"S.No","Bill Number","Date & Time","Customer Name","Phone","Items Count","Total Amount (Rs.)","Paid Amount (Rs.)","Pending Amount (Rs.)","Payment Status"\n`;

    let totalIncome = 0;
    let totalPaid = 0;
    let totalPending = 0;

    bills.forEach((bill, idx) => {
        const sno = idx + 1;
        const bNo = (getBillNumber(bill) || "—").replace(/"/g, '""');
        const bDate = (formatDateTime(getBillDateValue(bill)) || "—").replace(/"/g, '""');
        const custName = (getBillCustomer(bill) || "Cash Customer").replace(/"/g, '""');
        const custPhone = ((bill.customer && bill.customer.phone) || bill.customer_phone || "—").replace(/"/g, '""');
        const itemsCount = (bill.items || []).length;
        const total = getBillTotal(bill);
        const paid = getBillPaid(bill);
        const pending = getBillPending(bill);
        const status = (bill.paymentStatus || (pending > 0.01 ? "Pending" : "Paid")).replace(/"/g, '""');

        totalIncome += total;
        totalPaid += paid;
        totalPending += pending;

        csv += `"${sno}","${bNo}","${bDate}","${custName}","${custPhone}","${itemsCount}","${total.toFixed(2)}","${paid.toFixed(2)}","${pending.toFixed(2)}","${status}"\n`;
    });

    // Summary Row
    csv += `\n"TOTAL","","","","","${bills.length} Bills","${totalIncome.toFixed(2)}","${totalPaid.toFixed(2)}","${totalPending.toFixed(2)}",""\n`;

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `saravanan_rice_mill_income_report_${type}_${selectedDate}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}
window.exportReportToExcel = exportReportToExcel;


/* =========================================================
   EXPORT ALL BILLS TO EXCEL
========================================================= */

function exportAllBillsToExcel() {
    const bills = getBills();
    if (!bills || bills.length === 0) {
        alert("No bill records found in history to export.");
        return;
    }

    const millName = "SARAVANAN RICE MILL";
    const now = new Date();
    const dateStr = now.toLocaleDateString("en-IN");
    const timeStr = now.toLocaleTimeString("en-IN");

    let csv = "\uFEFF"; // Byte Order Mark for Excel UTF-8 support
    csv += `"${millName} - COMPLETE BILLS REGISTER"\n`;
    csv += `"Generated On:","${dateStr} ${timeStr}"\n`;
    csv += `"Total Records:","${bills.length}"\n\n`;

    // Table Headers
    csv += `"S.No","Bill Number","Date & Time","Customer Name","Phone","Payment Method","Items Count","Total Amount (Rs.)","Paid Amount (Rs.)","Pending Amount (Rs.)","Status"\n`;

    let totalIncome = 0;
    let totalPaid = 0;
    let totalPending = 0;

    bills.forEach((bill, idx) => {
        const sno = idx + 1;
        const bNo = (getBillNumber(bill) || "—").replace(/"/g, '""');
        const bDate = (formatDateTime(getBillDateValue(bill)) || "—").replace(/"/g, '""');
        const custName = (getBillCustomer(bill) || "Cash Customer").replace(/"/g, '""');
        const custPhone = ((bill.customer && bill.customer.phone) || bill.customer_phone || "—").replace(/"/g, '""');
        const method = (bill.paymentMethod || "Cash").replace(/"/g, '""');
        const itemsCount = (bill.items || []).length;
        const total = getBillTotal(bill);
        const paid = getBillPaid(bill);
        const pending = getBillPending(bill);
        const status = (bill.paymentStatus || (pending > 0.01 ? "Pending" : "Paid")).replace(/"/g, '""');

        totalIncome += total;
        totalPaid += paid;
        totalPending += pending;

        csv += `"${sno}","${bNo}","${bDate}","${custName}","${custPhone}","${method}","${itemsCount}","${total.toFixed(2)}","${paid.toFixed(2)}","${pending.toFixed(2)}","${status}"\n`;
    });

    // Summary Row
    csv += `\n"TOTAL","","","","","","${bills.length} Bills","${totalIncome.toFixed(2)}","${totalPaid.toFixed(2)}","${totalPending.toFixed(2)}",""\n`;

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `saravanan_rice_mill_all_bills_${now.toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}
window.exportAllBillsToExcel = exportAllBillsToExcel;


/* =========================================================
   CANCEL / VOID BILL & EDIT BILL SUPPORT
========================================================= */

let currentEditingBillTotal = 0;

async function openEditBillModal(billNumber) {
    try {
        const bills = getBills();
        let bill = bills.find(b => (b.billNumber || b.bill_number) === billNumber);

        if (!bill || !bill.items || bill.items.length === 0) {
            try {
                const res = await fetch(`http://127.0.0.1:8000/bills/number/${encodeURIComponent(billNumber)}`);
                if (res.ok) {
                    const data = await res.json();
                    bill = {
                        id: data.id,
                        billNumber: data.bill_number,
                        customerName: data.customer_name || "",
                        customer: {
                            name: data.customer_name || "",
                            phone: data.customer_phone || "",
                            address: data.customer_address || ""
                        },
                        total: data.total_amount,
                        paidAmount: data.paid_amount,
                        pendingAmount: data.pending_amount,
                        paymentMethod: data.payment_method || "Cash",
                        paymentStatus: data.payment_status || "Paid",
                        transactionId: data.transaction_id || "",
                        notes: data.notes || ""
                    };
                }
            } catch (e) {
                console.warn("Could not fetch bill from API:", e);
            }
        }

        if (!bill) {
            alert(`Bill ${billNumber} details could not be found.`);
            return;
        }

        const total = getBillTotal(bill);
        const paid = getBillPaid(bill);
        const pending = getBillPending(bill);
        currentEditingBillTotal = total;

        document.getElementById("editBillId").value = bill.id || "";
        document.getElementById("editBillNumberHidden").value = billNumber;
        document.getElementById("editBillNumberDisplay").textContent = billNumber;
        document.getElementById("editBillTotalDisplay").textContent = `₹${total.toFixed(2)}`;

        const nameInput = document.getElementById("editCustomerName");
        if (nameInput) nameInput.value = (bill.customer && bill.customer.name) || bill.customerName || bill.customer_name || "";

        const phoneInput = document.getElementById("editCustomerPhone");
        if (phoneInput) phoneInput.value = (bill.customer && bill.customer.phone) || bill.customerPhone || bill.customer_phone || "";

        const addrInput = document.getElementById("editCustomerAddress");
        if (addrInput) addrInput.value = (bill.customer && bill.customer.address) || bill.customerAddress || bill.customer_address || "";

        const paidInput = document.getElementById("editPaidAmount");
        if (paidInput) paidInput.value = paid.toFixed(2);

        const pendingInput = document.getElementById("editPendingAmount");
        if (pendingInput) pendingInput.value = `₹${pending.toFixed(2)}`;

        const methodInput = document.getElementById("editPaymentMethod");
        if (methodInput) methodInput.value = bill.paymentMethod || bill.payment_method || "Cash";

        const txnInput = document.getElementById("editTransactionId");
        if (txnInput) txnInput.value = bill.transactionId || bill.transaction_id || "";

        const notesInput = document.getElementById("editBillNotes");
        if (notesInput) notesInput.value = bill.notes || "";

        if (typeof bootstrap !== "undefined" && bootstrap.Modal) {
            const modalEl = document.getElementById("editBillModal");
            const modal = bootstrap.Modal.getInstance(modalEl) || new bootstrap.Modal(modalEl);
            modal.show();
        }
    } catch (err) {
        console.error("Open edit bill error:", err);
        alert("Error loading bill details: " + err.message);
    }
}
window.openEditBillModal = openEditBillModal;

function calculateEditBillPending() {
    const paidInput = document.getElementById("editPaidAmount");
    const pendingInput = document.getElementById("editPendingAmount");
    const paidVal = parseFloat(paidInput?.value || 0) || 0;
    const pendingVal = Math.max(0, currentEditingBillTotal - paidVal);
    if (pendingInput) {
        pendingInput.value = `₹${pendingVal.toFixed(2)}`;
    }
}
window.calculateEditBillPending = calculateEditBillPending;

async function saveEditedBill(event) {
    if (event) event.preventDefault();

    const billId = document.getElementById("editBillId").value;
    const billNumber = document.getElementById("editBillNumberHidden").value;
    const customerName = (document.getElementById("editCustomerName").value || "").trim();
    const customerPhone = (document.getElementById("editCustomerPhone").value || "").trim();
    const customerAddress = (document.getElementById("editCustomerAddress").value || "").trim();
    const paidAmount = parseFloat(document.getElementById("editPaidAmount").value || 0) || 0;
    const pendingAmount = Math.max(0, currentEditingBillTotal - paidAmount);
    const paymentMethod = document.getElementById("editPaymentMethod").value;
    const transactionId = (document.getElementById("editTransactionId").value || "").trim();
    const notes = (document.getElementById("editBillNotes").value || "").trim();

    const payload = {
        customer_name: customerName,
        customer_phone: customerPhone,
        customer_address: customerAddress,
        paid_amount: paidAmount,
        pending_amount: pendingAmount,
        payment_method: paymentMethod,
        transaction_id: transactionId,
        notes: notes
    };

    try {
        if (billId) {
            const token = sessionStorage.getItem("riceMillToken") || localStorage.getItem("riceMillToken");
            const headers = { "Content-Type": "application/json" };
            if (token) headers["Authorization"] = `Bearer ${token}`;

            const res = await fetch(`http://127.0.0.1:8000/bills/${billId}`, {
                method: "PUT",
                headers,
                body: JSON.stringify(payload)
            });
            if (!res.ok) {
                const errData = await res.json().catch(() => ({}));
                throw new Error(errData.detail || "Server failed to update bill");
            }
        }

        // Update local storage bill
        const bills = getBills();
        const bIdx = bills.findIndex(b => (b.billNumber || b.bill_number) === billNumber);
        if (bIdx !== -1) {
            bills[bIdx].customerName = customerName;
            bills[bIdx].customer_name = customerName;
            bills[bIdx].customer = {
                name: customerName,
                phone: customerPhone,
                address: customerAddress
            };
            bills[bIdx].paidAmount = paidAmount;
            bills[bIdx].paid_amount = paidAmount;
            bills[bIdx].pendingAmount = pendingAmount;
            bills[bIdx].pending_amount = pendingAmount;
            bills[bIdx].paymentMethod = paymentMethod;
            bills[bIdx].paymentStatus = pendingAmount <= 0.01 ? "Paid" : (paidAmount > 0 ? "Partial" : "Pending");
            bills[bIdx].transactionId = transactionId;
            bills[bIdx].notes = notes;
            saveBills(bills);
        }

        // Close modal
        if (typeof bootstrap !== "undefined" && bootstrap.Modal) {
            const modalEl = document.getElementById("editBillModal");
            const modal = bootstrap.Modal.getInstance(modalEl);
            if (modal) modal.hide();
        }

        alert(`Bill ${billNumber} updated successfully!`);
        await syncBillsFromBackend();
        updateIncomeSummary();
        renderReport();
    } catch (err) {
        console.error("Save edited bill error:", err);
        alert("Failed to save changes: " + err.message);
    }
}
window.saveEditedBill = saveEditedBill;

async function cancelBillPrompt(billNumber) {
    const isTamil = (localStorage.getItem("riceMillLang") === "ta");
    const confirmMsg = isTamil
        ? `பில் எண் ${billNumber}-ஐ நீங்கள் ரத்து செய்ய விரும்புகிறீர்களா (Cancel / Void)?\n\n• இந்த பில்லின் கடன் பாக்கி நீக்கப்படும்.\n• குறைக்கப்பட்ட சரக்குகள் (Stock) மீண்டும் கிடங்கில் சேர்க்கப்படும்.`
        : `Are you sure you want to CANCEL / VOID Bill ${billNumber}?\n\n• The pending debt will be removed.\n• Any deducted inventory stock will be restored automatically.`;

    if (!confirm(confirmMsg)) return;

    const reasonPrompt = isTamil
        ? "ரத்து செய்வதற்கான காரணத்தை உள்ளிடவும் (விருப்பத்தேர்வு):"
        : "Enter reason for cancellation (optional):";
    const reason = prompt(reasonPrompt, "") || "Cancelled by operator";

    try {
        const token = sessionStorage.getItem("riceMillToken") || localStorage.getItem("riceMillToken");
        const headers = { "Content-Type": "application/json" };
        if (token) headers["Authorization"] = `Bearer ${token}`;

        const res = await fetch(`http://127.0.0.1:8000/bills/number/${encodeURIComponent(billNumber)}/cancel`, {
            method: "POST",
            headers,
            body: JSON.stringify({ reason })
        });

        if (!res.ok) {
            const errData = await res.json().catch(() => ({}));
            throw new Error(errData.detail || "Server failed to cancel bill");
        }

        // Update local storage
        const bills = getBills();
        const b = bills.find(it => (it.billNumber || it.bill_number) === billNumber);
        if (b) {
            b.paymentStatus = "Cancelled";
            b.payment_status = "Cancelled";
            b.pendingAmount = 0.0;
            b.pending_amount = 0.0;
            saveBills(bills);
        }

        const successMsg = isTamil
            ? `பில் ${billNumber} வெற்றிகரமாக ரத்து செய்யப்பட்டது. இருப்பு சரக்குகள் (Stock) மீண்டும் சேர்க்கப்பட்டன.`
            : `Bill ${billNumber} has been successfully cancelled & deducted inventory stock restored.`;
        alert(successMsg);

        await syncBillsFromBackend();
        updateIncomeSummary();
        renderReport();
    } catch (err) {
        console.error("Cancel bill error:", err);
        alert("Failed to cancel bill: " + err.message);
    }
}
window.cancelBillPrompt = cancelBillPrompt;

async function shareBillFromHistory(billNumber) {
    try {
        const bills = getBills();
        let bill = bills.find(b => (b.billNumber || b.bill_number) === billNumber);

        if (!bill || !bill.items || bill.items.length === 0) {
            const res = await fetch(`http://127.0.0.1:8000/bills/number/${encodeURIComponent(billNumber)}`);
            if (res.ok) {
                const data = await res.json();
                bill = {
                    id: data.id,
                    billNumber: data.bill_number,
                    date: data.created_at,
                    customerName: data.customer_name || "",
                    customer_name: data.customer_name || "",
                    customerPhone: data.customer_phone || "",
                    customer: {
                        name: data.customer_name || "",
                        phone: data.customer_phone || "",
                        address: data.customer_address || ""
                    },
                    total: data.total_amount,
                    paidAmount: data.paid_amount,
                    pendingAmount: data.pending_amount,
                    paymentMethod: data.payment_method || "Cash",
                    paymentStatus: data.payment_status || "Paid",
                    items: data.items || []
                };
            }
        }

        if (!bill) {
            alert(`Bill ${billNumber} details not found.`);
            return;
        }

        let customerPhone = (bill.customer && bill.customer.phone) || bill.customerPhone || bill.customer_phone || "";
        if (!customerPhone) {
            customerPhone = prompt(`Enter customer WhatsApp phone number:`, "");
            if (!customerPhone) return;
            customerPhone = customerPhone.trim();
        }

        let cleanPhone = customerPhone.replace(/[^0-9]/g, "");
        if (cleanPhone.length === 10) {
            cleanPhone = "91" + cleanPhone;
        } else if (cleanPhone.length === 11 && cleanPhone.startsWith("0")) {
            cleanPhone = "91" + cleanPhone.slice(1);
        }

        let millSettings = {};
        try {
            millSettings = JSON.parse(localStorage.getItem("riceMillSettings") || "{}");
        } catch (e) {}

        const millName = millSettings.millName || "SARAVANAN RICE MILL";
        const millTamilName = millSettings.millTamilName || "சரவணன் ரைஸ் மில்";
        const millPhone = millSettings.ownerPhone || "9876543210";
        const customerName = (bill.customer && bill.customer.name) || bill.customerName || "Customer";
        const billDate = bill.date ? new Date(bill.date).toLocaleDateString("en-IN") : new Date().toLocaleDateString("en-IN");
        const total = getBillTotal(bill).toFixed(2);
        const paid = getBillPaid(bill).toFixed(2);
        const pending = getBillPending(bill).toFixed(2);

        const items = bill.items || [];
        let itemsText = "";
        items.forEach((it, idx) => {
            const name = it.serviceTamil || it.service_name || it.name || `Item ${idx + 1}`;
            const qty = parseFloat(it.netQty || it.grossQty || it.net_qty || 0).toFixed(1);
            const rate = parseFloat(it.rate || 0).toFixed(2);
            const amt = parseFloat(it.amount || 0).toFixed(2);
            itemsText += `   ${idx + 1}. ${name}: ${qty}Kg × ₹${rate} = ₹${amt}\n`;
        });

        const header = millTamilName ? `${millName} (${millTamilName})` : millName;

        const message = `🌾 *${header}* 🌾\n`
            + `📍 Ariyalur, Tamil Nadu | 📞 ${millPhone}\n\n`
            + `வணக்கம் *${customerName}*,\n`
            + `தங்களின் பில் ரசீது விவரம்:\n`
            + `🧾 *பில் எண்:* ${billNumber}\n`
            + `📅 *தேதி:* ${billDate}\n`
            + (itemsText ? `📦 *பொருட்கள்:*\n${itemsText}` : "")
            + `--------------------------------\n`
            + `💵 *மொத்த தொகை:* ₹${total}\n`
            + `✅ *செலுத்தியது:* ₹${paid}\n`
            + (parseFloat(pending) > 0.01 ? `⏳ *நிலுவைத் தொகை:* ₹${pending}\n` : `✨ *முழுமையாக செலுத்தப்பட்டது (PAID)*\n`)
            + `--------------------------------\n`
            + `நன்றி! மீண்டும் வருக!\n`
            + `Thank you for choosing ${millName}!`;

        const waUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
        window.open(waUrl, "_blank");
    } catch (err) {
        console.error("Share bill error:", err);
        alert("Error sharing bill: " + err.message);
    }
}
window.shareBillFromHistory = shareBillFromHistory;


/* =========================================================
   DAY-END CLOSING & CASH DRAWER SUMMARY
   ========================================================= */

let currentClosingSummaryData = null;

async function openDayClosingModal() {
    const modalEl = document.getElementById("dayClosingModal");
    if (!modalEl) return;
    let modal = bootstrap.Modal.getInstance(modalEl);
    if (!modal) modal = new bootstrap.Modal(modalEl);

    const todayStr = new Date().toISOString().split("T")[0];
    const dateInput = document.getElementById("closingDateInput");
    if (dateInput) dateInput.value = todayStr;

    await fetchDayClosingSummary(todayStr);
    modal.show();
}
window.openDayClosingModal = openDayClosingModal;

async function fetchDayClosingSummary(dateStr) {
    if (!dateStr) {
        dateStr = new Date().toISOString().split("T")[0];
    }
    try {
        const token = sessionStorage.getItem("riceMillToken") || localStorage.getItem("riceMillToken");
        const headers = {};
        if (token) headers["Authorization"] = `Bearer ${token}`;

        const res = await fetch(`http://127.0.0.1:8000/reports/closing?date=${encodeURIComponent(dateStr)}`, { headers });
        if (!res.ok) {
            throw new Error("Failed to load daily closing report from server");
        }
        const data = await res.json();
        currentClosingSummaryData = data;

        const headerEl = document.getElementById("closingMillHeader");
        if (headerEl) {
            headerEl.textContent = data.mill_tamil_name ? `${data.mill_name} (${data.mill_tamil_name})` : data.mill_name;
        }

        const formatInr = num => "₹ " + (num || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

        if (document.getElementById("closeCashDrawer")) {
            document.getElementById("closeCashDrawer").textContent = formatInr(data.cash_in_drawer);
        }
        if (document.getElementById("closeOnlineCollected")) {
            document.getElementById("closeOnlineCollected").textContent = formatInr(data.online_collected);
        }
        if (document.getElementById("closeTotalCollected")) {
            document.getElementById("closeTotalCollected").textContent = formatInr(data.total_collected_today);
        }
        if (document.getElementById("closeCollectedBillsCount")) {
            const count = Object.values(data.payment_breakdown || {}).length;
            document.getElementById("closeCollectedBillsCount").textContent = `${count} payment modes recorded`;
        }
        if (document.getElementById("closeTotalSales")) {
            document.getElementById("closeTotalSales").textContent = formatInr(data.total_sales);
        }
        if (document.getElementById("closeActiveBillsCount")) {
            document.getElementById("closeActiveBillsCount").textContent = `${data.total_bills_count} active bills (${data.fully_paid_bills_count} paid)`;
        }
        if (document.getElementById("closeNewPending")) {
            document.getElementById("closeNewPending").textContent = formatInr(data.new_pending_today);
        }
        if (document.getElementById("closePartialCount")) {
            document.getElementById("closePartialCount").textContent = `${data.partial_bills_count} bills pending credit`;
        }
        if (document.getElementById("closeOldDebt")) {
            document.getElementById("closeOldDebt").textContent = formatInr(data.old_debt_collected_today);
        }
        if (document.getElementById("closeWhatsAppPreview")) {
            document.getElementById("closeWhatsAppPreview").value = data.whatsapp_summary_text || "";
        }
    } catch (err) {
        console.error("Day closing summary error:", err);
        alert("Failed to load day closing data: " + err.message);
    }
}
window.fetchDayClosingSummary = fetchDayClosingSummary;

function sendDayClosingWhatsApp() {
    if (!currentClosingSummaryData) {
        alert("Day closing data not loaded yet.");
        return;
    }
    const defaultPhone = currentClosingSummaryData.owner_phone || "9876543210";
    let targetPhone = prompt("Enter owner/manager WhatsApp number for daily summary:", defaultPhone);
    if (!targetPhone) return;
    targetPhone = targetPhone.replace(/\D/g, "");
    if (!targetPhone.startsWith("91") && targetPhone.length === 10) {
        targetPhone = "91" + targetPhone;
    }
    const text = encodeURIComponent(currentClosingSummaryData.whatsapp_summary_text);
    window.open(`https://wa.me/${targetPhone}?text=${text}`, "_blank");
}
window.sendDayClosingWhatsApp = sendDayClosingWhatsApp;

function printDayClosingSlip() {
    if (!currentClosingSummaryData) {
        alert("Day closing data not loaded yet.");
        return;
    }
    const d = currentClosingSummaryData;
    const formatInr = num => "₹ " + (num || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const printWindow = window.open("", "_blank", "width=420,height=600");
    if (!printWindow) {
        alert("Popups are blocked. Please allow popups to print the closing slip.");
        return;
    }
    printWindow.document.write(`
        <!DOCTYPE html>
        <html>
        <head>
            <title>Day-End Closing - ${d.date}</title>
            <style>
                @page { size: 80mm auto; margin: 0; }
                body {
                    font-family: 'Courier New', monospace;
                    width: 76mm;
                    margin: 0 auto;
                    padding: 8px;
                    font-size: 12px;
                    line-height: 1.4;
                }
                .text-center { text-align: center; }
                .fw-bold { font-weight: bold; }
                .divider { border-bottom: 1px dashed #000; margin: 8px 0; }
                .row { display: flex; justify-content: space-between; margin: 4px 0; }
                .highlight { font-size: 14px; font-weight: bold; background: #eee; padding: 4px; }
            </style>
        </head>
        <body onload="window.print()">
            <div class="text-center fw-bold" style="font-size: 15px;">🌾 ${d.mill_name} 🌾</div>
            ${d.mill_tamil_name ? `<div class="text-center fw-bold">${d.mill_tamil_name}</div>` : ""}
            <div class="text-center">DAILY CLOSING & CASH DRAWER SLIP</div>
            <div class="text-center">Date: ${d.date}</div>
            <div class="divider"></div>
            <div class="row"><span>Total Bills:</span><span class="fw-bold">${d.total_bills_count}</span></div>
            <div class="row"><span>Total Sales:</span><span class="fw-bold">${formatInr(d.total_sales)}</span></div>
            <div class="divider"></div>
            <div class="row highlight"><span>💵 CASH IN DRAWER:</span><span>${formatInr(d.cash_in_drawer)}</span></div>
            <div class="row"><span>📱 Online / Bank:</span><span class="fw-bold">${formatInr(d.online_collected)}</span></div>
            <div class="row fw-bold"><span>💰 TOTAL COLLECTED:</span><span>${formatInr(d.total_collected_today)}</span></div>
            <div class="divider"></div>
            <div class="row"><span>⏳ New Pending:</span><span>${formatInr(d.new_pending_today)}</span></div>
            ${d.old_debt_collected_today > 0 ? `<div class="row"><span>📥 Old Debt Cleared:</span><span>${formatInr(d.old_debt_collected_today)}</span></div>` : ""}
            <div class="divider"></div>
            <div class="text-center" style="font-size: 10px; margin-top: 15px;">
                Verified By: ___________________<br>
                Printed on ${new Date().toLocaleTimeString()}
            </div>
        </body>
        </html>
    `);
    printWindow.document.close();
}
window.printDayClosingSlip = printDayClosingSlip;
