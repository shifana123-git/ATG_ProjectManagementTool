
const express = require("express");
const router = express.Router();

const { protect } = require("../middleware/authMiddleware");

const {
    createProject,
    getWorkspaceProjects,
    getProjectById,
    updateProject,
    deleteProject
} = require("../controllers/projectController");

router.use(protect);

router.post("/", createProject);
router.get("/workspace/:workspaceId", getWorkspaceProjects);
router.get("/:id", getProjectById);
router.put("/:id", updateProject);
router.delete("/:id", deleteProject);

module.exports = router;
