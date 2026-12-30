
const API_URL = window.VELORA_CONFIG.API_BASE_URL;

let workspaces = [];
let projects = [];
let tasks = [];
let currentWorkspaceId = "";
let editingTaskId = null;
let viewingTaskId = null;
let currentUser = null;
let socket = null;
const $ = (id) => document.getElementById(id);

// ========================================
// API REQUEST
// ========================================

async function apiRequest(endpoint, options = {}) {
    const token = localStorage.getItem("token");

    if (!token) {
        window.location.href = "login.html";
        throw new Error("Please log in again.");
    }

    const response = await fetch(`${API_URL}${endpoint}`, {
        ...options,
        cache: "no-store",
        headers: {
            "Content-Type": "application/json",
            ...options.headers,
            Authorization: `Bearer ${token}`
        }
    });

    const data = await response.json().catch(() => ({}));

    if (response.status === 401) {
        localStorage.removeItem("token");
        window.location.href = "login.html";
        throw new Error("Session expired. Please log in again.");
    }

    if (!response.ok) {
        throw new Error(data.message || "API request failed.");
    }

    return data;
}

// ========================================
// HELPERS
// ========================================

function getArray(data, key) {
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.[key])) return data[key];
    if (Array.isArray(data?.data?.[key])) return data.data[key];
    if (Array.isArray(data?.data)) return data.data;
    return [];
}

function getId(value) {
    if (!value) return "";
    return typeof value === "object" ? value._id || "" : value;
}

function escapeHTML(value = "") {
    return String(value).replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}

function getInitials(name = "User") {
    return String(name).trim().split(/\s+/)
        .slice(0, 2)
        .map(part => part[0]?.toUpperCase() || "")
        .join("");
}

function normalizeStatus(value = "") {
    return String(value).toLowerCase().replace(/\s+/g, "-");
}

function formatDate(date) {
    if (!date) return "No due date";

    const parsed = new Date(date);

    if (Number.isNaN(parsed.getTime())) {
        return "No due date";
    }

    return parsed.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric"
    });
}

function showToast(message, type = "success") {
    const toast = $("toast");
    if (!toast) return;

    toast.textContent = message;
    toast.className = `toast show ${type}`;

    setTimeout(() => {
        toast.classList.remove("show");
    }, 3000);
}

function refreshIcons() {
    if (window.lucide) {
        window.lucide.createIcons();
    }
}

// ========================================
// PROFILE
// ========================================

async function loadProfile() {
    try {
        const response = await apiRequest("/users/profile");

        currentUser =
            response.user ||
            response.data?.user ||
            response.data ||
            response;

        $("userName").textContent = currentUser.name || "User";
        $("userAvatar").textContent = getInitials(currentUser.name);

    } catch (error) {
        console.error("Profile error:", error);
    }
}

// ========================================
// WORKSPACES
// ========================================

async function loadWorkspaces() {
    const selector = $("workspaceSelect");

    try {
        selector.innerHTML =
            `<option value="">Loading workspaces...</option>`;

        const response = await apiRequest("/workspaces");

        workspaces = getArray(response, "workspaces");

        selector.innerHTML = "";

        if (!workspaces.length) {
            selector.innerHTML =
                `<option value="">No workspaces found</option>`;

            showToast("Create a workspace first.", "error");
            return;
        }

        workspaces.forEach(workspace => {
            const option = document.createElement("option");
            option.value = workspace._id;
            option.textContent = workspace.name;
            selector.appendChild(option);
        });

        const preferred = workspaces.find(
            workspace =>
                workspace.name?.trim().toLowerCase() === "velora"
        );

        currentWorkspaceId =
            preferred?._id || workspaces[0]._id;

       selector.value = currentWorkspaceId;

joinWorkspaceRoom(currentWorkspaceId);

await loadWorkspaceData();

    } catch (error) {
        console.error("Workspace error:", error);

        selector.innerHTML =
            `<option value="">Unable to load workspaces</option>`;

        showToast(error.message, "error");
    }
}

// ========================================
// LOAD PROJECTS, TASKS AND MEMBERS
// ========================================

