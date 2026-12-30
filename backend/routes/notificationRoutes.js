const express = require("express");
const router = express.Router();

const {
    getMyNotifications,
    markNotificationAsRead,
    markAllNotificationsAsRead
} = require("../controllers/notificationController");

const { protect } = require("../middleware/authMiddleware");

router.use(protect);

// Get all my notifications
router.get("/", getMyNotifications);

// Mark all notifications as read
router.put("/read-all", markAllNotificationsAsRead);

// Mark one notification as read
router.put("/:id/read", markNotificationAsRead);

module.exports = router;