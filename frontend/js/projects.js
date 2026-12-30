
const API_URL = window.VELORA_CONFIG.API_BASE_URL;

const token = localStorage.getItem("token");
const $ = id => document.getElementById(id);

const workspaceSelect = $("workspaceSelect");
const projectGrid = $("projectGrid");
const projectSearch = $("projectSearch");
const projectModal = $("projectModal");
const projectForm = $("projectForm");
const detailsModal = $("detailsModal");

const sidebar = $("sidebar");
const menuToggle = $("menuToggle");

let projects = [];
let workspaces = [];
let currentProjectId = null;
let toastTimer = null;

let projectSocket = null;
let projectSocketWorkspaceId = null;
let activeBoardProjectId = null;
const savedWorkspaceId = localStorage.getItem("selectedWorkspaceId");

// AUTHENTICATION
if (!token) {
    window.location.replace("login.html");
}

// API REQUEST
async function apiRequest(path, options = {}) {
    const response = await fetch(`${API_URL}${path}`, {
        ...options,
        cache: "no-store",
        headers: {
            "Content-Type": "application/json",
            ...(options.headers || {}),
            Authorization: `Bearer ${token}`
        }
    });

    const data = await response.json().catch(() => ({}));

    if (response.status === 401) {
        localStorage.removeItem("token");
        localStorage.removeItem("selectedWorkspaceId");
        window.location.replace("login.html");
        throw new Error("Session expired. Please log in again.");
    }

    if (!response.ok || data.success === false) {
        throw new Error(data.message || "Request failed.");
    }

    return data;
}

// ICONS
function refreshIcons() {
    if (window.lucide) {
        window.lucide.createIcons();
    }
}

// TOAST
function showToast(message) {
    const toast = $("toast");
    if (!toast) return;

    toast.textContent = message;
    toast.classList.add("show");

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
        toast.classList.remove("show");
    }, 3000);
}

// DATE FORMATTING
function formatDate(date) {
    if (!date) return "Not set";

    const parsed = new Date(date);

    if (Number.isNaN(parsed.getTime())) return "Not set";

    return parsed.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric"
    });
}

function dateInputValue(date) {
    if (!date) return "";

    const parsed = new Date(date);

    if (Number.isNaN(parsed.getTime())) return "";

    return [
        parsed.getFullYear(),
        String(parsed.getMonth() + 1).padStart(2, "0"),
        String(parsed.getDate()).padStart(2, "0")
    ].join("-");
}

// PROFILE
async function loadProfile() {
    try {
        const data = await apiRequest("/users/profile");
        const user = data.user || data.profile || data;

        if (user.name) {
            $("userName").textContent = user.name;
            $("userAvatar").textContent =
                user.name.trim().charAt(0).toUpperCase();
        }
    } catch (error) {
        console.error("Profile:", error.message);
    }
}

// LOAD WORKSPACES
async function loadWorkspaces() {
    workspaceSelect.replaceChildren(
        new Option("Loading workspaces...", "")
    );

    try {
        const data = await apiRequest("/workspaces");

        workspaces = Array.isArray(data.workspaces)
            ? data.workspaces
            : [];

        workspaceSelect.replaceChildren();

        if (!workspaces.length) {
            workspaceSelect.add(
                new Option("No workspaces found", "")
            );

            projects = [];
            renderEmpty("Create a workspace before adding projects.");
            return;
        }

        workspaces.forEach(workspace => {
            workspaceSelect.add(
                new Option(workspace.name, workspace._id)
            );
        });

        // Restore previously selected workspace
        if (
            savedWorkspaceId &&
            workspaces.some(
                workspace => workspace._id === savedWorkspaceId
            )
        ) {
            workspaceSelect.value = savedWorkspaceId;
        }

        // Save current selection
        localStorage.setItem(
    "selectedWorkspaceId",
    workspaceSelect.value
);

syncProjectSocketWorkspace();

await loadProjects();

    } catch (error) {
        console.error("Workspace loading:", error);

        workspaceSelect.replaceChildren(
            new Option("Could not load workspaces", "")
        );

        renderEmpty(error.message);
    }
}

// LOAD PROJECTS
async function loadProjects() {
    const workspaceId = workspaceSelect.value;

    if (!workspaceId) {
        projects = [];
        renderEmpty("Please select a workspace.");
        return;
    }

    projectGrid.textContent = "Loading projects...";

    try {
        const data = await apiRequest(
            `/projects/workspace/${encodeURIComponent(workspaceId)}`
        );

        projects = Array.isArray(data.projects)
            ? data.projects
            : [];

        renderProjects();

    } catch (error) {
        console.error("Project loading:", error);

        projects = [];
        renderEmpty(error.message);
    }
}