async function loadWorkspaceData() {
    if (!currentWorkspaceId) return;

    $("taskTableBody").innerHTML = `
        <tr>
            <td colspan="7" class="table-empty">
                Loading tasks...
            </td>
        </tr>
    `;

    try {
        const [
            projectResponse,
            taskResponse,
            memberResponse
        ] = await Promise.all([
            apiRequest(`/projects/workspace/${currentWorkspaceId}`),
            apiRequest(`/tasks/workspace/${currentWorkspaceId}`),
            apiRequest(`/workspaces/${currentWorkspaceId}/members`)
        ]);

        projects = getArray(projectResponse, "projects");
        tasks = getArray(taskResponse, "tasks");

        const workspace = workspaces.find(
            item => item._id === currentWorkspaceId
        );

        if (workspace) {
            workspace.members = getArray(memberResponse, "members");
        }

        populateProjectSelect();
        populateAssigneeSelect();

        renderTasks();
        updateStatistics();

    } catch (error) {
        console.error("Workspace data error:", error);

        projects = [];
        tasks = [];

        populateProjectSelect();
        populateAssigneeSelect();

        renderTasks();
        updateStatistics();

        showToast(error.message, "error");
    }
}

// ========================================
// PROJECT SELECT
// ========================================

function populateProjectSelect() {
    const select = $("taskProject");

    select.innerHTML =
        `<option value="">Select a project</option>`;

    if (!projects.length) {
        select.innerHTML =
            `<option value="">No projects in this workspace</option>`;
        return;
    }

    projects.forEach(project => {
        const option = document.createElement("option");

        option.value = project._id;
        option.textContent = project.name;

        select.appendChild(option);
    });
}

// ========================================
// ASSIGNEE SELECT
// ========================================

function populateAssigneeSelect() {
    const select = $("taskAssignee");

    select.innerHTML =
        `<option value="">Unassigned</option>`;

    const workspace = workspaces.find(
        item => item._id === currentWorkspaceId
    );

    const members = workspace?.members || [];

    members.forEach(member => {
        const user = member.user || member;

        if (!user?._id) return;

        const option = document.createElement("option");

        option.value = user._id;
        option.textContent =
            user.name || user.email || "Member";

        select.appendChild(option);
    });
}

// ========================================
// TASK TABLE
// ========================================

function renderTasks() {
    const tbody = $("taskTableBody");

    const search =
        $("taskSearch").value.trim().toLowerCase();

    const statusFilter = $("statusFilter").value;
    const priorityFilter = $("priorityFilter").value;

    const filteredTasks = tasks.filter(task => {

        const projectName = task.project?.name || "";

        const matchesSearch =
            (task.title || "").toLowerCase().includes(search) ||
            (task.description || "").toLowerCase().includes(search) ||
            projectName.toLowerCase().includes(search);

        const matchesStatus =
            statusFilter === "All" ||
            task.status === statusFilter;

        const matchesPriority =
            priorityFilter === "All" ||
            task.priority === priorityFilter;

        return matchesSearch &&
            matchesStatus &&
            matchesPriority;
    });

    $("taskCount").textContent =
        `${filteredTasks.length} tasks`;

    if (!filteredTasks.length) {
        tbody.innerHTML = `
            <tr>
                <td colspan="7">
                    <div class="tasks-empty">
                        <i data-lucide="clipboard-list"></i>
                        <h3>No tasks found</h3>
                        <p>Create a task or change your filters.</p>
                    </div>
                </td>
            </tr>
        `;

        refreshIcons();
        return;
    }

    tbody.innerHTML = filteredTasks.map(task => {

        const priority = normalizeStatus(task.priority);
        const status = normalizeStatus(task.status);

        const assignee =
            task.assignedTo?.name || "Unassigned";

        const projectName =
            task.project?.name || "Unknown project";

        return `
            <tr>
                <td>
                    <div class="task-name">
                        ${escapeHTML(task.title)}
                    </div>

                    <div class="task-description">
                        ${escapeHTML(task.description || "")}
                    </div>
                </td>

                <td>
                    <span class="task-project">
                        ${escapeHTML(projectName)}
                    </span>
                </td>

                <td>
                    <span class="task-priority priority-${priority}">
                        ${escapeHTML(task.priority)}
                    </span>
                </td>

                <td>${formatDate(task.dueDate)}</td>

                <td>
                    <span class="task-status status-${status}">
                        ${escapeHTML(task.status)}
                    </span>
                </td>

                <td>
                    <div class="task-assignee">
                        <span class="task-assignee-avatar">
                            ${escapeHTML(getInitials(assignee))}
                        </span>

                        ${escapeHTML(assignee)}
                    </div>
                </td>

                <td>
                    <div class="task-actions">

                        <button
                            type="button"
                            class="task-action-btn"
                            data-action="details"
                            data-id="${task._id}"
                            title="View details">
                            <i data-lucide="eye"></i>
                        </button>

                        <button
                            type="button"
                            class="task-action-btn"
                            data-action="edit"
                            data-id="${task._id}"
                            title="Edit task">
                            <i data-lucide="pencil"></i>
                        </button>

                        <button
                            type="button"
                            class="task-action-btn"
                            data-action="delete"
                            data-id="${task._id}"
                            title="Delete task">
                            <i data-lucide="trash-2"></i>
                        </button>

                    </div>
                </td>
            </tr>
        `;
    }).join("");

    refreshIcons();
}

