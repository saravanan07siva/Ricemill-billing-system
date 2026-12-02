"use strict";

/* =========================================================
   SARAVANAN RICE MILL
   RATE MANAGEMENT
   FASTAPI + SQLITE
   ========================================================= */

const API_URL = "http://127.0.0.1:8000/services";

let services = [];
let editingServiceId = null;


/* =========================================================
   LOAD SERVICES
   ========================================================= */

async function loadServices() {

    try {

        const response = await fetch(API_URL);

        if (!response.ok) {
            throw new Error("Failed to load services");
        }

        services = await response.json();

        console.log("Services:", services);

        displayServices();

    } catch (error) {

        console.error("Load error:", error);

        alert(
            "Unable to connect to SARAVANAN RICE MILL server.\n\n" +
            "Please make sure FastAPI is running."
        );
    }
}


/* =========================================================
   DISPLAY SERVICES
   ========================================================= */

function displayServices() {

    const tableBody =
        document.getElementById("rateTableBody");

    if (!tableBody) {
        console.error("rateTableBody not found");
        return;
    }

    tableBody.innerHTML = "";

    if (services.length === 0) {

        tableBody.innerHTML = `
            <tr>
                <td colspan="6" class="text-center text-muted">
                    No services found
                </td>
            </tr>
        `;

        return;
    }


    services.forEach((service, index) => {

        const row = document.createElement("tr");

        row.innerHTML = `

            <td>
                ${index + 1}
            </td>

            <td>
                ${escapeHTML(service.name)}
            </td>

            <td>
                ${escapeHTML(service.tamil_name || "-")}
            </td>

            <td>
                ₹${Number(service.rate).toFixed(2)}
            </td>

            <td>
                ${escapeHTML(service.unit || "Kg")}
            </td>

            <td>

                <button
                    type="button"
                    class="btn btn-warning btn-sm me-1"
                    onclick="editService(${service.id})">

                    Edit

                </button>

                <button
                    type="button"
                    class="btn btn-danger btn-sm"
                    onclick="deleteService(${service.id})">

                    Delete

                </button>

            </td>
        `;

        tableBody.appendChild(row);

    });
}


/* =========================================================
   PAGE LOAD
   ========================================================= */

document.addEventListener("DOMContentLoaded", function () {

    /* LOAD SERVICES */

    loadServices();


    /* =====================================================
       ADD BUTTON
       ===================================================== */

    document
        .getElementById("addRateBtn")
        ?.addEventListener("click", function () {

            editingServiceId = null;

            clearModal();

            document.getElementById("rateModalTitle").textContent =
                "Add New Item";

            const modalElement =
                document.getElementById("addItemModal");

            const modal =
                bootstrap.Modal.getOrCreateInstance(modalElement);

            modal.show();

        });


    /* =====================================================
       SAVE BUTTON
       ===================================================== */

    document
        .getElementById("saveItemBtn")
        ?.addEventListener("click", async function () {

            await saveService();

        });

});

/* =========================================================
   SAVE / UPDATE SERVICE
   ========================================================= */

async function saveService() {

    const name =
        document.getElementById("itemName")
            .value
            .trim();

    const tamilName =
        document.getElementById("itemTamilName")
            .value
            .trim();

    const rate =
        document.getElementById("itemRate")
            .value;

    const unit =
        document.getElementById("itemUnit")
            .value;


    /* VALIDATION */

    if (!name) {

        alert("Please enter Service / Item Name.");

        return;
    }


    if (rate === "" || Number(rate) < 0) {

        alert("Please enter a valid rate.");

        return;
    }


    const serviceData = {

        name: name,

        tamil_name:
            tamilName || null,

        rate:
            Number(rate),

        unit:
            unit || "Kg"
    };


    try {

        let response;


        /* =================================================
           UPDATE
        ================================================= */

        if (editingServiceId !== null) {

            response = await fetch(
                `${API_URL}/${editingServiceId}`,
                {
                    method: "PUT",

                    headers: {
                        "Content-Type":
                            "application/json"
                    },

                    body:
                        JSON.stringify(serviceData)
                }
            );

        }


        /* =================================================
           ADD
        ================================================= */

        else {

            response = await fetch(
                API_URL,
                {
                    method: "POST",

                    headers: {
                        "Content-Type":
                            "application/json"
                    },

                    body:
                        JSON.stringify(serviceData)
                }
            );

        }


        if (!response.ok) {

            const errorData =
                await response.json();

            console.error(errorData);

            throw new Error(
                "Server rejected request"
            );
        }


        /* CLOSE MODAL */

        const modalElement =
            document.getElementById("addItemModal");

        const modal =
            bootstrap.Modal.getInstance(modalElement);

        if (modal) {
            modal.hide();
        }


        /* CLEAR */

        clearModal();

        editingServiceId = null;


        /* RELOAD */

        await loadServices();


        alert(
            "Item saved successfully."
        );


    } catch (error) {

        console.error(
            "Save service error:",
            error
        );

        alert(
            "Unable to save item.\n\n" +
            "Please check that FastAPI is running."
        );
    }
}


/* =========================================================
   EDIT SERVICE
   ========================================================= */

function editService(id) {

    const service =
        services.find(
            item => item.id === id
        );

    if (!service) {
        return;
    }


    editingServiceId = id;


    document.getElementById("itemName").value =
        service.name || "";

    document.getElementById("itemTamilName").value =
        service.tamil_name || "";

    document.getElementById("itemRate").value =
        service.rate ?? 0;

    document.getElementById("itemUnit").value =
        service.unit || "Kg";


    document.getElementById("rateModalTitle").textContent =
        "Edit Item";


    const modalElement =
        document.getElementById("addItemModal");

    const modal =
        bootstrap.Modal.getOrCreateInstance(
            modalElement
        );

    modal.show();

}


/* =========================================================
   DELETE SERVICE
   ========================================================= */

async function deleteService(id) {

    const service =
        services.find(
            item => item.id === id
        );

    if (!service) {
        return;
    }


    const confirmDelete =
        confirm(
            `Are you sure you want to delete "${service.name}"?`
        );


    if (!confirmDelete) {
        return;
    }


    try {

        const response =
            await fetch(
                `${API_URL}/${id}`,
                {
                    method: "DELETE"
                }
            );


        if (!response.ok) {

            throw new Error(
                "Failed to delete service"
            );
        }


        await loadServices();


        alert(
            "Item deleted successfully."
        );


    } catch (error) {

        console.error(
            "Delete error:",
            error
        );

        alert(
            "Unable to delete item."
        );
    }

}


/* =========================================================
   CLEAR MODAL
   ========================================================= */

function clearModal() {

    document.getElementById("itemName").value =
        "";

    document.getElementById("itemTamilName").value =
        "";

    document.getElementById("itemRate").value =
        "";

    document.getElementById("itemUnit").value =
        "Kg";
}


/* =========================================================
   ESCAPE HTML
   ========================================================= */

function escapeHTML(value) {

    const div =
        document.createElement("div");

    div.textContent =
        value ?? "";

    return div.innerHTML;
}


/* =========================================================
   PAGE LOAD
   ========================================================= */

document.addEventListener(
    "DOMContentLoaded",
    function () {

        loadServices();

    }
);