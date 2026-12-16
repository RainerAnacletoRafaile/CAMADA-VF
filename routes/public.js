
const express = require('express');
const crypto = require('crypto');
const { pool } = require('../config/db');

const router = express.Router();

// Normalizar número de WhatsApp peruano
function obtenerWhatsApp(numero) {
  const limpio = String(numero || '').replace(/\D/g, '');

  // Si tiene prefijo internacional 51, retirarlo para validar
  const nacional = limpio.startsWith('51')
    ? limpio.slice(2)
    : limpio;

  // Los celulares peruanos tienen 9 dígitos y empiezan en 9
  if (!/^9\d{8}$/.test(nacional)) {
    return null;
  }

  return `51${nacional}`;
}

// Token anónimo para likes
function visitorToken(req, res) {
  let token = req.cookies.camada_visitante;

  if (!token) {
    token = crypto.randomBytes(32).toString('hex');

    res.cookie('camada_visitante', token, {
      httpOnly: true,
      sameSite: 'lax',
      maxAge: 1000 * 60 * 60 * 24 * 365
    });
  }

  return token;
}

// PORTADA
router.get('/', async (req, res, next) => {
  try {
    const [cachorros] = await pool.execute(`
      SELECT
        p.cachorro_id,
        p.color,
        p.raza,
        p.foto_path,
        p.estado,
        c.camada_id,
        c.mes_nacimiento,
        c.anio_nacimiento,
        c.distrito,
        c.provincia,
        c.departamento,
        u.nombre AS publicador_nombre,
        pub.whatsapp,
        (
          SELECT COUNT(*)
          FROM likes l
          WHERE l.camada_id = c.camada_id
        ) AS likes
      FROM cachorros p
      INNER JOIN camadas c
        ON c.camada_id = p.camada_id
      INNER JOIN publicadores pub
        ON pub.publicador_id = c.publicador_id
      INNER JOIN usuarios u
        ON u.usuario_id = pub.publicador_id
      WHERE c.estado = 'activa'
        AND p.estado = 'disponible'
        AND u.activo = 1
      ORDER BY c.creado_en DESC, p.cachorro_id DESC
      LIMIT 12
    `);

    res.render('home', {
      title: 'Inicio',
      cachorros
    });

  } catch (error) {
    next(error);
  }
});

// CATÁLOGO
router.get('/catalogo', async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim().slice(0, 50);
    const like = `%${q}%`;

    const [cachorros] = await pool.execute(`
      SELECT
        p.cachorro_id,
        p.color,
        p.raza,
        p.foto_path,
        p.estado,
        c.camada_id,
        c.mes_nacimiento,
        c.anio_nacimiento,
        c.distrito,
        c.provincia,
        c.departamento,
        u.nombre AS publicador_nombre,
        pub.whatsapp,
        (
          SELECT COUNT(*)
          FROM likes l
          WHERE l.camada_id = c.camada_id
        ) AS likes
      FROM cachorros p
      INNER JOIN camadas c
        ON c.camada_id = p.camada_id
      INNER JOIN publicadores pub
        ON pub.publicador_id = c.publicador_id
      INNER JOIN usuarios u
        ON u.usuario_id = pub.publicador_id
      WHERE c.estado = 'activa'
        AND p.estado = 'disponible'
        AND u.activo = 1
        AND (
          ? = ''
          OR p.raza LIKE ?
          OR p.color LIKE ?
          OR c.distrito LIKE ?
          OR c.provincia LIKE ?
        )
      ORDER BY c.creado_en DESC, p.cachorro_id DESC
    `, [q, like, like, like, like]);

    res.render('catalogo', {
      title: 'Catálogo de cachorros',
      cachorros,
      q
    });

  } catch (error) {
    next(error);
  }
});

// PUBLICAR CAMADA
router.get('/publicar', (req, res) => {
  if (!req.session.user) {
    return res.redirect('/login?next=%2Fpublicador%2Fcamadas%2Fnueva');
  }

  if (req.session.user.rol === 'admin') {
    return res.redirect('/admin');
  }

  res.redirect('/publicador/camadas/nueva');
});

// DETALLE DE CAMADA
router.get('/camadas/:id', async (req, res, next) => {
  try {
    const [camadas] = await pool.execute(`
      SELECT
        c.*,
        u.nombre AS publicador_nombre,
        pub.whatsapp,
        (
          SELECT COUNT(*)
          FROM likes l
          WHERE l.camada_id = c.camada_id
        ) AS likes
      FROM camadas c
      INNER JOIN publicadores pub
        ON pub.publicador_id = c.publicador_id
      INNER JOIN usuarios u
        ON u.usuario_id = pub.publicador_id
      WHERE c.camada_id = ?
        AND c.estado = 'activa'
        AND u.activo = 1
    `, [req.params.id]);

    if (!camadas.length) {
      return res.status(404).render('error', {
        title: 'Camada no encontrada',
        message: 'Esta publicación no está disponible.'
      });
    }

    const [cachorros] = await pool.execute(
      'SELECT * FROM cachorros WHERE camada_id = ? ORDER BY cachorro_id',
      [req.params.id]
    );

    const token = visitorToken(req, res);

    const [misLikes] = await pool.execute(
      'SELECT cachorro_id FROM likes WHERE camada_id = ? AND visitante_token = ?',
      [req.params.id, token]
    );

    const whatsapp = obtenerWhatsApp(camadas[0].whatsapp);

    res.render('camada', {
      title: 'Detalle de camada',
      camada: camadas[0],
      cachorros,
      whatsapp,
      yaTieneLike: misLikes.length > 0
    });

  } catch (error) {
    next(error);
  }
});

// DAR LIKE
router.post('/camadas/:id/like', async (req, res, next) => {
  try {
    const token = visitorToken(req, res);

    await pool.execute(`
      INSERT IGNORE INTO likes (camada_id, visitante_token)
      SELECT camada_id, ?
      FROM camadas
      WHERE camada_id = ?
        AND estado = 'activa'
    `, [token, req.params.id]);

    req.session.flash = {
      type: 'success',
      message: '¡Gracias por apoyar esta camada!'
    };

    res.redirect(`/camadas/${req.params.id}`);

  } catch (error) {
    next(error);
  }
});

// REPORTAR CAMADA
router.post('/camadas/:id/reportar', async (req, res, next) => {
  try {
    const motivos = [
      'contenido_inadecuado',
      'informacion_falsa',
      'posible_venta',
      'maltrato',
      'otro'
    ];

    const motivo = String(req.body.motivo || '');
    const detalle = String(req.body.detalle || '').trim().slice(0, 80);

    if (!motivos.includes(motivo)) {
      req.session.flash = {
        type: 'warning',
        message: 'Selecciona un motivo válido para el reporte.'
      };

      return res.redirect(`/camadas/${req.params.id}`);
    }

    await pool.execute(`
      INSERT INTO reportes (camada_id, motivo, detalle)
      SELECT camada_id, ?, ?
      FROM camadas
      WHERE camada_id = ?
        AND estado = 'activa'
    `, [motivo, detalle || null, req.params.id]);

    req.session.flash = {
      type: 'success',
      message: 'Tu reporte fue enviado para revisión.'
    };

    res.redirect(`/camadas/${req.params.id}`);

  } catch (error) {
    next(error);
  }
});

module.exports = router;
