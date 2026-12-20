"use strict";

/* ==========================================
   SARAVANAN RICE MILL BILLING
   LOGIN & REGISTRATION CONTROLLER
========================================== */


/* ==========================================
   FASTAPI URL
========================================== */

const AUTH_LOGIN_URL =
    "http://127.0.0.1:8000/auth/login";

const AUTH_REGISTER_URL =
    "http://127.0.0.1:8000/auth/register";

const AUTH_FORGOT_URL =
    "http://127.0.0.1:8000/auth/forgot-password";

const AUTH_RESET_URL =
    "http://127.0.0.1:8000/auth/reset-password";


/* ==========================================
   APPLICATION NAME
   THIS NEVER CHANGES
========================================== */

const APPLICATION_NAME =
    "SARAVANAN RICE MILL BILLING";


/* ==========================================
   TAB SWITCHING
========================================== */

function switchAuthTab(tab) {

    const loginForm =
        document.getElementById("loginForm");

    const registerForm =
        document.getElementById("registerForm");

    const tabLoginBtn =
        document.getElementById("tabLoginBtn");

    const tabRegisterBtn =
        document.getElementById("tabRegisterBtn");

    const forgotContainer =
        document.getElementById("forgotPasswordContainer");

    const errBox =
        document.getElementById("authErrorMessage");

    const succBox =
        document.getElementById("authSuccessMessage");


    /* Clear messages */

    if (errBox) {
        errBox.classList.add("d-none");
    }

    if (succBox) {
        succBox.classList.add("d-none");
    }

    if (forgotContainer) {
        forgotContainer.classList.add("d-none");
    }


    /* REGISTER */

    if (tab === "register") {

        if (loginForm) {
            loginForm.classList.add("d-none");
        }

        if (registerForm) {
            registerForm.classList.remove("d-none");
        }

        if (tabLoginBtn) {
            tabLoginBtn.classList.remove("active");
        }

        if (tabRegisterBtn) {
            tabRegisterBtn.classList.add("active");
        }


        const firstInput =
            document.getElementById("regOwnerName");

        if (firstInput) {
            firstInput.focus();
        }

    }


    /* LOGIN */

    else {

        if (registerForm) {
            registerForm.classList.add("d-none");
        }

        if (loginForm) {
            loginForm.classList.remove("d-none");
        }

        if (tabRegisterBtn) {
            tabRegisterBtn.classList.remove("active");
        }

        if (tabLoginBtn) {
            tabLoginBtn.classList.add("active");
        }


        const firstInput =
            document.getElementById("username");

        if (firstInput) {
            firstInput.focus();
        }
    }
}


window.switchAuthTab = switchAuthTab;


/* ==========================================
   PASSWORD VISIBILITY TOGGLE (EYE ICON)
========================================== */

function togglePasswordVisibility(inputId, button) {
    const input = document.getElementById(inputId);
    if (!input || !button) return;

    const show = input.type === "password";
    input.type = show ? "text" : "password";
    button.setAttribute("aria-pressed", show ? "true" : "false");
    button.setAttribute("aria-label", show ? "Hide password" : "Show password");

    const openIcon = button.querySelector(".eye-icon-open");
    const closedIcon = button.querySelector(".eye-icon-closed");
    if (openIcon) openIcon.classList.toggle("d-none", show);
    if (closedIcon) closedIcon.classList.toggle("d-none", !show);
}

window.togglePasswordVisibility = togglePasswordVisibility;


/* ==========================================
   SHOW ERROR
========================================== */

function showAuthError(message) {

    const errBox =
        document.getElementById("authErrorMessage");

    const succBox =
        document.getElementById("authSuccessMessage");


    if (succBox) {
        succBox.classList.add("d-none");
    }


    if (errBox) {

        errBox.textContent = message;

        errBox.classList.remove("d-none");
    }
}


/* ==========================================
   SHOW SUCCESS
========================================== */

function showAuthSuccess(message) {

    const errBox =
        document.getElementById("authErrorMessage");

    const succBox =
        document.getElementById("authSuccessMessage");


    if (errBox) {
        errBox.classList.add("d-none");
    }


    if (succBox) {

        succBox.textContent = message;

        succBox.classList.remove("d-none");
    }
}


/* ==========================================
   LOGIN
========================================== */

const loginForm =
    document.getElementById("loginForm");


