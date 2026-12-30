
// ========================================
// VELORA - TEAM MANAGEMENT
// ========================================

const API_URL = window.VELORA_CONFIG.API_BASE_URL;

const token = localStorage.getItem("token");

let workspaces = [];
let currentWorkspace = null;
let currentMembers = [];
let currentUser = null;

let toastTimer = null;


// ========================================
// AUTHENTICATION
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

const workspaceSelect = document.getElementById("workspaceSelect");
const workspaceDescription = document.getElementById("workspaceDescription");

const membersContainer = document.getElementById("membersContainer");
const memberSearch = document.getElementById("memberSearch");

const openAddMember = document.getElementById("openAddMember");
const addMemberModal = document.getElementById("addMemberModal");

const addMemberForm = document.getElementById("addMemberForm");
const closeAddMember = document.getElementById("closeAddMember");
const cancelAddMember = document.getElementById("cancelAddMember");

const memberEmail = document.getElementById("memberEmail");
const memberRole = document.getElementById("memberRole");

const memberError = document.getElementById("memberError");
const addMemberButton = document.getElementById("addMemberButton");


// ========================================
// ICONS
// ========================================

function refreshIcons() {
    if (window.lucide) {
        window.lucide.createIcons();
    }
}


// ========================================
// API REQUEST HELPER
// ========================================

async function apiRequest(path, options = {}) {

    const response = await fetch(`${API_URL}${path}`, {

        method: options.method || "GET",

        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
        },

        body: options.body
            ? JSON.stringify(options.body)
            : undefined

    });

    let data = {};

    try {
        data = await response.json();
    } catch {
        data = {};
    }

    if (response.status === 401) {

        localStorage.removeItem("token");

        window.location.replace("login.html");

        throw new Error("Your session has expired. Please log in again.");

    }

    if (!response.ok || data.success === false) {

        throw new Error(
            data.message || `Request failed (${response.status})`
        );

    }

    return data;

}


// ========================================
// HTML ESCAPING
// ========================================

function escapeHTML(value) {

    return String(value ?? "").replace(/[&<>"']/g, character => ({

        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"

    })[character]);

}


// ========================================
// USER ID HELPER
// ========================================

function getUserId(user) {

    if (!user) return "";

    if (typeof user === "object") {
        return String(user._id || user.id || "");
    }

    return String(user);

}


// ========================================
// TOAST
// ========================================

function showToast(message) {

    const toast = document.getElementById("toast");

    if (!toast) return;

    toast.textContent = message;

    toast.classList.add("show");

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {

        toast.classList.remove("show");

    }, 3000);

}


// ========================================
// FORM ERROR
// ========================================

function showFormError(message) {

    if (!memberError) return;

    memberError.textContent = message;

    memberError.classList.add("show");

}

