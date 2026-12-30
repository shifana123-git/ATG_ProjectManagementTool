
const API_URL = window.VELORA_CONFIG.API_BASE_URL;

const $ = (id) => document.getElementById(id);

// DOM ELEMENTS
const grid = $("workspaceGrid");
const modal = $("workspaceModal");
const form = $("workspaceForm");
const formError = $("formError");
const createButton = $("createButton");

const detailsModal = $("workspaceDetailsModal");
const closeDetailsButton = $("closeWorkspaceDetails");
const closeDetailsFooterButton = $("closeWorkspaceDetailsButton");

const addMemberForm = $("addMemberForm");
const memberEmail = $("memberEmail");
const memberRole = $("memberRole");
const memberError = $("memberError");
const addMemberButton = $("addMemberButton");

const sidebar = $("sidebar");
const menuToggle = $("menuToggle");

let toastTimer = null;
let workspaces = [];
let currentWorkspaceId = null;

// ICONS
function refreshIcons() {
    if (window.lucide) {
        window.lucide.createIcons();
    }
}

// TOAST
function showToast(message, type = "success") {
    const toast = $("toast");
    if (!toast) return;

    toast.textContent = message;
    toast.className = `toast show ${type}`;

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
        toast.classList.remove("show");
    }, 3000);
}

