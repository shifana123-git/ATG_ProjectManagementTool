
const mongoose = require("mongoose");
const Project = require("../models/Project");
const Workspace = require("../models/Workspace");

// Check workspace membership
const getWorkspaceAccess = async (workspaceId, userId) => {
    if (!mongoose.isValidObjectId(workspaceId)) {
        return { error: "Invalid workspace ID.", status: 400 };
    }

    const workspace = await Workspace.findOne({
        _id: workspaceId,
        "members.user": userId
    });

    if (!workspace) {
        return { error: "Workspace not found or access denied.", status: 404 };
    }

    const member = workspace.members.find(
        item => item.user.equals(userId)
    );

    return { workspace, role: member.role };
};

// Create project
const createProject = async (req, res) => {
    try {
        const {
            name,
            description,
            workspace,
            priority,
            startDate,
            dueDate
        } = req.body;

        if (typeof name !== "string" || !name.trim()) {
            return res.status(400).json({
                success: false,
                message: "Project name is required."
            });
        }

        const access = await getWorkspaceAccess(
            workspace,
            req.user._id
        );

        if (access.error) {
            return res.status(access.status).json({
                success: false,
                message: access.error
            });
        }

        if (!["Owner", "Admin"].includes(access.role)) {
            return res.status(403).json({
                success: false,
                message: "Only workspace Owners and Admins can create projects."
            });
        }

        const project = await Project.create({
            name: name.trim(),
            description,
            workspace: access.workspace._id,
            createdBy: req.user._id,
            priority,
            startDate: startDate || null,
            dueDate: dueDate || null
        });

        return res.status(201).json({
            success: true,
            message: "Project created successfully.",
            project
        });

    } catch (error) {
        return res.status(400).json({
            success: false,
            message: error.name === "ValidationError"
                ? error.message
                : "Failed to create project."
        });
    }
};

// Get projects in a workspace
const getWorkspaceProjects = async (req, res) => {
    try {
        const access = await getWorkspaceAccess(
            req.params.workspaceId,
            req.user._id
        );

        if (access.error) {
            return res.status(access.status).json({
                success: false,
                message: access.error
            });
        }

        const projects = await Project.find({
            workspace: access.workspace._id
        })
        .populate("createdBy", "name email")
        .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: projects.length,
            projects
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Failed to fetch projects."
        });
    }
};

// Get one project
const getProjectById = async (req, res) => {
    try {
        const project = await Project.findById(req.params.id)
            .populate("createdBy", "name email");

        if (!project) {
            return res.status(404).json({
                success: false,
                message: "Project not found."
            });
        }

        const access = await getWorkspaceAccess(
            project.workspace,
            req.user._id
        );

        if (access.error) {
            return res.status(access.status).json({
                success: false,
                message: access.error
            });
        }

        return res.status(200).json({
            success: true,
            project
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Failed to fetch project."
        });
    }
};

// Update project
const updateProject = async (req, res) => {
    try {
        const project = await Project.findById(req.params.id);

        if (!project) {
            return res.status(404).json({
                success: false,
                message: "Project not found."
            });
        }

        const access = await getWorkspaceAccess(
            project.workspace,
            req.user._id
        );

        if (access.error) {
            return res.status(access.status).json({
                success: false,
                message: access.error
            });
        }

        if (!["Owner", "Admin"].includes(access.role)) {
            return res.status(403).json({
                success: false,
                message: "You cannot update this project."
            });
        }

        const allowedFields = [
            "name",
            "description",
            "status",
            "priority",
            "startDate",
            "dueDate"
        ];

        for (const field of allowedFields) {
            if (req.body[field] !== undefined) {
                project[field] = req.body[field];
            }
        }

        await project.save();

        return res.status(200).json({
            success: true,
            message: "Project updated successfully.",
            project
        });

    } catch (error) {
        return res.status(400).json({
            success: false,
            message: error.name === "ValidationError"
                ? error.message
                : "Failed to update project."
        });
    }
};

// Delete project
const deleteProject = async (req, res) => {
    try {
        const project = await Project.findById(req.params.id);

        if (!project) {
            return res.status(404).json({
                success: false,
                message: "Project not found."
            });
        }

        const access = await getWorkspaceAccess(
            project.workspace,
            req.user._id
        );

        if (access.error) {
            return res.status(access.status).json({
                success: false,
                message: access.error
            });
        }

        if (!["Owner", "Admin"].includes(access.role)) {
            return res.status(403).json({
                success: false,
                message: "You cannot delete this project."
            });
        }

        await project.deleteOne();

        return res.status(200).json({
            success: true,
            message: "Project deleted successfully."
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Failed to delete project."
        });
    }
};

module.exports = {
    createProject,
    getWorkspaceProjects,
    getProjectById,
    updateProject,
    deleteProject
};
