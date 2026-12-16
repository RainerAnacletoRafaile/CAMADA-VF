-- CAMADA | Base de datos MySQL 8.4
-- Script definitivo de instalación para MySQL 8.4.
-- Ejecutar completo desde MySQL Workbench o: mysql -u root -p < database/camada.sql
-- Para una instalación limpia, usar una base vacía llamada camada_db.
SET NAMES utf8mb4;
CREATE DATABASE IF NOT EXISTS camada_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE camada_db;

CREATE TABLE IF NOT EXISTS roles (
  rol_id TINYINT UNSIGNED NOT NULL,
  nombre VARCHAR(20) NOT NULL,
  PRIMARY KEY (rol_id),
  UNIQUE KEY uq_roles_nombre (nombre)
) ENGINE=InnoDB;

INSERT INTO roles (rol_id, nombre) VALUES (1, 'admin'), (2, 'publicador') AS nuevos
ON DUPLICATE KEY UPDATE nombre = nuevos.nombre;

CREATE TABLE IF NOT EXISTS usuarios (
  usuario_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  rol_id TINYINT UNSIGNED NOT NULL,
  nombre VARCHAR(30) NOT NULL,
  correo VARCHAR(100) NOT NULL,
  password_hash VARCHAR(60) NOT NULL,
  activo TINYINT(1) NOT NULL DEFAULT 1,
  creado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  actualizado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (usuario_id),
  UNIQUE KEY uq_usuarios_correo (correo),
  KEY idx_usuarios_rol_activo (rol_id, activo),
  CONSTRAINT fk_usuarios_rol FOREIGN KEY (rol_id) REFERENCES roles (rol_id),
  CONSTRAINT chk_usuarios_activo CHECK (activo IN (0,1))
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS publicadores (
  publicador_id INT UNSIGNED NOT NULL,
  whatsapp VARCHAR(9) NOT NULL,
  PRIMARY KEY (publicador_id),
  CONSTRAINT fk_publicadores_usuario FOREIGN KEY (publicador_id) REFERENCES usuarios (usuario_id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS camadas (
  camada_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  publicador_id INT UNSIGNED NOT NULL,
  mes_nacimiento TINYINT UNSIGNED NOT NULL,
  anio_nacimiento SMALLINT UNSIGNED NOT NULL,
  departamento VARCHAR(30) NOT NULL,
  provincia VARCHAR(30) NOT NULL,
  distrito VARCHAR(30) NOT NULL,
  estado ENUM('activa','retirada') NOT NULL DEFAULT 'activa',
  creado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  actualizado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (camada_id),
  KEY idx_camadas_publicador_fecha (publicador_id, creado_en),
  KEY idx_camadas_estado_ubicacion (estado, departamento, provincia, distrito),
  CONSTRAINT fk_camadas_publicador FOREIGN KEY (publicador_id) REFERENCES publicadores (publicador_id),
  CONSTRAINT chk_camadas_mes CHECK (mes_nacimiento BETWEEN 1 AND 12),
  CONSTRAINT chk_camadas_anio CHECK (anio_nacimiento BETWEEN 2000 AND 2100)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS cachorros (
  cachorro_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  camada_id INT UNSIGNED NOT NULL,
  color VARCHAR(25) NOT NULL,
  raza VARCHAR(30) NULL,
  sexo ENUM('macho','hembra','no_especificado') NOT NULL DEFAULT 'no_especificado',
  foto_path VARCHAR(80) NULL,
  estado ENUM('disponible','en_proceso','adoptado') NOT NULL DEFAULT 'disponible',
  creado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  actualizado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (cachorro_id),
  KEY idx_cachorros_camada (camada_id),
  KEY idx_cachorros_estado (estado),
  CONSTRAINT fk_cachorros_camada FOREIGN KEY (camada_id) REFERENCES camadas (camada_id),
  CONSTRAINT chk_cachorros_color CHECK (CHAR_LENGTH(color) BETWEEN 1 AND 25)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS likes (
  like_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  camada_id INT UNSIGNED NOT NULL,
  visitante_token CHAR(64) NOT NULL,
  creado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (like_id),
  UNIQUE KEY uq_likes_visitante_camada (camada_id, visitante_token),
  KEY idx_likes_camada (camada_id),
  CONSTRAINT fk_likes_camada FOREIGN KEY (camada_id) REFERENCES camadas (camada_id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS reportes (
  reporte_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  camada_id INT UNSIGNED NOT NULL,
  motivo ENUM('contenido_inadecuado','informacion_falsa','posible_venta','maltrato','otro') NOT NULL,
  detalle VARCHAR(80) NULL,
  estado ENUM('pendiente','en_revision','atendido') NOT NULL DEFAULT 'pendiente',
  creado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  actualizado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (reporte_id),
  KEY idx_reportes_estado_fecha (estado, creado_en),
  KEY idx_reportes_camada (camada_id),
  CONSTRAINT fk_reportes_camada FOREIGN KEY (camada_id) REFERENCES camadas (camada_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS auditoria (
  auditoria_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  tabla VARCHAR(25) NOT NULL,
  registro_id INT UNSIGNED NOT NULL,
  accion VARCHAR(25) NOT NULL,
  detalle VARCHAR(80) NULL,
  creado_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (auditoria_id),
  KEY idx_auditoria_tabla_fecha (tabla, creado_en)
) ENGINE=InnoDB;

CREATE OR REPLACE VIEW vw_resumen_admin AS
SELECT
  (SELECT COUNT(*) FROM usuarios WHERE rol_id = 2) AS total_publicadores,
  (SELECT COUNT(*) FROM camadas) AS total_camadas,
  (SELECT COUNT(*) FROM cachorros) AS total_cachorros,
  (SELECT COUNT(*) FROM likes) AS total_likes;

CREATE OR REPLACE VIEW vw_catalogo_publico AS
SELECT p.cachorro_id, p.camada_id, p.color, p.raza, p.sexo, p.foto_path, p.estado AS estado_cachorro,
       c.mes_nacimiento, c.anio_nacimiento, c.departamento, c.provincia, c.distrito,
       u.nombre AS publicador_nombre, pub.whatsapp
FROM cachorros p
JOIN camadas c ON c.camada_id = p.camada_id
JOIN publicadores pub ON pub.publicador_id = c.publicador_id
JOIN usuarios u ON u.usuario_id = pub.publicador_id
WHERE c.estado = 'activa' AND p.estado = 'disponible' AND u.activo = 1;

DROP PROCEDURE IF EXISTS sp_resumen_publicador;
DELIMITER $$
CREATE PROCEDURE sp_resumen_publicador(IN p_publicador_id INT UNSIGNED)
BEGIN
  SELECT
    (SELECT COUNT(*) FROM camadas WHERE publicador_id = p_publicador_id AND estado = 'activa') AS total_camadas,
    (SELECT COUNT(*) FROM cachorros p JOIN camadas c ON c.camada_id = p.camada_id WHERE c.publicador_id = p_publicador_id) AS total_cachorros,
    (SELECT COUNT(*) FROM likes l JOIN camadas c ON c.camada_id = l.camada_id WHERE c.publicador_id = p_publicador_id) AS total_likes;
END$$

DROP TRIGGER IF EXISTS trg_cachorros_auditoria_estado$$
CREATE TRIGGER trg_cachorros_auditoria_estado
AFTER UPDATE ON cachorros
FOR EACH ROW
BEGIN
  IF OLD.estado <> NEW.estado THEN
    INSERT INTO auditoria (tabla, registro_id, accion, detalle)
    VALUES ('cachorros', NEW.cachorro_id, 'cambio_estado', CONCAT(OLD.estado, ' -> ', NEW.estado));
  END IF;
END$$

DROP TRIGGER IF EXISTS trg_reportes_auditoria_estado$$
CREATE TRIGGER trg_reportes_auditoria_estado
AFTER UPDATE ON reportes
FOR EACH ROW
BEGIN
  IF OLD.estado <> NEW.estado THEN
    INSERT INTO auditoria (tabla, registro_id, accion, detalle)
    VALUES ('reportes', NEW.reporte_id, 'cambio_estado', CONCAT(OLD.estado, ' -> ', NEW.estado));
  END IF;
END$$
DELIMITER ;

-- Usuario administrador se crea mediante: npm run db:admin
-- Esto permite generar el hash de la contraseña sin guardarla en texto plano.
