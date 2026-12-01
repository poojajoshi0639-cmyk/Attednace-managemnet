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

## Demo credentials

- Admin: `admin1` / `password123`
- Employee: `emp1` / `password123`
- Employee: `emp2` / `password123`
