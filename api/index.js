// api/index.js - Backend Serverless para Vercel + Supabase (T&B CLOTHING)
// Sin dependencias externas: usa fetch() nativo de Node.js 18+ y crypto.

const crypto = require('crypto');

const SUPABASE_URL = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const SESSION_SECRET = process.env.SESSION_SECRET || 'tb-clothing-default-secret-change-me';
const WHATSAPP_NUMBER = '18094282906';

// ============================================================================
// UTILIDADES HTTP, COOKIES Y AUTH
// ============================================================================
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
      return crypto.timingSafeEqual(Buffer.from(hash), Buffer.from(derived));
    }
  }
  return false;
}

// ============================================================================
// SUPABASE REST & STORAGE HELPERS
// ============================================================================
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

// ============================================================================
// PARSEO DE BODY (JSON o MULTIPART FORM DATA)
// ============================================================================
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
  if (ct.includes('multipart/form-data')) {
    return parseMultipart(buf, ct);
  }
  if (ct.includes('application/json')) {
    try {
      return { fields: JSON.parse(buf.toString('utf8')), files: {} };
    } catch {
      return { fields: {}, files: {} };
    }
  }
  const params = new URLSearchParams(buf.toString('utf8'));
  const fields = {};
  for (const [k, v] of params.entries()) fields[k] = v;
  return { fields, files: {} };
}

