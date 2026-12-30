
const Workspace = require("../models/Workspace");
const User = require("../models/User");
const mongoose = require("mongoose");

// ========================================
// CREATE WORKSPACE
// ========================================

const createWorkspace = async (req, res) => {
    try {
        const { name, description = "" } = req.body;

        if (
            typeof name !== "string" ||
            !name.trim() ||
            name.trim().length < 2 ||
            name.trim().length > 80
        ) {
            return res.status(400).json({
                success: false,
                message: "Workspace name must contain 2 to 80 characters."
            });
        }

        if (typeof description !== "string" || description.length > 500) {
            return res.status(400).json({
                success: false,
                message: "Invalid workspace description."
            });
        }

        const workspace = await Workspace.create({
            name: name.trim(),
            description: description.trim(),
            owner: req.user._id,
            members: [
                {
                    user: req.user._id,
                    role: "Owner"
                }
            ]
        });

        return res.status(201).json({
            success: true,
            message: "Workspace created successfully.",
            workspace
        });

    } catch (error) {
        console.error("Create workspace:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to create workspace."
        });
    }
};

// ========================================
// GET MY WORKSPACES
// ========================================


const getMyWorkspaces = async (req, res) => {
    try {
        const workspaces = await Workspace.find({
            "members.user": req.user._id
        })
        .populate({
            path: "members.user",
            select: "name email avatar"
        })
        .sort({ createdAt: -1 });
                 return res.status(200).json({
            success: true,
            count: workspaces.length,
            workspaces
        });

    } catch (error) {
        console.error("Get workspaces:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch workspaces."
        });
    }
};

// ========================================
// GET WORKSPACE DETAILS
// ========================================

const getWorkspaceById = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid workspace ID."
            });
        }

        const workspace = await Workspace.findOne({
            _id: id,
            "members.user": req.user._id
        }).populate("members.user", "name email avatar");

        if (!workspace) {
            return res.status(404).json({
                success: false,
                message: "Workspace not found."
            });
        }

        return res.status(200).json({
            success: true,
            workspace
        });

    } catch (error) {
        console.error("Get workspace details:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch workspace."
        });
    }
};

// ========================================
// UPDATE WORKSPACE
// ========================================

const updateWorkspace = async (req, res) => {
    try {
        const { id } = req.params;
        const { name, description } = req.body;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid workspace ID."
            });
        }

        const workspace = await Workspace.findOne({
            _id: id,
            members: {
                $elemMatch: {
                    user: req.user._id,
                    role: { $in: ["Owner", "Admin"] }
                }
            }
        });

        if (!workspace) {
            return res.status(404).json({
                success: false,
                message: "Workspace not found or access denied."
            });
        }

        if (name !== undefined) {
            if (
                typeof name !== "string" ||
                name.trim().length < 2 ||
                name.trim().length > 80
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Workspace name must contain 2 to 80 characters."
                });
            }

            workspace.name = name.trim();
        }

        if (description !== undefined) {
            if (
                typeof description !== "string" ||
                description.length > 500
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid workspace description."
                });
            }

            workspace.description = description.trim();
        }

        await workspace.save();

        return res.status(200).json({
            success: true,
            message: "Workspace updated successfully.",
            workspace
        });

    } catch (error) {
        console.error("Update workspace:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to update workspace."
        });
    }
};

// ========================================
// GET WORKSPACE MEMBERS
// ========================================

const getWorkspaceMembers = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid workspace ID."
            });
        }

        const workspace = await Workspace.findOne({
            _id: id,
            "members.user": req.user._id
        }).populate("members.user", "name email avatar");

        if (!workspace) {
            return res.status(404).json({
                success: false,
                message: "Workspace not found."
            });
        }

        return res.status(200).json({
            success: true,
            members: workspace.members
        });

    } catch (error) {
        console.error("Get workspace members:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch members."
        });
    }
};

// ========================================
// ADD WORKSPACE MEMBER
// ========================================

