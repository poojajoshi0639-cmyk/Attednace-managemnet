 
const express = require('express');
const cors = require('cors');

const apiRoutes = require('./src/routes');
const {
  port,
  initializeDatabase
} = require('./src/config/database');

const app = express();

// Allow deployed frontend
const allowedOrigins = [
  'https://frontend-bqe5se8xm-pooja-be2d.vercel.app',
  'https://frontend-pi-one-2006wxfz5w.vercel.app',
  'http://localhost:3000',
  'http://localhost:5173'
];

// CORS configuration
app.use(cors({
  origin: function (origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      console.log('Blocked CORS origin:', origin);
      callback(new Error('Not allowed by CORS'));
    }
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true
}));

// Handle JSON requests
app.use(express.json({ limit: '8mb' }));

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    services: ['attendance-api']
  });
});

// API routes
app.use('/api', apiRoutes);

// Start server
async function startServer() {
  try {
    await initializeDatabase();

    app.listen(port, () => {
      console.log(
        `Attendance server running on port ${port}`
      );
    });
  } catch (error) {
    console.error('Server startup failed:', error);
    process.exit(1);
  }
}

if (require.main === module) {
  startServer();
}

module.exports = app;
