
const mongoose = require("mongoose");

const taskSchema = new mongoose.Schema(
    {
        title: {
            type: String,
            required: [true, "Task title is required."],
            trim: true,
            maxlength: [150, "Task title cannot exceed 150 characters."]
        },

        description: {
            type: String,
            trim: true,
            default: ""
        },

        workspace: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Workspace",
            required: true
        },

        project: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Project",
            required: true
        },

        assignedTo: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null
        },

        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        status: {
            type: String,
            enum: ["To Do", "In Progress", "Completed"],
            default: "To Do"
        },

        priority: {
            type: String,
            enum: ["Low", "Medium", "High", "Urgent"],
            default: "Medium"
        },

       dueDate: {
    type: Date,
    default: null
},

comments: [
    {
        text: {
            type: String,
            required: true,
            trim: true,
            maxlength: 2000
        },
        author: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        createdAt: {
            type: Date,
            default: Date.now
        }
    }
]
    },
    {
        timestamps: true
    }
);

// Indexes for faster task filtering
taskSchema.index({ workspace: 1, status: 1 });
taskSchema.index({ project: 1 });
taskSchema.index({ assignedTo: 1 });

const Task = mongoose.model("Task", taskSchema);

module.exports = Task;
