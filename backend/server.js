const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const connectDB = require('./config/db');
const authRoutes = require('./routes/authRoutes');
const healthRecordRoutes = require('./routes/healthRecordRoutes');
const symptomRoutes = require('./routes/symptomRoutes');
const reportRoutes = require('./routes/reportRoutes');
const assistantRoutes = require('./routes/assistantRoutes');
const drugInteractionRoutes = require('./routes/drugInteractionRoutes');
const healthHistoryRoutes = require('./routes/healthHistoryRoutes');
const scheduleRoutes = require('./routes/scheduleRoutes');
const insightsRoutes = require('./routes/insightsRoutes');
const doctorReportRoutes = require('./routes/doctorReportRoutes');
const { startReminderWorker } = require('./services/reminderSchedulerService');

// Load environment variables from .env file
dotenv.config();

// Initialize Express application
const app = express();

// Set default port or read from environment variables
const PORT = process.env.PORT || 5000;

// ==========================================
// Middleware Configuration
// ==========================================

// Enable Cross-Origin Resource Sharing (CORS) with allowlist support
const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:3000,http://127.0.0.1:3000,http://localhost:5173')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests without an Origin header (e.g., mobile clients, server-to-server, curl)
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      const corsErr = new Error('CORS policy: Origin not allowed');
      corsErr.status = 403;
      return callback(corsErr);
    },
    credentials: true
  })
);

// Parse incoming JSON request bodies
app.use(express.json());

// ==========================================
// Routes
// ==========================================

// Health Check Endpoint
app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'success',
    message: 'HealBuddy AI Backend is running smoothly',
    timestamp: new Date().toISOString()
  });
});

// Authentication Routes
app.use('/api/auth', authRoutes);

// Health Records Management Routes
app.use('/api/health-records', healthRecordRoutes);

// AI Symptom Analyzer Routes
app.use('/api/symptoms', symptomRoutes);

// AI Medical Report Analyzer Routes
app.use('/api/reports', reportRoutes);

// AI Health Assistant Routes
app.use('/api/assistant', assistantRoutes);

// Drug Interaction Checker Routes
app.use('/api/drug-interactions', drugInteractionRoutes);

// Permanent Health History Routes
app.use('/api/history', healthHistoryRoutes);

// Temporary Active Care Schedules & Reminder Engine Routes
app.use('/api/schedules', scheduleRoutes);

// Health Insights & Historical Intelligence Routes
app.use('/api/insights', insightsRoutes);

// Doctor Reports PDF Export Routes
app.use('/api/doctor-reports', doctorReportRoutes);

// ==========================================
// Error Handling
// ==========================================

// 404 Handler for undefined routes
app.use((req, res, next) => {
  res.status(404).json({
    status: 'error',
    message: 'Route not found'
  });
});

// Global Error Handling Middleware
app.use((err, req, res, next) => {
  console.error('Unhandled Error:', err.stack || err.message);
  res.status(err.status || 500).json({
    status: 'error',
    message: err.message || 'Internal Server Error'
  });
});

// ==========================================
// Start Server after Database Connection
// ==========================================
const startServer = async () => {
  try {
    // Establish connection to MongoDB before starting Express server
    await connectDB();

    // Start persistent MongoDB-backed reminder worker
    startReminderWorker();

    // Start listening on configured PORT
    app.listen(PORT, () => {
      console.log(`Server is running on port ${PORT}`);
    });
  } catch (error) {
    console.error(`Failed to start server: ${error.message}`);
    process.exit(1);
  }
};

startServer();
