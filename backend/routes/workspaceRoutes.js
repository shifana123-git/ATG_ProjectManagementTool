const express = require("express");
const router = express.Router();

const { protect } = require("../middleware/authMiddleware");

const {
    createWorkspace,
    getMyWorkspaces,
    getWorkspaceById,
    updateWorkspace,
    getWorkspaceMembers,
    addWorkspaceMember,
    removeWorkspaceMember
} = require("../controllers/workspaceController");

router.post("/", protect, createWorkspace);
router.get("/", protect, getMyWorkspaces);

router.get("/:id/members", protect, getWorkspaceMembers);
router.post("/:id/members", protect, addWorkspaceMember);
router.delete("/:id/members/:userId", protect, removeWorkspaceMember);

router.get("/:id", protect, getWorkspaceById);
router.put("/:id", protect, updateWorkspace);

module.exports = router;