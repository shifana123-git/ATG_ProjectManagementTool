const form = document.getElementById("authForm");
const errorBox = document.getElementById("authError");
const submitButton = form.querySelector("button[type='submit']");
const mode = form.dataset.mode;
const originalLabel = submitButton.textContent;

const API_URL = window.VELORA_CONFIG.AUTH_API_URL;

form.addEventListener("submit", async (event) => {
    event.preventDefault();

    errorBox.textContent = "";
    submitButton.disabled = true;
    submitButton.textContent = "Please wait...";

    const payload = {
        email: document.getElementById("email").value.trim(),
        password: document.getElementById("password").value
    };

    if (mode === "register") {
        payload.name = document.getElementById("name").value.trim();
    }

    try {
        const response = await fetch(`${API_URL}/${mode}`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(payload)
        });

        const data = await response.json();

        if (!response.ok || data.success === false) {
            throw new Error(data.message || "Authentication failed.");
        }

        if (mode === "register") {
            window.location.href = "login.html";
            return;
        }

        if (!data.token) {
            throw new Error("Login response did not include a token.");
        }

        localStorage.setItem("token", data.token);
        window.location.href = "dashboard.html";

    } catch (error) {
        errorBox.textContent = error.message === "Failed to fetch"
            ? "Cannot connect to the backend. Check that it is running."
            : error.message;
    } finally {
        submitButton.disabled = false;
        submitButton.textContent = originalLabel;
    }
});