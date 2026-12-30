
const mongoose = require("mongoose");
const Task = require("../models/Task");
const Project = require("../models/Project");
const Workspace = require("../models/Workspace");
const User = require("../models/User");
const Notification = require("../models/Notification");

// ========================================
// WORKSPACE ACCESS
// ========================================

const getWorkspaceAccess = async (workspaceId, userId) => {
    if (!mongoose.isValidObjectId(workspaceId)) {
        return { error: "Invalid workspace ID.", status: 400 };
    }

    const workspace = await Workspace.findOne({
        _id: workspaceId,
        "members.user": userId
    });

    if (!workspace) {
        return {
            error: "Workspace not found or access denied.",
            status: 404
        };
    }

    const member = workspace.members.find(item =>
        item.user.equals(userId)
    );

    return { workspace, role: member.role };
};

// ========================================
// VALIDATE PROJECT
// ========================================

const validateProject = async (projectId, workspaceId) => {
    if (!mongoose.isValidObjectId(projectId)) {
        return null;
    }

    return Project.findOne({
        _id: projectId,
        workspace: workspaceId
    });
};

// ========================================
// VALIDATE ASSIGNEE
// ========================================

const validateAssignee = async (userId, workspaceId) => {
    if (!userId) return null;

    if (!mongoose.isValidObjectId(userId)) {
        return false;
    }

    const workspace = await Workspace.findOne({
        _id: workspaceId,
        "members.user": userId
    });

    return workspace ? userId : false;
};

// ========================================
// POPULATE TASK
// ========================================

const populateTask = (query) => {
    return query
        .populate("project", "name status")
        .populate("assignedTo", "name email avatar")
        .populate("createdBy", "name email avatar")
        .populate("comments.author", "name email avatar");
};

// ========================================
// CREATE TASK
// ========================================

const createTask = async (req, res) => {
    try {
        const {
            title,
            description,
            workspace,
            project,
            assignedTo,
            status,
            priority,
            dueDate
        } = req.body;

        if (
            typeof title !== "string" ||
            !title.trim() ||
            title.trim().length > 150
        ) {
            return res.status(400).json({
                success: false,
                message: "Task title must contain 1 to 150 characters."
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

        const validProject = await validateProject(
            project,
            access.workspace._id
        );

        if (!validProject) {
            return res.status(400).json({
                success: false,
                message: "Select a valid project in this workspace."
            });
        }

        if (assignedTo) {
            const validAssignee = await validateAssignee(
                assignedTo,
                access.workspace._id
            );

            if (!validAssignee) {
                return res.status(400).json({
                    success: false,
                    message: "Assignee must be a workspace member."
                });
            }
        }

        const task = await Task.create({
            title: title.trim(),
            description,
            workspace: access.workspace._id,
            project: validProject._id,
            assignedTo: assignedTo || null,
            createdBy: req.user._id,
            status,
            priority,
            dueDate: dueDate || null
        });
        // Send notification when a task is assigned
if (
    assignedTo &&
    assignedTo.toString() !== req.user._id.toString()
) {
    await Notification.create({
        recipient: assignedTo,
        sender: req.user._id,
        workspace: access.workspace._id,
        task: task._id,
       

 type: "task_assigned",
        message: `${req.user.name} assigned you a task: ${task.title}`
    });
}
        const populatedTask = await populateTask(
            Task.findById(task._id)
        );
       // ========================================
// REAL-TIME TASK CREATED EVENT
// ========================================

const io = req.app.get("io");

if (io) {
    io.to(`workspace:${access.workspace._id}`).emit(
        "task:created",
        {
            task: populatedTask,
            workspaceId: access.workspace._id.toString()
        }
    );
}

        return res.status(201).json({
            success: true,
            message: "Task created successfully.",
            task: populatedTask
        });

    } catch (error) {
        console.error("Create task:", error);

        return res.status(400).json({
            success: false,
            message: error.name === "ValidationError"
                ? error.message
                : "Failed to create task."
        });
    }
};

// ========================================
// GET WORKSPACE TASKS
// ========================================

const getWorkspaceTasks = async (req, res) => {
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

        const tasks = await populateTask(
            Task.find({
                workspace: access.workspace._id
            }).sort({ createdAt: -1 })
        );

        return res.status(200).json({
            success: true,
            count: tasks.length,
            tasks
        });

    } catch (error) {
        console.error("Get workspace tasks:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch workspace tasks."
        });
    }
};

// ========================================
// GET MY TASKS
// ========================================

const getMyTasks = async (req, res) => {
    try {
        const tasks = await populateTask(
            Task.find({
                assignedTo: req.user._id,
                workspace: {
                    $in: await Workspace.distinct("_id", {
                        "members.user": req.user._id
                    })
                }
            }).sort({ createdAt: -1 })
        );

        return res.status(200).json({
            success: true,
            count: tasks.length,
            tasks
        });

    } catch (error) {
        console.error("Get my tasks:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch your tasks."
        });
    }
};