// ============================================================================
// HANDLER PRINCIPAL
// ============================================================================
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
      // ----------------------------------------------------------------------
      // AUTH
      // ----------------------------------------------------------------------
      case 'auth_me': {
        if (currentUser) {
          return sendJson(res, 200, { success: true, logged_in: true, user: currentUser });
        }
        return sendJson(res, 200, { success: true, logged_in: false, user: null });
      }

      case 'auth_login': {
        const email = (data.email || '').trim().toLowerCase();
        const password = data.password || '';
        if (!email || !password) {
          return sendJson(res, 400, { success: false, error: 'Ingresa tu correo y contraseña.' });
        }
        const rows = await sbFetch(`usuarios?email=eq.${encodeURIComponent(email)}&limit=1`);
        let user = rows[0];

        // Soporte para login inicial del admin por defecto (admin@tbclothing.com / admin123)
        if (user && email === 'admin@tbclothing.com' && password === 'admin123' && user.password_hash.startsWith('scrypt$tbclothing$')) {
          const newHash = hashPassword('admin123');
          await sbFetch(`usuarios?id=eq.${user.id}`, {
            method: 'PATCH',
            body: { password_hash: newHash },
          });
          user.password_hash = newHash;
        }

        if (!user || !verifyPassword(password, user.password_hash)) {
          return sendJson(res, 401, { success: false, error: 'Correo o contraseña incorrectos.' });
        }

        setSessionCookie(res, user);
        return sendJson(res, 200, {
          success: true,
          user: {
            id: user.id,
            nombre: user.nombre,
            email: user.email,
            rol: user.rol,
            telefono: user.telefono,
            direccion: user.direccion,
            ciudad: user.ciudad,
          },
        });
      }

      case 'auth_register': {
        const nombre = (data.nombre || '').trim();
        const email = (data.email || '').trim().toLowerCase();
        const password = data.password || '';
        const telefono = (data.telefono || '').trim();
        const direccion = (data.direccion || '').trim();
        const ciudad = (data.ciudad || 'Santo Domingo').trim();

        if (!nombre || !email || password.length < 4) {
          return sendJson(res, 400, { success: false, error: 'Completa nombre, correo válido y contraseña (mín. 4 caracteres).' });
        }

        const existing = await sbFetch(`usuarios?email=eq.${encodeURIComponent(email)}&select=id`);
        if (existing.length > 0) {
          return sendJson(res, 409, { success: false, error: 'Este correo ya está registrado.' });
        }

        const inserted = await sbFetch('usuarios', {
          method: 'POST',
          body: {
            nombre,
            email,
            password_hash: hashPassword(password),
            rol: 'cliente',
            telefono,
            direccion,
            ciudad,
          },
        });
        const newUser = inserted[0];
        setSessionCookie(res, newUser);
        return sendJson(res, 200, {
          success: true,
          user: { id: newUser.id, nombre: newUser.nombre, email: newUser.email, rol: newUser.rol },
        });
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

      // ----------------------------------------------------------------------
      // TIENDA PÚBLICA
      // ----------------------------------------------------------------------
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
          if (!prod) {
            return sendJson(res, 404, { success: false, error: `Producto #${prodId} no encontrado.` });
          }
          if (prod.stock < qty) {
            return sendJson(res, 400, {
              success: false,
              error: `Stock insuficiente para ${prod.prenda} (Talla ${prod.talla}). Disponible: ${prod.stock}.`,
            });
          }

          const precioUnit = Number(prod.precio_venta);
          const costoUnit = Number(prod.costo || 0);
          const lineTotal = precioUnit * qty;
          const lineCost = costoUnit * qty;
          const lineProfit = lineTotal - lineCost;
          totalPedido += lineTotal;

          // Descontar stock
          await sbFetch(`inventario?id=eq.${prod.id}`, {
            method: 'PATCH',
            body: { stock: prod.stock - qty },
          });

          // Registrar venta
          const insertedSale = await sbFetch('ventas', {
            method: 'POST',
            body: {
              fecha: new Date().toISOString().slice(0, 10),
              cliente: nombre,
              prenda: prod.prenda,
              talla: prod.talla,
              cantidad: qty,
              precio_unitario: precioUnit,
              total: lineTotal,
              costo_total: lineCost,
              ganancia: lineProfit,
              metodo_pago: metodoPago,
              estado: 'Pendiente',
              anulada: 0,
              notas: `${tipoEntrega === 'recogida' ? 'Recogida en tienda' : `Envío: ${direccion}, ${ciudad}`}${notas ? ` | ${notas}` : ''}`,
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
        const orders = await sbFetch(
          `ventas?usuario_id=eq.${currentUser.id}&order=id.desc`
        );
        return sendJson(res, 200, { success: true, data: orders });
      }

      // ----------------------------------------------------------------------
      // ADMIN: TELEMETRÍA Y RESUMEN
      // ----------------------------------------------------------------------
      case 'get_resumen': {
        if (!requireAdmin()) return;
        const [ventas, inventario, gastos] = await Promise.all([
          sbFetch('ventas?anulada=eq.0'),
          sbFetch('inventario'),
          sbFetch('gastos'),
        ]);

        const totalIngresos = ventas.reduce((s, v) => s + Number(v.total || 0), 0);
        const totalGananciaBruta = ventas.reduce((s, v) => s + Number(v.ganancia || 0), 0);
        const totalGastos = gastos.reduce((s, g) => s + Number(g.monto || 0), 0);
        const gananciaNeta = totalGananciaBruta - totalGastos;
        const valorInventario = inventario.reduce((s, i) => s + Number(i.costo || 0) * Number(i.stock || 0), 0);
        const totalUnidades = inventario.reduce((s, i) => s + Number(i.stock || 0), 0);

        return sendJson(res, 200, {
          success: true,
          data: {
            ingresos: totalIngresos,
            ganancia_bruta: totalGananciaBruta,
            gastos: totalGastos,
            ganancia_neta: gananciaNeta,
            ventas_count: ventas.length,
            valor_inventario: valorInventario,
            unidades_stock: totalUnidades,
          },
        });
      }

      // ----------------------------------------------------------------------
      // ADMIN: VENTAS
      // ----------------------------------------------------------------------
      case 'get_sales': {
        if (!requireAdmin()) return;
        const rows = await sbFetch('ventas?order=id.desc');
        return sendJson(res, 200, { success: true, data: rows });
      }

      case 'create_sale': {
        if (!requireAdmin()) return;
        const qty = Math.max(1, Number(data.cantidad || 1));
        const precio = Number(data.precio_unitario || 0);
        const total = Number(data.total || qty * precio);
        const costoTotal = Number(data.costo_total || 0);
        const ganancia = total - costoTotal;

        const inserted = await sbFetch('ventas', {
          method: 'POST',
          body: {
            fecha: data.fecha || new Date().toISOString().slice(0, 10),
            cliente: data.cliente || 'Cliente',
            prenda: data.prenda || '',
            talla: data.talla || 'M',
            cantidad: qty,
            precio_unitario: precio,
            total,
            costo_total: costoTotal,
            ganancia,
            metodo_pago: data.metodo_pago || 'Efectivo',
            estado: data.estado || 'Pagado',
            anulada: 0,
            notas: data.notas || '',
            tipo_origen: 'admin',
          },
        });
        return sendJson(res, 200, { success: true, data: inserted[0] });
      }

      case 'update_sale': {
        if (!requireAdmin()) return;
        const id = Number(data.id);
        const qty = Math.max(1, Number(data.cantidad || 1));
        const precio = Number(data.precio_unitario || 0);
        const total = Number(data.total || qty * precio);
        const costoTotal = Number(data.costo_total || 0);

        const updated = await sbFetch(`ventas?id=eq.${id}`, {
          method: 'PATCH',
          body: {
            fecha: data.fecha,
            cliente: data.cliente,
            prenda: data.prenda,
            talla: data.talla,
            cantidad: qty,
            precio_unitario: precio,
            total,
            costo_total: costoTotal,
            ganancia: total - costoTotal,
            metodo_pago: data.metodo_pago,
            estado: data.estado,
            notas: data.notas,
          },
        });
        return sendJson(res, 200, { success: true, data: updated[0] });
      }

      case 'anular_sale': {
        if (!requireAdmin()) return;
        await sbFetch(`ventas?id=eq.${Number(data.id)}`, { method: 'PATCH', body: { anulada: 1 } });
        return sendJson(res, 200, { success: true });
      }

      case 'reactivar_sale': {
        if (!requireAdmin()) return;
        await sbFetch(`ventas?id=eq.${Number(data.id)}`, { method: 'PATCH', body: { anulada: 0 } });
        return sendJson(res, 200, { success: true });
      }

      case 'delete_sale': {
        if (!requireAdmin()) return;
        await sbFetch(`ventas?id=eq.${Number(data.id)}`, { method: 'DELETE' });
        return sendJson(res, 200, { success: true });
      }

      case 'toggle_status': {
        if (!requireAdmin()) return;
        const id = Number(data.id);
        const found = await sbFetch(`ventas?id=eq.${id}&limit=1`);
        const cur = found[0];
        if (!cur) return sendJson(res, 404, { success: false, error: 'Venta no encontrada' });
        const nextStatus = cur.estado === 'Pagado' ? 'Pendiente' : 'Pagado';
        await sbFetch(`ventas?id=eq.${id}`, { method: 'PATCH', body: { estado: nextStatus } });
        return sendJson(res, 200, { success: true, estado: nextStatus });
      }

      // ----------------------------------------------------------------------
      // ADMIN: INVENTARIO
      // ----------------------------------------------------------------------
      case 'get_inventory':
      case 'get_catalog': {
        if (!requireAdmin()) return;
        const rows = await sbFetch('inventario?order=id.desc');
        return sendJson(res, 200, { success: true, data: rows });
      }

      case 'save_inventory_item': {
        if (!requireAdmin()) return;
        const id = data.id ? Number(data.id) : null;
        let imagenUrl = (data.imagen || '').trim();

        if (files && files.imagen_archivo && files.imagen_archivo.buffer.length > 0) {
          imagenUrl = await uploadToSupabaseStorage(
            files.imagen_archivo.filename,
            files.imagen_archivo.buffer,
            files.imagen_archivo.contentType
          );
        }

        const costo = Number(data.costo || 0);
        const precioVenta = Number(data.precio_venta || 0);
        const payload = {
          sku: data.sku || '',
          prenda: data.prenda || '',
          categoria: data.categoria || 'General',
          talla: data.talla || 'M',
          color: data.color || '',
          stock: Number(data.stock || 0),
          costo,
          precio_venta: precioVenta,
          ganancia_unidad: precioVenta - costo,
          proveedor: data.proveedor || '',
        };
        if (imagenUrl) payload.imagen = imagenUrl;

        if (id) {
          const updated = await sbFetch(`inventario?id=eq.${id}`, { method: 'PATCH', body: payload });
          return sendJson(res, 200, { success: true, data: updated[0] });
        } else {
          if (!payload.imagen) payload.imagen = '';
          const inserted = await sbFetch('inventario', { method: 'POST', body: payload });
          return sendJson(res, 200, { success: true, data: inserted[0] });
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
        return sendJson(res, 200, { success: true, stock: newStock });
      }

      case 'delete_inventory_item': {
        if (!requireAdmin()) return;
        await sbFetch(`inventario?id=eq.${Number(data.id)}`, { method: 'DELETE' });
        return sendJson(res, 200, { success: true });
      }

      // ----------------------------------------------------------------------
      // ADMIN: GASTOS Y PROVEEDORES
      // ----------------------------------------------------------------------
      case 'get_gastos': {
        if (!requireAdmin()) return;
        const rows = await sbFetch('gastos?order=id.desc');
        return sendJson(res, 200, { success: true, data: rows });
      }

      case 'save_gasto': {
        if (!requireAdmin()) return;
        const payload = {
          fecha: data.fecha || new Date().toISOString().slice(0, 10),
          categoria: data.categoria || 'General',
          descripcion: data.descripcion || '',
          monto: Number(data.monto || 0),
        };
        const inserted = await sbFetch('gastos', { method: 'POST', body: payload });
        return sendJson(res, 200, { success: true, data: inserted[0] });
      }

      case 'delete_gasto': {
        if (!requireAdmin()) return;
        await sbFetch(`gastos?id=eq.${Number(data.id)}`, { method: 'DELETE' });
        return sendJson(res, 200, { success: true });
      }

      case 'get_proveedores': {
        if (!requireAdmin()) return;
        const rows = await sbFetch('proveedores?order=id.desc');
        return sendJson(res, 200, { success: true, data: rows });
      }

      case 'save_proveedor': {
        if (!requireAdmin()) return;
        const payload = {
          nombre: data.nombre || '',
          contacto: data.contacto || '',
          telefono: data.telefono || '',
          categoria: data.categoria || '',
          notas: data.notas || '',
        };
        const inserted = await sbFetch('proveedores', { method: 'POST', body: payload });
        return sendJson(res, 200, { success: true, data: inserted[0] });
      }

      case 'delete_proveedor': {
        if (!requireAdmin()) return;
        await sbFetch(`proveedores?id=eq.${Number(data.id)}`, { method: 'DELETE' });
        return sendJson(res, 200, { success: true });
      }

      case 'export_csv': {
        if (!requireAdmin()) return;
        const rows = await sbFetch('ventas?order=id.desc');
        const header = 'ID,Fecha,Cliente,Prenda,Talla,Cantidad,Total,Ganancia,Metodo,Estado,Origen\n';
        const csvRows = rows
          .map((r) =>
            [
              r.id,
              r.fecha,
              `"${(r.cliente || '').replace(/"/g, '""')}"`,
              `"${(r.prenda || '').replace(/"/g, '""')}"`,
              r.talla,
              r.cantidad,
              r.total,
              r.ganancia,
              r.metodo_pago,
              r.estado,
              r.tipo_origen,
            ].join(',')
          )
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
