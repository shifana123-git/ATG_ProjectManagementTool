const dns = require("node:dns");
dns.setServers(["8.8.8.8", "8.8.4.4"]);

const http = require("node:http");
const express = require("express");
const cors = require("cors");
const { Server } = require("socket.io");

require("dotenv").config();

const connectDB = require("./config/db");

const authRoutes = require("./routes/authRoutes");
const userRoutes = require("./routes/userRoutes");
const workspaceRoutes = require("./routes/workspaceRoutes");
const projectRoutes = require("./routes/projectRoutes");
const taskRoutes = require("./routes/taskRoutes");
const notificationRoutes = require("./routes/notificationRoutes");

const app = express();
const PORT = process.env.PORT || 5000;

// HTTP server
const server = http.createServer(app);

// Socket.IO server
const io = new Server(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
});
app.set("io", io);
// Middleware
app.use(cors());
app.use(express.json());

// REST API routes
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/workspaces", workspaceRoutes);
app.use("/api/projects", projectRoutes);
app.use("/api/tasks", taskRoutes);
app.use("/api/notifications", notificationRoutes);

// Socket.IO event handlers
require("./sockets/socketHandler")(io);

// Health check
app.get("/api/health", (req, res) => {
    res.status(200).json({
        success: true,
        message: "VELORA API is running"
    });
});

// Connect MongoDB and start server
connectDB()
    .then(() => {
        server.listen(PORT, () => {
            console.log(`VELORA server running on port ${PORT}`);
            console.log("Socket.IO server initialized successfully");
        });
    })
    .catch((error) => {
        console.error("MongoDB connection failed:", error.message);
        process.exit(1);
    });