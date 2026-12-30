// ========================================
// ENVIRONMENT CONFIGURATION
// ========================================

require("dotenv").config();

const dns = require("node:dns");

// Keep the custom DNS workaround for local development.
// Use the hosting provider's DNS in production.
if (process.env.NODE_ENV !== "production") {
    dns.setServers(["8.8.8.8", "8.8.4.4"]);
}

const http = require("node:http");
const express = require("express");
const cors = require("cors");
const { Server } = require("socket.io");

const connectDB = require("./config/db");

// ROUTES
const authRoutes = require("./routes/authRoutes");
const userRoutes = require("./routes/userRoutes");
const workspaceRoutes = require("./routes/workspaceRoutes");
const projectRoutes = require("./routes/projectRoutes");
const taskRoutes = require("./routes/taskRoutes");
const notificationRoutes = require("./routes/notificationRoutes");

const app = express();
const PORT = process.env.PORT || 5000;

// ========================================
// ALLOWED FRONTEND ORIGINS
// ========================================

const allowedOrigins = [
    process.env.CLIENT_URL || "",
    ...(process.env.FRONTEND_URL || "").split(","),

 ...(process.env.NODE_ENV !== "production"
    ? [
        "http://localhost:5500",
        "http://127.0.0.1:5500",
        "http://localhost:8000",
        "http://127.0.0.1:8000"
    ]
    : [])
]
    .map(origin => origin.trim())
    .filter(Boolean);

// CORS CONFIGURATION
const corsOptions = {
    origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) {
            return callback(null, true);
        }

        return callback(
            new Error(`CORS blocked for origin: ${origin}`)
        );
    },

    methods: [
        "GET",
        "POST",
        "PUT",
        "PATCH",
        "DELETE",
        "OPTIONS"
    ],

    allowedHeaders: [
        "Content-Type",
        "Authorization"
    ]
};

// ========================================
// HTTP AND SOCKET.IO SERVER
// ========================================

const server = http.createServer(app);

const io = new Server(server, {
    cors: corsOptions
});

app.set("io", io);

// ========================================
// MIDDLEWARE
// ========================================

app.use(cors(corsOptions));
app.use(express.json());

// ========================================
// REST API ROUTES
// ========================================

app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/workspaces", workspaceRoutes);
app.use("/api/projects", projectRoutes);
app.use("/api/tasks", taskRoutes);
app.use("/api/notifications", notificationRoutes);

// ========================================
// SOCKET.IO EVENTS
// ========================================

require("./sockets/socketHandler")(io);

// ========================================
// HEALTH CHECK
// ========================================

app.get("/api/health", (req, res) => {
    res.status(200).json({
        success: true,
        message: "VELORA API is running"
    });
});

// ========================================
// START SERVER
// ========================================

connectDB()
    .then(() => {
        server.listen(PORT, "0.0.0.0", () => {
    console.log(`VELORA server running on port ${PORT}`);
    console.log("Socket.IO server initialized successfully");
    console.log("Allowed frontend origins:", allowedOrigins);
});
    })
    .catch(error => {
        console.error(
            "MongoDB connection failed:",
            error.message
        );

        process.exit(1);
    });