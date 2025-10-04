const express = require('express');
const cors = require('cors');
const authRoutes = require('./server/routes/authRoutes');
const eventRoutes = require('./server/routes/eventRoutes');

const app = express();

// Middleware - MUST COME BEFORE ROUTES
app.use(cors({
  origin: 'http://localhost:5173',
  credentials: true
}));
app.use(express.json()); // This line is crucial for parsing JSON bodies

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/events', eventRoutes);

app.get('/', (req, res) => {
  res.send('Backend is running!');
});

module.exports = app;