// api/index.js - Backend Serverless para Vercel + Supabase (T&B CLOTHING)
// 100% compatible con store.js, app.js y el esquema de SQLite.

const crypto = require('crypto');

const SUPABASE_URL = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const SESSION_SECRET = process.env.SESSION_SECRET || 'tb-clothing-default-secret-change-me';
const WHATSAPP_NUMBER = '18094282906';

function sendJson(res, status, data) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(data));
}

function parseCookies(req) {
  const header = req.headers.cookie || '';
  const out = {};
  header.split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx > 0) {
      const k = part.slice(0, idx).trim();
      const v = decodeURIComponent(part.slice(idx + 1).trim());
      out[k] = v;
    }
  });
  return out;
}

function signSession(payload) {
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifySession(token) {
  if (!token || !token.includes('.')) return null;
  const [data, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
    if (parsed.exp && Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function setSessionCookie(res, user) {
  const token = signSession({
    id: user.id,
    nombre: user.nombre,
    email: user.email,
    rol: user.rol,
    telefono: user.telefono || '',
    direccion: user.direccion || '',
    ciudad: user.ciudad || 'Santo Domingo',
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
  });
  res.setHeader(
    'Set-Cookie',
    `tb_session=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=604800`
  );
}

function clearSessionCookie(res) {
  res.setHeader('Set-Cookie', 'tb_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 32).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

function verifyPassword(password, stored) {
  if (!stored) return false;
  if (stored.startsWith('scrypt$')) {
    const parts = stored.split('$');
    if (parts.length === 3) {
      const [, salt, hash] = parts;
      const derived = crypto.scryptSync(password, salt, 32).toString('hex');
      return hash.length === derived.length && crypto.timingSafeEqual(Buffer.from(hash), Buffer.from(derived));
    }
  }
  return false;
}

async function sbFetch(path, options = {}) {
  if (!SUPABASE_URL || !SUPABASE_KEY) {
    throw new Error('Faltan variables de entorno SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY');
  }
  const url = `${SUPABASE_URL}/rest/v1/${path}`;
  const headers = {
    apikey: SUPABASE_KEY,
    ...(SUPABASE_KEY.startsWith('eyJ') ? { Authorization: `Bearer ${SUPABASE_KEY}` } : {}),
    'Content-Type': 'application/json',
    Prefer: options.prefer || 'return=representation',
    ...(options.headers || {}),
  };
  const resp = await fetch(url, {
    method: options.method || 'GET',
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const text = await resp.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = text;
  }
  if (!resp.ok) {
    const msg = (json && json.message) || (json && json.error) || `Supabase error ${resp.status}`;
    throw new Error(msg);
  }
  return json;
}

async function uploadToSupabaseStorage(filename, buffer, contentType) {
  const safeName = `${Date.now()}_${filename.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
  const url = `${SUPABASE_URL}/storage/v1/object/products/${safeName}`;
  const resp = await fetch(url, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_KEY,
      ...(SUPABASE_KEY.startsWith('eyJ') ? { Authorization: `Bearer ${SUPABASE_KEY}` } : {}),
      'Content-Type': contentType || 'application/octet-stream',
      'x-upsert': 'true',
    },
    body: buffer,
  });
  if (!resp.ok) {
    const errText = await resp.text();
    throw new Error(`Error subiendo imagen: ${errText}`);
  }
  return `${SUPABASE_URL}/storage/v1/object/public/products/${safeName}`;
}

function readRawBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function parseMultipart(buffer, contentType) {
  const match = contentType.match(/boundary=(?:"([^"]+)"|([^;]+))/i);
  if (!match) return { fields: {}, files: {} };
  const boundary = `--${match[1] || match[2]}`;
  const raw = buffer.toString('latin1');
  const parts = raw.split(boundary).slice(1, -1);
  const fields = {};
  const files = {};

  for (const part of parts) {
    const idx = part.indexOf('\r\n\r\n');
    if (idx === -1) continue;
    const headerStr = part.slice(0, idx);
    let bodyStr = part.slice(idx + 4);
    if (bodyStr.endsWith('\r\n')) bodyStr = bodyStr.slice(0, -2);

    const nameMatch = headerStr.match(/name="([^"]+)"/i);
    if (!nameMatch) continue;
    const fieldName = nameMatch[1];
    const fileMatch = headerStr.match(/filename="([^"]*)"/i);

    if (fileMatch && fileMatch[1]) {
      const typeMatch = headerStr.match(/Content-Type:\s*([^\r\n]+)/i);
      files[fieldName] = {
        filename: fileMatch[1],
        contentType: typeMatch ? typeMatch[1].trim() : 'application/octet-stream',
        buffer: Buffer.from(bodyStr, 'latin1'),
      };
    } else {
      fields[fieldName] = Buffer.from(bodyStr, 'latin1').toString('utf8');
    }
  }
  return { fields, files };
}

async function parseRequest(req) {
  const ct = req.headers['content-type'] || '';
  if (req.method === 'GET' || req.method === 'HEAD') return { fields: {}, files: {} };
  const buf = await readRawBody(req);
  if (!buf.length) return { fields: {}, files: {} };
  if (ct.includes('multipart/form-data')) return parseMultipart(buf, ct);
  if (ct.includes('application/json')) {
    try { return { fields: JSON.parse(buf.toString('utf8')), files: {} }; } catch { return { fields: {}, files: {} }; }
  }
  const params = new URLSearchParams(buf.toString('utf8'));
  const fields = {};
  for (const [k, v] of params.entries()) fields[k] = v;
  return { fields, files: {} };
}

module.exports = async function handler(req, res) {
  const urlObj = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const action = urlObj.searchParams.get('action') || '';
  const cookies = parseCookies(req);
  const currentUser = verifySession(cookies.tb_session);

  const requireAdmin = () => {
    if (!currentUser || currentUser.rol !== 'admin') {
      sendJson(res, 403, { success: false, error: 'Acceso denegado. Se requiere cuenta de Administrador.' });
      return false;
    }
    return true;
  };

  const requireLogin = () => {
    if (!currentUser) {
      sendJson(res, 401, { success: false, error: 'Debes iniciar sesión.' });
      return false;
    }
    return true;
  };

  try {
    const { fields: data, files } = await parseRequest(req);

    switch (action) {
      // ======================================================================
      // AUTH
      // ======================================================================
      case 'auth_me': {
        if (currentUser) return sendJson(res, 200, { success: true, logged_in: true, user: currentUser });
        return sendJson(res, 200, { success: true, logged_in: false, user: null });
      }

      case 'auth_login': {
        const email = (data.email || '').trim().toLowerCase();
        const password = data.password || '';
        if (!email || !password) return sendJson(res, 400, { success: false, error: 'Ingresa tu correo y contraseña.' });
        const rows = await sbFetch(`usuarios?email=eq.${encodeURIComponent(email)}&limit=1`);
        let user = rows[0];

        if (user && email === 'admin@tbclothing.com' && password === 'admin123' && user.password_hash.startsWith('scrypt$tbclothing$')) {
          const newHash = hashPassword('admin123');
          await sbFetch(`usuarios?id=eq.${user.id}`, { method: 'PATCH', body: { password_hash: newHash } });
          user.password_hash = newHash;
        }

        if (!user || !verifyPassword(password, user.password_hash)) {
          return sendJson(res, 401, { success: false, error: 'Correo o contraseña incorrectos.' });
        }

        setSessionCookie(res, user);
        return sendJson(res, 200, {
          success: true,
          user: { id: user.id, nombre: user.nombre, email: user.email, rol: user.rol, telefono: user.telefono, direccion: user.direccion, ciudad: user.ciudad },
        });
      }

      case 'auth_register': {
        const nombre = (data.nombre || '').trim();
        const email = (data.email || '').trim().toLowerCase();
        const password = data.password || '';
        if (!nombre || !email || password.length < 4) {
          return sendJson(res, 400, { success: false, error: 'Completa nombre, correo válido y contraseña.' });
        }
        const existing = await sbFetch(`usuarios?email=eq.${encodeURIComponent(email)}&select=id`);
        if (existing.length > 0) return sendJson(res, 409, { success: false, error: 'Este correo ya está registrado.' });

        const inserted = await sbFetch('usuarios', {
          method: 'POST',
          body: {
            nombre, email, password_hash: hashPassword(password), rol: 'cliente',
            telefono: (data.telefono || '').trim(), direccion: (data.direccion || '').trim(),
            ciudad: (data.ciudad || 'Santo Domingo').trim(),
          },
        });
        const newUser = inserted[0];
        setSessionCookie(res, newUser);
        return sendJson(res, 200, { success: true, user: { id: newUser.id, nombre: newUser.nombre, email: newUser.email, rol: newUser.rol } });
      }

      case 'auth_logout': {
        clearSessionCookie(res);
        return sendJson(res, 200, { success: true });
      }

      case 'auth_logout_redirect': {
        clearSessionCookie(res);
        res.statusCode = 302;
        res.setHeader('Location', '/index.html');
        return res.end();
      }

      // ======================================================================
      // TIENDA PÚBLICA
      // ======================================================================
      case 'get_public_catalog': {
        const items = await sbFetch(
          'inventario?stock=gt.0&select=id,sku,prenda,categoria,talla,color,imagen,stock,precio_venta&order=prenda.asc,talla.asc'
        );
        const categorias = [...new Set(items.map((i) => i.categoria).filter(Boolean))];
        const tallas = [...new Set(items.map((i) => i.talla).filter(Boolean))];
        return sendJson(res, 200, { success: true, data: items, categorias, tallas });
      }

      case 'create_public_order': {
        const nombre = (data.nombre || '').trim();
        const telefono = (data.telefono || '').trim();
        const tipoEntrega = data.tipo_entrega || 'envio';
        const direccion = (data.direccion || '').trim();
        const ciudad = (data.ciudad || 'Santo Domingo').trim();
        const metodoPago = data.metodo_pago || 'Transferencia';
        const notas = (data.notas || '').trim();
        const items = Array.isArray(data.items) ? data.items : [];

        if (!nombre || !telefono || items.length === 0) {
          return sendJson(res, 400, { success: false, error: 'Faltan datos de contacto o prendas en el carrito.' });
        }

        let totalPedido = 0;
        let lastOrderId = null;
        const resumenLines = [];

        for (const reqItem of items) {
          const prodId = Number(reqItem.id);
          const qty = Math.max(1, Number(reqItem.cantidad || 1));
          const found = await sbFetch(`inventario?id=eq.${prodId}&limit=1`);
          const prod = found[0];
          if (!prod) return sendJson(res, 404, { success: false, error: `Producto #${prodId} no encontrado.` });
          if (prod.stock < qty) {
            return sendJson(res, 400, { success: false, error: `Stock insuficiente para ${prod.prenda} (Talla ${prod.talla}). Disponible: ${prod.stock}.` });
          }

          const precioVenta = Number(prod.precio_venta);
          const precioCosto = Number(prod.costo || 0);
          const lineTotal = precioVenta * qty;
          const ganancia = (precioVenta - precioCosto) * qty;
          totalPedido += lineTotal;

          await sbFetch(`inventario?id=eq.${prod.id}`, { method: 'PATCH', body: { stock: prod.stock - qty } });

          const insertedSale = await sbFetch('ventas', {
            method: 'POST',
            body: {
              fecha: new Date().toISOString().slice(0, 10),
              n_venta: 1,
              cliente: nombre,
              prenda: prod.prenda,
              talla: prod.talla,
              cantidad: qty,
              precio_costo: precioCosto,
              precio_venta: precioVenta,
              ganancia,
              metodo_pago: metodoPago,
              estado: 'Pendiente',
              notas: `${tipoEntrega === 'recogida' ? 'Recogida en tienda' : `Envío: ${direccion}, ${ciudad}`}${notas ? ` | ${notas}` : ''}`,
              inventario_id: prod.id,
              usuario_id: currentUser ? currentUser.id : null,
              tipo_origen: 'web',
              direccion_envio: `${direccion}${ciudad ? `, ${ciudad}` : ''}`,
              telefono_cliente: telefono,
            },
          });
          lastOrderId = insertedSale[0]?.id || lastOrderId;
          resumenLines.push(`• ${qty}x ${prod.prenda} (Talla ${prod.talla}) - $${lineTotal.toFixed(2)}`);
        }

        const waMsg =
          `¡Hola T&B Clothing! Acabo de realizar el pedido #${lastOrderId} en la tienda web:\n\n` +
          resumenLines.join('\n') +
          `\n\n*Total:* $${totalPedido.toFixed(2)} RD$\n*Cliente:* ${nombre}\n*Tel:* ${telefono}\n*Entrega:* ${
            tipoEntrega === 'recogida' ? 'Recogida en tienda' : `${direccion}, ${ciudad}`
          }\n*Pago:* ${metodoPago}`;

        return sendJson(res, 200, {
          success: true,
          order_id: lastOrderId,
          total: totalPedido,
          whatsapp_url: `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(waMsg)}`,
        });
      }

      case 'get_my_orders': {
        if (!requireLogin()) return;
        const rows = await sbFetch(`ventas?usuario_id=eq.${currentUser.id}&order=id.desc`);
        const grouped = {};
        for (const row of rows) {
          const nv = row.n_venta && row.n_venta > 1 ? row.n_venta : row.id;
          if (!grouped[nv]) {
            grouped[nv] = { order_id: nv, fecha: row.fecha, estado: row.estado, metodo_pago: row.metodo_pago, direccion_envio: row.direccion_envio, total: 0, items: [] };
          }
          const sub = Number(row.precio_venta) * Number(row.cantidad);
          grouped[nv].total += sub;
          grouped[nv].items.push({ prenda: row.prenda, talla: row.talla, cantidad: Number(row.cantidad), precio_venta: Number(row.precio_venta), subtotal: sub });
        }
        return sendJson(res, 200, { success: true, orders: Object.values(grouped) });
      }

      // ======================================================================
      // ADMIN: TELEMETRÍA Y RESUMEN
      // ======================================================================
      case 'get_resumen': {
        if (!requireAdmin()) return;
        const [allVentas, inventario, gastos] = await Promise.all([
          sbFetch('ventas'),
          sbFetch('inventario'),
          sbFetch('gastos'),
        ]);

        const activas = allVentas.filter((v) => v.estado !== 'Anulado');
        const anuladas = allVentas.filter((v) => v.estado === 'Anulado');
        const pendientes = activas.filter((v) => v.estado === 'Pendiente');
        const pagadas = activas.filter((v) => v.estado === 'Pagado');

        const totalVendido = activas.reduce((s, v) => s + Number(v.precio_venta || 0) * Number(v.cantidad || 1), 0);
        const totalCosto = activas.reduce((s, v) => s + Number(v.precio_costo || 0) * Number(v.cantidad || 1), 0);
        const gananciaBruta = activas.reduce((s, v) => s + Number(v.ganancia || 0), 0);
        const totalGastos = gastos.reduce((s, g) => s + Number(g.monto || 0), 0);
        const pendienteCobro = pendientes.reduce((s, v) => s + Number(v.precio_venta || 0) * Number(v.cantidad || 1), 0);
        const prendasVendidas = activas.reduce((s, v) => s + Number(v.cantidad || 1), 0);

        const unidadesDisponibles = inventario.reduce((s, i) => s + Number(i.stock || 0), 0);
        const valorInvCosto = inventario.reduce((s, i) => s + Number(i.costo || 0) * Number(i.stock || 0), 0);
        const valorInvVenta = inventario.reduce((s, i) => s + Number(i.precio_venta || 0) * Number(i.stock || 0), 0);
        const gananciaPotencial = inventario.reduce((s, i) => s + (Number(i.precio_venta || 0) - Number(i.costo || 0)) * Number(i.stock || 0), 0);
        const alertaBajoStock = inventario.filter((i) => Number(i.stock || 0) <= 1).length;

        const topMap = {};
        const metMap = {};
        for (const v of activas) {
          if (!topMap[v.prenda]) topMap[v.prenda] = { prenda: v.prenda, total_vendido: 0, ganancia_total: 0 };
          topMap[v.prenda].total_vendido += Number(v.cantidad || 1);
          topMap[v.prenda].ganancia_total += Number(v.ganancia || 0);

          const m = v.metodo_pago || 'Efectivo';
          if (!metMap[m]) metMap[m] = { metodo_pago: m, count: 0, total: 0 };
          metMap[m].count += 1;
          metMap[m].total += Number(v.precio_venta || 0) * Number(v.cantidad || 1);
        }

        const topPrendas = Object.values(topMap).sort((a, b) => b.total_vendido - a.total_vendido).slice(0, 5);
        const metodos = Object.values(metMap).sort((a, b) => b.total - a.total);

        return sendJson(res, 200, {
          success: true,
          resumen: {
            ventas_registradas: totalVendido,
            costo_mercancia_vendida: totalCosto,
            ganancia_bruta: gananciaBruta,
            gastos_negocio: totalGastos,
            ganancia_neta_real: gananciaBruta - totalGastos,
            unidades_disponibles: unidadesDisponibles,
            valor_inventario_costo: valorInvCosto,
            valor_potencial_venta: valorInvVenta,
            ganancia_potencial_inventario: gananciaPotencial,
            pendiente_cobro: pendienteCobro,
            count_pendientes: pendientes.length,
            count_pagados: pagadas.length,
            count_anulados: anuladas.length,
            total_transacciones: activas.length,
            prendas_vendidas: prendasVendidas,
            alerta_bajo_stock: alertaBajoStock,
          },
          top_prendas: topPrendas,
          metodos,
        });
      }

      // ======================================================================
      // ADMIN: VENTAS
      // ======================================================================
      case 'get_sales': {
        if (!requireAdmin()) return;
        const search = (urlObj.searchParams.get('search') || '').trim().toLowerCase();
        const estado = (urlObj.searchParams.get('estado') || '').trim();
        const all = await sbFetch('ventas?order=fecha.desc,id.desc');

        const counts = {
          todos: all.filter((s) => s.estado !== 'Anulado').length,
          pendientes: all.filter((s) => s.estado === 'Pendiente').length,
          pagados: all.filter((s) => s.estado === 'Pagado').length,
          anulados: all.filter((s) => s.estado === 'Anulado').length,
        };

        let filtered = all;
        if (estado === 'todos' || estado === '') filtered = filtered.filter((s) => s.estado !== 'Anulado');
        else if (estado !== 'historial_completo') filtered = filtered.filter((s) => s.estado === estado);

        if (search) {
          filtered = filtered.filter((s) =>
            (s.cliente || '').toLowerCase().includes(search) ||
            (s.prenda || '').toLowerCase().includes(search) ||
            (s.talla || '').toLowerCase().includes(search) ||
            (s.metodo_pago || '').toLowerCase().includes(search)
          );
        }

        return sendJson(res, 200, { success: true, data: filtered, counts });
      }

      case 'create_sale': {
        if (!requireAdmin()) return;
        const qty = Math.max(1, Number(data.cantidad || 1));
        const precioCosto = Number(data.precio_costo || 0);
        const precioVenta = Number(data.precio_venta || 0);
        const ganancia = (precioVenta - precioCosto) * qty;
        const inventarioId = data.inventario_id ? Number(data.inventario_id) : null;

        if (!data.cliente || !data.prenda) return sendJson(res, 400, { success: false, error: 'Cliente y prenda son obligatorios.' });

        const inserted = await sbFetch('ventas', {
          method: 'POST',
          body: {
            fecha: data.fecha || new Date().toISOString().slice(0, 10),
            n_venta: 1,
            cliente: data.cliente,
            talla: (data.talla || 'M').toUpperCase(),
            prenda: data.prenda,
            cantidad: qty,
            precio_costo: precioCosto,
            precio_venta: precioVenta,
            ganancia,
            estado: data.estado || 'Pagado',
            metodo_pago: data.metodo_pago || 'Efectivo',
            notas: data.notas || '',
            inventario_id: inventarioId,
            tipo_origen: 'admin',
          },
        });

        if (data.descontar_stock && inventarioId) {
          const found = await sbFetch(`inventario?id=eq.${inventarioId}&limit=1`);
          if (found[0]) {
            await sbFetch(`inventario?id=eq.${inventarioId}`, { method: 'PATCH', body: { stock: Math.max(0, Number(found[0].stock) - qty) } });
          }
        }
        return sendJson(res, 200, { success: true, id: inserted[0]?.id, message: 'Venta registrada con éxito' });
      }

      case 'update_sale': {
        if (!requireAdmin()) return;
        const id = Number(data.id);
        const qty = Math.max(1, Number(data.cantidad || 1));
        const precioCosto = Number(data.precio_costo || 0);
        const precioVenta = Number(data.precio_venta || 0);
        const updated = await sbFetch(`ventas?id=eq.${id}`, {
          method: 'PATCH',
          body: {
            fecha: data.fecha,
            cliente: data.cliente,
            talla: (data.talla || 'M').toUpperCase(),
            prenda: data.prenda,
            cantidad: qty,
            precio_costo: precioCosto,
            precio_venta: precioVenta,
            ganancia: (precioVenta - precioCosto) * qty,
            estado: data.estado,
            metodo_pago: data.metodo_pago,
            notas: data.notas || '',
          },
        });
        return sendJson(res, 200, { success: true, data: updated[0], message: 'Venta actualizada' });
      }

      case 'anular_sale': {
        if (!requireAdmin()) return;
        const id = Number(data.id);
        const found = await sbFetch(`ventas?id=eq.${id}&limit=1`);
        const v = found[0];
        if (!v) return sendJson(res, 404, { success: false, error: 'Venta no encontrada' });
        if (v.estado === 'Anulado') return sendJson(res, 400, { success: false, error: 'Ya está anulada' });
        const qty = Math.max(1, Number(v.cantidad || 1));
        if (v.inventario_id) {
          const inv = await sbFetch(`inventario?id=eq.${v.inventario_id}&limit=1`);
          if (inv[0]) await sbFetch(`inventario?id=eq.${v.inventario_id}`, { method: 'PATCH', body: { stock: Number(inv[0].stock) + qty } });
        }
        await sbFetch(`ventas?id=eq.${id}`, { method: 'PATCH', body: { estado: 'Anulado' } });
        return sendJson(res, 200, { success: true, message: `Venta anulada y ${qty} unidad(es) devueltas al stock.` });
      }

      case 'reactivar_sale': {
        if (!requireAdmin()) return;
        const id = Number(data.id);
        const found = await sbFetch(`ventas?id=eq.${id}&limit=1`);
        const v = found[0];
        if (!v || v.estado !== 'Anulado') return sendJson(res, 400, { success: false, error: 'Venta no válida' });
        const qty = Math.max(1, Number(v.cantidad || 1));
        if (v.inventario_id) {
          const inv = await sbFetch(`inventario?id=eq.${v.inventario_id}&limit=1`);
          if (inv[0]) await sbFetch(`inventario?id=eq.${v.inventario_id}`, { method: 'PATCH', body: { stock: Math.max(0, Number(inv[0].stock) - qty) } });
        }
        await sbFetch(`ventas?id=eq.${id}`, { method: 'PATCH', body: { estado: 'Pagado' } });
        return sendJson(res, 200, { success: true, message: 'Venta reactivada con éxito' });
      }

      case 'delete_sale': {
        if (!requireAdmin()) return;
        await sbFetch(`ventas?id=eq.${Number(data.id)}`, { method: 'DELETE' });
        return sendJson(res, 200, { success: true, message: 'Venta eliminada' });
      }

      case 'toggle_status': {
        if (!requireAdmin()) return;
        const id = Number(data.id);
        const found = await sbFetch(`ventas?id=eq.${id}&limit=1`);
        const cur = found[0];
        if (!cur) return sendJson(res, 404, { success: false, error: 'Venta no encontrada' });
        if (cur.estado === 'Anulado') return sendJson(res, 400, { success: false, error: 'Venta anulada no se puede alternar.' });
        const nuevoEstado = cur.estado === 'Pagado' ? 'Pendiente' : 'Pagado';
        const nuevoMetodo = nuevoEstado === 'Pagado' && (!cur.metodo_pago || cur.metodo_pago === 'Pendiente') ? 'Efectivo' : cur.metodo_pago;
        await sbFetch(`ventas?id=eq.${id}`, { method: 'PATCH', body: { estado: nuevoEstado, metodo_pago: nuevoMetodo } });
        return sendJson(res, 200, { success: true, nuevo_estado: nuevoEstado, nuevo_metodo: nuevoMetodo });
      }

      // ======================================================================
      // ADMIN: INVENTARIO Y CATÁLOGO
      // ======================================================================
      case 'get_catalog': {
        if (!requireAdmin()) return;
        const [inv, ventas] = await Promise.all([
          sbFetch('inventario?stock=gt.0&order=prenda.asc'),
          sbFetch('ventas?select=cliente'),
        ]);
        const prendas = inv.map((i) => ({ id: i.id, prenda: i.prenda, talla: i.talla, stock: i.stock, precio_costo: i.costo, precio_venta: i.precio_venta }));
        const clientes = [...new Set(ventas.map((v) => v.cliente).filter(Boolean))];
        return sendJson(res, 200, { success: true, prendas, clientes });
      }

      case 'get_inventory': {
        if (!requireAdmin()) return;
        const search = (urlObj.searchParams.get('search') || '').trim().toLowerCase();
        const categoria = (urlObj.searchParams.get('categoria') || '').trim();
        const stockFilter = (urlObj.searchParams.get('stock') || '').trim();
        const all = await sbFetch('inventario?order=stock.desc,prenda.asc');
        const categorias = [...new Set(all.map((i) => i.categoria).filter(Boolean))].sort();

        let filtered = all;
        if (categoria && categoria !== 'todos') filtered = filtered.filter((i) => i.categoria === categoria);
        if (stockFilter === 'disponible') filtered = filtered.filter((i) => i.stock > 0);
        else if (stockFilter === 'agotado') filtered = filtered.filter((i) => i.stock <= 0);
        if (search) {
          filtered = filtered.filter((i) =>
            (i.prenda || '').toLowerCase().includes(search) ||
            (i.color || '').toLowerCase().includes(search) ||
            (i.sku || '').toLowerCase().includes(search) ||
            (i.talla || '').toLowerCase().includes(search) ||
            (i.proveedor || '').toLowerCase().includes(search)
          );
        }
        return sendJson(res, 200, { success: true, data: filtered, categorias });
      }

      case 'save_inventory_item': {
        if (!requireAdmin()) return;
        const id = data.id ? Number(data.id) : null;
        let imagenUrl = (data.imagen || '').trim();

        if (files && files.imagen_archivo && files.imagen_archivo.buffer.length > 0) {
          imagenUrl = await uploadToSupabaseStorage(files.imagen_archivo.filename, files.imagen_archivo.buffer, files.imagen_archivo.contentType);
        }

        const costo = Number(data.costo || 0);
        const precioVenta = Number(data.precio_venta || 0);
        const payload = {
          sku: (data.sku || '').trim(),
          prenda: (data.prenda || '').trim(),
          categoria: (data.categoria || 'Polo').trim(),
          talla: (data.talla || 'M').trim().toUpperCase(),
          color: (data.color || '').trim(),
          stock: Math.max(0, Number(data.stock || 0)),
          costo,
          precio_venta: precioVenta,
          ganancia_unidad: precioVenta - costo,
          proveedor: (data.proveedor || '').trim(),
          notas: (data.notas || '').trim(),
        };
        if (imagenUrl) payload.imagen = imagenUrl;

        if (!payload.prenda) return sendJson(res, 400, { success: false, error: 'El nombre de la prenda es obligatorio.' });

        if (id) {
          const updated = await sbFetch(`inventario?id=eq.${id}`, { method: 'PATCH', body: payload });
          return sendJson(res, 200, { success: true, data: updated[0], imagen: updated[0]?.imagen || '', message: 'Prenda actualizada' });
        } else {
          if (!payload.imagen) payload.imagen = '';
          const inserted = await sbFetch('inventario', { method: 'POST', body: payload });
          return sendJson(res, 200, { success: true, id: inserted[0]?.id, data: inserted[0], imagen: inserted[0]?.imagen || '', message: 'Prenda añadida' });
        }
      }

      case 'adjust_stock': {
        if (!requireAdmin()) return;
        const id = Number(data.id);
        const delta = Number(data.delta || 0);
        const found = await sbFetch(`inventario?id=eq.${id}&limit=1`);
        const cur = found[0];
        if (!cur) return sendJson(res, 404, { success: false, error: 'Prenda no encontrada' });
        const newStock = Math.max(0, Number(cur.stock) + delta);
        await sbFetch(`inventario?id=eq.${id}`, { method: 'PATCH', body: { stock: newStock } });
        return sendJson(res, 200, { success: true, new_stock: newStock });
      }

      case 'delete_inventory_item': {
        if (!requireAdmin()) return;
        await sbFetch(`inventario?id=eq.${Number(data.id)}`, { method: 'DELETE' });
        return sendJson(res, 200, { success: true, message: 'Artículo eliminado' });
      }

      // ======================================================================
      // ADMIN: GASTOS Y PROVEEDORES
      // ======================================================================
      case 'get_gastos': {
        if (!requireAdmin()) return;
        const rows = await sbFetch('gastos?order=fecha.desc,id.desc');
        const total = rows.reduce((s, g) => s + Number(g.monto || 0), 0);
        return sendJson(res, 200, { success: true, data: rows, total });
      }

      case 'save_gasto': {
        if (!requireAdmin()) return;
        const id = data.id ? Number(data.id) : null;
        const payload = {
          fecha: data.fecha || new Date().toISOString().slice(0, 10),
          categoria: data.categoria || 'Operativo',
          descripcion: data.descripcion || '',
          monto: Number(data.monto || 0),
          metodo_pago: data.metodo_pago || 'Efectivo',
          proveedor: data.proveedor || '',
          notas: data.notas || '',
        };
        if (id) {
          const updated = await sbFetch(`gastos?id=eq.${id}`, { method: 'PATCH', body: payload });
          return sendJson(res, 200, { success: true, data: updated[0], message: 'Gasto actualizado' });
        }
        const inserted = await sbFetch('gastos', { method: 'POST', body: payload });
        return sendJson(res, 200, { success: true, id: inserted[0]?.id, data: inserted[0], message: 'Gasto registrado' });
      }

      case 'delete_gasto': {
        if (!requireAdmin()) return;
        await sbFetch(`gastos?id=eq.${Number(data.id)}`, { method: 'DELETE' });
        return sendJson(res, 200, { success: true, message: 'Gasto eliminado' });
      }

      case 'get_proveedores': {
        if (!requireAdmin()) return;
        const rows = await sbFetch('proveedores?order=nombre.asc');
        return sendJson(res, 200, { success: true, data: rows });
      }

      case 'save_proveedor': {
        if (!requireAdmin()) return;
        const id = data.id ? Number(data.id) : null;
        const payload = {
          nombre: data.nombre || '',
          contacto: data.contacto || '',
          instagram: data.instagram || '',
          producto: data.producto || '',
          condiciones: data.condiciones || '',
          tiempo_entrega: data.tiempo_entrega || '',
          telefono: data.telefono || '',
          categoria: data.categoria || '',
          notas: data.notas || '',
        };
        if (id) {
          const updated = await sbFetch(`proveedores?id=eq.${id}`, { method: 'PATCH', body: payload });
          return sendJson(res, 200, { success: true, data: updated[0], message: 'Proveedor actualizado' });
        }
        const inserted = await sbFetch('proveedores', { method: 'POST', body: payload });
        return sendJson(res, 200, { success: true, id: inserted[0]?.id, data: inserted[0], message: 'Proveedor registrado' });
      }

      case 'delete_proveedor': {
        if (!requireAdmin()) return;
        await sbFetch(`proveedores?id=eq.${Number(data.id)}`, { method: 'DELETE' });
        return sendJson(res, 200, { success: true, message: 'Proveedor eliminado' });
      }

      case 'export_csv': {
        if (!requireAdmin()) return;
        const rows = await sbFetch('ventas?order=id.desc');
        const header = 'ID,Fecha,Cliente,Prenda,Talla,Cantidad,PrecioVenta,Ganancia,Metodo,Estado,Origen\n';
        const csvRows = rows
          .map((r) => [
            r.id, r.fecha, `"${(r.cliente || '').replace(/"/g, '""')}"`, `"${(r.prenda || '').replace(/"/g, '""')}"`,
            r.talla, r.cantidad, r.precio_venta, r.ganancia, r.metodo_pago, r.estado, r.tipo_origen,
          ].join(','))
          .join('\n');
        res.statusCode = 200;
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', 'attachment; filename="ventas_tb_clothing.csv"');
        return res.end(header + csvRows);
      }

      default:
        return sendJson(res, 400, { success: false, error: `Acción desconocida: ${action}` });
    }
  } catch (err) {
    console.error('API Error:', err);
    return sendJson(res, 500, { success: false, error: err.message || 'Error interno del servidor' });
  }
};
