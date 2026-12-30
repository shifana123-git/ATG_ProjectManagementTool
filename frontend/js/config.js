// ========================================
// VELORA FRONTEND CONFIGURATION
// ========================================

(() => {

    const localHosts = [
        "localhost",
        "127.0.0.1"
    ];

    const isLocal = localHosts.includes(
        window.location.hostname
    );

    const BACKEND_URL = isLocal
        ? "http://localhost:5000"
        : "https://velora-api-7ez7.onrender.com";

    window.VELORA_CONFIG = Object.freeze({

        API_BASE_URL: `${BACKEND_URL}/api`,

        AUTH_API_URL: `${BACKEND_URL}/api/auth`,

        SOCKET_URL: BACKEND_URL

    });

    console.log(
        "VELORA environment:",
        isLocal ? "Local Development" : "Production"
    );

})();