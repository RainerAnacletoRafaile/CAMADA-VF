const express = require('express');
const { pool } = require('../config/db');
const { requireRole } = require('../middleware/auth');
const router = express.Router();
router.use(requireRole('admin'));

router.get('/', async (req, res, next) => {
  try {
    const [[resumen]] = await pool.query('SELECT * FROM vw_resumen_admin');
    const [[estados]] = await pool.query(`
      SELECT
        COALESCE(SUM(estado = 'disponible'), 0) AS disponibles,
        COALESCE(SUM(estado = 'en_proceso'), 0) AS en_proceso,
        COALESCE(SUM(estado = 'adoptado'), 0) AS adoptados
      FROM cachorros`);
    const [publicadores] = await pool.query(`
      SELECT u.usuario_id, u.nombre, u.correo, p.whatsapp, u.creado_en,
             (SELECT COUNT(*) FROM camadas c WHERE c.publicador_id = u.usuario_id) AS total_camadas
      FROM usuarios u JOIN publicadores p ON p.publicador_id = u.usuario_id
      WHERE u.rol_id = 2 ORDER BY u.creado_en DESC LIMIT 5`);
    const [reportes] = await pool.query(`
      SELECT r.reporte_id, r.motivo, r.estado, r.creado_en, c.camada_id, u.nombre AS publicador
      FROM reportes r JOIN camadas c ON c.camada_id = r.camada_id
      JOIN usuarios u ON u.usuario_id = c.publicador_id
      ORDER BY r.creado_en DESC LIMIT 5`);
    res.render('admin/inicio', { title: 'Administración', resumen, estados, publicadores, reportes });
  } catch (error) { next(error); }
});

router.get('/publicadores', async (req, res, next) => {
  try {
    const [publicadores] = await pool.query(`
      SELECT u.usuario_id, u.nombre, u.correo, u.activo, u.creado_en, p.whatsapp,
             (SELECT COUNT(*) FROM camadas c WHERE c.publicador_id = u.usuario_id) AS total_camadas
      FROM usuarios u JOIN publicadores p ON p.publicador_id = u.usuario_id
      WHERE u.rol_id = 2 ORDER BY u.creado_en DESC`);
    res.render('admin/publicadores', { title: 'Publicadores', publicadores });
  } catch (error) { next(error); }
});

router.post('/publicadores/:id/estado', async (req, res, next) => {
  try {
    await pool.execute(`UPDATE usuarios SET activo = IF(activo = 1, 0, 1) WHERE usuario_id = ? AND rol_id = 2`, [req.params.id]);
    req.session.flash = { type: 'success', message: 'Se actualizó el estado de la cuenta.' };
    res.redirect('/admin/publicadores');
  } catch (error) { next(error); }
});

router.get('/reportes', async (req, res, next) => {
  try {
    const [reportes] = await pool.query(`
      SELECT r.reporte_id, r.motivo, r.detalle, r.estado, r.creado_en,
             c.camada_id, u.nombre AS publicador
      FROM reportes r JOIN camadas c ON c.camada_id = r.camada_id
      JOIN usuarios u ON u.usuario_id = c.publicador_id
      ORDER BY FIELD(r.estado, 'pendiente', 'en_revision', 'atendido'), r.creado_en DESC`);
    res.render('admin/reportes', { title: 'Reportes', reportes });
  } catch (error) { next(error); }
});

router.post('/reportes/:id/estado', async (req, res, next) => {
  try {
    const estado = ['pendiente', 'en_revision', 'atendido'].includes(req.body.estado) ? req.body.estado : 'pendiente';
    await pool.execute('UPDATE reportes SET estado = ? WHERE reporte_id = ?', [estado, req.params.id]);
    req.session.flash = { type: 'success', message: 'El reporte fue actualizado.' };
    res.redirect('/admin/reportes');
  } catch (error) { next(error); }
});

module.exports = router;