// EMPTY STATE
function renderEmpty(message) {
    projectGrid.replaceChildren();

    const container = document.createElement("div");
    container.className = "empty-state";

    const icon = document.createElement("i");
    icon.setAttribute("data-lucide", "folder-open");

    const heading = document.createElement("h3");
    heading.textContent = "No projects to display";

    const description = document.createElement("p");
    description.className = "muted";
    description.textContent = message;

    container.append(icon, heading, description);
    projectGrid.appendChild(container);

    $("projectCount").textContent = "0 projects";

    refreshIcons();
}

// RENDER PROJECTS
function renderProjects() {
    const search = projectSearch.value.trim().toLowerCase();

    const filtered = projects.filter(project =>
        (project.name || "").toLowerCase().includes(search) ||
        (project.description || "").toLowerCase().includes(search)
    );

    projectGrid.replaceChildren();

    $("projectCount").textContent =
        `${filtered.length} ${filtered.length === 1 ? "project" : "projects"}`;

    if (!filtered.length) {
        renderEmpty(
            projects.length
                ? "No projects match your search."
                : "Create your first project in this workspace."
        );
        return;
    }

    filtered.forEach(project => {
        const card = document.createElement("article");
        card.className = "project-card";

        const top = document.createElement("div");
        top.className = "project-card-top";

        const icon = document.createElement("div");
        icon.className = "project-icon";

        const iconElement = document.createElement("i");
        iconElement.setAttribute("data-lucide", "folder-kanban");

        icon.appendChild(iconElement);
        top.appendChild(icon);

        const heading = document.createElement("h3");
        heading.textContent = project.name || "Untitled Project";

        const description = document.createElement("p");
        description.className = "project-description";
        description.textContent =
            project.description || "No description added.";

        const badges = document.createElement("div");
        badges.className = "project-badges";

        const status = document.createElement("span");
        status.className = "project-badge";
        status.textContent = project.status || "Active";

        const priorityValue = project.priority || "Medium";

        const priority = document.createElement("span");
        priority.className =
            "project-badge priority-" + priorityValue.toLowerCase();

        priority.textContent = priorityValue + " Priority";

        badges.append(status, priority);

        const dates = document.createElement("div");
        dates.className = "project-dates";

        const start = document.createElement("span");
        start.textContent = "Start: " + formatDate(project.startDate);

        const due = document.createElement("span");
        due.textContent = "Due: " + formatDate(project.dueDate);

        dates.append(start, due);

        const actions = document.createElement("div");
        actions.className = "project-actions";

        const viewButton = document.createElement("button");
        viewButton.type = "button";
        viewButton.textContent = "View";
        viewButton.addEventListener("click", () =>
            viewProject(project._id)
        );

        const editButton = document.createElement("button");
        editButton.type = "button";
        editButton.textContent = "Edit";
        editButton.addEventListener("click", () =>
            openEditModal(project._id)
        );

        const deleteButton = document.createElement("button");
        deleteButton.type = "button";
        deleteButton.textContent = "Delete";
        deleteButton.className = "delete-btn";
        deleteButton.addEventListener("click", () =>
            deleteProject(project._id)
        );

        actions.append(viewButton, editButton, deleteButton);

        card.append(
            top,
            heading,
            description,
            badges,
            dates,
            actions
        );

        projectGrid.appendChild(card);
    });

    refreshIcons();
}

// CREATE MODAL
function openCreateModal() {
    currentProjectId = null;

    projectForm.reset();

    $("modalTitle").textContent = "Create Project";
    $("saveProjectBtn").textContent = "Create Project";
    $("projectStatus").value = "Active";
    $("projectPriority").value = "Medium";
    $("formError").textContent = "";

    projectModal.showModal();
}

// EDIT MODAL
function openEditModal(projectId) {
    const project = projects.find(item => item._id === projectId);

    if (!project) {
        showToast("Project not found.");
        return;
    }

    currentProjectId = projectId;

    $("modalTitle").textContent = "Edit Project";
    $("saveProjectBtn").textContent = "Save Changes";
    $("formError").textContent = "";

    $("projectName").value = project.name || "";
    $("projectDescription").value = project.description || "";
    $("projectPriority").value = project.priority || "Medium";
    $("projectStatus").value = project.status || "Active";
    $("startDate").value = dateInputValue(project.startDate);
    $("dueDate").value = dateInputValue(project.dueDate);

    projectModal.showModal();
}

