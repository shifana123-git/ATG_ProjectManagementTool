
const express = require("express");
const router = express.Router();

const { protect } = require("../middleware/authMiddleware");

const {
    getProfile,
    updateProfile
} = require("../controllers/userController");

// Get authenticated user profile
router.get("/profile", protect, getProfile);

// Update authenticated user profile
router.put("/profile", protect, updateProfile);

module.exports = router;
