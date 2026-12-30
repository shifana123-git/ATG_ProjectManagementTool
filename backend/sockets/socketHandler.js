const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");

const User = require("../models/User");
const Workspace = require("../models/Workspace");

module.exports = (io) => {

    // ========================================
    // SOCKET.IO JWT AUTHENTICATION
    // ========================================

    io.use(async (socket, next) => {
        try {
            const token = socket.handshake.auth?.token;

            if (!token) {
                return next(new Error("Authentication required."));
            }

            const decoded = jwt.verify(
                token,
                process.env.JWT_SECRET
            );

            if (!decoded.id || !mongoose.isValidObjectId(decoded.id)) {
                return next(new Error("Invalid authentication token."));
            }

            const user = await User.findById(decoded.id)
                .select("_id name email avatar");

            if (!user) {
                return next(new Error("User not found."));
            }

            socket.data.user = {
                id: user._id.toString(),
                name: user.name,
                email: user.email
            };

            next();

        } catch (error) {
            console.error("Socket authentication error:", error.message);

            next(new Error("Invalid or expired authentication token."));
        }
    });


    // ========================================
    // SOCKET CONNECTION
    // ========================================

    io.on("connection", (socket) => {

        console.log(
            `Socket connected: ${socket.data.user.name}`
        );


        // ========================================
        // JOIN WORKSPACE ROOM
        // ========================================

        socket.on("workspace:join", async (workspaceId, acknowledge) => {

            const respond = typeof acknowledge === "function"
                ? acknowledge
                : () => {};

            try {
                if (!mongoose.isValidObjectId(workspaceId)) {
                    return respond({
                        success: false,
                        message: "Invalid workspace ID."
                    });
                }

                const isMember = await Workspace.exists({
                    _id: workspaceId,
                    $or: [
                        { owner: socket.data.user.id },
                        { "members.user": socket.data.user.id }
                    ]
                });

                if (!isMember) {
                    return respond({
                        success: false,
                        message: "You are not a member of this workspace."
                    });
                }

                const room = `workspace:${workspaceId}`;

                await socket.join(room);

                respond({
                    success: true,
                    message: "Joined workspace successfully."
                });

            } catch (error) {
                console.error("Workspace socket join error:", error);

                respond({
                    success: false,
                    message: "Unable to join workspace."
                });
            }
        });


        // ========================================
        // LEAVE WORKSPACE ROOM
        // ========================================

        socket.on("workspace:leave", (workspaceId, acknowledge) => {

            const respond = typeof acknowledge === "function"
                ? acknowledge
                : () => {};

            if (!mongoose.isValidObjectId(workspaceId)) {
                return respond({
                    success: false,
                    message: "Invalid workspace ID."
                });
            }

            socket.leave(`workspace:${workspaceId}`);

            respond({
                success: true,
                message: "Left workspace successfully."
            });
        });


        // ========================================
        // SOCKET DISCONNECTION
        // ========================================

        socket.on("disconnect", (reason) => {

            console.log(
                `Socket disconnected: ${socket.data.user.name} (${reason})`
            );

        });

    });

};