// CREATE OR UPDATE PROJECT
projectForm.addEventListener("submit", async event => {
    event.preventDefault();

    const workspaceId = workspaceSelect.value;

    if (!workspaceId) {
        $("formError").textContent = "Please select a workspace.";
        return;
    }

    const name = $("projectName").value.trim();

    if (!name) {
        $("formError").textContent = "Project name is required.";
        return;
    }

    const startDate = $("startDate").value;
    const dueDate = $("dueDate").value;

    if (startDate && dueDate && dueDate < startDate) {
        $("formError").textContent =
            "Due date cannot be before the start date.";
        return;
    }

    const payload = {
        name,
        description: $("projectDescription").value.trim(),
        priority: $("projectPriority").value,
        status: $("projectStatus").value,
        startDate: startDate || null,
        dueDate: dueDate || null
    };

    const button = $("saveProjectBtn");
    const editing = Boolean(currentProjectId);

    button.disabled = true;
    button.textContent = "Saving...";
    $("formError").textContent = "";

    try {
        if (editing) {
            await apiRequest(`/projects/${currentProjectId}`, {
                method: "PUT",
                body: JSON.stringify(payload)
            });

            showToast("Project updated successfully.");
        } else {
            await apiRequest("/projects", {
                method: "POST",
                body: JSON.stringify({
                    ...payload,
                    workspace: workspaceId
                })
            });

            showToast("Project created successfully.");
        }

        projectModal.close();
        projectForm.reset();
        currentProjectId = null;

        await loadProjects();

    } catch (error) {
        $("formError").textContent = error.message;

    } finally {
        button.disabled = false;
        button.textContent = currentProjectId
            ? "Save Changes"
            : "Create Project";
    }
});
// ========================================
// PROJECT KANBAN BOARD
// ========================================

const PROJECT_BOARD_STATUSES = [
    "To Do",
    "In Progress",
    "Completed"
];

let draggedProjectTaskId = null;
// LOAD PROJECT TASKS
async function loadProjectBoard(projectId) {

    const board = $("projectKanban");

    if (!board) return;

    const workspaceId = workspaceSelect.value;

    if (!workspaceId) {
        board.textContent = "Please select a workspace.";
        return;
    }

    board.textContent = "Loading project tasks...";

    try {
        const response = await apiRequest(
            `/tasks/workspace/${encodeURIComponent(workspaceId)}`
        );

        const allTasks = Array.isArray(response.tasks)
            ? response.tasks
            : [];

        // Display only tasks belonging to this project
        const projectTasks = allTasks.filter(task => {

            const taskProjectId =
                typeof task.project === "object"
                    ? task.project?._id
                    : task.project;

            return String(taskProjectId) === String(projectId);
        });

        renderProjectKanban(projectId, projectTasks);

    } catch (error) {
        console.error("Project board loading:", error);

        board.textContent = "Unable to load project tasks.";

        showToast(error.message);
    }
}