// API REQUEST
async function apiRequest(path, options = {}) {
    const token = localStorage.getItem("token");

    if (!token) {
        window.location.href = "login.html";
        throw new Error("Please log in again.");
    }

    const response = await fetch(`${API_URL}${path}`, {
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

    if (!response.ok || data.success === false) {
        throw new Error(data.message || "API request failed.");
    }

    return data;
}

// LOAD WORKSPACES
async function loadWorkspaces() {
    grid.textContent = "Loading workspaces...";

    try {
        const data = await apiRequest("/workspaces");

        workspaces = Array.isArray(data.workspaces)
            ? data.workspaces
            : [];

        renderWorkspaces();

    } catch (error) {
        console.error("Load workspaces error:", error);

        grid.replaceChildren();

        const message = document.createElement("p");
        message.className = "form-error";
        message.textContent = error.message;

        const retry = document.createElement("button");
        retry.className = "btn btn-secondary";
        retry.textContent = "Retry";
        retry.addEventListener("click", loadWorkspaces);

        grid.append(message, retry);
        showToast(error.message, "error");
    }
}

// RENDER WORKSPACES
function renderWorkspaces() {
    grid.replaceChildren();

    $("workspaceCount").textContent = workspaces.length;

    if (!workspaces.length) {
        grid.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">
                    <i data-lucide="layers"></i>
                </div>
                <h3>No workspaces yet</h3>
                <p class="muted">
                    Create your first workspace to organize your team.
                </p>
                <button class="btn btn-primary" id="emptyCreate">
                    <i data-lucide="plus"></i>
                    Create Workspace
                </button>
            </div>
        `;

        $("emptyCreate").addEventListener("click", openModal);
        refreshIcons();
        return;
    }

    workspaces.forEach(workspace => {
        const card = document.createElement("article");

        card.className = "workspace-card";
        card.setAttribute("role", "button");
        card.setAttribute("tabindex", "0");

        card.innerHTML = `
            <div class="card-banner"></div>
            <div class="card-content">
                <div class="workspace-icon"></div>
                <h3 class="workspace-name"></h3>
                <p class="card-description"></p>
                <div class="card-footer">
                    <span class="member-count">
                        <i data-lucide="users"></i>
                        <span class="member-number"></span>
                    </span>
                </div>
            </div>
        `;

        const name = workspace.name || "Workspace";

        card.querySelector(".workspace-icon").textContent =
            name.charAt(0).toUpperCase();

        card.querySelector(".workspace-name").textContent = name;

        card.querySelector(".card-description").textContent =
            workspace.description || "No description added.";

        const count = Array.isArray(workspace.members)
            ? workspace.members.length
            : 0;

        card.querySelector(".member-number").textContent =
            `${count} ${count === 1 ? "member" : "members"}`;

        card.addEventListener("click", () => {
            openWorkspaceDetails(workspace._id);
        });

        card.addEventListener("keydown", event => {
            if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                openWorkspaceDetails(workspace._id);
            }
        });

        grid.appendChild(card);
    });

    refreshIcons();
}

// WORKSPACE DETAILS
async function openWorkspaceDetails(workspaceId) {
    if (!detailsModal) {
        showToast("Workspace details modal is missing.", "error");
        return;
    }

    currentWorkspaceId = workspaceId;

    $("detailWorkspaceName").textContent = "Loading...";
    $("detailWorkspaceDescription").textContent = "";
    $("detailMemberCount").textContent = "Loading...";
    $("detailMembers").replaceChildren();

    if (memberError) memberError.textContent = "";

    detailsModal.showModal();

    try {
        const data = await apiRequest(
            `/workspaces/${encodeURIComponent(workspaceId)}`
        );

        const workspace = data.workspace;

        if (!workspace) {
            throw new Error("Workspace details not found.");
        }

        $("detailWorkspaceName").textContent =
            workspace.name || "Workspace";

        $("detailWorkspaceDescription").textContent =
            workspace.description || "No description added.";

        const members = Array.isArray(workspace.members)
            ? workspace.members
            : [];

        $("detailMemberCount").textContent =
            `${members.length} ${members.length === 1 ? "member" : "members"}`;

        const container = $("detailMembers");
        container.replaceChildren();

        if (!members.length) {
            container.textContent = "No members found.";
        }

        members.forEach(member => {
            const user = member.user || {};

            const item = document.createElement("div");
            item.className = "workspace-member";

            const name = document.createElement("strong");
            name.textContent =
                user.name || user.email || "Workspace member";

            const role = document.createElement("span");
            role.className = "role-badge";
            role.textContent = member.role || "Member";

            item.append(name, role);
            container.appendChild(item);
        });

        refreshIcons();

    } catch (error) {
        console.error("Workspace details error:", error);
        showToast(error.message, "error");
        detailsModal.close();
    }
}

// ADD WORKSPACE MEMBER
async function addWorkspaceMember(event) {
    event.preventDefault();

    const email = memberEmail.value.trim();
    const role = memberRole.value;

    memberError.textContent = "";

    if (!email) {
        memberError.textContent = "Please enter a member email.";
        return;
    }

    if (!currentWorkspaceId) {
        memberError.textContent = "Workspace not selected.";
        return;
    }

    addMemberButton.disabled = true;
    addMemberButton.textContent = "Adding...";

    try {
        await apiRequest(
            `/workspaces/${encodeURIComponent(currentWorkspaceId)}/members`,
            {
                method: "POST",
                body: JSON.stringify({ email, role })
            }
        );

        memberEmail.value = "";
        memberRole.value = "Member";

        showToast("Member added successfully.");

        await openWorkspaceDetails(currentWorkspaceId);
        await loadWorkspaces();

    } catch (error) {
        console.error("Add member error:", error);
        memberError.textContent = error.message;

    } finally {
        addMemberButton.disabled = false;
        addMemberButton.textContent = "Add Member";
    }
}

// CREATE MODAL
function openModal() {
    formError.textContent = "";
    form.reset();
    modal.showModal();
}

function closeModal() {
    if (modal.open) modal.close();
}

// CREATE WORKSPACE
async function createWorkspace(event) {
    event.preventDefault();

    const name = $("workspaceName").value.trim();
    const description = $("workspaceDescription").value.trim();

    if (name.length < 2 || name.length > 80) {
        formError.textContent =
            "Workspace name must contain 2 to 80 characters.";
        return;
    }

    if (description.length > 500) {
        formError.textContent =
            "Description cannot exceed 500 characters.";
        return;
    }

    formError.textContent = "";
    createButton.disabled = true;
    createButton.textContent = "Creating...";

    try {
        await apiRequest("/workspaces", {
            method: "POST",
            body: JSON.stringify({ name, description })
        });

        form.reset();
        closeModal();

        showToast("Workspace created successfully.");

        await loadWorkspaces();

    } catch (error) {
        console.error("Create workspace error:", error);
        formError.textContent = error.message;

    } finally {
        createButton.disabled = false;
        createButton.textContent = "Create Workspace";
    }
}

// CLOSE DETAILS
function closeDetailsModal() {
    if (detailsModal?.open) {
        detailsModal.close();
    }
}

// SIDEBAR
function setupSidebar() {
    if (!menuToggle || !sidebar) return;

    menuToggle.addEventListener("click", () => {
        sidebar.classList.toggle("open");
    });

    document.addEventListener("click", event => {
        if (
            window.innerWidth <= 768 &&
            !sidebar.contains(event.target) &&
            !menuToggle.contains(event.target)
        ) {
            sidebar.classList.remove("open");
        }
    });
}

// EVENTS
function setupEvents() {
    $("openModal").addEventListener("click", openModal);
    $("closeModal").addEventListener("click", closeModal);
    $("cancelModal").addEventListener("click", closeModal);

    form.addEventListener("submit", createWorkspace);

    if (addMemberForm) {
        addMemberForm.addEventListener("submit", addWorkspaceMember);
    }

    closeDetailsButton?.addEventListener(
        "click",
        closeDetailsModal
    );

    closeDetailsFooterButton?.addEventListener(
        "click",
        closeDetailsModal
    );

    setupSidebar();
}

// INITIALIZATION
document.addEventListener("DOMContentLoaded", () => {
    if (!localStorage.getItem("token")) {
        window.location.href = "login.html";
        return;
    }

    setupEvents();
    refreshIcons();
    loadWorkspaces();
});