// ========================================
// GET TASK BY ID
// ========================================

const getTaskById = async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid task ID."
            });
        }

        const task = await Task.findById(req.params.id);

        if (!task) {
            return res.status(404).json({
                success: false,
                message: "Task not found."
            });
        }

        const access = await getWorkspaceAccess(
            task.workspace,
            req.user._id
        );

        if (access.error) {
            return res.status(access.status).json({
                success: false,
                message: access.error
            });
        }

        const populatedTask = await populateTask(
            Task.findById(task._id)
        );

        return res.status(200).json({
            success: true,
            task: populatedTask
        });

    } catch (error) {
        console.error("Get task:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch task."
        });
    }
};// ========================================
// UPDATE TASK
// ========================================

const updateTask = async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid task ID."
            });
        }

        const task = await Task.findById(req.params.id);
        
        const previousDetails = {
    title: task.title,
    description: task.description,
    priority: task.priority,
    dueDate: task.dueDate ? new Date(task.dueDate).getTime() : null
};
        const access = await getWorkspaceAccess(
            task.workspace,
            req.user._id
        );

        if (access.error) {
            return res.status(access.status).json({
                success: false,
                message: access.error
            });
        }

        // Store previous task details
        const previousAssignee = task.assignedTo
            ? task.assignedTo.toString()
            : null;

        const previousStatus = task.status;

        const previousTitle = task.title;
        const previousDescription = task.description;
        const previousPriority = task.priority;
        const previousDueDate = task.dueDate
            ? task.dueDate.toISOString()
            : null;

        // Validate title
        if (
            req.body.title !== undefined &&
            (
                typeof req.body.title !== "string" ||
                !req.body.title.trim() ||
                req.body.title.trim().length > 150
            )
        ) {
            return res.status(400).json({
                success: false,
                message: "Task title must contain 1 to 150 characters."
            });
        }

        // Update allowed fields
        const allowedFields = [
            "title",
            "description",
            "status",
            "priority",
            "dueDate"
        ];

        for (const field of allowedFields) {
            if (req.body[field] !== undefined) {
                task[field] = req.body[field];
            }
        }

        if (req.body.title !== undefined) {
            task.title = req.body.title.trim();
        }

        // Validate new assignee
        if (req.body.assignedTo !== undefined) {
            if (
                req.body.assignedTo === null ||
                req.body.assignedTo === ""
            ) {
                task.assignedTo = null;
            } else {
                const validAssignee = await validateAssignee(
                    req.body.assignedTo,
                    task.workspace
                );

                if (!validAssignee) {
                    return res.status(400).json({
                        success: false,
                        message: "Assignee must be a workspace member."
                    });
                }

                task.assignedTo = validAssignee;
            }
        }

        const newAssignee = task.assignedTo
            ? task.assignedTo.toString()
            : null;

        const currentUser = req.user._id.toString();

        const statusChanged = previousStatus !== task.status;

        const detailsChanged =
            previousTitle !== task.title ||
            previousDescription !== task.description ||
            previousPriority !== task.priority ||
            previousDueDate !== (
                task.dueDate
                    ? task.dueDate.toISOString()
                    : null
            );
            // Notify assigned user when task status changes
    // Save task first
        await task.save();

        // Notify new assignee
        if (
            newAssignee &&
            newAssignee !== previousAssignee &&
            newAssignee !== currentUser
        ) {
            await Notification.create({
                recipient: newAssignee,
                sender: req.user._id,
                workspace: task.workspace,
                task: task._id,
                type: "task_assigned",
                message: `${req.user.name} assigned you a task: ${task.title}`
            });
        }

        // Notify assigned user about status changes
        if (
            statusChanged &&
            newAssignee &&
            newAssignee !== currentUser
        ) {
            await Notification.create({
                recipient: newAssignee,
                sender: req.user._id,
                workspace: task.workspace,
                task: task._id,
                type: "task_status_changed",
                message: `${req.user.name} changed the status of ${task.title} to ${task.status}.`
            });
        }

        // Notify assigned user about important task updates
        if (
            detailsChanged &&
            newAssignee &&
            newAssignee !== currentUser
        ) {
            await Notification.create({
                recipient: newAssignee,
                sender: req.user._id,
                workspace: task.workspace,
                task: task._id,
                type: "task_updated",
                message: `${req.user.name} updated the details of ${task.title}.`
            });
        }

        const populatedTask = await populateTask(
            Task.findById(task._id)
        );
         // ========================================
// REAL-TIME TASK UPDATED EVENT
// ========================================

const io = req.app.get("io");