function clearFormError() {

    if (!memberError) return;

    memberError.textContent = "";

    memberError.classList.remove("show");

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
// LOAD USER PROFILE
// ========================================

async function loadUserProfile() {

    const data = await apiRequest("/users/profile");

    currentUser = data.user || data.profile || data;

    const nameElement = document.getElementById("userName");
    const avatarElement = document.getElementById("userAvatar");

    if (nameElement) {
        nameElement.textContent = currentUser.name || "User";
    }

    if (avatarElement) {

        const name = currentUser.name || "U";

        avatarElement.textContent =
            name.trim().charAt(0).toUpperCase();

    }

}


// ========================================
// LOAD WORKSPACES
// ========================================

async function loadWorkspaces() {

    try {

        const data = await apiRequest("/workspaces");

        workspaces = data.workspaces || [];

        if (!workspaceSelect) return;

        if (workspaces.length === 0) {

            workspaceSelect.innerHTML =
                '<option value="">No workspaces available</option>';

            workspaceSelect.disabled = true;

            updateStatistics([]);

            showEmptyState(
                "No workspaces found",
                "Create or join a workspace to manage its team."
            );

            return;

        }

        workspaceSelect.innerHTML = workspaces.map(workspace => `

            <option value="${escapeHTML(workspace._id)}">
                ${escapeHTML(workspace.name)}
            </option>

        `).join("");

        workspaceSelect.disabled = false;

        await selectWorkspace(workspaces[0]._id);

    } catch (error) {

        console.error("Workspace loading error:", error);

        showEmptyState(
            "Unable to load workspaces",
            error.message
        );

    }

}


// ========================================
// WORKSPACE SELECTION
// ========================================

if (workspaceSelect) {

    workspaceSelect.addEventListener("change", async () => {

        await selectWorkspace(workspaceSelect.value);

    });

}

async function selectWorkspace(workspaceId) {

    currentWorkspace = workspaces.find(
        workspace => String(workspace._id) === String(workspaceId)
    );

    if (!currentWorkspace) return;

    if (workspaceDescription) {

        workspaceDescription.textContent =
            currentWorkspace.description || "Workspace team members";

    }

    if (memberSearch) {
        memberSearch.value = "";
    }

    await loadWorkspaceMembers();

}


// ========================================
// LOAD MEMBERS
// ========================================

async function loadWorkspaceMembers() {

    if (!currentWorkspace) return;

    membersContainer.innerHTML = `
        <div class="team-loading">
            Loading workspace members...
        </div>
    `;

    try {

        const data = await apiRequest(
            `/workspaces/${currentWorkspace._id}/members`
        );

        currentMembers = data.members || [];

        updateStatistics(currentMembers);

        updatePermissions();

        if (memberSearch) {
            memberSearch.disabled = false;
        }

        displayMembers(currentMembers);

    } catch (error) {

        console.error("Member loading error:", error);

        currentMembers = [];

        updateStatistics([]);

        showEmptyState(
            "Unable to load members",
            error.message
        );

    }

}


// ========================================
// CURRENT USER ROLE
// ========================================

function getCurrentUserRole() {

    if (!currentUser) return null;

    const currentUserId = getUserId(currentUser);

    const currentMember = currentMembers.find(member => {

        return getUserId(member.user) === currentUserId;

    });

    return currentMember?.role || null;

}


// ========================================
// PERMISSIONS
// ========================================

function canAddMember() {

    const role = getCurrentUserRole();

    return role === "Owner" || role === "Admin";

}

function canAddAdmin() {

    return getCurrentUserRole() === "Owner";

}

function canRemoveMember(member) {

    const currentRole = getCurrentUserRole();

    const targetRole = member.role;

    if (targetRole === "Owner") return false;

    if (currentRole === "Owner") return true;

    if (
        currentRole === "Admin" &&
        targetRole === "Member"
    ) {
        return true;
    }

    return false;

}

function updatePermissions() {

    const allowed = canAddMember();

    if (openAddMember) {
        openAddMember.disabled = !allowed;
    }

    if (!memberRole) return;

    memberRole.innerHTML = `
        <option value="Member">Member</option>

        ${canAddAdmin()
            ? '<option value="Admin">Admin</option>'
            : ''
        }
    `;

}


// ========================================
// UPDATE STATISTICS
// ========================================

function updateStatistics(members) {

    const owners = members.filter(
        member => member.role === "Owner"
    ).length;

    const admins = members.filter(
        member => member.role === "Admin"
    ).length;

    const regularMembers = members.filter(
        member => member.role === "Member"
    ).length;

    setText("totalMembers", members.length);

    setText("ownerCount", owners);

    setText("adminCount", admins);

    setText("memberCount", regularMembers);

    setText("memberBadge", members.length);

}

function setText(id, value) {

    const element = document.getElementById(id);

    if (element) {
        element.textContent = value;
    }

}


// ========================================
// DISPLAY MEMBERS
// ========================================

function displayMembers(members) {

    if (!membersContainer) return;

    const search = memberSearch
        ? memberSearch.value.trim().toLowerCase()
        : "";

    const filteredMembers = members.filter(member => {

        const user = member.user || {};

        const name = (
            typeof user === "object" ? user.name : ""
        ) || "";

        const email = (
            typeof user === "object" ? user.email : ""
        ) || "";

        return (
            name.toLowerCase().includes(search) ||
            email.toLowerCase().includes(search)
        );

    });

    if (filteredMembers.length === 0) {

        if (members.length === 0) {

            showEmptyState(
                "No team members",
                "This workspace does not have any members yet."
            );

        } else {

            showEmptyState(
                "No matching members",
                "Try searching with another name or email."
            );

        }

        return;

    }

    membersContainer.innerHTML = filteredMembers.map(member => {

        const user = member.user || {};

        const name = (
            typeof user === "object" ? user.name : ""
        ) || "Unknown User";

        const email = (
            typeof user === "object" ? user.email : ""
        ) || "No email available";

        const role = member.role || "Member";

        const userId = getUserId(user);

        const initial = name.trim().charAt(0).toUpperCase() || "?";

        const roleClass = role.toLowerCase();

        const avatar = (
            typeof user === "object" && user.avatar
        )
            ? `
                <img
                    src="${escapeHTML(user.avatar)}"
                    alt="${escapeHTML(name)}"
                >
            `
            : escapeHTML(initial);

        const removeButton = canRemoveMember(member)
            ? `
                <button
                    type="button"
                    class="team-remove-btn"
                    data-user-id="${escapeHTML(userId)}">

                    <i data-lucide="user-minus"></i>
                    <span>Remove</span>

                </button>
            `
            : "";

        return `

            <div class="team-member-row">

                <div class="team-member-avatar">
                    ${avatar}
                </div>

                <div class="team-member-info">

                    <h3>${escapeHTML(name)}</h3>

                    <p>${escapeHTML(email)}</p>

                </div>

                <span class="team-member-role ${escapeHTML(roleClass)}">
                    ${escapeHTML(role)}
                </span>

                <div class="team-member-actions">
                    ${removeButton}
                </div>

            </div>

        `;

    }).join("");

    membersContainer
        .querySelectorAll(".team-remove-btn")
        .forEach(button => {

            button.addEventListener("click", async () => {

                await removeMember(button.dataset.userId);

            });

        });

    refreshIcons();

}


// ========================================
// EMPTY STATE
// ========================================

function showEmptyState(title, description) {

    if (!membersContainer) return;

    membersContainer.innerHTML = `

        <div class="team-empty-state">

            <i data-lucide="users"></i>

            <h3>${escapeHTML(title)}</h3>

            <p>${escapeHTML(description)}</p>

        </div>

    `;

    refreshIcons();

}


// ========================================
// SEARCH
// ========================================

if (memberSearch) {

    memberSearch.addEventListener("input", () => {

        displayMembers(currentMembers);

    });

}


// ========================================
// OPEN MODAL
// ========================================

function openModal() {

    if (!currentWorkspace) {

        showToast("Please select a workspace first.");

        return;

    }

    if (!canAddMember()) {

        showToast("You don't have permission to add members.");

        return;

    }

    if (!addMemberModal) return;

    addMemberForm.reset();

    clearFormError();

    updatePermissions();

    addMemberModal.classList.add("active");

    addMemberModal.setAttribute("aria-hidden", "false");

    document.body.style.overflow = "hidden";

    setTimeout(() => {

        if (memberEmail) {
            memberEmail.focus();
        }

    }, 100);

}

if (openAddMember) {

    openAddMember.addEventListener("click", openModal);

}


// ========================================
// CLOSE MODAL
// ========================================

function closeModal() {

    if (!addMemberModal) return;

    addMemberModal.classList.remove("active");

    addMemberModal.setAttribute("aria-hidden", "true");

    document.body.style.overflow = "";

    clearFormError();

}

if (closeAddMember) {
    closeAddMember.addEventListener("click", closeModal);
}

if (cancelAddMember) {
    cancelAddMember.addEventListener("click", closeModal);
}

if (addMemberModal) {

    addMemberModal.addEventListener("click", event => {

        if (event.target === addMemberModal) {
            closeModal();
        }

    });

}

document.addEventListener("keydown", event => {

    if (
        event.key === "Escape" &&
        addMemberModal?.classList.contains("active")
    ) {
        closeModal();
    }

});


// ========================================
// ADD WORKSPACE MEMBER
// ========================================

if (addMemberForm) {

    addMemberForm.addEventListener("submit", async event => {

        event.preventDefault();

        clearFormError();

        if (!currentWorkspace) {

            showFormError("Please select a workspace.");

            return;

        }

        if (!canAddMember()) {

            showFormError(
                "You don't have permission to add members."
            );

            return;

        }

        const email = memberEmail.value.trim().toLowerCase();

        const role = memberRole.value;

        if (!email) {

            showFormError("Please enter an email address.");

            return;

        }

        if (role === "Admin" && !canAddAdmin()) {

            showFormError(
                "Only the workspace Owner can add an Admin."
            );

            return;

        }

        try {

            addMemberButton.disabled = true;

            addMemberButton.innerHTML = "Adding...";

            await apiRequest(
                `/workspaces/${currentWorkspace._id}/members`,
                {
                    method: "POST",
                    body: {
                        email,
                        role
                    }
                }
            );

            closeModal();

            showToast("Team member added successfully.");

            await loadWorkspaceMembers();

        } catch (error) {

            console.error("Add member error:", error);

            showFormError(error.message);

        } finally {

            addMemberButton.disabled = false;

            addMemberButton.innerHTML = `
                <i data-lucide="user-plus"></i>
                <span>Add Member</span>
            `;

            refreshIcons();

        }

    });

}


// ========================================
// REMOVE MEMBER
// ========================================

async function removeMember(userId) {

    if (!currentWorkspace || !userId) return;

    const member = currentMembers.find(item => {

        return getUserId(item.user) === String(userId);

    });

    if (!member || !canRemoveMember(member)) {

        showToast("You don't have permission to remove this member.");

        return;

    }

    const memberName = member.user?.name || "this member";

    const confirmed = window.confirm(
        `Are you sure you want to remove ${memberName} from this workspace?`
    );

    if (!confirmed) return;

    try {

        await apiRequest(
            `/workspaces/${currentWorkspace._id}/members/${userId}`,
            {
                method: "DELETE"
            }
        );

        showToast("Team member removed successfully.");

        await loadWorkspaceMembers();

    } catch (error) {

        console.error("Remove member error:", error);

        showToast(error.message);

    }

}


// ========================================
// INITIALIZE TEAM PAGE
// ========================================

async function initializeTeamPage() {

    try {

        refreshIcons();

        await loadUserProfile();

        await loadWorkspaces();

    } catch (error) {

        console.error("Team page initialization error:", error);

        showToast(error.message);

    }

}


// ========================================
// START
// ========================================

if (token) {
    initializeTeamPage();
}
