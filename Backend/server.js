require('dotenv').config();
const express = require('express');
const mysql = require('mysql2/promise');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'bikestore_db',
  waitForConnections: true,
  connectionLimit: 10
});

// Obtener productos (opcionalmente filtrados por categoria y búsqueda)
app.get('/api/productos', async (req, res) => {
  try {
    const { categoria, buscar } = req.query;
    let sql = 'SELECT * FROM productos WHERE 1=1';
    const params = [];

    if (categoria && categoria !== 'todos') {
      sql += ' AND categoria = ?';
      params.push(categoria.toLowerCase());
    }
    if (buscar && buscar.trim() !== '') {
      sql += ' AND (nombre LIKE ? OR descripcion LIKE ?)';
      params.push(`%${buscar.trim()}%`, `%${buscar.trim()}%`);
    }

    sql += ' ORDER BY id ASC';
    const [rows] = await pool.query(sql, params);
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error al consultar productos' });
  }
});

// Registrar usuario
app.post('/api/registro', async (req, res) => {
  try {
    const { nombres, apellidos, celular, email } = req.body;
    if (!nombres || !apellidos || !celular || !email) {
      return res.status(400).json({ error: 'Todos los campos son obligatorios' });
    }

    const [existente] = await pool.query('SELECT id FROM usuarios WHERE email = ?', [email]);
    if (existente.length > 0) {
      return res.status(409).json({ error: 'Este correo ya está registrado' });
    }

    const [result] = await pool.query(
      'INSERT INTO usuarios (nombres, apellidos, celular, email) VALUES (?, ?, ?, ?)',
      [nombres.trim(), apellidos.trim(), celular.trim(), email.trim()]
    );

    res.status(201).json({
      mensaje: 'Bienvenido a Bike store!!!',
      usuario: { id: result.insertId, nombres, apellidos, celular, email }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error al registrar usuario' });
  }
});

// Consultar carrito por sesión
app.get('/api/carrito/:sesionId', async (req, res) => {
  try {
    const { sesionId } = req.params;
    const [items] = await pool.query(
      `SELECT c.id, c.cantidad, p.id AS producto_id, p.nombre, p.categoria, p.precio, p.imagen_url,
              (c.cantidad * p.precio) AS subtotal
       FROM carrito c
       INNER JOIN productos p ON c.producto_id = p.id
       WHERE c.sesion_id = ?`,
      [sesionId]
    );
    const total = items.reduce((acc, item) => acc + Number(item.subtotal), 0);
    res.json({ items, total });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error al obtener carrito' });
  }
});

// Agregar producto al carrito
app.post('/api/carrito', async (req, res) => {
  try {
    const { sesionId, productoId, cantidad = 1 } = req.body;
    if (!sesionId || !productoId) {
      return res.status(400).json({ error: 'Faltan datos del carrito' });
    }

    const [prod] = await pool.query('SELECT id, stock FROM productos WHERE id = ?', [productoId]);
    if (prod.length === 0) {
      return res.status(404).json({ error: 'Producto no encontrado' });
    }

    const [existing] = await pool.query(
      'SELECT id, cantidad FROM carrito WHERE sesion_id = ? AND producto_id = ?',
      [sesionId, productoId]
    );

    if (existing.length > 0) {
      const nuevaCantidad = existing[0].cantidad + Number(cantidad);
      await pool.query('UPDATE carrito SET cantidad = ? WHERE id = ?', [nuevaCantidad, existing[0].id]);
    } else {
      await pool.query(
        'INSERT INTO carrito (sesion_id, producto_id, cantidad) VALUES (?, ?, ?)',
        [sesionId, productoId, Number(cantidad)]
      );
    }

    res.status(201).json({ mensaje: 'Producto añadido' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error al añadir al carrito' });
  }
});

// Eliminar ítem del carrito
app.delete('/api/carrito/:itemId', async (req, res) => {
  try {
    await pool.query('DELETE FROM carrito WHERE id = ?', [req.params.itemId]);
    res.json({ mensaje: 'Producto eliminado del carrito' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error al eliminar del carrito' });
  }
});

// Procesar pago / crear orden
app.post('/api/pagar', async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const { sesionId, nombres, apellidos, celular, tarjeta, cvc, caducidad, aceptaTerminos } = req.body;
    if (!aceptaTerminos) {
      return res.status(400).json({ error: 'Debes aceptar los términos y condiciones' });
    }
    if (!nombres || !apellidos || !celular || !tarjeta || !cvc || !caducidad) {
      return res.status(400).json({ error: 'Completa todos los datos de pago' });
    }

    await conn.beginTransaction();

    const [items] = await conn.query(
      `SELECT c.producto_id, c.cantidad, p.precio, p.stock
       FROM carrito c
       INNER JOIN productos p ON c.producto_id = p.id
       WHERE c.sesion_id = ?`,
      [sesionId]
    );

    if (items.length === 0) {
      await conn.rollback();
      return res.status(400).json({ error: 'El carrito está vacío' });
    }

    const total = items.reduce((sum, i) => sum + Number(i.precio) * i.cantidad, 0);
    const ultimos4 = String(tarjeta).replace(/\s+/g, '').slice(-4);

    const [ordenRes] = await conn.query(
      `INSERT INTO ordenes (sesion_id, nombres_comprador, apellidos_comprador, celular_comprador, tarjeta_ultimos4, total)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [sesionId, nombres.trim(), apellidos.trim(), celular.trim(), ultimos4, total]
    );

    for (const item of items) {
      await conn.query(
        'INSERT INTO detalle_ordenes (orden_id, producto_id, cantidad, precio_unitario) VALUES (?, ?, ?, ?)',
        [ordenRes.insertId, item.producto_id, item.cantidad, item.precio]
      );
      await conn.query(
        'UPDATE productos SET stock = GREATEST(stock - ?, 0) WHERE id = ?',
        [item.cantidad, item.producto_id]
      );
    }

    await conn.query('DELETE FROM carrito WHERE sesion_id = ?', [sesionId]);
    await conn.commit();

    res.status(201).json({
      mensaje: 'Compra realizada con éxito',
      ordenId: ordenRes.insertId,
      total
    });
  } catch (err) {
    await conn.rollback();
    console.error(err);
    res.status(500).json({ error: 'Error al procesar el pago' });
  } finally {
    conn.release();
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Servidor Bike Store corriendo en http://localhost:${PORT}`);
});