if (io) {
    io.to(`workspace:${task.workspace}`).emit(
        "task:updated",
        {
            task: populatedTask,
            workspaceId: task.workspace.toString()
        }
    );
}

        return res.status(200).json({
            success: true,
            message: "Task updated successfully.",
            task: populatedTask
        });

    } catch (error) {
        console.error("Update task:", error);

        return res.status(400).json({
            success: false,
            message: error.name === "ValidationError"
                ? error.message
                : "Failed to update task."
        });
    }
};
// ========================================
// DELETE TASK
// ========================================

const deleteTask = async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid task ID."
            });
        }

        const task = await Task.findById(req.params.id);

        if (!task) {
            return res.status(404).json({
                success: false,
                message: "Task not found."
            });
        }

        const access = await getWorkspaceAccess(
            task.workspace,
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
                message: "Only Owners and Admins can delete tasks."
            });
        }

        await task.deleteOne();

// ========================================
// REAL-TIME TASK DELETED EVENT
// ========================================

const io = req.app.get("io");

if (io) {
    io.to(`workspace:${task.workspace}`).emit(
        "task:deleted",
        {
            taskId: task._id.toString(),
            workspaceId: task.workspace.toString()
        }
    );
}

return res.status(200).json({
    success: true,
    message: "Task deleted successfully."
});
    } catch (error) {
        console.error("Delete task:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to delete task."
        });
    }
};
// ========================================
// ADD TASK COMMENT
// ========================================

const addTaskComment = async (req, res) => {
    try {
        const { text } = req.body;

        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid task ID."
            });
        }

        if (
            typeof text !== "string" ||
            !text.trim() ||
            text.trim().length > 2000
        ) {
            return res.status(400).json({
                success: false,
                message: "Comment must contain 1 to 2000 characters."
            });
        }

        const task = await Task.findById(req.params.id);

        if (!task) {
            return res.status(404).json({
                success: false,
                message: "Task not found."
            });
        }

        const access = await getWorkspaceAccess(
            task.workspace,
            req.user._id
        );

        if (access.error) {
            return res.status(access.status).json({
                success: false,
                message: access.error
            });
        }

        task.comments.push({
            text: text.trim(),
            author: req.user._id
        });

        await task.save();
        // Notify the assigned user about the new comment
if (
    task.assignedTo &&
    task.assignedTo.toString() !== req.user._id.toString()
) {
    try {
        await Notification.create({
            recipient: task.assignedTo,
            sender: req.user._id,
            workspace: task.workspace,
            task: task._id,
            type: "task_comment",
            message: `${req.user.name} commented on your task: ${task.title}`
        });
    } catch (notificationError) {
        console.error("Comment notification error:", notificationError);
    }
}

        await task.populate("comments.author", "name email avatar");
        // ========================================
// REAL-TIME COMMENT CREATED EVENT
// ========================================

const io = req.app.get("io");

if (io) {
    const newComment = task.comments[task.comments.length - 1];

    io.to(`workspace:${task.workspace}`).emit(
        "comment:created",
        {
            taskId: task._id.toString(),
            workspaceId: task.workspace.toString(),
            comment: newComment
        }
    );
}


        return res.status(201).json({
            success: true,
            message: "Comment added successfully.",
            comments: task.comments
        });

    } catch (error) {
        console.error("Add task comment:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to add comment."
        });
    }
};


// ========================================
// DELETE TASK COMMENT
// ========================================

const deleteTaskComment = async (req, res) => {
    try {
        const { id, commentId } = req.params;

        if (
            !mongoose.isValidObjectId(id) ||
            !mongoose.isValidObjectId(commentId)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid task or comment ID."
            });
        }

        const task = await Task.findById(id);

        if (!task) {
            return res.status(404).json({
                success: false,
                message: "Task not found."
            });
        }

        const access = await getWorkspaceAccess(
            task.workspace,
            req.user._id
        );

        if (access.error) {
            return res.status(access.status).json({
                success: false,
                message: access.error
            });
        }

        const comment = task.comments.id(commentId);

        if (!comment) {
            return res.status(404).json({
                success: false,
                message: "Comment not found."
            });
        }

        if (!comment.author.equals(req.user._id)) {
            return res.status(403).json({
                success: false,
                message: "You can only delete your own comments."
            });
        }

        comment.deleteOne();

await task.save();

// ========================================
// REAL-TIME COMMENT DELETED EVENT
// ========================================

const io = req.app.get("io");

if (io) {
    io.to(`workspace:${task.workspace}`).emit(
        "comment:deleted",
        {
            taskId: task._id.toString(),
            workspaceId: task.workspace.toString(),
            commentId: commentId.toString()
        }
    );
}

return res.status(200).json({
    success: true,
    message: "Comment deleted successfully."
});

    } catch (error) {
        console.error("Delete task comment:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to delete comment."
        });
    }
};
// ========================================
// EXPORT CONTROLLERS
// ========================================

module.exports = {
    createTask,
    getWorkspaceTasks,
    getMyTasks,
    getTaskById,
    updateTask,
    deleteTask,
        addTaskComment,
    deleteTaskComment
};