// RENDER KANBAN BOARD
function renderProjectKanban(projectId, tasks) {

    const board = $("projectKanban");

    if (!board) return;

    board.replaceChildren();

    PROJECT_BOARD_STATUSES.forEach(status => {

        const statusTasks = tasks.filter(
            task => task.status === status
        );

        const column = document.createElement("section");
        column.className = "project-kanban-column";

        const header = document.createElement("div");
        header.className = "project-kanban-column-header";

        const heading = document.createElement("h4");
        heading.textContent = status;

        const count = document.createElement("span");
        count.className = "project-kanban-count";
        count.textContent = statusTasks.length;

        header.append(heading, count);

        const list = document.createElement("div");
        list.className = "project-kanban-list";
        list.dataset.status = status;

list.addEventListener("dragover", event => {
    event.preventDefault();

    event.dataTransfer.dropEffect = "move";

    list.classList.add("is-drag-over");
});

list.addEventListener("dragleave", event => {
    if (!list.contains(event.relatedTarget)) {
        list.classList.remove("is-drag-over");
    }
});

list.addEventListener("drop", async event => {
    event.preventDefault();

    list.classList.remove("is-drag-over");

    const taskId = event.dataTransfer.getData("text/plain");

    const newStatus = list.dataset.status;

    const movingTask = tasks.find(
        item => String(item._id) === String(taskId)
    );

    if (!movingTask || movingTask.status === newStatus) {
        return;
    }

    await updateProjectBoardTaskStatus(
        taskId,
        newStatus,
        projectId
    );
});

        if (!statusTasks.length) {

            const empty = document.createElement("p");
            empty.className = "project-kanban-empty";
            empty.textContent = "No tasks yet";

            list.appendChild(empty);
        }

        statusTasks.forEach(task => {

            const card = document.createElement("article");
            card.className = "project-task-card";
            card.draggable = true;

card.addEventListener("dragstart", event => {
    draggedProjectTaskId = task._id;

    event.dataTransfer.setData(
        "text/plain",
        task._id
    );

    event.dataTransfer.effectAllowed = "move";

    card.classList.add("is-dragging");
});

card.addEventListener("dragend", () => {
    draggedProjectTaskId = null;
    card.classList.remove("is-dragging");

    document.querySelectorAll(".project-kanban-list")
        .forEach(list => {
            list.classList.remove("is-drag-over");
        });
});

            const title = document.createElement("h5");
            title.textContent = task.title || "Untitled task";

            const description = document.createElement("p");
            description.className = "project-task-description";
            description.textContent =
                task.description || "No description";

            const priority = document.createElement("span");
            priority.className =
                `project-task-priority priority-${String(
                    task.priority || "Medium"
                ).toLowerCase()}`;

            priority.textContent =
                `${task.priority || "Medium"} Priority`;

            const assignee = document.createElement("span");
            assignee.className = "project-task-assignee";
            assignee.textContent =
                `Assigned: ${task.assignedTo?.name || "Unassigned"}`;

            const dueDate = document.createElement("span");
            dueDate.className = "project-task-due";
            dueDate.textContent =
                `Due: ${formatDate(task.dueDate)}`;

            // Change task status
            const statusSelect = document.createElement("select");

            statusSelect.className = "project-task-status";

            statusSelect.setAttribute(
                "aria-label",
                `Change status of ${task.title}`
            );

            PROJECT_BOARD_STATUSES.forEach(optionStatus => {

                const option = document.createElement("option");

                option.value = optionStatus;
                option.textContent = optionStatus;
                option.selected = optionStatus === status;

                statusSelect.appendChild(option);
            });

            statusSelect.addEventListener("change", async () => {

                await updateProjectBoardTaskStatus(
                    task._id,
                    statusSelect.value,
                    projectId
                );

            });

            card.append(
                title,
                description,
                priority,
                assignee,
                dueDate,
                statusSelect
            );

            list.appendChild(card);
        });

        column.append(header, list);
        board.appendChild(column);
    });
}


// UPDATE TASK STATUS
async function updateProjectBoardTaskStatus(
    taskId,
    newStatus,
    projectId
) {

    try {

        await apiRequest(
            `/tasks/${encodeURIComponent(taskId)}`,
            {
                method: "PUT",
                body: JSON.stringify({
                    status: newStatus
                })
            }
        );

        showToast("Task status updated successfully.");

        // Reload board with the updated MongoDB data
        await loadProjectBoard(projectId);

    } catch (error) {

        console.error("Task status update:", error);

        showToast(error.message);

        // Restore the previous board state
        await loadProjectBoard(projectId);
    }
}
// ========================================
// PROJECT BOARD SOCKET.IO
// ========================================

function syncProjectSocketWorkspace() {

    if (!projectSocket || !projectSocket.connected) {
        return;
    }

    const newWorkspaceId = workspaceSelect.value;

    if (!newWorkspaceId) return;

    if (
        projectSocketWorkspaceId &&
        projectSocketWorkspaceId !== newWorkspaceId
    ) {
        projectSocket.emit(
            "workspace:leave",
            projectSocketWorkspaceId
        );

        projectSocketWorkspaceId = null;
    }

    projectSocket.emit(
        "workspace:join",
        newWorkspaceId,
        response => {

            if (response.success) {
                projectSocketWorkspaceId = newWorkspaceId;

                console.log(
                    "Projects page joined workspace:",
                    newWorkspaceId
                );
            } else {
                console.error(
                    "Workspace join failed:",
                    response.message
                );
            }
        }
    );
}


function refreshOpenProjectBoard(data) {

    if (!data || !data.workspaceId) return;

    if (
        String(data.workspaceId) !==
        String(workspaceSelect.value)
    ) {
        return;
    }

    if (!activeBoardProjectId || !detailsModal.open) {
        return;
    }

    console.log("Refreshing project board after live update.");

    loadProjectBoard(activeBoardProjectId);
}


