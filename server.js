require('dotenv').config();
const path = require('path');
const express = require('express');
const session = require('express-session');
const cookieParser = require('cookie-parser');
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');

const publicRoutes = require('./routes/public');
const authRoutes = require('./routes/auth');
const publisherRoutes = require('./routes/publisher');
const adminRoutes = require('./routes/admin');
const { testConnection } = require('./config/db');

const app = express();
const PORT = Number(process.env.PORT || 3000);

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());
app.use(session({
  name: 'camada.sid',
  secret: process.env.SESSION_SECRET || 'cambiar-este-secreto-local',
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax', secure: false, maxAge: 1000 * 60 * 60 * 8 }
}));
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(path.join(__dirname, 'public/uploads')));

app.use((req, res, next) => {
  res.locals.user = req.session.user || null;
  res.locals.currentPath = req.path;
  res.locals.flash = req.session.flash || null;
  delete req.session.flash;
  next();
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: 'Demasiados intentos. Vuelve a intentarlo en unos minutos.'
});
app.use(['/login', '/registro'], authLimiter);

app.use('/', publicRoutes);
app.use('/', authRoutes);
app.use('/publicador', publisherRoutes);
app.use('/admin', adminRoutes);

app.use((req, res) => {
  res.status(404).render('error', { title: 'Página no encontrada', message: 'No encontramos la página que buscas.' });
});

app.use((err, req, res, next) => {
  console.error(err);
  if (err.code === 'LIMIT_FILE_SIZE') {
    req.session.flash = { type: 'warning', message: 'La fotografía supera el límite de 5 MB.' };
    return res.redirect(req.get('referer') || '/');
  }
  if (err.message && err.message.startsWith('Tipo de archivo')) {
    req.session.flash = { type: 'warning', message: err.message };
    return res.redirect(req.get('referer') || '/');
  }
  res.status(500).render('error', { title: 'Ocurrió un problema', message: 'No se pudo completar la operación. Revisa los datos e inténtalo nuevamente.' });
});

async function start() {
  try {
    await testConnection();
    app.listen(PORT, () => console.log(`CAMADA disponible en http://localhost:${PORT}`));
  } catch (error) {
    console.error('No se pudo conectar con MySQL. Revisa el archivo .env y ejecuta database/camada.sql.');
    console.error(error.message);
    process.exit(1);
  }
}

start();
