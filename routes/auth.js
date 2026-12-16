const express = require('express');
const bcrypt = require('bcryptjs');
const { pool } = require('../config/db');
const router = express.Router();

router.get('/login', (req, res) => {
  if (req.session.user) return res.redirect(req.session.user.rol === 'admin' ? '/admin' : '/publicador');
  const nextPath = typeof req.query.next === 'string' && req.query.next.startsWith('/publicador') ? req.query.next : '';
  res.render('login', { title: 'Iniciar sesión', nextPath });
});

router.post('/login', async (req, res, next) => {
  try {
    const correo = String(req.body.correo || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const [rows] = await pool.execute(`
      SELECT u.usuario_id, u.nombre, u.correo, u.password_hash, u.activo, r.nombre AS rol
      FROM usuarios u JOIN roles r ON r.rol_id = u.rol_id
      WHERE u.correo = ? LIMIT 1`, [correo]);
    const user = rows[0];
    if (!user || !user.activo || !(await bcrypt.compare(password, user.password_hash))) {
      req.session.flash = { type: 'danger', message: 'Correo o contraseña incorrectos, o cuenta desactivada.' };
      return res.redirect('/login');
    }
    req.session.regenerate((err) => {
      if (err) return next(err);
      req.session.user = { id: user.usuario_id, nombre: user.nombre, correo: user.correo, rol: user.rol };
      const nextPath = typeof req.body.next === 'string' && req.body.next.startsWith('/publicador') ? req.body.next : '';
      res.redirect(user.rol === 'admin' ? '/admin' : (nextPath || '/publicador'));
    });
  } catch (error) { next(error); }
});

router.get('/registro', (req, res) => {
  if (req.session.user) return res.redirect(req.session.user.rol === 'admin' ? '/admin' : '/publicador');
  res.render('register', { title: 'Registro de publicador' });
});

router.post('/registro', async (req, res, next) => {
  const connection = await pool.getConnection();
  try {
    const nombre = String(req.body.nombre || '').trim();
    const correo = String(req.body.correo || '').trim().toLowerCase();
    const whatsapp = String(req.body.whatsapp || '').replace(/\D/g, '');
    const password = String(req.body.password || '');
    if (!nombre || nombre.length > 30 || !correo || correo.length > 100 || !/^\S+@\S+\.\S+$/.test(correo) || !/^9\d{8}$/.test(whatsapp) || password.length < 8) {
      req.session.flash = { type: 'warning', message: 'Revisa los datos: nombre (máx. 30), correo válido, WhatsApp peruano de 9 dígitos y contraseña de 8 caracteres como mínimo.' };
      return res.redirect('/registro');
    }
    const passwordHash = await bcrypt.hash(password, 12);
    await connection.beginTransaction();
    const [result] = await connection.execute(`INSERT INTO usuarios (rol_id, nombre, correo, password_hash) VALUES (2, ?, ?, ?)`, [nombre, correo, passwordHash]);
    await connection.execute('INSERT INTO publicadores (publicador_id, whatsapp) VALUES (?, ?)', [result.insertId, whatsapp]);
    await connection.commit();
    req.session.regenerate((err) => {
      if (err) return next(err);
      req.session.user = { id: result.insertId, nombre, correo, rol: 'publicador' };
      req.session.flash = { type: 'success', message: 'Tu cuenta fue creada. ¡Ya puedes publicar tu primera camada!' };
      res.redirect('/publicador');
    });
  } catch (error) {
    await connection.rollback();
    if (error.code === 'ER_DUP_ENTRY') {
      req.session.flash = { type: 'warning', message: 'Ese correo electrónico ya está registrado.' };
      return res.redirect('/registro');
    }
    next(error);
  } finally { connection.release(); }
});

router.post('/logout', (req, res, next) => {
  req.session.destroy((error) => {
    if (error) return next(error);
    res.clearCookie('camada.sid');
    res.redirect('/');
  });
});

module.exports = router;
