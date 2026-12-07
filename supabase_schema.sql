-- ============================================================================
-- T&B CLOTHING - Esquema de Base de Datos para Supabase (PostgreSQL)
-- Pega y ejecuta este script en Supabase -> SQL Editor -> New Query -> Run
-- ============================================================================

-- 1. Tabla de Usuarios
CREATE TABLE IF NOT EXISTS usuarios (
  id BIGSERIAL PRIMARY KEY,
  nombre TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  rol TEXT NOT NULL DEFAULT 'cliente', -- 'admin' | 'cliente'
  telefono TEXT DEFAULT '',
  direccion TEXT DEFAULT '',
  ciudad TEXT DEFAULT 'Santo Domingo',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Usuario Admin por defecto (admin@tbclothing.com / admin123)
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
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Tabla de Ventas / Pedidos
CREATE TABLE IF NOT EXISTS ventas (
  id BIGSERIAL PRIMARY KEY,
  fecha DATE NOT NULL DEFAULT CURRENT_DATE,
  cliente TEXT NOT NULL,
  prenda TEXT NOT NULL,
  talla TEXT DEFAULT 'M',
  cantidad INTEGER NOT NULL DEFAULT 1,
  precio_unitario NUMERIC(12,2) NOT NULL DEFAULT 0,
  total NUMERIC(12,2) NOT NULL DEFAULT 0,
  costo_total NUMERIC(12,2) NOT NULL DEFAULT 0,
  ganancia NUMERIC(12,2) NOT NULL DEFAULT 0,
  metodo_pago TEXT DEFAULT 'Efectivo',
  estado TEXT DEFAULT 'Pendiente',
  anulada INTEGER NOT NULL DEFAULT 0,
  notas TEXT DEFAULT '',
  usuario_id BIGINT REFERENCES usuarios(id) ON DELETE SET NULL,
  tipo_origen TEXT DEFAULT 'admin', -- 'admin' | 'web'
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
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Tabla de Proveedores
CREATE TABLE IF NOT EXISTS proveedores (
  id BIGSERIAL PRIMARY KEY,
  nombre TEXT NOT NULL,
  contacto TEXT DEFAULT '',
  telefono TEXT DEFAULT '',
  categoria TEXT DEFAULT '',
  notas TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. Bucket público para fotos de productos
INSERT INTO storage.buckets (id, name, public)
VALUES ('products', 'products', true)
ON CONFLICT (id) DO NOTHING;

-- Política pública de lectura para el bucket 'products'
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'objects' AND policyname = 'Public Read Products'
  ) THEN
    CREATE POLICY "Public Read Products" ON storage.objects
      FOR SELECT USING (bucket_id = 'products');
  END IF;
END $$;

-- Permisos para el backend (service_role) sobre todas las tablas y secuencias
GRANT USAGE ON SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO service_role;