if (loginForm) {

    loginForm.addEventListener(
        "submit",
        async function (event) {

            event.preventDefault();


            const username =
                (
                    document.getElementById("username")
                    ?.value || ""
                ).trim();


            const password =
                document.getElementById("password")
                ?.value || "";


            const submitBtn =
                document.getElementById("loginSubmitBtn");


            /* Validation */

            if (!username || !password) {

                showAuthError(
                    "Please enter both username and password."
                );

                return;
            }


            /* Loading */

            if (submitBtn) {

                submitBtn.disabled = true;

                submitBtn.innerHTML =
                    `<span class="spinner-border spinner-border-sm me-2"></span>
                     Logging in...`;
            }


            try {

                const response =
                    await fetch(AUTH_LOGIN_URL, {

                        method: "POST",

                        headers: {
                            "Content-Type":
                                "application/json"
                        },

                        body: JSON.stringify({

                            username: username,

                            password: password

                        })

                    });


                /* SUCCESS */

                if (response.ok) {

                    const data =
                        await response.json();

                    // Profile data is loaded from this account's settings API.
                    // Clear the previous account's locally cached mill profile.
                    localStorage.removeItem("riceMillSettings");


                    /* Save session */

                    sessionStorage.setItem(
                        "riceMillLoggedIn",
                        "true"
                    );


                    if (data.access_token) {

                        sessionStorage.setItem(
                            "riceMillToken",
                            data.access_token
                        );
                    }


                    sessionStorage.setItem(
                        "riceMillUser",
                        JSON.stringify(data)
                    );

                    if (data.user_id != null) {
                        const savedProfile = localStorage.getItem(`riceMillSettings:${data.user_id}`);
                        if (savedProfile) localStorage.setItem("riceMillSettings", savedProfile);
                    }


                    /* Go Dashboard */

                    window.location.href =
                        "dashboard.html";

                    return;
                }


                /* BACKEND ERROR */

                const errData =
                    await response
                        .json()
                        .catch(() => ({}));


                showAuthError(
                    errData.detail ||
                    "Invalid username or password."
                );

            }


            catch (networkError) {

                console.error(
                    "Login backend error:",
                    networkError
                );


                /*
                   IMPORTANT:

                   No fake admin login here.

                   If FastAPI is offline,
                   show an error instead.
                */

                showAuthError(
                    "Cannot connect to the server. Please make sure FastAPI is running."
                );
            }


            finally {

                if (submitBtn) {

                    submitBtn.disabled = false;

                    submitBtn.textContent =
                        "Login";
                }
            }

        }
    );
}


/* ==========================================
   REGISTRATION
========================================== */

const registerForm =
    document.getElementById("registerForm");


