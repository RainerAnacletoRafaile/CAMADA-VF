const multer = require('multer');
const path = require('path');
const crypto = require('crypto');

const destination = path.join(__dirname, '..', 'public', 'uploads', 'cachorros');
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, destination),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `cachorro-${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024, files: 10 },
  fileFilter: (req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.mimetype)) return cb(new Error('Tipo de archivo no permitido. Usa JPG, PNG o WEBP.'));
    cb(null, true);
  }
});

module.exports = upload;