function initializeProjectSocket() {

    if (!token || typeof io !== "function") {
        console.error("Socket.IO client is unavailable.");
        return;
    }

    projectSocket = io(window.VELORA_CONFIG.SOCKET_URL, {
        auth: {
            token: token
        },
        reconnection: true,
        reconnectionAttempts: 5,
        reconnectionDelay: 1000
    });

    projectSocket.on("connect", () => {

        console.log(
            "VELORA Projects Socket connected:",
            projectSocket.id
        );

        projectSocketWorkspaceId = null;

        syncProjectSocketWorkspace();
    });

    projectSocket.on("connect_error", error => {
        console.error(
            "Projects Socket connection failed:",
            error.message
        );
    });

    projectSocket.on("task:created", refreshOpenProjectBoard);

    projectSocket.on("task:updated", refreshOpenProjectBoard);

    projectSocket.on("task:deleted", refreshOpenProjectBoard);

    projectSocket.on("disconnect", reason => {
        console.log(
            "Projects Socket disconnected:",
            reason
        );
    });
}
// VIEW PROJECT
async function viewProject(projectId) {
    try {
        const data = await apiRequest(
            `/projects/${encodeURIComponent(projectId)}`
        );

        const project = data.project;

        if (!project) {
            throw new Error("Project not found.");
        }

        $("detailsName").textContent = project.name || "Project Details";

        const fields = [
            ["Description", project.description || "No description"],
            ["Status", project.status || "Not set"],
            ["Priority", project.priority || "Not set"],
            ["Start Date", formatDate(project.startDate)],
            ["Due Date", formatDate(project.dueDate)],
            ["Created By", project.createdBy?.name || "Unknown"],
            ["Project ID", project._id]
        ];

        const content = $("detailsContent");
        content.replaceChildren();

        fields.forEach(([label, value]) => {
            const item = document.createElement("div");
            item.className = "detail-item";

            const title = document.createElement("strong");
            title.textContent = label;

            const text = document.createElement("span");
            text.textContent = value || "Not available";

            item.append(title, text);
            content.appendChild(item);
        });

        activeBoardProjectId = projectId;

detailsModal.showModal();

await loadProjectBoard(projectId);

    } catch (error) {
        showToast(error.message);
    }
}

// DELETE PROJECT
async function deleteProject(projectId) {
    const project = projects.find(item => item._id === projectId);

    if (!project) return;

    if (!confirm(`Are you sure you want to delete "${project.name}"?`)) {
        return;
    }

    try {
        await apiRequest(`/projects/${projectId}`, {
            method: "DELETE"
        });

        showToast("Project deleted successfully.");

        await loadProjects();

    } catch (error) {
        showToast(error.message);
    }
}

// WORKSPACE CHANGE
workspaceSelect.addEventListener("change", () => {
    localStorage.setItem(
        "selectedWorkspaceId",
        workspaceSelect.value
    );

    syncProjectSocketWorkspace();

    activeBoardProjectId = null;

    loadProjects();
});
// SEARCH
projectSearch.addEventListener("input", renderProjects);

// MODAL BUTTONS
$("openCreateModal").addEventListener("click", () => {
    if (!workspaceSelect.value) {
        showToast("Please select a workspace first.");
        return;
    }

    openCreateModal();
});

$("closeModal").addEventListener("click", () => {
    projectModal.close();
});

$("cancelModal").addEventListener("click", () => {
    projectModal.close();
});

$("closeDetails").addEventListener("click", () => {
    activeBoardProjectId = null;
    detailsModal.close();
});
// LOGOUT
$("logoutBtn").addEventListener("click", () => {
    localStorage.removeItem("token");
    localStorage.removeItem("selectedWorkspaceId");
    window.location.replace("login.html");
});

// MOBILE SIDEBAR
if (menuToggle && sidebar) {
    menuToggle.addEventListener("click", () => {
        const open = sidebar.classList.toggle("open");
        menuToggle.setAttribute("aria-expanded", String(open));
    });

    document.addEventListener("click", event => {
        if (
            window.innerWidth <= 768 &&
            !sidebar.contains(event.target) &&
            !menuToggle.contains(event.target)
        ) {
            sidebar.classList.remove("open");
            menuToggle.setAttribute("aria-expanded", "false");
        }
    });

    window.addEventListener("resize", () => {
        if (window.innerWidth > 768) {
            sidebar.classList.remove("open");
        }
    });
}

// INITIALIZATION
document.addEventListener("DOMContentLoaded", () => {
    if (!token) return;

    refreshIcons();
    initializeProjectSocket();
    loadProfile();
    loadWorkspaces();
});