// ========================================
// STATISTICS
// ========================================

function updateStatistics() {
    $("totalTasks").textContent = tasks.length;

    $("todoTasks").textContent =
        tasks.filter(task => task.status === "To Do").length;

    $("progressTasks").textContent =
        tasks.filter(task =>
            task.status === "In Progress"
        ).length;

    $("completedTasks").textContent =
        tasks.filter(task =>
            task.status === "Completed"
        ).length;
}

// ========================================
// TASK MODAL
// ========================================

function openTaskModal(task = null) {
    editingTaskId = task?._id || null;

    $("taskForm").reset();
    $("taskFormError").textContent = "";

    $("taskModalTitle").textContent =
        task ? "Edit Task" : "Create Task";

    $("saveTaskBtn").textContent =
        task ? "Update Task" : "Create Task";

    $("taskTitle").value = task?.title || "";

    $("taskDescription").value =
        task?.description || "";

    $("taskProject").value =
        getId(task?.project);

    $("taskAssignee").value =
        getId(task?.assignedTo);

    $("taskPriority").value =
        task?.priority || "Medium";

    $("taskStatus").value =
        task?.status || "To Do";

    if (task?.dueDate) {
        const date = new Date(task.dueDate);
        $("taskDueDate").value =
            Number.isNaN(date.getTime())
                ? ""
                : date.toISOString().split("T")[0];
    } else {
        $("taskDueDate").value = "";
    }

    $("taskModal").showModal();
}

function closeTaskModal() {
    if ($("taskModal").open) {
        $("taskModal").close();
    }

    editingTaskId = null;
}

// ========================================
// CREATE / UPDATE TASK
// ========================================

async function saveTask(event) {
    event.preventDefault();

    const title = $("taskTitle").value.trim();
    const projectId = $("taskProject").value;

    if (!title || !projectId) {
        $("taskFormError").textContent =
            "Please enter a title and select a project.";
        return;
    }

    if (!currentWorkspaceId) {
        $("taskFormError").textContent =
            "Please select a workspace.";
        return;
    }

    const payload = {
        title,
        description: $("taskDescription").value.trim(),
        workspace: currentWorkspaceId,
        project: projectId,
        assignedTo: $("taskAssignee").value || null,
        priority: $("taskPriority").value,
        status: $("taskStatus").value,
        dueDate: $("taskDueDate").value || null
    };

    const isEditing = Boolean(editingTaskId);

    try {
        $("saveTaskBtn").disabled = true;
        $("saveTaskBtn").textContent = "Saving...";

        if (isEditing) {
            await apiRequest(`/tasks/${editingTaskId}`, {
                method: "PUT",
                body: JSON.stringify(payload)
            });

            showToast("Task updated successfully.");

        } else {
            await apiRequest("/tasks", {
                method: "POST",
                body: JSON.stringify(payload)
            });

            showToast("Task created successfully.");
        }

        closeTaskModal();
        await loadWorkspaceData();

    } catch (error) {
        console.error("Save task error:", error);
        $("taskFormError").textContent = error.message;

    } finally {
        $("saveTaskBtn").disabled = false;

        $("saveTaskBtn").textContent =
            isEditing ? "Update Task" : "Create Task";
    }
}

// ========================================
// DELETE TASK
// ========================================

