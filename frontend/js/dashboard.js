
// ========================================
// VELORA DASHBOARD
// ========================================

const API_URL = window.VELORA_CONFIG.API_BASE_URL;
const token = localStorage.getItem("token");

// ========================================
// AUTHENTICATION CHECK
// ========================================

if (!token) {
    window.location.replace("login.html");
}

// ========================================
// DOM ELEMENTS
// ========================================

const sidebar = document.getElementById("sidebar");
const menuToggle = document.getElementById("menuToggle");
const logoutBtn = document.getElementById("logoutBtn");

// ========================================
// LUCIDE ICONS
// ========================================

if (window.lucide) {
    lucide.createIcons();
}

// ========================================
// MOBILE SIDEBAR
// ========================================

if (menuToggle && sidebar) {

    menuToggle.addEventListener("click", () => {
        const isOpen = sidebar.classList.toggle("open");

        menuToggle.setAttribute(
            "aria-expanded",
            String(isOpen)
        );
    });

    document.addEventListener("click", (event) => {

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

            menuToggle.setAttribute("aria-expanded", "false");
        }

    });
}

// ========================================
// LOGOUT
// ========================================

if (logoutBtn) {

    logoutBtn.addEventListener("click", () => {

        localStorage.removeItem("token");

        window.location.replace("login.html");

    });

}

// ========================================
// API REQUEST HELPER
// ========================================

async function apiRequest(url) {

    const response = await fetch(url, {
        headers: {
            Authorization: `Bearer ${token}`
        }
    });

    if (response.status === 401 || response.status === 403) {

        localStorage.removeItem("token");

        window.location.replace("login.html");

        throw new Error("Authentication expired.");
    }

    if (!response.ok) {
        throw new Error(`API request failed: ${response.status}`);
    }

    return response.json();
}

// ========================================
// UPDATE STATISTICS
// ========================================

function updateStat(elementId, value) {

    const element = document.getElementById(elementId);

    if (element) {
        element.textContent = value;
    }

}

// ========================================
// LOAD USER PROFILE
// ========================================

async function loadUserProfile() {

    try {

        const data = await apiRequest(
            `${API_URL}/users/profile`
        );

        const user = data.user || data.profile || data;

        const nameElement = document.getElementById("userName");
        const avatarElement = document.getElementById("userAvatar");

        if (user.name) {

            if (nameElement) {
                nameElement.textContent = user.name;
            }

            if (avatarElement) {
                avatarElement.textContent =
                    user.name.trim().charAt(0).toUpperCase();
            }

        }

    } catch (error) {

        console.error("Profile loading error:", error.message);

        const nameElement = document.getElementById("userName");

        if (nameElement) {
            nameElement.textContent = "Profile unavailable";
        }

    }

}

// ========================================
// LOAD DASHBOARD DATA
// ========================================

async function loadDashboardData() {

    const statIds = [
        "workspaceStat",
        "projectStat",
        "totalTaskStat",
        "openTaskStat",
        "completedTaskStat",
        "teamMemberStat"
    ];

    statIds.forEach(id => updateStat(id, "…"));

    try {

        // --------------------------------
        // 1. FETCH WORKSPACES
        // --------------------------------

        const workspaceData = await apiRequest(
            `${API_URL}/workspaces`
        );

        const workspaces = workspaceData.workspaces || [];

        updateStat("workspaceStat", workspaces.length);

        // --------------------------------
        // 2. FETCH PROJECTS AND TASKS
        // --------------------------------

        const results = await Promise.all(

            workspaces.map(async (workspace) => {

                const [projectData, taskData] = await Promise.all([

                    apiRequest(
                        `${API_URL}/projects/workspace/${workspace._id}`
                    ),

                    apiRequest(
                        `${API_URL}/tasks/workspace/${workspace._id}`
                    )

                ]);

                return {
                    projects: projectData.projects || [],
                    tasks: taskData.tasks || [],
                    workspaceId: String(workspace._id)
                };

            })

        );

        // --------------------------------
        // 3. COMBINE ALL PROJECTS
        // --------------------------------

        const projects = results.flatMap(result =>
            result.projects
        );

        updateStat("projectStat", projects.length);

        // --------------------------------
        // 4. COMBINE ALL TASKS
        // --------------------------------

        const tasks = results.flatMap(result =>
            result.tasks
        );

        const completedTasks = tasks.filter(
            task => task.status === "Completed"
        ).length;

        const openTasks = tasks.filter(
            task =>
                task.status === "To Do" ||
                task.status === "In Progress"
        ).length;

        updateStat("totalTaskStat", tasks.length);

        updateStat("openTaskStat", openTasks);

        updateStat("completedTaskStat", completedTasks);

        // --------------------------------
        // 5. COUNT UNIQUE TEAM MEMBERS
        // --------------------------------

        const uniqueMembers = new Set();

        workspaces.forEach(workspace => {

            (workspace.members || []).forEach(member => {

                const userId = member.user?._id || member.user;

                if (userId) {
                    uniqueMembers.add(String(userId));
                }

            });

        });

        updateStat("teamMemberStat", uniqueMembers.size);

        // --------------------------------
        // 6. DISPLAY RECENT PROJECTS
        // --------------------------------

        displayRecentProjects(projects);
        displayRecentTasks(tasks);

    } catch (error) {

        console.error("Dashboard loading error:", error.message);

        if (error.message !== "Authentication expired.") {

            statIds.forEach(id => updateStat(id, "—"));

            const container = document.getElementById(
                "recentProjectsList"
            );

            if (container) {
                container.textContent = "Unable to load dashboard data.";
            }

        }

    }

}

