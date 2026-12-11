CREATE DATABASE IF NOT EXISTS bikestore_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE bikestore_db;

CREATE TABLE usuarios (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombres VARCHAR(100) NOT NULL,
    apellidos VARCHAR(100) NOT NULL,
    celular VARCHAR(25) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE productos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(150) NOT NULL,
    categoria ENUM('bicicletas', 'componentes') NOT NULL,
    descripcion VARCHAR(255),
    precio DECIMAL(12, 2) NOT NULL,
    stock INT NOT NULL DEFAULT 10,
    imagen_url VARCHAR(255) NOT NULL,
    creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE carrito (
    id INT AUTO_INCREMENT PRIMARY KEY,
    sesion_id VARCHAR(120) NOT NULL,
    usuario_id INT NULL,
    producto_id INT NOT NULL,
    cantidad INT NOT NULL DEFAULT 1,
    creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE SET NULL,
    FOREIGN KEY (producto_id) REFERENCES productos(id) ON DELETE CASCADE
);

CREATE TABLE ordenes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    sesion_id VARCHAR(120) NOT NULL,
    usuario_id INT NULL,
    nombres_comprador VARCHAR(100) NOT NULL,
    apellidos_comprador VARCHAR(100) NOT NULL,
    celular_comprador VARCHAR(25) NOT NULL,
    tarjeta_ultimos4 VARCHAR(4) NOT NULL,
    total DECIMAL(12, 2) NOT NULL,
    estado VARCHAR(30) DEFAULT 'APROBADO',
    creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE detalle_ordenes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    orden_id INT NOT NULL,
    producto_id INT NOT NULL,
    cantidad INT NOT NULL,
    precio_unitario DECIMAL(12, 2) NOT NULL,
    FOREIGN KEY (orden_id) REFERENCES ordenes(id) ON DELETE CASCADE,
    FOREIGN KEY (producto_id) REFERENCES productos(id)
);

-- Datos iniciales de ejemplo (Bicicletas y Componentes)
INSERT INTO productos (nombre, categoria, descripcion, precio, stock, imagen_url) VALUES
('Bicicleta Ruta Pro X1', 'bicicletas', 'Cuadro ligero de aluminio para carretera', 2450000.00, 8, 'https://images.unsplash.com/photo-1485965120184-e220f721d03e?w=600'),
('Bicicleta Montaña Trail 29', 'bicicletas', 'Suspensión delantera y frenos de disco', 1980000.00, 12, 'https://images.unsplash.com/photo-1532298229144-0ec0c57515c7?w=600'),
('Bicicleta Urbana Gravel', 'bicicletas', 'Ideal para ciudad y caminos destapados', 2150000.00, 6, 'https://images.unsplash.com/photo-1571068316344-759bc761490a?w=600'),
('Bicicleta Naranja Aero', 'bicicletas', 'Diseño aerodinámico de alto rendimiento', 2890000.00, 5, 'https://images.unsplash.com/photo-1507035895480-2b3156c31fc8?w=600'),
('Casco Ciclismo Aero', 'componentes', 'Ventilación óptima y ajuste micrométrico', 185000.00, 20, 'https://images.unsplash.com/photo-1557803175-2d8c3734525a?w=600'),
('Guantes Gel Grip', 'componentes', 'Palma acolchada antideslizante', 75000.00, 30, 'https://images.unsplash.com/photo-1583467877208-c3d3f7a8b1d5?w=600'),
('Gafas UV Sport', 'componentes', 'Lentes con protección UV400', 120000.00, 18, 'https://images.unsplash.com/photo-1572635196237-14b3f281503f?w=600'),
('Termo Hidratación 750ml', 'componentes', 'Libre de BPA, ajuste estándar', 35000.00, 40, 'https://images.unsplash.com/photo-1602143407151-7111542de6e8?w=600');