if (registerForm) {

    registerForm.addEventListener(
        "submit",
        async function (event) {

            event.preventDefault();


            /* Get values */

            const millName =
                (
                    document.getElementById("regMillName")
                    ?.value || ""
                ).trim();


            const ownerName =
                (
                    document.getElementById("regOwnerName")
                    ?.value || ""
                ).trim();


            const email =
                (
                    document.getElementById("regEmail")
                    ?.value || ""
                ).trim();


            const phone =
                (
                    document.getElementById("regPhone")
                    ?.value || ""
                ).trim();


            const username =
                (
                    document.getElementById("regUsername")
                    ?.value || ""
                ).trim();


            const password =
                document.getElementById("regPassword")
                ?.value || "";


            const confirmPassword =
                document.getElementById("regConfirmPassword")
                ?.value || "";


            const submitBtn =
                document.getElementById("regSubmitBtn");


            /* ==========================================
               VALIDATION
            ========================================== */


            if (
                !millName ||
                !ownerName ||
                !email ||
                !phone ||
                !username ||
                !password ||
                !confirmPassword
            ) {

                showAuthError(
                    "Please fill out all required fields."
                );

                return;
            }


            /* Phone validation */

            const phonePattern =
                /^[0-9]{10}$/;


            if (!phonePattern.test(phone)) {

                showAuthError(
                    "Please enter a valid 10-digit phone number."
                );

                return;
            }


            /* Password validation */

            if (password.length < 8) {

                showAuthError(
                    "Password must be at least 8 characters long."
                );

                return;
            }


            /* Confirm password */

            if (password !== confirmPassword) {

                showAuthError(
                    "Passwords do not match!"
                );

                return;
            }


            /* ==========================================
               LOADING
            ========================================== */

            if (submitBtn) {

                submitBtn.disabled = true;

                submitBtn.innerHTML =
                    `<span class="spinner-border spinner-border-sm me-2"></span>
                     Creating Account...`;
            }


            /* ==========================================
               REGISTRATION DATA
            ========================================== */

            const registrationPayload = {

                mill_name: millName,

                owner_name: ownerName,

                email: email,

                phone: phone,

                username: username,

                password: password

            };


            try {

                const response =
                    await fetch(
                        AUTH_REGISTER_URL,
                        {

                            method: "POST",

                            headers: {
                                "Content-Type":
                                    "application/json"
                            },

                            body:
                                JSON.stringify(
                                    registrationPayload
                                )
                        }
                    );


                /* ======================================
                   REGISTRATION SUCCESS
                ====================================== */

                if (response.ok) {

                    const data =
                        await response.json();


                    /* ==================================
                       SAVE MILL PROFILE

                       IMPORTANT:
                       This is USER'S mill information.

                       It does NOT change the
                       application name.
                    ================================== */

                    const millSettings = {

                        millName: millName,

                        ownerName: ownerName,

                        ownerEmail: email,

                        ownerPhone: phone

                    };


                    localStorage.setItem(
                        "riceMillSettings",
                        JSON.stringify(millSettings)
                    );


                    localStorage.setItem(
                        "millSetupDone",
                        "true"
                    );


                    /* ==================================
                       SAVE LOGIN SESSION
                    ================================== */

                    sessionStorage.setItem(
                        "riceMillLoggedIn",
                        "true"
                    );


                    if (data.access_token) {

                        sessionStorage.setItem(
                            "riceMillToken",
                            data.access_token
                        );
                    }


                    sessionStorage.setItem(
                        "riceMillUser",
                        JSON.stringify(data)
                    );

                    if (data.user_id != null) {
                        localStorage.setItem(
                            `riceMillSettings:${data.user_id}`,
                            JSON.stringify(millSettings)
                        );
                    }


                    /* Success message */

                    showAuthSuccess(
                        "Registration successful! Redirecting to Dashboard..."
                    );


                    /* Dashboard */

                    setTimeout(
                        function () {

                            window.location.href =
                                "dashboard.html";

                        },
                        900
                    );


                    return;
                }


                /* ======================================
                   REGISTRATION ERROR
                ====================================== */

                const errData =
                    await response
                        .json()
                        .catch(() => ({}));


                showAuthError(
                    errData.detail ||
                    "Registration failed. Please try again."
                );

            }


            catch (networkError) {

                console.error(
                    "Registration backend error:",
                    networkError
                );


                /*
                   DO NOT create a fake/local account
                   when FastAPI is offline.

                   The account should be stored in
                   SQLite through FastAPI.
                */

                showAuthError(
                    "Cannot connect to the server. Please make sure FastAPI is running."
                );
            }


            finally {

                if (submitBtn) {

                    submitBtn.disabled = false;

                    submitBtn.textContent =
                        "Create Account & Start";
                }
            }

        }
    );
}


/* ==========================================
   FORGOT PASSWORD / RESET PASSWORD
========================================== */

function openForgotPasswordView() {
    const loginFormEl = document.getElementById("loginForm");
    const registerFormEl = document.getElementById("registerForm");
    const forgotContainer = document.getElementById("forgotPasswordContainer");
    const forgotEmailForm = document.getElementById("forgotEmailForm");
    const resetPasswordForm = document.getElementById("resetPasswordForm");
    const errBox = document.getElementById("authErrorMessage");
    const succBox = document.getElementById("authSuccessMessage");

    if (errBox) errBox.classList.add("d-none");
    if (succBox) succBox.classList.add("d-none");
    if (loginFormEl) loginFormEl.classList.add("d-none");
    if (registerFormEl) registerFormEl.classList.add("d-none");
    if (forgotContainer) forgotContainer.classList.remove("d-none");
    if (forgotEmailForm) forgotEmailForm.classList.remove("d-none");
    if (resetPasswordForm) resetPasswordForm.classList.add("d-none");

    const forgotInput = document.getElementById("forgotEmail");
    if (forgotInput) forgotInput.focus();
}

window.openForgotPasswordView = openForgotPasswordView;

