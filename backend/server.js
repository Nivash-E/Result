require('dotenv').config();
const express = require('express');
const cors = require('cors');

const authRoutes = require('./routes/auth');
const adminRoutes = require('./routes/admin');
const resultsRoutes = require('./routes/results');
const profileRoutes = require('./routes/profile');
const revaluationRoutes = require('./routes/revaluation');

const app = express();

app.use(cors());
app.use(express.json());

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/results', resultsRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/revaluation', revaluationRoutes);

app.use((req, res) => res.status(404).json({ message: 'Not found.' }));

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Exam Portal API running on http://localhost:${PORT}`));
