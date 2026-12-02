/* =====================================================
   SARAVANAN RICE MILL
   STOCK STORAGE
===================================================== */

"use strict";


/* =====================================================
   STORAGE KEY
===================================================== */

const STOCK_KEY = "riceMillStock";
const STOCK_API = "http://127.0.0.1:8000/stock";

async function syncStockFromBackend() {
    try {
        const response = await fetch(STOCK_API);
        if (response.ok) {
            const data = await response.json();
            const mapped = data.map(item => ({
                id: item.id,
                name: item.name,
                tamilName: item.tamil_name,
                quantity: item.quantity,
                unit: item.unit,
                rate: item.rate,
                minimumStock: item.minimum_stock,
                createdAt: item.created_at
            }));
            saveStock(mapped);
            renderStock();
        }
    } catch (e) {
        console.warn("Could not sync stock from backend, using local data:", e);
    }
}


/* =====================================================
   GET STOCK
===================================================== */

function getStock() {

    try {

        const saved =
            localStorage.getItem(STOCK_KEY);

        const stock =
            JSON.parse(saved || "[]");

        return Array.isArray(stock)
            ? stock
            : [];

    } catch (error) {

        console.error(
            "Stock read error:",
            error
        );

        return [];
    }
}


/* =====================================================
   SAVE STOCK
===================================================== */

function saveStock(stock) {

    try {

        localStorage.setItem(
            STOCK_KEY,
            JSON.stringify(stock)
        );

        return true;

    } catch (error) {

        console.error(
            "Stock save error:",
            error
        );

        return false;
    }
}


/* =====================================================
   NUMBER
===================================================== */

function numberValue(value) {

    const number =
        parseFloat(value);

    return Number.isFinite(number)
        ? number
        : 0;
}


/* =====================================================
   CLEAN DECIMAL INPUT
===================================================== */

function cleanDecimalInput(input) {

    if (!input) {
        return;
    }


    let value =
        String(input.value || "");


    value =
        value.replace(/[^0-9.]/g, "");


    const firstDot =
        value.indexOf(".");


    if (firstDot !== -1) {

        value =
            value.substring(
                0,
                firstDot + 1
            ) +
            value.substring(
                firstDot + 1
            ).replace(/\./g, "");
    }


    input.value = value;
}


/* =====================================================
   PREPARE ADD PRODUCT
===================================================== */

function prepareAddProduct() {

    document.getElementById(
        "stockModalTitle"
    ).textContent =
        (typeof translate === "function" && translate("stock.modal.addTitle")) ||
        "Add Stock Product";


    document.getElementById(
        "productName"
    ).value = "";


    document.getElementById(
        "productQuantity"
    ).value = "";


    document.getElementById(
        "productUnit"
    ).value = "Kg";


    document.getElementById(
        "productRate"
    ).value = "";


    document.getElementById(
        "minimumStock"
    ).value = "";


    document.getElementById(
        "editStockId"
    ).value = "";
}


/* =====================================================
   SAVE PRODUCT
===================================================== */