function showResetCodeStep(emailValue) {
    const loginFormEl = document.getElementById("loginForm");
    const registerFormEl = document.getElementById("registerForm");
    const forgotContainer = document.getElementById("forgotPasswordContainer");
    const forgotEmailForm = document.getElementById("forgotEmailForm");
    const resetPasswordForm = document.getElementById("resetPasswordForm");

    if (loginFormEl) loginFormEl.classList.add("d-none");
    if (registerFormEl) registerFormEl.classList.add("d-none");
    if (forgotContainer) forgotContainer.classList.remove("d-none");
    if (forgotEmailForm) forgotEmailForm.classList.add("d-none");
    if (resetPasswordForm) resetPasswordForm.classList.remove("d-none");

    const resetEmailInput = document.getElementById("resetEmail");
    const forgotEmailVal = (document.getElementById("forgotEmail")?.value || "").trim();
    if (resetEmailInput) {
        resetEmailInput.value = emailValue || forgotEmailVal || resetEmailInput.value || "";
    }
    const codeInput = document.getElementById("resetCode");
    if (codeInput) codeInput.focus();
}

window.showResetCodeStep = showResetCodeStep;

const forgotEmailFormEl = document.getElementById("forgotEmailForm");
if (forgotEmailFormEl) {
    forgotEmailFormEl.addEventListener("submit", async function (event) {
        event.preventDefault();
        const email = (document.getElementById("forgotEmail")?.value || "").trim().toLowerCase();
        const sendBtn = document.getElementById("forgotSendBtn");

        if (!email || !email.includes("@")) {
            showAuthError("Please enter a valid registered email address.");
            return;
        }

        if (sendBtn) {
            sendBtn.disabled = true;
            sendBtn.innerHTML = `<span class="spinner-border spinner-border-sm me-2"></span>Sending code...`;
        }

        try {
            const response = await fetch(AUTH_FORGOT_URL, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email })
            });
            const data = await response.json().catch(() => ({}));
            if (response.ok) {
                showResetCodeStep(email);
                showAuthSuccess(data.message || "Reset code sent to your email. Please check your inbox.");
            } else {
                showAuthError(data.detail || "Unable to send reset code. Please check your email.");
            }
        } catch (err) {
            console.error("Forgot password error:", err);
            showAuthError("Cannot connect to the server. Please make sure FastAPI is running.");
        } finally {
            if (sendBtn) {
                sendBtn.disabled = false;
                sendBtn.textContent = "Send Reset Code";
            }
        }
    });
}

const resetPasswordFormEl = document.getElementById("resetPasswordForm");
if (resetPasswordFormEl) {
    resetPasswordFormEl.addEventListener("submit", async function (event) {
        event.preventDefault();
        const email = (document.getElementById("resetEmail")?.value || "").trim().toLowerCase();
        const code = (document.getElementById("resetCode")?.value || "").trim();
        const newPassword = document.getElementById("resetNewPassword")?.value || "";
        const confirmPassword = document.getElementById("resetConfirmPassword")?.value || "";
        const resetBtn = document.getElementById("resetPasswordBtn");

        if (!email || !email.includes("@")) {
            showAuthError("Please enter your registered email address.");
            return;
        }
        if (!code) {
            showAuthError("Please enter the 6-digit reset code from your email.");
            return;
        }
        if (newPassword.length < 8) {
            showAuthError("New password must be at least 8 characters long.");
            return;
        }
        if (newPassword !== confirmPassword) {
            showAuthError("Passwords do not match!");
            return;
        }

        if (resetBtn) {
            resetBtn.disabled = true;
            resetBtn.innerHTML = `<span class="spinner-border spinner-border-sm me-2"></span>Resetting...`;
        }

        try {
            const response = await fetch(AUTH_RESET_URL, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email, code, new_password: newPassword })
            });
            const data = await response.json().catch(() => ({}));
            if (response.ok) {
                resetPasswordFormEl.reset();
                switchAuthTab("login");
                showAuthSuccess(data.message || "Password reset successful! You can now log in.");
            } else {
                showAuthError(data.detail || "Invalid or expired reset code.");
            }
        } catch (err) {
            console.error("Reset password error:", err);
            showAuthError("Cannot connect to the server. Please make sure FastAPI is running.");
        } finally {
            if (resetBtn) {
                resetBtn.disabled = false;
                resetBtn.textContent = "Reset Password";
            }
        }
    });
}
