# Attendance Management System

This project contains a Node.js Express backend and a React frontend for attendance management.

## Project structure

```text
project/
├── backend/
│   ├── .env
│   ├── package.json
│   ├── server.js
│   └── src/
│       ├── config/
│       ├── controllers/
│       ├── middleware/
│       ├── routes/
│       ├── services/
│       └── utils/
├── frontend/
│   ├── package.json
│   ├── public/
│   └── src/
│       ├── api/
│       ├── components/
│       │   ├── admin/
│       │   ├── employee/
│       │   └── AuthView.js
│       ├── styles/
│       ├── utils/
│       ├── App.js
│       └── index.js
├── .azure/
│   ├── requirements.json
│   └── project-plan.md
├── README.md
└── .gitignore
```

## Run backend

```bash
cd backend
npm install
node server.js
```

The backend reads MySQL settings from `backend/.env`, creates the configured database and tables on startup, and stores employees and attendance records in MySQL:

```env
DB_HOST=localhost
DB_PORT=3306
DB_USER=admin
DB_PASSWORD=your_mysql_password
DB_NAME=attendance_db
```

Make sure the MySQL user has permission to create the database and tables.

## Run frontend

```bash
cd frontend
npm install
npm start
```

## Deploy to Vercel

Deploy the frontend and backend as separate Vercel projects from the same Git repository:

1. Create a backend project with the Root Directory set to `backend` and the framework preset set to **Other**. Add `JWT_SECRET`, `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, and `DB_NAME` in the project environment variables, using a MySQL database reachable from Vercel. The database user must be able to create and update the application tables. Deploy the project, then confirm `https://<backend-project>.vercel.app/api/health` returns `{"status":"ok","services":["attendance-api"]}`.
2. Create a frontend project from the same repository with the Root Directory set to `frontend` and the Create React App framework preset. Set `REACT_APP_API_URL` to `https://<backend-project>.vercel.app/api` in its environment variables, then deploy. The `frontend/vercel.json` rewrite supports client-side routes.

Set environment variables for the Vercel **Production** environment (and Preview too if you use preview deployments), then redeploy after changing them. Vercel hosts the API, but the MySQL database must be hosted separately; do not use `localhost` for the deployed database host.

## Demo credentials

- Admin: `admin1` / `password123`
- Employee: `emp1` / `password123`
- Employee: `emp2` / `password123`