function saveProduct() {

    const nameInput =
        document.getElementById(
            "productName"
        );


    const quantityInput =
        document.getElementById(
            "productQuantity"
        );


    const unitInput =
        document.getElementById(
            "productUnit"
        );


    const rateInput =
        document.getElementById(
            "productRate"
        );


    const minimumInput =
        document.getElementById(
            "minimumStock"
        );


    const editIdInput =
        document.getElementById(
            "editStockId"
        );


    const name =
        nameInput.value.trim();


    const quantity =
        numberValue(
            quantityInput.value
        );


    const unit =
        unitInput.value;


    const rate =
        numberValue(
            rateInput.value
        );


    const minimumStock =
        numberValue(
            minimumInput.value
        );


    const editId =
        editIdInput.value;


    /* ==============================================
       VALIDATION
    ============================================== */

    if (name === "") {

        alert(
            "Please enter product name."
        );

        return;
    }


    if (quantity < 0) {

        alert(
            "Quantity cannot be negative."
        );

        return;
    }


    if (rate < 0) {

        alert(
            "Rate cannot be negative."
        );

        return;
    }


    if (minimumStock < 0) {

        alert(
            "Minimum stock cannot be negative."
        );

        return;
    }


    let stock =
        getStock();


    /* ==============================================
       EDIT EXISTING
    ============================================== */

    if (editId !== "") {

        const product =
            stock.find(function(item) {

                return (
                    String(item.id) ===
                    String(editId)
                );

            });


        if (!product) {

            alert(
                "Product not found."
            );

            return;
        }


        product.name =
            name;

        product.quantity =
            quantity;

        product.unit =
            unit;

        product.rate =
            rate;

        product.minimumStock =
            minimumStock;


        saveStock(stock);

        if (product.id) {
            fetch(`${STOCK_API}/${product.id}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    name: name,
                    quantity: quantity,
                    unit: unit,
                    rate: rate,
                    minimumStock: minimumStock
                })
            }).catch(e => console.warn("Backend stock update failed:", e));
        }

        closeProductModal();

        renderStock();

        alert(
            "Product updated successfully."
        );

        return;
    }


    /* ==============================================
       DUPLICATE PRODUCT
    ============================================== */

    const duplicate =
        stock.some(function(item) {

            return (
                item.name
                    .trim()
                    .toLowerCase() ===
                name.toLowerCase()
            );

        });


    if (duplicate) {

        alert(
            "This product already exists."
        );

        return;
    }


    /* ==============================================
       NEW ID
    ============================================== */

    const newId =
        stock.length > 0
            ? Math.max(
                ...stock.map(function(item) {

                    return (
                        Number(item.id) || 0
                    );

                })
              ) + 1
            : 1;


    /* ==============================================
       CREATE PRODUCT
    ============================================== */

    stock.push({

        id:
            newId,

        name:
            name,

        quantity:
            quantity,

        unit:
            unit,

        rate:
            rate,

        minimumStock:
            minimumStock,

        createdAt:
            new Date().toISOString(),

        updatedAt:
            new Date().toISOString()

    });


    saveStock(stock);

    fetch(STOCK_API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            name: name,
            quantity: quantity,
            unit: unit,
            rate: rate,
            minimumStock: minimumStock
        })
    }).then(r => r.json()).then(saved => {
        if (saved && saved.id) {
            const idx = stock.findIndex(item => item.name === name);
            if (idx !== -1) {
                stock[idx].id = saved.id;
                saveStock(stock);
            }
        }
    }).catch(e => console.warn("Backend stock create failed:", e));

    closeProductModal();

    renderStock();

    // Check if new product is already low stock and auto-send WhatsApp alert
    const createdProduct = stock.find(p => p.name === name);
    if (createdProduct && numberValue(createdProduct.minimumStock) > 0 && numberValue(createdProduct.quantity) <= numberValue(createdProduct.minimumStock)) {
        autoSendStockWhatsApp(createdProduct);
    }

    alert(
        "Product added successfully."
    );
}


/* =====================================================
   EDIT PRODUCT
===================================================== */

function editProduct(id) {

    const stock =
        getStock();


    const product =
        stock.find(function(item) {

            return (
                String(item.id) ===
                String(id)
            );

        });


    if (!product) {

        alert(
            "Product not found."
        );

        return;
    }


    document.getElementById(
        "stockModalTitle"
    ).textContent =
        (typeof translate === "function" && translate("stock.modal.editTitle")) ||
        "Edit Stock Product";


    document.getElementById(
        "productName"
    ).value =
        product.name;


    document.getElementById(
        "productQuantity"
    ).value =
        Number(
            product.quantity || 0
        ).toFixed(2);


    document.getElementById(
        "productUnit"
    ).value =
        product.unit;


    document.getElementById(
        "productRate"
    ).value =
        Number(
            product.rate || 0
        ).toFixed(2);


    document.getElementById(
        "minimumStock"
    ).value =
        Number(
            product.minimumStock || 0
        ).toFixed(2);


    document.getElementById(
        "editStockId"
    ).value =
        product.id;


    const modal =
        bootstrap.Modal.getOrCreateInstance(
            document.getElementById(
                "addStockModal"
            )
        );


    modal.show();
}


/* =====================================================
   DELETE PRODUCT
===================================================== */

function deleteProduct(id) {

    const stock =
        getStock();


    const product =
        stock.find(function(item) {

            return (
                String(item.id) ===
                String(id)
            );

        });


    if (!product) {

        return;
    }


    const confirmed =
        confirm(
            `Delete "${product.name}"?`
        );


    if (!confirmed) {

        return;
    }


    const updatedStock =
        stock.filter(function(item) {

            return (
                String(item.id) !==
                String(id)
            );

        });


    saveStock(updatedStock);

    if (id) {
        fetch(`${STOCK_API}/${id}`, { method: "DELETE" })
            .catch(e => console.warn("Backend stock delete failed:", e));
    }

    renderStock();

    alert(
        "Product deleted successfully."
    );
}


/* =====================================================
   OPEN ADD STOCK
===================================================== */

function openAddStock(id) {

    openAdjustModal(
        id,
        "add"
    );
}


/* =====================================================
   OPEN DEDUCT STOCK
===================================================== */

function openDeductStock(id) {

    openAdjustModal(
        id,
        "deduct"
    );
}


/* =====================================================
   OPEN ADJUST MODAL
===================================================== */

function openAdjustModal(
    id,
    type
) {

    const stock =
        getStock();


    const product =
        stock.find(function(item) {

            return (
                String(item.id) ===
                String(id)
            );

        });


    if (!product) {

        alert(
            "Product not found."
        );

        return;
    }


    document.getElementById(
        "adjustProductName"
    ).value =
        product.name;


    document.getElementById(
        "currentStock"
    ).value =
        `${Number(product.quantity || 0).toFixed(2)} ${product.unit}`;


    document.getElementById(
        "adjustQuantity"
    ).value = "";


    document.getElementById(
        "adjustStockId"
    ).value =
        product.id;


    document.getElementById(
        "adjustType"
    ).value =
        type;


    document.getElementById(
        "stockAdjustTitle"
    ).textContent =
        type === "add"
            ? (translate("stock.adjust.addTitle") || "Add Stock")
            : (translate("stock.adjust.deductTitle") || "Deduct Stock");


    const modal =
        bootstrap.Modal.getOrCreateInstance(
            document.getElementById(
                "stockAdjustModal"
            )
        );


    modal.show();
}


/* =====================================================
   APPLY STOCK ADJUSTMENT
===================================================== */

function applyStockAdjustment() {

    const id =
        document.getElementById(
            "adjustStockId"
        ).value;


    const type =
        document.getElementById(
            "adjustType"
        ).value;


    const quantity =
        numberValue(
            document.getElementById(
                "adjustQuantity"
            ).value
        );


    if (quantity <= 0) {

        alert(
            "Please enter a quantity greater than 0."
        );

        return;
    }


    const stock =
        getStock();


    const product =
        stock.find(function(item) {

            return (
                String(item.id) ===
                String(id)
            );

        });


    if (!product) {

        alert(
            "Product not found."
        );

        return;
    }


    const currentQuantity =
        numberValue(
            product.quantity
        );


    /* ==============================================
       ADD STOCK
    ============================================== */

    if (type === "add") {

        product.quantity =
            currentQuantity +
            quantity;

    }


    /* ==============================================
       DEDUCT STOCK
    ============================================== */

    else if (type === "deduct") {

        if (
            quantity >
            currentQuantity
        ) {

            alert(
                `Cannot deduct ${quantity} ${product.unit}. Current stock is only ${currentQuantity.toFixed(2)} ${product.unit}.`
            );

            return;
        }


        product.quantity =
            currentQuantity -
            quantity;
    }


    product.updatedAt =
        new Date().toISOString();


    saveStock(stock);

    if (id) {
        fetch(`${STOCK_API}/${id}/adjust`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                transaction_type: type === "add" ? "IN" : (type === "deduct" ? "OUT" : "ADJUSTMENT"),
                quantity: quantity,
                notes: `Adjustment (${type}) from UI`
            })
        }).catch(e => console.warn("Backend stock adjust failed:", e));
    }


    const modal =
        bootstrap.Modal.getInstance(
            document.getElementById(
                "stockAdjustModal"
            )
        );


    if (modal) {

        modal.hide();
    }


    renderStock();

    // AUTOMATIC WHATSAPP ALERT WHEN QUANTITY REACHES / DROPS BELOW MINIMUM
    const minVal = numberValue(product.minimumStock);
    const curVal = numberValue(product.quantity);
    if (minVal > 0 && curVal <= minVal) {
        autoSendStockWhatsApp(product);
    }
}


/* =====================================================
   CLOSE PRODUCT MODAL
===================================================== */

function closeProductModal() {

    const modal =
        bootstrap.Modal.getInstance(
            document.getElementById(
                "addStockModal"
            )
        );


    if (modal) {

        modal.hide();
    }
}


/* =====================================================
   STOCK STATUS
===================================================== */

function getStockStatus(product) {

    const quantity =
        numberValue(
            product.quantity
        );


    const minimum =
        numberValue(
            product.minimumStock
        );


    if (quantity <= 0) {

        return {

            text: (typeof translate === "function" && translate("stock.status.out")) || "OUT OF STOCK",

            className:
                "out-stock-badge",

            low: true,

            out: true

        };
    }


    if (
        minimum > 0 &&
        quantity <= minimum
    ) {

        return {

            text: (typeof translate === "function" && translate("stock.status.low")) || "LOW STOCK",

            className:
                "low-stock-badge",

            low: true,

            out: false

        };
    }


    return {

        text: (typeof translate === "function" && translate("stock.status.in")) || "IN STOCK",

        className:
            "in-stock-badge",

        low: false,

        out: false

    };
}


/* =====================================================
   RENDER STOCK
===================================================== */

function renderStock(
    searchText = ""
) {

    const stock =
        getStock();


    const tbody =
        document.getElementById(
            "stockTableBody"
        );


    if (!tbody) {

        return;
    }


    tbody.innerHTML = "";


    const search =
        String(
            searchText || ""
        )
            .trim()
            .toLowerCase();


    const filteredStock =
        stock.filter(function(product) {

            return (
                String(
                    product.name || ""
                )
                    .toLowerCase()
                    .includes(search)
            );

        });


    if (
        filteredStock.length === 0
    ) {

        tbody.innerHTML = `

            <tr>

                <td
                    colspan="8"
                    class="text-muted py-4"
                >
                    No stock products found.
                </td>

            </tr>

        `;

    }


    filteredStock.forEach(
        function(product, index) {


            const status =
                getStockStatus(
                    product
                );


            const quantity =
                numberValue(
                    product.quantity
                );


            const rate =
                numberValue(
                    product.rate
                );


            const stockValue =
                quantity * rate;


            const minimum =
                numberValue(
                    product.minimumStock
                );


            const row =
                document.createElement(
                    "tr"
                );


            /* ======================================
               RED BACKGROUND
            ====================================== */

            if (status.low) {

                row.classList.add(
                    "low-stock-row"
                );
            }


            row.innerHTML = `

                <td>
                    ${index + 1}
                </td>


                <td class="text-start">

                    <strong>
                        ${escapeHtml(product.name)}
                    </strong>

                    ${
                        status.low
                        ?
                        `
                        <div class="mt-1" data-i18n="stock.lowBadge">
                            ⚠ Low Stock
                        </div>
                        `
                        :
                        ""
                    }

                </td>


                <td>

                    <strong>
                        ${quantity.toFixed(2)}
                    </strong>

                </td>


                <td>
                    ${escapeHtml(product.unit)}
                </td>


                <td>
                    ₹${rate.toFixed(2)}
                </td>


                <td>
                    ₹${stockValue.toFixed(2)}
                </td>


                <td>

                    <span
                        class="${status.className}"
                    >
                        ${status.text}
                    </span>


                    <div
                        class="small mt-1"
                    >
                        <span data-i18n="stock.minimum">Minimum:</span>
                        ${minimum.toFixed(2)}
                    </div>

                </td>


                <td>

                    <div
                        class="stock-action-buttons"
                    >

                        <button
                            type="button"
                            class="btn btn-success btn-sm"
                            onclick="openAddStock(${product.id})"
                            data-i18n="stock.rowAdd"
                        >
                            + Add
                        </button>


                


                        <button
                            type="button"
                            class="btn btn-warning text-dark btn-sm"
                            onclick="editProduct(${product.id})"
                            data-i18n="common.edit"
                        >
                            Edit
                        </button>


                        <button
                            type="button"
                            class="btn btn-danger btn-sm"
                            onclick="deleteProduct(${product.id})"
                            data-i18n="common.delete"
                        >
                            Delete
                        </button>

                    </div>

                </td>

            `;


            tbody.appendChild(row);

        }
    );


    updateSummary(stock);

    updateLowStockWarning(stock);
}


/* =====================================================
   UPDATE SUMMARY
===================================================== */

function updateSummary(stock) {

    let totalProducts =
        stock.length;


    let totalQuantity = 0;


    let totalStockValue = 0;


    stock.forEach(function(product) {

        const quantity =
            numberValue(
                product.quantity
            );


        const rate =
            numberValue(
                product.rate
            );


        totalQuantity +=
            quantity;


        totalStockValue +=
            quantity * rate;

    });


    const totalProductsElement =
        document.getElementById(
            "totalProducts"
        );


    const totalQuantityElement =
        document.getElementById(
            "totalQuantity"
        );


    const totalStockValueElement =
        document.getElementById(
            "totalStockValue"
        );


    if (totalProductsElement) {

        totalProductsElement.textContent =
            totalProducts;
    }


    if (totalQuantityElement) {

        totalQuantityElement.textContent =
            totalQuantity.toFixed(2);
    }


    if (totalStockValueElement) {

        totalStockValueElement.textContent =
            "₹" +
            totalStockValue.toFixed(2);
    }
}
/* =====================================================
   LOW STOCK WARNING - STOCK PAGE
===================================================== */

function updateLowStockWarning(stock) {

    const warning =
        document.getElementById("lowStockWarning");

    const message =
        document.getElementById("lowStockMessage");

    if (!warning || !message) {
        return;
    }

    const lowStockProducts =
        stock.filter(function(product) {

            const quantity =
                numberValue(product.quantity);

            const minimum =
                numberValue(product.minimumStock);

            return (
                quantity <= 0 ||
                (
                    minimum > 0 &&
                    quantity <= minimum
                )
            );
        });


    /* ==============================================
       NO LOW STOCK
    ============================================== */

    if (lowStockProducts.length === 0) {

        warning.style.display = "none";

        message.innerHTML = "";

        return;
    }


    /* ==============================================
       SHOW WARNING
    ============================================== */

    warning.style.display = "block";


    let itemsHtml = lowStockProducts
        .map(function(product) {

            const quantity =
                numberValue(product.quantity);

            const minimum =
                numberValue(product.minimumStock);

            let statusText =
                quantity <= 0
                    ? "OUT OF STOCK"
                    : "LOW STOCK";

            return `
                <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 p-2 mb-2 bg-white rounded border border-danger">
                    <div>
                        <strong>⚠️ ${escapeHtml(product.name)}</strong>
                        <span class="badge ${quantity <= 0 ? 'bg-dark' : 'bg-danger'} ms-1">${statusText}</span>
                        <div class="small text-danger mt-1">
                            Available: <strong>${quantity.toFixed(2)} ${escapeHtml(product.unit)}</strong> | Minimum Required: ${minimum.toFixed(2)} ${escapeHtml(product.unit)}
                        </div>
                    </div>
                    <div>
                        <button
                            type="button"
                            class="btn btn-sm btn-success"
                            style="background-color: #25D366; border-color: #25D366; color: white; font-weight: 600;"
                            onclick="sendStockWhatsApp(${product.id})"
                        >
                            📲 Send WhatsApp Alert
                        </button>
                    </div>
                </div>
            `;
        })
        .join("");

    message.innerHTML = `
        <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
            <span class="fw-semibold text-danger">The following products have reached or dropped below minimum stock level:</span>
            <button
                type="button"
                class="btn btn-sm btn-success"
                style="background-color: #128C7E; border-color: #128C7E; color: white; font-weight: 600;"
                onclick="sendAllLowStockWhatsApp()"
            >
                📲 WhatsApp All Low Stock to Owner
            </button>
        </div>
        ${itemsHtml}
    `;
}

/* =====================================================
   WHATSAPP ALERT SENDER FUNCTIONS
===================================================== */

function sendStockWhatsApp(id) {
    const stock = getStock();
    const product = stock.find(p => String(p.id) === String(id));
    if (!product) return;

    const phone = "917845079109";
    const qty = numberValue(product.quantity);
    const min = numberValue(product.minimumStock);
    const deficit = Math.max(0, min - qty);
    const isOut = qty <= 0;
    const header = isOut ? "🚨 *SARAVANAN RICE MILL - OUT OF STOCK ALERT* 🚨" : "⚠️ *SARAVANAN RICE MILL - LOW STOCK ALERT* ⚠️";
    const statusLine = isOut ? "❌ *STATUS: COMPLETELY OUT OF STOCK*" : "⚠️ *STATUS: BELOW MINIMUM LEVEL*";

    const msg = `${header}\n\n` +
        `${statusLine}\n` +
        `📦 *Product:* ${product.name}\n` +
        `📉 *Current Stock:* ${qty.toFixed(2)} ${product.unit || "Kg"}\n` +
        `🛑 *Minimum Required:* ${min.toFixed(2)} ${product.unit || "Kg"}\n` +
        `🔻 *Deficit / Need:* ${deficit.toFixed(2)} ${product.unit || "Kg"}\n\n` +
        `⚡ _Please restock this item soon!_\n` +
        `🌾 _Saravanan Rice Mill System Notification_`;

    const url = `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;

    // Also trigger backend dispatch
    fetch(`http://127.0.0.1:8000/stock/${product.id}/whatsapp-alert?phone=${phone}`, { method: "POST" })
        .catch(e => console.warn("Backend WhatsApp alert error:", e));

    window.open(url, "_blank");
}

function sendAllLowStockWhatsApp() {
    const stock = getStock();
    const lowItems = stock.filter(p => {
        const qty = numberValue(p.quantity);
        const min = numberValue(p.minimumStock);
        return qty <= 0 || (min > 0 && qty <= min);
    });

    if (lowItems.length === 0) {
        alert("No items currently in Low Stock state.");
        return;
    }

    const phone = "917845079109";
    let combinedMsg = "⚠️ *SARAVANAN RICE MILL - LOW STOCK ALERT SUMMARY* ⚠️\n\n";
    lowItems.forEach((p, idx) => {
        const qty = numberValue(p.quantity);
        const min = numberValue(p.minimumStock);
        combinedMsg += `${idx + 1}. *${p.name}*\n   Current: ${qty.toFixed(2)} ${p.unit || "Kg"} (Min: ${min.toFixed(2)} ${p.unit || "Kg"})\n\n`;
    });
    combinedMsg += "⚡ _Please arrange restocking for these items!_\n🌾 _Saravanan Rice Mill System_";

    const url = `https://wa.me/${phone}?text=${encodeURIComponent(combinedMsg)}`;
    window.open(url, "_blank");
}



/* /* =====================================================
   LOW STOCK WARNING
===================================================== */

/*function updateLowStockWarning(
    stock
) {

    const warning =
        document.getElementById(
            "lowStockWarning"
        );


    const message =
        document.getElementById(
            "lowStockMessage"
        );


    if (
        !warning ||
        !message
    ) {

        return;
    }


    const lowStockProducts =
        stock.filter(function(product) {

            const quantity =
                numberValue(
                    product.quantity
                );


            const minimum =
                numberValue(
                    product.minimumStock
                );


            return (
                quantity <= 0 ||
                (
                    minimum > 0 &&
                    quantity <= minimum
                )
            );

        });


    if (
        lowStockProducts.length === 0
    ) {

        warning.style.display =
            "none";

        message.innerHTML =
            "";

        return;
    }


    warning.style.display =
        "block";


    message.innerHTML =
        lowStockProducts
            .map(function(product) {

                const quantity =
                    numberValue(
                        product.quantity
                    );


                return `
                    <div>
                        ⚠
                        <strong>
                            ${escapeHtml(product.name)}
                        </strong>
                        —
                        ${quantity.toFixed(2)}
                        ${escapeHtml(product.unit)}
                        remaining
                    </div>
                `;

            })
            .join("");
}
 */

/* =====================================================
   ESCAPE HTML
===================================================== */

function escapeHtml(value) {

    return String(value || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(
            /'/g,
            "&#039;"
        );
}


/* =====================================================
   SEARCH
===================================================== */

function searchStock() {

    const searchInput =
        document.getElementById(
            "stockSearch"
        );


    renderStock(
        searchInput
            ? searchInput.value
            : ""
    );
}


/* =====================================================
   INPUT VALIDATION
===================================================== */

document.addEventListener(
    "input",
    function(event) {

        if (
            event.target.id ===
                "productQuantity" ||
            event.target.id ===
                "productRate" ||
            event.target.id ===
                "minimumStock" ||
            event.target.id ===
                "adjustQuantity"
        ) {

            cleanDecimalInput(
                event.target
            );
        }

    }
);


/* =====================================================
   PAGE LOAD
===================================================== */

document.addEventListener(
    "DOMContentLoaded",
    function() {

        const searchInput =
            document.getElementById(
                "stockSearch"
            );


        if (searchInput) {

            searchInput.addEventListener(
                "input",
                searchStock
            );
        }


        renderStock();
        syncStockFromBackend();

    }
);


/* =====================================================
   GLOBAL FUNCTIONS
===================================================== */

window.prepareAddProduct =
    prepareAddProduct;

window.saveProduct =
    saveProduct;

window.editProduct =
    editProduct;

window.deleteProduct =
    deleteProduct;

window.openAddStock =
    openAddStock;

window.openDeductStock =
    openDeductStock;

window.applyStockAdjustment =
    applyStockAdjustment;

window.renderStock =
    renderStock;
/* =====================================================
   AUTOMATIC WHATSAPP NOTIFICATION DISPATCH
===================================================== */

function autoSendStockWhatsApp(product) {
    if (!product) return;

    const phone = "917845079109";
    const qty = numberValue(product.quantity);
    const min = numberValue(product.minimumStock);
    const deficit = Math.max(0, min - qty);
    const isOut = qty <= 0;
    const header = isOut ? "🚨 *SARAVANAN RICE MILL - OUT OF STOCK ALERT* 🚨" : "⚠️ *SARAVANAN RICE MILL - LOW STOCK ALERT* ⚠️";
    const statusLine = isOut ? "❌ *STATUS: COMPLETELY OUT OF STOCK*" : "⚠️ *STATUS: BELOW MINIMUM LEVEL*";

    const msg = `${header}\n\n` +
        `${statusLine}\n` +
        `📦 *Product:* ${product.name}\n` +
        `📉 *Current Stock:* ${qty.toFixed(2)} ${product.unit || "Kg"}\n` +
        `🛑 *Minimum Required:* ${min.toFixed(2)} ${product.unit || "Kg"}\n` +
        `🔻 *Deficit / Need:* ${deficit.toFixed(2)} ${product.unit || "Kg"}\n\n` +
        `⚡ _Please restock this item soon!_\n` +
        `🌾 _Saravanan Rice Mill System Notification_`;

    const url = `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;

    // 1. Trigger backend automated notification
    if (product.id) {
        fetch(`http://127.0.0.1:8000/stock/${product.id}/whatsapp-alert?phone=${phone}`, { method: "POST" })
            .catch(e => console.warn("Backend WhatsApp alert auto-dispatch error:", e));
    }

    // 2. Open WhatsApp for instant transmission
    window.open(url, "_blank");
}