// ========================================
// DISPLAY RECENT PROJECTS
// ========================================

function displayRecentProjects(projects) {

    const container = document.getElementById(
        "recentProjectsList"
    );

    if (!container) return;

    const recentProjects = [...projects]
        .sort((a, b) =>
            new Date(b.createdAt) - new Date(a.createdAt)
        )
        .slice(0, 5);

    if (recentProjects.length === 0) {

        container.innerHTML = `
            <div class="empty-state">
                <h3>No projects yet</h3>
                <p class="muted">
                    Create a project to see it here.
                </p>
            </div>
        `;

        return;
    }

    container.innerHTML = recentProjects.map(project => {

        const projectName = escapeDashboardHTML(
            project.name || "Untitled Project"
        );

        const description = escapeDashboardHTML(
            project.description || "No description available."
        );

        const date = project.createdAt
            ? new Date(project.createdAt).toLocaleDateString()
            : "Date unavailable";

        return `
            <div class="recent-project-item">

                <div>
                    <h3>${projectName}</h3>

                    <p>${description}</p>
                </div>

                <span class="recent-project-date">
                    ${escapeDashboardHTML(date)}
                </span>

            </div>
        `;

    }).join("");

}


// ========================================
// DISPLAY RECENT TASKS
// ========================================

function displayRecentTasks(tasks) {

    const container = document.getElementById("recentTasksList");

    if (!container) return;

    const recentTasks = [...tasks]
        .sort((a, b) =>
            new Date(b.createdAt) - new Date(a.createdAt)
        )
        .slice(0, 5);

    if (recentTasks.length === 0) {

        container.innerHTML = `
            <div class="empty-state">
                <h3>No tasks yet</h3>
                <p class="muted">
                    Create a task to see it here.
                </p>
            </div>
        `;

        return;
    }

    container.innerHTML = recentTasks.map(task => {

        const title = escapeDashboardHTML(
            task.title || "Untitled Task"
        );

        const projectName = escapeDashboardHTML(
            task.project?.name || "No project"
        );

        const status = escapeDashboardHTML(
            task.status || "To Do"
        );

        const date = task.createdAt
            ? new Date(task.createdAt).toLocaleDateString()
            : "Date unavailable";

        return `
            <div class="recent-project-item">

                <div>
                    <h3>${title}</h3>

                    <p>${projectName}</p>

                    <span class="task-status">
                        ${status}
                    </span>
                </div>

                <span class="recent-project-date">
                    ${escapeDashboardHTML(date)}
                </span>

            </div>
        `;

    }).join("");

}

// ========================================
// HTML SECURITY HELPER
// ========================================

function escapeDashboardHTML(value) {

    return String(value).replace(/[&<>"']/g, character => ({

        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"

    })[character]);

}

// ========================================
// INITIALIZE DASHBOARD
// ========================================

if (token) {

    loadUserProfile();

    loadDashboardData();

}