async function deleteTask(taskId) {
    if (!confirm("Are you sure you want to delete this task?")) {
        return;
    }

    try {
        await apiRequest(`/tasks/${taskId}`, {
            method: "DELETE"
        });

        showToast("Task deleted successfully.");

        await loadWorkspaceData();

    } catch (error) {
        console.error("Delete task error:", error);
        showToast(error.message, "error");
    }
}

// ========================================
// TASK DETAILS
// ========================================

async function openTaskDetails(taskId) {
    try {
        const response = await apiRequest(`/tasks/${taskId}`);
        const task = response.task;

        if (!task) {
            throw new Error("Task not found.");
        }

        viewingTaskId = taskId;

        $("detailsTaskTitle").textContent =
            task.title || "Untitled task";

        $("detailsTaskDescription").textContent =
            task.description || "No description provided.";

        $("taskCommentInput").value = "";
        $("taskCommentError").textContent = "";

        renderTaskComments(task.comments || []);

        $("taskDetailsModal").showModal();

        refreshIcons();

    } catch (error) {
        console.error("Task details error:", error);
        showToast(error.message, "error");
    }
}

// ========================================
// RENDER COMMENTS
// ========================================

function renderTaskComments(comments = []) {
    const container = $("taskCommentsList");

    if (!comments.length) {
        container.innerHTML =
            `<p>No comments yet. Start a discussion!</p>`;
        return;
    }

    container.innerHTML = comments.map(comment => {

        const author = comment.author || {};

        const authorName =
            typeof author === "object"
                ? author.name || "User"
                : "User";

        const commentDate = comment.createdAt
            ? new Date(comment.createdAt).toLocaleString("en-IN")
            : "";

        const isMyComment =
            getId(author) === currentUser?._id;

        return `
            <div class="task-comment">

                <div class="comment-header">
                    <strong>${escapeHTML(authorName)}</strong>
                    <span>${escapeHTML(commentDate)}</span>
                </div>

                <p>${escapeHTML(comment.text || "")}</p>

                ${
                    isMyComment
                        ? `
                            <button
                                type="button"
                                class="comment-delete-btn"
                                data-comment-id="${comment._id}">
                                Delete
                            </button>
                        `
                        : ""
                }

            </div>
        `;
    }).join("");

    refreshIcons();
}

// ========================================
// POST COMMENT
// ========================================

async function postTaskComment(event) {
    event.preventDefault();

    const text = $("taskCommentInput").value.trim();

    $("taskCommentError").textContent = "";

    if (!text) {
        $("taskCommentError").textContent =
            "Please enter a comment.";
        return;
    }

    if (!viewingTaskId) {
        $("taskCommentError").textContent =
            "Task not found.";
        return;
    }

    try {
        $("postCommentBtn").disabled = true;
        $("postCommentBtn").textContent = "Posting...";

        await apiRequest(`/tasks/${viewingTaskId}/comments`, {
            method: "POST",
            body: JSON.stringify({ text })
        });

        const taskId = viewingTaskId;

        $("taskCommentInput").value = "";

        // Reload task and comments from backend
        await openTaskDetails(taskId);

        showToast("Comment posted successfully.");

    } catch (error) {
        console.error("Post comment error:", error);
        $("taskCommentError").textContent = error.message;

    } finally {
        $("postCommentBtn").disabled = false;
        $("postCommentBtn").textContent = "Post Comment";
    }
}

// ========================================
// DELETE COMMENT
// ========================================

async function deleteTaskComment(commentId) {
    if (!viewingTaskId) return;

    if (!confirm("Delete this comment?")) return;

    try {
        await apiRequest(
            `/tasks/${viewingTaskId}/comments/${commentId}`,
            { method: "DELETE" }
        );

        await openTaskDetails(viewingTaskId);

        showToast("Comment deleted successfully.");

    } catch (error) {
        console.error("Delete comment error:", error);
        showToast(error.message, "error");
    }
}

// ========================================
// CLOSE TASK DETAILS
// ========================================

function closeTaskDetails() {
    if ($("taskDetailsModal").open) {
        $("taskDetailsModal").close();
    }

    viewingTaskId = null;
}
// ========================================
// VELORA NOTIFICATION FUNCTIONS
// ========================================

let notifications = [];
let unreadNotificationCount = 0;


