const express = require('express');
const bcrypt = require('bcryptjs');
const { pool } = require('../config/db');
const { requireRole } = require('../middleware/auth');
const upload = require('../middleware/upload');
const router = express.Router();
router.use(requireRole('publicador'));

router.get('/', async (req, res, next) => {
  try {
    const id = req.session.user.id;
    const [[resumen]] = await pool.execute(`
      SELECT
        (SELECT COUNT(*) FROM camadas WHERE publicador_id = ? AND estado = 'activa') AS total_camadas,
        (SELECT COUNT(*) FROM cachorros p JOIN camadas c ON c.camada_id = p.camada_id WHERE c.publicador_id = ?) AS total_cachorros,
        (SELECT COUNT(*) FROM likes l JOIN camadas c ON c.camada_id = l.camada_id WHERE c.publicador_id = ?) AS total_likes`, [id, id, id]);
    const [[estados]] = await pool.execute(`
      SELECT
        COALESCE(SUM(p.estado = 'disponible'), 0) AS disponibles,
        COALESCE(SUM(p.estado = 'en_proceso'), 0) AS en_proceso,
        COALESCE(SUM(p.estado = 'adoptado'), 0) AS adoptados
      FROM cachorros p
      JOIN camadas c ON c.camada_id = p.camada_id
      WHERE c.publicador_id = ?`, [id]);
    const [camadas] = await pool.execute(`
      SELECT c.*,
        (SELECT COUNT(*) FROM cachorros p WHERE p.camada_id = c.camada_id) AS total_cachorros,
        (SELECT COUNT(*) FROM likes l WHERE l.camada_id = c.camada_id) AS total_likes
      FROM camadas c WHERE c.publicador_id = ? ORDER BY c.creado_en DESC`, [id]);
    res.render('publicador/inicio', { title: 'Mi espacio', resumen, estados, camadas });
  } catch (error) { next(error); }
});

router.get('/camadas/nueva', (req, res) => res.render('publicador/nueva-camada', { title: 'Publicar nueva camada' }));

router.post('/camadas', upload.any(), async (req, res, next) => {
  const connection = await pool.getConnection();
  try {
    const mes = Number(req.body.mes_nacimiento);
    const anio = Number(req.body.anio_nacimiento);
    const departamento = String(req.body.departamento || '').trim();
    const provincia = String(req.body.provincia || '').trim();
    const distrito = String(req.body.distrito || '').trim();
    let cachorros = req.body.cachorros || [];
    if (!Array.isArray(cachorros)) cachorros = [cachorros];
    cachorros = cachorros.filter((p) => p && String(p.color || '').trim());
    const archivos = req.files || [];
    const datosCachorrosInvalidos = cachorros.some(p => String(p.color || '').trim().length > 25 || String(p.raza || '').trim().length > 30);
    if (!(mes >= 1 && mes <= 12) || !(anio >= 2000 && anio <= new Date().getFullYear()) || !departamento || !provincia || !distrito || [departamento, provincia, distrito].some(v => v.length > 30) || cachorros.length < 1 || cachorros.length > 10 || datosCachorrosInvalidos) {
      req.session.flash = { type: 'warning', message: 'Completa el nacimiento, ubicación y registra entre 1 y 10 cachorros. Color: máximo 25 caracteres; raza: máximo 30.' };
      return res.redirect('/publicador/camadas/nueva');
    }
    await connection.beginTransaction();
    const [camadaResult] = await connection.execute(`
      INSERT INTO camadas (publicador_id, mes_nacimiento, anio_nacimiento, departamento, provincia, distrito)
      VALUES (?, ?, ?, ?, ?, ?)`, [req.session.user.id, mes, anio, departamento, provincia, distrito]);
    const camadaId = camadaResult.insertId;
    for (let i = 0; i < cachorros.length; i++) {
      const cachorro = cachorros[i];
      const color = String(cachorro.color || '').trim();
      const raza = String(cachorro.raza || '').trim();
      const sexo = ['macho', 'hembra', 'no_especificado'].includes(cachorro.sexo) ? cachorro.sexo : 'no_especificado';
      const foto = archivos.find(f => f.fieldname === `foto_${i}`);
      if (color.length > 25 || raza.length > 30) throw new Error('El color admite 25 caracteres y la raza 30.');
      await connection.execute(`INSERT INTO cachorros (camada_id, color, raza, sexo, foto_path) VALUES (?, ?, ?, ?, ?)`, [camadaId, color, raza || null, sexo, foto ? `/uploads/cachorros/${foto.filename}` : null]);
    }
    await connection.commit();
    req.session.flash = { type: 'success', message: '¡Tu camada fue publicada correctamente!' };
    res.redirect('/publicador');
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally { connection.release(); }
});

router.get('/perfil', async (req, res, next) => {
  try {
    const [rows] = await pool.execute(`SELECT u.nombre, u.correo, p.whatsapp FROM usuarios u JOIN publicadores p ON p.publicador_id = u.usuario_id WHERE u.usuario_id = ?`, [req.session.user.id]);
    res.render('publicador/perfil', { title: 'Mi perfil', perfil: rows[0] });
  } catch (error) { next(error); }
});

router.post('/perfil', async (req, res, next) => {
  try {
    const nombre = String(req.body.nombre || '').trim();
    const correo = String(req.body.correo || '').trim().toLowerCase();
    const whatsapp = String(req.body.whatsapp || '').replace(/\D/g, '');
    const actual = String(req.body.password_actual || '');
    const nueva = String(req.body.password_nueva || '');
    if (!nombre || nombre.length > 30 || !/^\S+@\S+\.\S+$/.test(correo) || correo.length > 100 || !/^9\d{8}$/.test(whatsapp)) {
      req.session.flash = { type: 'warning', message: 'Revisa nombre, correo y WhatsApp.' };
      return res.redirect('/publicador/perfil');
    }
    const [exists] = await pool.execute('SELECT usuario_id FROM usuarios WHERE correo = ? AND usuario_id <> ?', [correo, req.session.user.id]);
    if (exists.length) {
      req.session.flash = { type: 'warning', message: 'Ese correo ya pertenece a otra cuenta.' };
      return res.redirect('/publicador/perfil');
    }
    if (nueva) {
      const [rows] = await pool.execute('SELECT password_hash FROM usuarios WHERE usuario_id = ?', [req.session.user.id]);
      if (nueva.length < 8 || !(await bcrypt.compare(actual, rows[0].password_hash))) {
        req.session.flash = { type: 'warning', message: 'Para cambiar la contraseña, ingresa tu contraseña actual y una nueva de 8 caracteres como mínimo.' };
        return res.redirect('/publicador/perfil');
      }
      const hash = await bcrypt.hash(nueva, 12);
      await pool.execute('UPDATE usuarios SET nombre = ?, correo = ?, password_hash = ? WHERE usuario_id = ?', [nombre, correo, hash, req.session.user.id]);
    } else {
      await pool.execute('UPDATE usuarios SET nombre = ?, correo = ? WHERE usuario_id = ?', [nombre, correo, req.session.user.id]);
    }
    await pool.execute('UPDATE publicadores SET whatsapp = ? WHERE publicador_id = ?', [whatsapp, req.session.user.id]);
    req.session.user.nombre = nombre;
    req.session.user.correo = correo;
    req.session.flash = { type: 'success', message: 'Tu perfil fue actualizado.' };
    res.redirect('/publicador/perfil');
  } catch (error) { next(error); }
});

module.exports = router;
