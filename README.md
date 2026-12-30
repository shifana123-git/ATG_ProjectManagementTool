# VELORA — Project Management & Team Collaboration

**Work beautifully. Achieve more.**

VELORA is a full-stack project management and team collaboration application inspired by Trello and Asana. It helps teams organize workspaces, manage group projects, assign tasks, track progress, and communicate through task comments.

Developed as part of the **AI Tech Gen Technologies Full Stack Developer Internship — Project Management Tool (Task 3).**

## Features

### Authentication
- User registration and login.
- JWT-based authentication.
- Password hashing with bcryptjs.
- Protected backend API routes.

### Workspace and Team Management
- Create and manage workspaces.
- Add registered users by email.
- Assign Owner, Admin, and Member roles.
- View workspace members.
- Role-based access control.

### Project Management
- Create group projects within workspaces.
- View, edit, and delete projects.
- Manage project descriptions, priorities, and deadlines.
- Workspace-based project access.

### Task Management
- Create, view, update, and delete tasks.
- Assign tasks to workspace members.
- Set task priorities and due dates.
- Track task status.
- Search and filter tasks.

### Kanban Project Boards
- Project-specific task boards.
- To Do, In Progress, and Completed columns.
- Visual task cards.
- Native drag-and-drop task movement.
- Change task status through dropdowns.
- Save status changes to MongoDB.

### Comments and Collaboration
- Add comments to tasks.
- Delete your own comments.
- Display comment authors.
- Workspace-based collaboration.

### Notifications
- Task assignment notifications.
- Task status-change notifications.
- Task update notifications.
- Task comment notifications.
- Notification read actions.

### Real-Time Collaboration
Powered by Socket.IO:
- Real-time task creation.
- Real-time task updates.
- Real-time task deletion.
- Real-time comment creation.
- Real-time comment deletion.
- Live Kanban board synchronization.
- Authenticated workspace rooms.

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | HTML5, CSS3, JavaScript ES6+ |
| Backend | Node.js, Express.js |
| Database | MongoDB Atlas, Mongoose |
| Authentication | JWT, bcryptjs |
| Real-time communication | Socket.IO |
| API communication | REST API, Fetch API |
| Drag and drop | Native HTML5 Drag and Drop API |

## Project Structure

```text
VELORA/
├── frontend/
│   ├── assets/
│   ├── css/
│   ├── js/
│   ├── dashboard.html
│   ├── login.html
│   ├── register.html
│   ├── workspaces.html
│   ├── projects.html
│   ├── tasks.html
│   └── team.html
│
├── backend/
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── sockets/
│   ├── services/
│   ├── utils/
│   ├── server.js
│   └── package.json
│
├── docs/
├── .gitignore
└── README.md
```

## Installation and Setup

### Prerequisites

- Node.js and npm
- MongoDB Atlas account
- Git
- Visual Studio Code
- Live Server extension for VS Code

### 1. Clone the repository

```bash
git clone https://github.com/<your-username>/ATG_ProjectManagementTool.git

cd ATG_ProjectManagementTool
```

### 2. Install backend dependencies

```bash
cd backend

npm install
```

### 3. Configure environment variables

Create a `.env` file inside the `backend` directory.

```env
PORT=5000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_secure_random_secret
```

Replace the placeholders with your own configuration.

**Security:** Never upload `.env` files, MongoDB credentials, JWT secrets, or authentication tokens to GitHub.

### 4. Start the backend server

From the backend directory:

```bash
node server.js
```

The server runs on:

```text
http://localhost:5000
```

Health check:

```text
http://localhost:5000/api/health
```

### 5. Run the frontend

Open the `frontend` folder in Visual Studio Code.

Use the Live Server extension to open:

```text
frontend/login.html
```

Register an account and log in to start using VELORA.

## Testing

The application has undergone local development and manual testing, including:

- User authentication and workspace access.
- Project creation and management.
- Task assignment and status updates.
- Kanban drag-and-drop functionality.
- MongoDB status persistence.
- Task comments and notifications.
- Real-time task and comment updates using two user accounts.
- Workspace-based collaboration.

JavaScript syntax checks were performed across 28 frontend and backend files.

An automated application test suite has not yet been configured.

## Security

- Passwords are hashed before storage.
- JWT protects private API routes.
- Workspace membership is verified.
- Role-based permissions restrict project and member management.
- Task assignment validates workspace membership.
- Users can delete only their own task comments.
- Environment variables protect sensitive configuration.

## Development Status

The core Project Management Tool functionality has been implemented and manually tested locally.

Production deployment and final release verification are pending.

## Internship

**Organization:** AI Tech Gen Technologies  
**Program:** Full Stack Developer Internship  
**Project:** Project Management Tool (Task 3)

**VELORA — Work beautifully. Achieve more.**