const addWorkspaceMember = async (req, res) => {
    try {
        const { id } = req.params;
        const { email, role = "Member" } = req.body;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid workspace ID."
            });
        }

        if (
            typeof email !== "string" ||
            !email.trim() ||
            !["Member", "Admin"].includes(role)
        ) {
            return res.status(400).json({
                success: false,
                message: "Provide a valid email and role."
            });
        }

        const workspace = await Workspace.findById(id);

        if (!workspace) {
            return res.status(404).json({
                success: false,
                message: "Workspace not found."
            });
        }

        const actor = workspace.members.find(member =>
            member.user.equals(req.user._id)
        );

        if (
            !actor ||
            !["Owner", "Admin"].includes(actor.role) ||
            (role === "Admin" && actor.role !== "Owner")
        ) {
            return res.status(403).json({
                success: false,
                message: "You cannot add this member."
            });
        }

        const user = await User.findOne({
            email: email.trim().toLowerCase()
        });

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "Registered user not found."
            });
        }

        const updated = await Workspace.findOneAndUpdate(
            {
                _id: id,
                "members.user": { $ne: user._id },
                members: {
                    $elemMatch: {
                        user: req.user._id,
                        role: role === "Admin"
                            ? "Owner"
                            : { $in: ["Owner", "Admin"] }
                    }
                }
            },
            {
                $push: {
                    members: {
                        user: user._id,
                        role
                    }
                }
            },
            {
                new: true,
                runValidators: true
            }
        ).populate("members.user", "name email avatar");

        if (!updated) {
            return res.status(409).json({
                success: false,
                message: "Member already exists or access has changed."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Member added successfully.",
            members: updated.members
        });

    } catch (error) {
        console.error("Add workspace member:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to add member."
        });
    }
};

// ========================================
// REMOVE WORKSPACE MEMBER
// ========================================

const removeWorkspaceMember = async (req, res) => {
    try {
        const { id, userId } = req.params;

        if (
            !mongoose.isValidObjectId(id) ||
            !mongoose.isValidObjectId(userId)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid ID."
            });
        }

        const workspace = await Workspace.findById(id);

        if (!workspace) {
            return res.status(404).json({
                success: false,
                message: "Workspace not found."
            });
        }

        const actor = workspace.members.find(member =>
            member.user.equals(req.user._id)
        );

        const target = workspace.members.find(member =>
            member.user.equals(userId)
        );

        if (!target) {
            return res.status(404).json({
                success: false,
                message: "Member not found."
            });
        }

        if (
            !actor ||
            !["Owner", "Admin"].includes(actor.role) ||
            target.role === "Owner" ||
            (actor.role === "Admin" && target.role !== "Member")
        ) {
            return res.status(403).json({
                success: false,
                message: "You cannot remove this member."
            });
        }

        const updated = await Workspace.findOneAndUpdate(
            {
                _id: id,
                $and: [
                    {
                        members: {
                            $elemMatch: {
                                user: req.user._id,
                                role: actor.role
                            }
                        }
                    },
                    {
                        members: {
                            $elemMatch: {
                                user: userId,
                                role: actor.role === "Owner"
                                    ? { $in: ["Admin", "Member"] }
                                    : "Member"
                            }
                        }
                    }
                ]
            },
            {
                $pull: {
                    members: {
                        user: userId
                    }
                }
            },
            {
                new: true
            }
        ).populate("members.user", "name email avatar");

        if (!updated) {
            return res.status(409).json({
                success: false,
                message: "Workspace membership has changed."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Member removed successfully.",
            members: updated.members
        });

    } catch (error) {
        console.error("Remove workspace member:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to remove member."
        });
    }
};

// ========================================
// EXPORT CONTROLLERS
// ========================================

module.exports = {
    createWorkspace,
    getMyWorkspaces,
    getWorkspaceById,
    updateWorkspace,
    getWorkspaceMembers,
    addWorkspaceMember,
    removeWorkspaceMember
};
