
const mongoose = require("mongoose");
const Notification = require("../models/Notification");
const Workspace = require("../models/Workspace");

// ========================================
// GET MY NOTIFICATIONS
// ========================================

const getMyNotifications = async (req, res) => {
    try {
        const notifications = await Notification.find({
            recipient: req.user._id
        })
            .populate("sender", "name avatar")
            .populate("task", "title")
            .populate("workspace", "name")
            .sort({ createdAt: -1 })
            .limit(50);

        const unreadCount = await Notification.countDocuments({
            recipient: req.user._id,
            isRead: false
        });

        return res.status(200).json({
            success: true,
            notifications,
            unreadCount
        });

    } catch (error) {
        console.error("Get notifications:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch notifications."
        });
    }
};

// ========================================
// MARK NOTIFICATION AS READ
// ========================================

const markNotificationAsRead = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid notification ID."
            });
        }

        const notification = await Notification.findOneAndUpdate(
            {
                _id: id,
                recipient: req.user._id
            },
            {
                isRead: true
            },
            {
                new: true
            }
        );

        if (!notification) {
            return res.status(404).json({
                success: false,
                message: "Notification not found."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Notification marked as read.",
            notification
        });

    } catch (error) {
        console.error("Mark notification as read:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to update notification."
        });
    }
};

// ========================================
// MARK ALL NOTIFICATIONS AS READ
// ========================================

const markAllNotificationsAsRead = async (req, res) => {
    try {
        await Notification.updateMany(
            {
                recipient: req.user._id,
                isRead: false
            },
            {
                isRead: true
            }
        );

        return res.status(200).json({
            success: true,
            message: "All notifications marked as read."
        });

    } catch (error) {
        console.error("Mark all notifications as read:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to update notifications."
        });
    }
};

module.exports = {
    getMyNotifications,
    markNotificationAsRead,
    markAllNotificationsAsRead
};
