-- ============================================================================
-- T&B CLOTHING - Esquema Completo para Supabase (100% compatible con SQLite)
-- Si ya creaste las tablas antes, ejecuta la sección "ACTUALIZACIÓN" de abajo
-- o borra las tablas anteriores y corre este script completo.
-- ============================================================================

-- 1. Tabla de Usuarios
CREATE TABLE IF NOT EXISTS usuarios (
  id BIGSERIAL PRIMARY KEY,
  nombre TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  rol TEXT NOT NULL DEFAULT 'cliente',
  telefono TEXT DEFAULT '',
  direccion TEXT DEFAULT '',
  ciudad TEXT DEFAULT 'Santo Domingo',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

INSERT INTO usuarios (nombre, email, password_hash, rol)
VALUES (
  'Administrador T&B',
  'admin@tbclothing.com',
  'scrypt$tbclothing$4f8c9a1b2d3e4f5a6b7c8d9e0f1a2b3c$9c8b7a6f5e4d3c2b1a0f9e8d7c6b5a4f3e2d1c0b9a8f7e6d5c4b3a2f1e0d9c8b',
  'admin'
)
ON CONFLICT (email) DO NOTHING;

-- 2. Tabla de Inventario
CREATE TABLE IF NOT EXISTS inventario (
  id BIGSERIAL PRIMARY KEY,
  sku TEXT DEFAULT '',
  prenda TEXT NOT NULL,
  categoria TEXT DEFAULT 'General',
  talla TEXT DEFAULT 'M',
  color TEXT DEFAULT '',
  imagen TEXT DEFAULT '',
  stock INTEGER NOT NULL DEFAULT 0,
  costo NUMERIC(12,2) NOT NULL DEFAULT 0,
  precio_venta NUMERIC(12,2) NOT NULL DEFAULT 0,
  ganancia_unidad NUMERIC(12,2) NOT NULL DEFAULT 0,
  proveedor TEXT DEFAULT '',
  notas TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Tabla de Ventas / Pedidos
CREATE TABLE IF NOT EXISTS ventas (
  id BIGSERIAL PRIMARY KEY,
  fecha DATE NOT NULL DEFAULT CURRENT_DATE,
  n_venta INTEGER NOT NULL DEFAULT 1,
  cliente TEXT NOT NULL,
  talla TEXT DEFAULT 'M',
  prenda TEXT NOT NULL,
  cantidad INTEGER NOT NULL DEFAULT 1,
  precio_costo NUMERIC(12,2) NOT NULL DEFAULT 0,
  precio_venta NUMERIC(12,2) NOT NULL DEFAULT 0,
  ganancia NUMERIC(12,2) NOT NULL DEFAULT 0,
  estado TEXT DEFAULT 'Pendiente',
  metodo_pago TEXT DEFAULT 'Efectivo',
  notas TEXT DEFAULT '',
  inventario_id BIGINT,
  usuario_id BIGINT REFERENCES usuarios(id) ON DELETE SET NULL,
  tipo_origen TEXT DEFAULT 'admin',
  direccion_envio TEXT DEFAULT '',
  telefono_cliente TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Tabla de Gastos
CREATE TABLE IF NOT EXISTS gastos (
  id BIGSERIAL PRIMARY KEY,
  fecha DATE NOT NULL DEFAULT CURRENT_DATE,
  categoria TEXT NOT NULL,
  descripcion TEXT DEFAULT '',
  monto NUMERIC(12,2) NOT NULL DEFAULT 0,
  metodo_pago TEXT DEFAULT 'Efectivo',
  proveedor TEXT DEFAULT '',
  notas TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Tabla de Proveedores
CREATE TABLE IF NOT EXISTS proveedores (
  id BIGSERIAL PRIMARY KEY,
  nombre TEXT NOT NULL,
  contacto TEXT DEFAULT '',
  instagram TEXT DEFAULT '',
  producto TEXT DEFAULT '',
  condiciones TEXT DEFAULT '',
  tiempo_entrega TEXT DEFAULT '',
  telefono TEXT DEFAULT '',
  categoria TEXT DEFAULT '',
  notas TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- ACTUALIZACIÓN AUTOMÁTICA (si ya habías ejecutado la versión anterior)
-- ============================================================================
ALTER TABLE inventario ADD COLUMN IF NOT EXISTS notas TEXT DEFAULT '';

ALTER TABLE ventas ADD COLUMN IF NOT EXISTS n_venta INTEGER NOT NULL DEFAULT 1;
ALTER TABLE ventas ADD COLUMN IF NOT EXISTS precio_costo NUMERIC(12,2) NOT NULL DEFAULT 0;
ALTER TABLE ventas ADD COLUMN IF NOT EXISTS precio_venta NUMERIC(12,2) NOT NULL DEFAULT 0;
ALTER TABLE ventas ADD COLUMN IF NOT EXISTS inventario_id BIGINT;

ALTER TABLE gastos ADD COLUMN IF NOT EXISTS metodo_pago TEXT DEFAULT 'Efectivo';
ALTER TABLE gastos ADD COLUMN IF NOT EXISTS proveedor TEXT DEFAULT '';
ALTER TABLE gastos ADD COLUMN IF NOT EXISTS notas TEXT DEFAULT '';

ALTER TABLE proveedores ADD COLUMN IF NOT EXISTS instagram TEXT DEFAULT '';
ALTER TABLE proveedores ADD COLUMN IF NOT EXISTS producto TEXT DEFAULT '';
ALTER TABLE proveedores ADD COLUMN IF NOT EXISTS condiciones TEXT DEFAULT '';
ALTER TABLE proveedores ADD COLUMN IF NOT EXISTS tiempo_entrega TEXT DEFAULT '';

-- 6. Bucket público para fotos de productos
INSERT INTO storage.buckets (id, name, public)
VALUES ('products', 'products', true)
ON CONFLICT (id) DO NOTHING;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'objects' AND policyname = 'Public Read Products'
  ) THEN
    CREATE POLICY "Public Read Products" ON storage.objects
      FOR SELECT USING (bucket_id = 'products');
  END IF;
END $$;

-- 7. Permisos para service_role
GRANT USAGE ON SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO service_role;
