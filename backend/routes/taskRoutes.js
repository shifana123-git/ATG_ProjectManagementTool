
const express = require("express");
const router = express.Router();

const { protect } = require("../middleware/authMiddleware");

const {
    createTask,
    getWorkspaceTasks,
    getMyTasks,
    getTaskById,
    updateTask,
    deleteTask,
    addTaskComment,
    deleteTaskComment
} = require("../controllers/taskController");

// Protect all task routes
router.use(protect);

// Create task
router.post("/", createTask);

// Get tasks assigned to logged-in user
router.get("/my-tasks", getMyTasks);

// Get all tasks in a workspace
router.get("/workspace/:workspaceId", getWorkspaceTasks);

// Add comment to task
router.post("/:id/comments", addTaskComment);

// Delete task comment
router.delete("/:id/comments/:commentId", deleteTaskComment);

// Get individual task
router.get("/:id", getTaskById);

// Update task
router.put("/:id", updateTask);

// Delete task
router.delete("/:id", deleteTask);

module.exports = router;