// Update notification badge
function updateNotificationBadge() {
    const badge = $("notificationBadge");

    if (!badge) return;

    badge.hidden = unreadNotificationCount === 0;

    badge.textContent = unreadNotificationCount > 99
        ? "99+"
        : unreadNotificationCount;
}


// Format notification time
function formatNotificationTime(date) {
    if (!date) return "Just now";

    const time = new Date(date);

    if (Number.isNaN(time.getTime())) return "Just now";

    const seconds = Math.floor((Date.now() - time) / 1000);

    if (seconds < 60) return "Just now";
    if (seconds < 3600) return `${Math.floor(seconds / 60)} min ago`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)} hr ago`;

    return time.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short"
    });
}


// Render notifications
function renderNotifications() {
    const list = $("notificationsList");

    if (!list) return;

    updateNotificationBadge();

    const markAllButton = $("markAllNotificationsBtn");

    if (markAllButton) {
        markAllButton.disabled = unreadNotificationCount === 0;
    }

    if (!notifications.length) {
        list.innerHTML = `
            <p class="notification-empty">
                You're all caught up!
            </p>
        `;
        return;
    }

    list.innerHTML = notifications.map(notification => `
        <div
            class="notification-item ${notification.isRead ? "" : "is-unread"}"
            data-notification-id="${escapeHTML(notification._id)}"
            role="button"
            tabindex="0"
        >
            <div class="notification-item-content">
                <p class="notification-item-message">
                    ${escapeHTML(notification.message)}
                </p>

                <span class="notification-item-time">
                    ${escapeHTML(formatNotificationTime(notification.createdAt))}
                </span>
            </div>

            ${notification.isRead ? "" :
                '<span class="notification-read-indicator"></span>'}
        </div>
    `).join("");
}


// Fetch notifications
async function loadNotifications() {
    try {
        const response = await apiRequest("/notifications");

        notifications = getArray(response, "notifications");

        unreadNotificationCount =
            Number(response.unreadCount) || 0;

        renderNotifications();

    } catch (error) {
        console.error("Notification loading error:", error);

        const list = $("notificationsList");

        if (list) {
            list.innerHTML = `
                <p class="notification-empty">
                    Unable to load notifications.
                </p>
            `;
        }
    }
}


// Mark one notification as read
async function markNotificationRead(notificationId) {
    const notification = notifications.find(
        item => item._id === notificationId
    );

    if (!notification || notification.isRead) return;

    try {
        await apiRequest(
            `/notifications/${encodeURIComponent(notificationId)}/read`,
            { method: "PUT" }
        );

        notification.isRead = true;

        unreadNotificationCount = Math.max(
            0,
            unreadNotificationCount - 1
        );

        renderNotifications();

    } catch (error) {
        console.error("Mark notification as read:", error);
        showToast(error.message, "error");
    }
}


// Mark all notifications as read
async function markAllNotificationsRead() {
    if (unreadNotificationCount === 0) return;

    try {
        await apiRequest(
            "/notifications/read-all",
            { method: "PUT" }
        );

        notifications.forEach(notification => {
            notification.isRead = true;
        });

        unreadNotificationCount = 0;

        renderNotifications();

    } catch (error) {
        console.error("Mark all notifications as read:", error);
        showToast(error.message, "error");
    }
}
// ========================================
// NOTIFICATION EVENT LISTENERS
// ========================================

function setupNotificationEvents() {

    const wrapper = $("notificationWrapper");
    const bell = $("notificationBell");
    const dropdown = $("notificationDropdown");
    const list = $("notificationsList");
    const markAllButton = $("markAllNotificationsBtn");

    if (!wrapper || !bell || !dropdown || !list) {
        console.error("Notification HTML elements are missing.");
        return;
    }

    // Open and close dropdown
    bell.addEventListener("click", async () => {

        const isOpening = dropdown.hidden;

        dropdown.hidden = !isOpening;

        bell.setAttribute(
            "aria-expanded",
            String(isOpening)
        );

        if (isOpening) {
            await loadNotifications();
        }
    });

    // Close dropdown when clicking outside
    document.addEventListener("click", event => {

        if (!wrapper.contains(event.target)) {
            dropdown.hidden = true;

            bell.setAttribute(
                "aria-expanded",
                "false"
            );
        }
    });

    // Mark all notifications as read
    markAllButton?.addEventListener(
        "click",
        markAllNotificationsRead
    );

    // Mark individual notification as read
    list.addEventListener("click", event => {

        const item = event.target.closest(
            "[data-notification-id]"
        );

        if (!item) return;

        markNotificationRead(
            item.dataset.notificationId
        );
    });

    // Keyboard accessibility
    list.addEventListener("keydown", event => {

        if (
            event.key !== "Enter" &&
            event.key !== " "
        ) return;

        const item = event.target.closest(
            "[data-notification-id]"
        );

        if (!item) return;

        event.preventDefault();

        markNotificationRead(
            item.dataset.notificationId
        );
    });
}
// ========================================
// SOCKET.IO CONNECTION
// ========================================
// ========================================
// WORKSPACE SOCKET ROOMS
// ========================================

function joinWorkspaceRoom(workspaceId) {

    if (!socket || !socket.connected || !workspaceId) {
        return;
    }

    socket.emit("workspace:join", workspaceId, response => {

        if (response.success) {
            console.log(
                "Joined VELORA workspace room:",
                workspaceId
            );
        } else {
            console.error(
                "Workspace room join failed:",
                response.message
            );
        }
    });
}


function leaveWorkspaceRoom(workspaceId) {

    if (!socket || !socket.connected || !workspaceId) {
        return;
    }

    socket.emit("workspace:leave", workspaceId, response => {
        console.log(response.message);
    });
}
function initializeSocket() {

    const token = localStorage.getItem("token");

    if (!token) {
        console.error("Socket connection: JWT token missing.");
        return;
    }

    if (typeof io !== "function") {
        console.error("Socket.IO client library not loaded.");
        return;
    }

    socket = io(window.VELORA_CONFIG.SOCKET_URL, {
        auth: {
            token: token
        },
        reconnection: true,
        reconnectionAttempts: 5,
        reconnectionDelay: 1000
    });

    socket.on("connect", () => {

    console.log(
        "VELORA Socket.IO connected:",
        socket.id
    );

    if (currentWorkspaceId) {
        joinWorkspaceRoom(currentWorkspaceId);
    }
});

    socket.on("connect_error", error => {
        console.error(
            "Socket connection failed:",
            error.message
        );
    });

    socket.on("disconnect", reason => {
        console.log(
            "VELORA Socket.IO disconnected:",
            reason
        );
    });
// ========================================
// REAL-TIME TASK CREATION
// ========================================

socket.on("task:created", async data => {

    if (!data || !data.workspaceId) return;

    // Ignore updates from other workspaces
    if (
        String(data.workspaceId) !==
        String(currentWorkspaceId)
    ) {
        return;
    }

    console.log(
        "New task received:",
        data.task?.title
    );

    // Refresh workspace tasks automatically
    await loadWorkspaceData();

    showToast(
        `New task created: ${data.task?.title || "New task"}`,
        "success"
    );
});
// ========================================
// REAL-TIME TASK UPDATED
// ========================================

socket.on("task:updated", async data => {

    if (!data || !data.workspaceId) return;

    // Ignore updates from other workspaces
    if (
        String(data.workspaceId) !==
        String(currentWorkspaceId)
    ) {
        return;
    }

    console.log(
        "Task updated in real time:",
        data.task?.title
    );

    // Refresh tasks automatically
    await loadWorkspaceData();

    showToast(
        `Task updated: ${data.task?.title || "Task"}`,
        "success"
    );
});
// ========================================
// REAL-TIME TASK DELETED
// ========================================

socket.on("task:deleted", async data => {

    if (!data || !data.workspaceId) return;

    // Ignore events from other workspaces
    if (
        String(data.workspaceId) !==
        String(currentWorkspaceId)
    ) {
        return;
    }

    console.log(
        "Task deleted in real time:",
        data.taskId
    );

    // Refresh the task list automatically
    await loadWorkspaceData();

    showToast(
        "A task was deleted by a workspace member.",
        "success"
    );
});
// ========================================
// REAL-TIME COMMENT CREATED
// ========================================

socket.on("comment:created", async data => {

    if (!data || !data.workspaceId || !data.taskId) {
        return;
    }

    // Ignore other workspaces
    if (
        String(data.workspaceId) !==
        String(currentWorkspaceId)
    ) {
        return;
    }

    // Only refresh comments if this task is currently open
    if (
        String(viewingTaskId) !== String(data.taskId)
    ) {
        return;
    }

    console.log(
        "New comment received:",
        data.comment?.text
    );

    try {
        const response = await apiRequest(
            `/tasks/${encodeURIComponent(viewingTaskId)}`
        );

        renderTaskComments(
            response.task?.comments || []
        );

        showToast("New comment received.", "success");

    } catch (error) {
        console.error("Live comment update error:", error);
    }
});
// ========================================
// REAL-TIME COMMENT DELETED
// ========================================

socket.on("comment:deleted", async data => {

    if (!data || !data.workspaceId || !data.taskId) {
        return;
    }

    // Ignore other workspaces
    if (
        String(data.workspaceId) !==
        String(currentWorkspaceId)
    ) {
        return;
    }

    // Update only when the affected task is open
    if (
        String(viewingTaskId) !==
        String(data.taskId)
    ) {
        return;
    }

    console.log(
        "Comment deleted in real time:",
        data.commentId
    );

    try {
        const response = await apiRequest(
            `/tasks/${encodeURIComponent(data.taskId)}`
        );

        renderTaskComments(
            response.task?.comments || []
        );

    } catch (error) {
        console.error(
            "Live comment deletion error:",
            error
        );
    }
});
}
// ========================================
// EVENT LISTENERS
// ========================================

function setupEvents() {
         setupNotificationEvents();
   $("workspaceSelect").addEventListener(
    "change",
    async event => {

        const previousWorkspaceId = currentWorkspaceId;

        currentWorkspaceId = event.target.value;

        if (
            previousWorkspaceId &&
            previousWorkspaceId !== currentWorkspaceId
        ) {
            leaveWorkspaceRoom(previousWorkspaceId);
        }

        joinWorkspaceRoom(currentWorkspaceId);

        await loadWorkspaceData();
    }
);

    $("openTaskModal").addEventListener("click", () => {

        if (!projects.length) {
            showToast(
                "No projects found. Select a workspace with a project.",
                "error"
            );
            return;
        }

        openTaskModal();
    });

    $("closeTaskModal").addEventListener(
        "click",
        closeTaskModal
    );

    $("cancelTaskModal").addEventListener(
        "click",
        closeTaskModal
    );

    $("taskForm").addEventListener(
        "submit",
        saveTask
    );

    $("taskSearch").addEventListener(
        "input",
        renderTasks
    );

    $("statusFilter").addEventListener(
        "change",
        renderTasks
    );

    $("priorityFilter").addEventListener(
        "change",
        renderTasks
    );

    // Task table actions
    $("taskTableBody").addEventListener("click", event => {

        const button = event.target.closest("[data-action]");

        if (!button) return;

        const task = tasks.find(
            item => item._id === button.dataset.id
        );

        if (!task) return;

        const action = button.dataset.action;

        if (action === "details") {
            openTaskDetails(task._id);
        }

        if (action === "edit") {
            openTaskModal(task);
        }

        if (action === "delete") {
            deleteTask(task._id);
        }
    });

    // Submit comment
    $("taskCommentForm").addEventListener(
        "submit",
        postTaskComment
    );

    // Delete comment
    $("taskCommentsList").addEventListener(
        "click",
        event => {
            const button = event.target.closest("[data-comment-id]");

            if (button) {
                deleteTaskComment(button.dataset.commentId);
            }
        }
    );

    // Close details modal (matches tasks.html)
    $("closeTaskDetailsModal").addEventListener(
        "click",
        closeTaskDetails
    );

    // Logout
    $("logoutBtn").addEventListener("click", () => {
        localStorage.removeItem("token");
        window.location.href = "login.html";
    });

    // Sidebar
    $("menuToggle").addEventListener("click", () => {

        $("sidebar").classList.toggle("active");
    });
}

// ========================================
// INITIALIZATION
// ========================================

async function initTasksPage() {

    if (!localStorage.getItem("token")) {
        window.location.href = "login.html";
        return;
    }

    initializeSocket();

setupEvents();
refreshIcons();

        await loadProfile();
    await loadWorkspaces();
    await loadNotifications();
}

document.addEventListener(
    "DOMContentLoaded",
    initTasksPage
);
