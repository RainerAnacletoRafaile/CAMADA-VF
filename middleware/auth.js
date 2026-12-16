const { pool } = require('../config/db');

function requireAuth(req, res, next) {
  if (!req.session.user) {
    return res.redirect(`/login?next=${encodeURIComponent(req.originalUrl)}`);
  }
  next();
}

function requireRole(role) {
  return async (req, res, next) => {
    if (!req.session.user) return res.redirect('/login');
    if (req.session.user.rol !== role) {
      return res.status(403).render('error', { title: 'Acceso denegado', message: 'Tu cuenta no tiene permiso para ingresar a esta sección.' });
    }
    try {
      const [rows] = await pool.execute('SELECT activo FROM usuarios WHERE usuario_id = ?', [req.session.user.id]);
      if (!rows.length || !rows[0].activo) {
        return req.session.destroy(() => res.redirect('/login'));
      }
      next();
    } catch (error) {
      next(error);
    }
  };
}

module.exports = { requireAuth, requireRole };
