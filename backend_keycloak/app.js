import dotenv from 'dotenv';
dotenv.config();

// ── Startup guards ────────────────────────────────────────────────────────────
if (!process.env.SESSION_SECRET) {
  console.error('FATAL: SESSION_SECRET environment variable is not set.');
  process.exit(1);
}
if (!process.env.DATABASE_URI) {
  console.error('FATAL: DATABASE_URI environment variable is not set.');
  process.exit(1);
}
if (!process.env.CLIENT_URL) {
  console.error('FATAL: CLIENT_URL environment variable is not set.');
  process.exit(1);
}

import express from 'express';

// Database
import mongoose from 'mongoose';
import { connectDB } from './config/mongoConn.js';

// Security middlewares
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import cors from 'cors';
import cookieParser from 'cookie-parser';

// Session & Keycloak
import session from 'express-session';
import MongoStore from 'connect-mongo';
import { createKeycloak } from './config/keycloak.js';

// App middlewares
import { attachUserId } from './Middleware/attachUserId.js';

// Routes
import homeRoute         from './routers/homeRoute.js';
import solveRoute        from './routers/solveRoute.js';
import historyRoute      from './routers/historyRoute.js';
import villesRoute       from './routers/villesRoute.js';
import usersRoute        from './routers/usersRoute.js';
import usersAdminRoute   from './routers/usersAdminRoute.js';
import chauffeurRoute    from './routers/chauffeurRoute.js';
import blockedRoutesRoute from './routers/blockedRoutesRoute.js';
import missionsRoute     from './routers/missionsRoute.js';
import vehicleRoute      from './routers/vehicleRoute.js';

// Connect to Database
connectDB();

const app  = express();
const PORT = process.env.PORT || 5000;

// ── Security headers (helmet) ─────────────────────────────────────────────────
app.use(helmet());

// ── CORS ──────────────────────────────────────────────────────────────────────
const allowedOrigins = process.env.CLIENT_URL.split(',').map(o => o.trim());

app.use(cors({
  origin: (origin, cb) => {
    // Allow server-to-server requests (no origin) and listed origins
    if (!origin || allowedOrigins.includes(origin)) return cb(null, true);
    console.warn(`[CORS] Blocked request from: ${origin}`);
    cb(new Error('CORS non autorisé'));
  },
  credentials: true,
}));

// ── Rate limiting ─────────────────────────────────────────────────────────────
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Trop de requêtes, veuillez réessayer plus tard.' },
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Trop de tentatives, veuillez réessayer plus tard.' },
});

app.use('/api/', apiLimiter);

// ── Body parsing ──────────────────────────────────────────────────────────────
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// ── Session (MongoDB-backed) ──────────────────────────────────────────────────
const sessionStore = MongoStore.create({
  mongoUrl:   process.env.DATABASE_URI,
  dbName:     'tsp_sessions',
  collectionName: 'sessions',
  ttl: 24 * 60 * 60, // 1 day in seconds
});

app.use(session({
  secret:            process.env.SESSION_SECRET,
  resave:            false,
  saveUninitialized: false,
  store:             sessionStore,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure:   process.env.NODE_ENV === 'production',
    maxAge:   24 * 60 * 60 * 1000, // 1 day
  },
}));

// ── Keycloak middleware ───────────────────────────────────────────────────────
const keycloak = createKeycloak(sessionStore);
app.use(keycloak.middleware());

// ── Public routes ─────────────────────────────────────────────────────────────
app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));

// ── Protected zone ────────────────────────────────────────────────────────────
app.use(keycloak.protect(), attachUserId);

app.use('/api/home',           homeRoute);
app.use('/api/solve',          solveRoute);
app.use('/api/history',        historyRoute);
app.use('/api/villes',         villesRoute);
app.use('/api/users',          usersRoute);
app.use('/api/admin/users',    usersAdminRoute);
app.use('/api/chauffeur',      chauffeurRoute);
app.use('/api/blocked-routes', blockedRoutesRoute);
app.use('/api/missions',       missionsRoute);
app.use('/api/vehicles',       vehicleRoute);

// ── Start server after DB is ready ───────────────────────────────────────────
mongoose.connection.once('open', () => {
  console.log('Connected to database');
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
});
