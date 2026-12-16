require('dotenv').config();
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');

async function main() {
  const required = ['DB_HOST', 'DB_USER', 'DB_NAME', 'ADMIN_NAME', 'ADMIN_EMAIL', 'ADMIN_PASSWORD'];
  const missing = required.filter((key) => !process.env[key]);
  if (missing.length) throw new Error(`Faltan variables en .env: ${missing.join(', ')}`);
  if (process.env.ADMIN_PASSWORD.length < 8) throw new Error('ADMIN_PASSWORD debe tener al menos 8 caracteres.');
  const db = await mysql.createConnection({
    host: process.env.DB_HOST, port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER, password: process.env.DB_PASSWORD || '', database: process.env.DB_NAME
  });
  try {
    await db.execute("INSERT INTO roles (rol_id, nombre) VALUES (1, 'admin'), (2, 'publicador') ON DUPLICATE KEY UPDATE nombre = VALUES(nombre)");
    const email = process.env.ADMIN_EMAIL.trim().toLowerCase();
    const [existing] = await db.execute('SELECT usuario_id FROM usuarios WHERE correo = ?', [email]);
    const hash = await bcrypt.hash(process.env.ADMIN_PASSWORD, 12);
    if (existing.length) {
      await db.execute('UPDATE usuarios SET rol_id = 1, nombre = ?, password_hash = ?, activo = 1 WHERE usuario_id = ?', [process.env.ADMIN_NAME.slice(0,30), hash, existing[0].usuario_id]);
      console.log(`Administrador actualizado: ${email}`);
    } else {
      await db.execute('INSERT INTO usuarios (rol_id, nombre, correo, password_hash) VALUES (1, ?, ?, ?)', [process.env.ADMIN_NAME.slice(0,30), email, hash]);
      console.log(`Administrador creado: ${email}`);
    }
  } finally { await db.end(); }
}

main().catch((error) => { console.error(error.message); process.exit(1); });
