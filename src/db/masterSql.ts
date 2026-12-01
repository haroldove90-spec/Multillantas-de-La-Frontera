// ============================================================================
// MULTILLANTAS DE LA FRONTERA S.A. DE C.V.
// ESQUEMA MAESTRO COMPLETO, DEFINITIVO Y AUTOCORRECTIVO PARA SUPABASE
// ============================================================================

export const COMPLETE_SQL_TEXT = `-- ============================================================================
-- MULTILLANTAS DE LA FRONTERA S.A. DE C.V.
-- ESQUEMA MAESTRO COMPLETO, DEFINITIVO Y AUTOCORRECTIVO PARA SUPABASE
-- Compatible con: PostgreSQL 14+, PostgreSQL 15+, PostgreSQL 16+ & Supabase Database
-- Versión: 4.6 - Ciudad Acuña, Coahuila
-- Resuelve: Error 42703 (column approval_status does not exist),
--           Error 23514 (usuarios_branch_check) y Error 42P01 (relation clientes does not exist)
-- ============================================================================

-- 1. ACTIVACIÓN DE EXTENSIONES CRIPTOGRÁFICAS Y UUID
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 2. REPARACIÓN Y MIGRACIÓN AUTOMÁTICA DE TABLAS Y RESTRICCIONES PREEXISTENTES
-- (Garantiza que cualquier tabla creada en versiones previas incorpore las nuevas columnas
--  y actualice sus restricciones sin causar errores de sintaxis ni columnas inexistentes)
-- ============================================================================
DO $$ 
BEGIN
    -- A. TABLA USUARIOS: Agregar columnas y actualizar restricciones si ya existía
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'usuarios') THEN
        ALTER TABLE public.usuarios ADD COLUMN IF NOT EXISTS approval_status VARCHAR(30) NOT NULL DEFAULT 'APROBADO';
        ALTER TABLE public.usuarios ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT true;
        ALTER TABLE public.usuarios ADD COLUMN IF NOT EXISTS permissions TEXT[] NOT NULL DEFAULT ARRAY['dashboard']::TEXT[];
        ALTER TABLE public.usuarios ADD COLUMN IF NOT EXISTS branch VARCHAR(50) DEFAULT 'Helios';
        ALTER TABLE public.usuarios ADD COLUMN IF NOT EXISTS role VARCHAR(50) DEFAULT 'Vendedor';
        ALTER TABLE public.usuarios ADD COLUMN IF NOT EXISTS created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP;
        ALTER TABLE public.usuarios ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP;

        UPDATE public.usuarios SET approval_status = 'APROBADO' WHERE approval_status IS NULL;

        ALTER TABLE public.usuarios DROP CONSTRAINT IF EXISTS usuarios_branch_check;
        ALTER TABLE public.usuarios DROP CONSTRAINT IF EXISTS usuarios_role_check;
        ALTER TABLE public.usuarios DROP CONSTRAINT IF EXISTS usuarios_approval_status_check;

        ALTER TABLE public.usuarios ADD CONSTRAINT usuarios_branch_check 
            CHECK (branch IN ('Helios', 'San Andrés', 'Industrial', 'Sur Poniente', 'Centro', 'Norte', 'Frontera', 'Matriz'));
        ALTER TABLE public.usuarios ADD CONSTRAINT usuarios_role_check 
            CHECK (role IN ('Administrador', 'Vendedor', 'Técnico', 'Cliente', 'Tienda en línea', 'Secretaria Facturista', 'Proveedor'));
        ALTER TABLE public.usuarios ADD CONSTRAINT usuarios_approval_status_check 
            CHECK (approval_status IN ('APROBADO', 'PENDIENTE', 'RECHAZADO'));
    END IF;

    -- B. TABLA LLANTAS: Agregar fotos, multibodega y reservas si ya existía
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'llantas') THEN
        ALTER TABLE public.llantas ADD COLUMN IF NOT EXISTS image_front TEXT;
        ALTER TABLE public.llantas ADD COLUMN IF NOT EXISTS image_profile TEXT;
        ALTER TABLE public.llantas ADD COLUMN IF NOT EXISTS image TEXT;
        ALTER TABLE public.llantas ADD COLUMN IF NOT EXISTS local VARCHAR(50) DEFAULT 'A-01';
        ALTER TABLE public.llantas ADD COLUMN IF NOT EXISTS min_stock INTEGER NOT NULL DEFAULT 4;
        ALTER TABLE public.llantas ADD COLUMN IF NOT EXISTS max_stock INTEGER NOT NULL DEFAULT 16;
        ALTER TABLE public.llantas ADD COLUMN IF NOT EXISTS is_lt BOOLEAN DEFAULT false;
        ALTER TABLE public.llantas ADD COLUMN IF NOT EXISTS ply_rating VARCHAR(20);
        ALTER TABLE public.llantas ADD COLUMN IF NOT EXISTS load_speed_index VARCHAR(30);
        ALTER TABLE public.llantas ADD COLUMN IF NOT EXISTS msi_precio NUMERIC(12, 2);
        
        ALTER TABLE public.llantas ADD COLUMN IF NOT EXISTS stock_total INTEGER NOT NULL DEFAULT 0;
        ALTER TABLE public.llantas ADD COLUMN IF NOT EXISTS stock_helios INTEGER NOT NULL DEFAULT 0;
        ALTER TABLE public.llantas ADD COLUMN IF NOT EXISTS stock_san_andres INTEGER NOT NULL DEFAULT 0;
        ALTER TABLE public.llantas ADD COLUMN IF NOT EXISTS stock_industrial INTEGER NOT NULL DEFAULT 0;
        ALTER TABLE public.llantas ADD COLUMN IF NOT EXISTS stock_sur_poniente INTEGER NOT NULL DEFAULT 0;
        ALTER TABLE public.llantas ADD COLUMN IF NOT EXISTS stock_bodega1 INTEGER NOT NULL DEFAULT 0;
        ALTER TABLE public.llantas ADD COLUMN IF NOT EXISTS stock_bodega2 INTEGER NOT NULL DEFAULT 0;

        ALTER TABLE public.llantas ADD COLUMN IF NOT EXISTS apartadas_helios INTEGER NOT NULL DEFAULT 0;
        ALTER TABLE public.llantas ADD COLUMN IF NOT EXISTS apartadas_san_andres INTEGER NOT NULL DEFAULT 0;
        ALTER TABLE public.llantas ADD COLUMN IF NOT EXISTS apartadas_industrial INTEGER NOT NULL DEFAULT 0;
        ALTER TABLE public.llantas ADD COLUMN IF NOT EXISTS apartadas_sur_poniente INTEGER NOT NULL DEFAULT 0;
        ALTER TABLE public.llantas ADD COLUMN IF NOT EXISTS apartadas_bodega1 INTEGER NOT NULL DEFAULT 0;
        ALTER TABLE public.llantas ADD COLUMN IF NOT EXISTS apartadas_bodega2 INTEGER NOT NULL DEFAULT 0;
        ALTER TABLE public.llantas ADD COLUMN IF NOT EXISTS total_apartadas INTEGER NOT NULL DEFAULT 0;
        ALTER TABLE public.llantas ADD COLUMN IF NOT EXISTS total_disponibles INTEGER NOT NULL DEFAULT 0;
        ALTER TABLE public.llantas ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT true;
    END IF;

    -- C. TABLA CLIENTES: Actualizar restricciones si ya existía
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'clientes') THEN
        ALTER TABLE public.clientes ADD COLUMN IF NOT EXISTS placa_vehiculo VARCHAR(30) DEFAULT 'S/P';
        ALTER TABLE public.clientes ADD COLUMN IF NOT EXISTS rfc VARCHAR(20) DEFAULT 'XAXX010101000';
        ALTER TABLE public.clientes ADD COLUMN IF NOT EXISTS telefono VARCHAR(50);
        ALTER TABLE public.clientes ADD COLUMN IF NOT EXISTS direccion TEXT;
        ALTER TABLE public.clientes ADD COLUMN IF NOT EXISTS sucursal_registro_id VARCHAR(50) DEFAULT 'Helios';
        ALTER TABLE public.clientes ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT true;

        ALTER TABLE public.clientes DROP CONSTRAINT IF EXISTS clientes_sucursal_registro_id_check;
        ALTER TABLE public.clientes ADD CONSTRAINT clientes_sucursal_registro_id_check 
            CHECK (sucursal_registro_id IN ('Helios', 'San Andrés', 'Industrial', 'Sur Poniente', 'Centro', 'Norte', 'Frontera', 'Matriz'));
    END IF;

    -- D. TABLA APARTADOS: Actualizar restricciones y columnas si ya existía
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'apartados') THEN
        ALTER TABLE public.apartados ADD COLUMN IF NOT EXISTS llanta_id VARCHAR(100);
        ALTER TABLE public.apartados ADD COLUMN IF NOT EXISTS sucursal VARCHAR(50) DEFAULT 'Helios';
        ALTER TABLE public.apartados ADD COLUMN IF NOT EXISTS cantidad INTEGER NOT NULL DEFAULT 1;
        ALTER TABLE public.apartados ADD COLUMN IF NOT EXISTS cliente_id UUID;
        ALTER TABLE public.apartados ADD COLUMN IF NOT EXISTS cliente_nombre VARCHAR(255) NOT NULL DEFAULT 'Cliente';
        ALTER TABLE public.apartados ADD COLUMN IF NOT EXISTS cliente_telefono VARCHAR(50);
        ALTER TABLE public.apartados ADD COLUMN IF NOT EXISTS cliente_placa VARCHAR(30) NOT NULL DEFAULT 'S/P';
        ALTER TABLE public.apartados ADD COLUMN IF NOT EXISTS unit_price NUMERIC(12, 2) NOT NULL DEFAULT 0;
        ALTER TABLE public.apartados ADD COLUMN IF NOT EXISTS total NUMERIC(12, 2) NOT NULL DEFAULT 0;
        ALTER TABLE public.apartados ADD COLUMN IF NOT EXISTS anticipo NUMERIC(12, 2) NOT NULL DEFAULT 0;
        ALTER TABLE public.apartados ADD COLUMN IF NOT EXISTS saldo_restante NUMERIC(12, 2) NOT NULL DEFAULT 0;
        ALTER TABLE public.apartados ADD COLUMN IF NOT EXISTS fecha_limite DATE NOT NULL DEFAULT (CURRENT_DATE + INTERVAL '15 days');
        ALTER TABLE public.apartados ADD COLUMN IF NOT EXISTS status VARCHAR(30) NOT NULL DEFAULT 'VIGENTE';
        ALTER TABLE public.apartados ADD COLUMN IF NOT EXISTS vendedor VARCHAR(100) NOT NULL DEFAULT 'Admin';
        ALTER TABLE public.apartados ADD COLUMN IF NOT EXISTS notes TEXT;
        ALTER TABLE public.apartados ADD COLUMN IF NOT EXISTS liquidated_at TIMESTAMP WITH TIME ZONE;
        ALTER TABLE public.apartados ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMP WITH TIME ZONE;

        ALTER TABLE public.apartados DROP CONSTRAINT IF EXISTS apartados_sucursal_check;
        ALTER TABLE public.apartados DROP CONSTRAINT IF EXISTS apartados_status_check;
        ALTER TABLE public.apartados ADD CONSTRAINT apartados_sucursal_check 
            CHECK (sucursal IN ('Helios', 'San Andrés', 'Industrial', 'Sur Poniente', 'Centro', 'Norte', 'Frontera', 'Matriz', 'Bodega 1', 'Bodega 2'));
        ALTER TABLE public.apartados ADD CONSTRAINT apartados_status_check 
            CHECK (status IN ('VIGENTE', 'LIQUIDADO', 'CANCELADO', 'VENCIDO'));
    END IF;

    -- E. TABLA ORDENES PROVEEDOR: Columna order_date si ya existía
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'ordenes_proveedor') THEN
        ALTER TABLE public.ordenes_proveedor ADD COLUMN IF NOT EXISTS order_date DATE NOT NULL DEFAULT CURRENT_DATE;
        ALTER TABLE public.ordenes_proveedor ADD COLUMN IF NOT EXISTS estimated_arrival DATE;
        ALTER TABLE public.ordenes_proveedor ADD COLUMN IF NOT EXISTS carrier VARCHAR(100);
        ALTER TABLE public.ordenes_proveedor ADD COLUMN IF NOT EXISTS registered_by VARCHAR(100);
        ALTER TABLE public.ordenes_proveedor ADD COLUMN IF NOT EXISTS status VARCHAR(30) DEFAULT 'PAGADO_EN_CAMINO';
    END IF;

    -- F. TABLA NOTAS SERVICIO: Anticipo, saldo y fecha límite si ya existía
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'notas_servicio') THEN
        ALTER TABLE public.notas_servicio ADD COLUMN IF NOT EXISTS anticipo NUMERIC(12, 2);
        ALTER TABLE public.notas_servicio ADD COLUMN IF NOT EXISTS saldo_restante NUMERIC(12, 2);
        ALTER TABLE public.notas_servicio ADD COLUMN IF NOT EXISTS fecha_limite DATE;
    END IF;
END $$;

-- ============================================================================
-- 3. TABLA DE SUCURSALES Y PUNTOS DE VENTA OFICIALES
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.sucursales (
    id VARCHAR(50) PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    direccion TEXT NOT NULL,
    telefono VARCHAR(50),
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- 4. TABLA DE CLIENTES (CREADA ANTES QUE APARTADOS Y NOTAS PARA EVITAR ERROR 42P01)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.clientes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nombre VARCHAR(255) NOT NULL,
    rfc VARCHAR(20) DEFAULT 'XAXX010101000',
    telefono VARCHAR(50),
    direccion TEXT,
    placa_vehiculo VARCHAR(30) NOT NULL,
    sucursal_registro_id VARCHAR(50) NOT NULL CHECK (
        sucursal_registro_id IN ('Helios', 'San Andrés', 'Industrial', 'Sur Poniente', 'Centro', 'Norte', 'Frontera', 'Matriz')
    ),
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- 5. TABLA PRINCIPAL DE USUARIOS Y CONTROL DE ACCESO (RBAC)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.usuarios (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nombre VARCHAR(255) NOT NULL,
    username VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(50) NOT NULL CHECK (
        role IN ('Administrador', 'Vendedor', 'Técnico', 'Cliente', 'Tienda en línea', 'Secretaria Facturista', 'Proveedor')
    ),
    branch VARCHAR(50) NOT NULL CHECK (
        branch IN ('Helios', 'San Andrés', 'Industrial', 'Sur Poniente', 'Centro', 'Norte', 'Frontera', 'Matriz')
    ),
    permissions TEXT[] NOT NULL DEFAULT ARRAY['dashboard']::TEXT[],
    is_active BOOLEAN NOT NULL DEFAULT true,
    approval_status VARCHAR(30) NOT NULL DEFAULT 'APROBADO' CHECK (
        approval_status IN ('APROBADO', 'PENDIENTE', 'RECHAZADO')
    ),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Garantía de existencia de columna approval_status en usuarios
ALTER TABLE public.usuarios ADD COLUMN IF NOT EXISTS approval_status VARCHAR(30) NOT NULL DEFAULT 'APROBADO';
ALTER TABLE public.usuarios ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT true;

-- ============================================================================
-- 6. TABLA MAESTRA DE LLANTAS E INVENTARIO MULTIBODEGA
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.llantas (
    id VARCHAR(100) PRIMARY KEY,
    codigo VARCHAR(50),
    marca VARCHAR(100) NOT NULL,
    modelo VARCHAR(150) NOT NULL,
    medida VARCHAR(100) NOT NULL,
    rin INTEGER NOT NULL,
    tipo VARCHAR(50) DEFAULT 'Auto',
    precio1 NUMERIC(12, 2) NOT NULL DEFAULT 0,
    precio2 NUMERIC(12, 2) NOT NULL,
    msi_precio NUMERIC(12, 2),
    local VARCHAR(50) DEFAULT 'A-01',
    min_stock INTEGER NOT NULL DEFAULT 4,
    max_stock INTEGER NOT NULL DEFAULT 16,
    is_lt BOOLEAN DEFAULT false,
    ply_rating VARCHAR(20),
    load_speed_index VARCHAR(30),
    image TEXT,
    image_front TEXT,
    image_profile TEXT,
    -- Existencias Físicas Totales y por Sucursal
    stock_total INTEGER NOT NULL DEFAULT 0,
    stock_helios INTEGER NOT NULL DEFAULT 0,
    stock_san_andres INTEGER NOT NULL DEFAULT 0,
    stock_industrial INTEGER NOT NULL DEFAULT 0,
    stock_sur_poniente INTEGER NOT NULL DEFAULT 0,
    stock_bodega1 INTEGER NOT NULL DEFAULT 0,
    stock_bodega2 INTEGER NOT NULL DEFAULT 0,
    -- Existencias Apartadas por Sucursal
    apartadas_helios INTEGER NOT NULL DEFAULT 0,
    apartadas_san_andres INTEGER NOT NULL DEFAULT 0,
    apartadas_industrial INTEGER NOT NULL DEFAULT 0,
    apartadas_sur_poniente INTEGER NOT NULL DEFAULT 0,
    apartadas_bodega1 INTEGER NOT NULL DEFAULT 0,
    apartadas_bodega2 INTEGER NOT NULL DEFAULT 0,
    total_apartadas INTEGER NOT NULL DEFAULT 0,
    total_disponibles INTEGER NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Garantía de columnas añadidas en llantas
ALTER TABLE public.llantas ADD COLUMN IF NOT EXISTS image_front TEXT;
ALTER TABLE public.llantas ADD COLUMN IF NOT EXISTS image_profile TEXT;
ALTER TABLE public.llantas ADD COLUMN IF NOT EXISTS apartadas_helios INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.llantas ADD COLUMN IF NOT EXISTS apartadas_san_andres INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.llantas ADD COLUMN IF NOT EXISTS apartadas_industrial INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.llantas ADD COLUMN IF NOT EXISTS apartadas_sur_poniente INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.llantas ADD COLUMN IF NOT EXISTS apartadas_bodega1 INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.llantas ADD COLUMN IF NOT EXISTS apartadas_bodega2 INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.llantas ADD COLUMN IF NOT EXISTS total_apartadas INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.llantas ADD COLUMN IF NOT EXISTS total_disponibles INTEGER NOT NULL DEFAULT 0;

-- ============================================================================
-- 7. TABLA DE APARTADOS VINCULADOS A INVENTARIO (TOTAL / APARTADAS / DISPONIBLES)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.apartados (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    folio VARCHAR(50) UNIQUE NOT NULL,
    llanta_id VARCHAR(100),
    sucursal VARCHAR(50) NOT NULL CHECK (
        sucursal IN ('Helios', 'San Andrés', 'Industrial', 'Sur Poniente', 'Centro', 'Norte', 'Frontera', 'Matriz', 'Bodega 1', 'Bodega 2')
    ),
    cantidad INTEGER NOT NULL CHECK (cantidad > 0),
    cliente_id UUID,
    cliente_nombre VARCHAR(255) NOT NULL,
    cliente_telefono VARCHAR(50),
    cliente_placa VARCHAR(30) NOT NULL,
    unit_price NUMERIC(12, 2) NOT NULL,
    total NUMERIC(12, 2) NOT NULL,
    anticipo NUMERIC(12, 2) NOT NULL,
    saldo_restante NUMERIC(12, 2) NOT NULL,
    fecha_limite DATE NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'VIGENTE' CHECK (
        status IN ('VIGENTE', 'LIQUIDADO', 'CANCELADO', 'VENCIDO')
    ),
    vendedor VARCHAR(100) NOT NULL,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    liquidated_at TIMESTAMP WITH TIME ZONE,
    cancelled_at TIMESTAMP WITH TIME ZONE,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- 8. TABLA DE NOTAS DE SERVICIO Y PUNTO DE VENTA (POS)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.notas_servicio (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    folio VARCHAR(50) UNIQUE NOT NULL,
    type VARCHAR(30) NOT NULL CHECK (type IN ('Venta', 'Apartado', 'Pedido', 'Credito')),
    status VARCHAR(30) NOT NULL CHECK (status IN ('Pendiente', 'Pagado', 'En Taller', 'Listo para Entrega', 'Finalizado')),
    cliente_id UUID,
    cliente_nombre VARCHAR(255) NOT NULL,
    cliente_placa VARCHAR(30),
    cliente_telefono VARCHAR(50),
    branch VARCHAR(50) NOT NULL,
    items JSONB NOT NULL DEFAULT '[]'::JSONB,
    subtotal NUMERIC(12, 2) NOT NULL,
    iva NUMERIC(12, 2) NOT NULL,
    total NUMERIC(12, 2) NOT NULL,
    anticipo NUMERIC(12, 2),
    saldo_restante NUMERIC(12, 2),
    fecha_limite DATE,
    vendedor VARCHAR(100) NOT NULL DEFAULT 'Admin',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- 9. TABLA DE TRASPASOS LOGÍSTICOS EN DOS PASOS (EN TRÁNSITO -> RECIBIDO)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.traspasos_stock (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    folio VARCHAR(50) UNIQUE NOT NULL,
    llanta_id VARCHAR(100),
    llanta_desc VARCHAR(255) NOT NULL,
    origen VARCHAR(50) NOT NULL,
    destino VARCHAR(50) NOT NULL,
    cantidad INTEGER NOT NULL CHECK (cantidad > 0),
    status VARCHAR(30) NOT NULL DEFAULT 'EN TRÁNSITO' CHECK (
        status IN ('EN TRÁNSITO', 'RECIBIDO', 'DISCREPANCIA', 'CANCELADO')
    ),
    sent_user VARCHAR(100) NOT NULL,
    sent_date TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    received_user VARCHAR(100),
    received_date TIMESTAMP WITH TIME ZONE,
    notes TEXT
);

-- ============================================================================
-- 10. TABLA DE PEDIDOS A PROVEEDOR EN CAMINO
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.ordenes_proveedor (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    folio VARCHAR(50) UNIQUE NOT NULL,
    proveedor VARCHAR(100) NOT NULL,
    items JSONB NOT NULL DEFAULT '[]'::JSONB,
    target_branch VARCHAR(50) NOT NULL,
    order_date DATE NOT NULL DEFAULT CURRENT_DATE,
    estimated_arrival DATE NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'PAGADO_EN_CAMINO' CHECK (
        status IN ('COTIZADO', 'PAGADO_EN_CAMINO', 'RECIBIDO')
    ),
    carrier VARCHAR(100),
    registered_by VARCHAR(100) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE public.ordenes_proveedor ADD COLUMN IF NOT EXISTS order_date DATE NOT NULL DEFAULT CURRENT_DATE;

-- ============================================================================
-- 11. TABLA DE AUDITORÍA Y BITÁCORA INALTERABLE (CONTROL OPERATIVO)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.auditoria_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_name VARCHAR(100) NOT NULL,
    action VARCHAR(100) NOT NULL,
    entity VARCHAR(100) NOT NULL,
    entity_id VARCHAR(100),
    branch VARCHAR(50) NOT NULL,
    details TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- 12. ÍNDICES DE ALTO RENDIMIENTO
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_usuarios_username ON public.usuarios(LOWER(username));
CREATE INDEX IF NOT EXISTS idx_clientes_placa ON public.clientes(UPPER(placa_vehiculo));
CREATE INDEX IF NOT EXISTS idx_clientes_nombre ON public.clientes(LOWER(nombre));
CREATE INDEX IF NOT EXISTS idx_llantas_medida ON public.llantas(medida);
CREATE INDEX IF NOT EXISTS idx_llantas_marca ON public.llantas(marca);
CREATE INDEX IF NOT EXISTS idx_apartados_status ON public.apartados(status);
CREATE INDEX IF NOT EXISTS idx_apartados_branch ON public.apartados(sucursal);
CREATE INDEX IF NOT EXISTS idx_apartados_fecha_limite ON public.apartados(fecha_limite);
CREATE INDEX IF NOT EXISTS idx_traspasos_status ON public.traspasos_stock(status);
CREATE INDEX IF NOT EXISTS idx_auditoria_created_at ON public.auditoria_logs(created_at DESC);

-- ============================================================================
-- 13. FUNCIÓN Y DISPARADOR PARA ACTUALIZACIÓN AUTOMÁTICA DE TIMESTAMP
-- ============================================================================
CREATE OR REPLACE FUNCTION public.set_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_usuarios_updated_at ON public.usuarios;
CREATE TRIGGER trg_usuarios_updated_at BEFORE UPDATE ON public.usuarios FOR EACH ROW EXECUTE FUNCTION public.set_updated_at_column();

DROP TRIGGER IF EXISTS trg_clientes_updated_at ON public.clientes;
CREATE TRIGGER trg_clientes_updated_at BEFORE UPDATE ON public.clientes FOR EACH ROW EXECUTE FUNCTION public.set_updated_at_column();

DROP TRIGGER IF EXISTS trg_llantas_updated_at ON public.llantas;
CREATE TRIGGER trg_llantas_updated_at BEFORE UPDATE ON public.llantas FOR EACH ROW EXECUTE FUNCTION public.set_updated_at_column();

DROP TRIGGER IF EXISTS trg_apartados_updated_at ON public.apartados;
CREATE TRIGGER trg_apartados_updated_at BEFORE UPDATE ON public.apartados FOR EACH ROW EXECUTE FUNCTION public.set_updated_at_column();

-- ============================================================================
-- 14. POLÍTICAS DE SEGURIDAD (ROW LEVEL SECURITY - RLS PARA SUPABASE)
-- ============================================================================
ALTER TABLE public.usuarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clientes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.llantas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.apartados ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notas_servicio ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.traspasos_stock ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ordenes_proveedor ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.auditoria_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Acceso total a usuarios" ON public.usuarios;
CREATE POLICY "Acceso total a usuarios" ON public.usuarios FOR ALL USING (true);

DROP POLICY IF EXISTS "Acceso total a clientes" ON public.clientes;
CREATE POLICY "Acceso total a clientes" ON public.clientes FOR ALL USING (true);

DROP POLICY IF EXISTS "Acceso total a llantas" ON public.llantas;
CREATE POLICY "Acceso total a llantas" ON public.llantas FOR ALL USING (true);

DROP POLICY IF EXISTS "Acceso total a apartados" ON public.apartados;
CREATE POLICY "Acceso total a apartados" ON public.apartados FOR ALL USING (true);

DROP POLICY IF EXISTS "Acceso total a notas" ON public.notas_servicio;
CREATE POLICY "Acceso total a notas" ON public.notas_servicio FOR ALL USING (true);

DROP POLICY IF EXISTS "Acceso total a traspasos" ON public.traspasos_stock;
CREATE POLICY "Acceso total a traspasos" ON public.traspasos_stock FOR ALL USING (true);

DROP POLICY IF EXISTS "Acceso total a ordenes" ON public.ordenes_proveedor;
CREATE POLICY "Acceso total a ordenes" ON public.ordenes_proveedor FOR ALL USING (true);

DROP POLICY IF EXISTS "Acceso total a auditoria" ON public.auditoria_logs;
CREATE POLICY "Acceso total a auditoria" ON public.auditoria_logs FOR ALL USING (true);

-- ============================================================================
-- 15. INSERCIÓN DE DATOS INICIALES (SUCURSALES, USUARIOS, CLIENTES Y LLANTAS)
-- ============================================================================

-- A. TODAS LAS SUCURSALES OFICIALES
INSERT INTO public.sucursales (id, nombre, direccion, telefono)
VALUES
    ('Helios', 'Sucursal Helios (Matriz)', 'Blvd. Adolfo López Mateos 1420', '(877) 772-5500'),
    ('San Andrés', 'Sucursal San Andrés', 'Calzada San Andrés 805', '(877) 773-1200'),
    ('Industrial', 'Sucursal Industrial', 'Parque Industrial Amistad 310', '(877) 774-8800'),
    ('Sur Poniente', 'Sucursal Sur Poniente', 'Periférico Sur Poniente 210', '(877) 775-3400'),
    ('Centro', 'Sucursal Centro', 'Calle Hidalgo 250, Zona Centro', '(877) 772-1100'),
    ('Norte', 'Sucursal Norte', 'Av. Emilio Carranza 980', '(877) 773-4500'),
    ('Frontera', 'Sucursal Frontera', 'Carretera a la Presa Amistad Km 4.5', '(877) 776-8900')
ON CONFLICT (id) DO UPDATE SET
    nombre = EXCLUDED.nombre,
    direccion = EXCLUDED.direccion,
    telefono = EXCLUDED.telefono;

-- B. HAROLD ANGUIANO (ADMINISTRADOR GENERAL - SUCURSAL HELIOS)
-- Usuario: admin_123 | Clave: Chevropar#1970
INSERT INTO public.usuarios (id, nombre, username, password_hash, role, branch, permissions, is_active, approval_status)
VALUES (
    'a1000000-0000-0000-0000-000000000001',
    'Harold Anguiano',
    'admin_123',
    'Chevropar#1970',
    'Administrador',
    'Helios',
    ARRAY['dashboard', 'ecommerce', 'taller', 'clientes', 'notas', 'credito-msi', 'facturacion', 'control-operativo', 'inventario', 'analytics', 'plataforma-cobro', 'usuarios']::TEXT[],
    true,
    'APROBADO'
)
ON CONFLICT (username) DO UPDATE SET
    nombre = EXCLUDED.nombre,
    password_hash = EXCLUDED.password_hash,
    role = EXCLUDED.role,
    branch = EXCLUDED.branch,
    permissions = EXCLUDED.permissions,
    is_active = EXCLUDED.is_active,
    approval_status = 'APROBADO';

-- C. DORIAN ORLANDO (ADMINISTRADOR GENERAL - SUCURSAL HELIOS)
-- Usuario: dorian_orlando | Contraseña: Dorian#123
INSERT INTO public.usuarios (id, nombre, username, password_hash, role, branch, permissions, is_active, approval_status)
VALUES (
    'a2000000-0000-0000-0000-000000000002',
    'Dorian Orlando',
    'dorian_orlando',
    'Dorian#123',
    'Administrador',
    'Helios',
    ARRAY['dashboard', 'ecommerce', 'taller', 'clientes', 'notas', 'credito-msi', 'facturacion', 'control-operativo', 'inventario', 'analytics', 'plataforma-cobro', 'usuarios']::TEXT[],
    true,
    'APROBADO'
)
ON CONFLICT (username) DO UPDATE SET
    nombre = EXCLUDED.nombre,
    password_hash = EXCLUDED.password_hash,
    role = EXCLUDED.role,
    branch = EXCLUDED.branch,
    permissions = EXCLUDED.permissions,
    is_active = EXCLUDED.is_active,
    approval_status = 'APROBADO';

-- D. USUARIO REVOCADO DEFINITIVAMENTE (RICARDO - SUR PONIENTE)
INSERT INTO public.usuarios (id, nombre, username, password_hash, role, branch, permissions, is_active, approval_status)
VALUES (
    'a9000000-0000-0000-0000-000000000009',
    'Ricardo (Baja Sur Poniente)',
    'ricardo',
    'Baja#Ricardo2026',
    'Vendedor',
    'Sur Poniente',
    ARRAY[]::TEXT[],
    false,
    'RECHAZADO'
)
ON CONFLICT (username) DO UPDATE SET
    is_active = false,
    approval_status = 'RECHAZADO';

-- E. USUARIOS OPERATIVOS DE LAS SUCURSALES (VENDEDOR, TÉCNICO, SECRETARIA, PROVEEDORES)
INSERT INTO public.usuarios (id, nombre, username, password_hash, role, branch, permissions, is_active, approval_status)
VALUES 
    (
        'a3000000-0000-0000-0000-000000000003',
        'Administrador General',
        'admin1',
        'Admin#2026Secured!',
        'Administrador',
        'Industrial',
        ARRAY['dashboard', 'ecommerce', 'taller', 'clientes', 'notas', 'credito-msi', 'facturacion', 'control-operativo', 'inventario', 'analytics', 'plataforma-cobro', 'usuarios']::TEXT[],
        true,
        'APROBADO'
    ),
    (
        'a4000000-0000-0000-0000-000000000004',
        'Vendedor Mostrador Helios',
        'vendedor1',
        'Ventas#Helios26',
        'Vendedor',
        'Helios',
        ARRAY['dashboard', 'ecommerce', 'taller', 'clientes', 'facturacion', 'control-operativo', 'inventario']::TEXT[],
        true,
        'APROBADO'
    ),
    (
        'a5000000-0000-0000-0000-000000000005',
        'Técnico Bahías Industrial',
        'tecnico1',
        'Taller#Indus26',
        'Técnico',
        'Industrial',
        ARRAY['dashboard', 'taller']::TEXT[],
        true,
        'APROBADO'
    ),
    (
        'a6000000-0000-0000-0000-000000000006',
        'Secretaría y Caja Sur Poniente',
        'facturacion1',
        'Factura#Sur26',
        'Secretaria Facturista',
        'Sur Poniente',
        ARRAY['dashboard', 'clientes', 'notas', 'credito-msi', 'facturacion', 'inventario', 'analytics']::TEXT[],
        true,
        'APROBADO'
    ),
    (
        'a7000000-0000-0000-0000-000000000007',
        'Comercializadora Tornel B2B',
        'proveedor_tornel',
        'Tornel#Resurtido26',
        'Proveedor',
        'Helios',
        ARRAY['ecommerce', 'inventario']::TEXT[],
        true,
        'APROBADO'
    ),
    (
        'a8000000-0000-0000-0000-000000000008',
        'Goodyear México B2B',
        'proveedor_goodyear',
        'Goodyear#Resurtido26',
        'Proveedor',
        'Helios',
        ARRAY['ecommerce', 'inventario']::TEXT[],
        true,
        'APROBADO'
    )
ON CONFLICT (username) DO UPDATE SET
    nombre = EXCLUDED.nombre,
    password_hash = EXCLUDED.password_hash,
    role = EXCLUDED.role,
    branch = EXCLUDED.branch,
    permissions = EXCLUDED.permissions,
    is_active = EXCLUDED.is_active,
    approval_status = EXCLUDED.approval_status;

-- F. CLIENTES BASE INICIALES
INSERT INTO public.clientes (id, nombre, rfc, telefono, direccion, placa_vehiculo, sucursal_registro_id)
VALUES 
    ('c1000000-0000-0000-0000-000000000001', 'Transportes Acuña Express', 'TAE981015AA1', '877-100-2233', 'Parque Industrial Amistad 450', 'CU-8842-A', 'Helios'),
    ('c2000000-0000-0000-0000-000000000002', 'Logística Fronteriza del Norte', 'LFN0504128X2', '877-220-4499', 'Av. Guerrero 1120', 'CA-5510-B', 'San Andrés'),
    ('c3000000-0000-0000-0000-000000000003', 'Carlos Eduardo Reyes', 'XAXX010101000', '877-789-0123', 'Col. Centro 320', 'FB-1994-Z', 'Industrial')
ON CONFLICT (id) DO NOTHING;

-- G. LLANTAS BASE DEL CATÁLOGO REAL
INSERT INTO public.llantas (
    id, codigo, marca, modelo, medida, rin, tipo, precio1, precio2, msi_precio, local, min_stock, max_stock,
    stock_total, stock_helios, stock_san_andres, stock_industrial, stock_sur_poniente, stock_bodega1, stock_bodega2,
    apartadas_helios, apartadas_san_andres, apartadas_industrial, apartadas_sur_poniente, apartadas_bodega1, apartadas_bodega2,
    total_apartadas, total_disponibles
)
VALUES 
    ('62', '62', 'TORNEL', 'CLASSIC CARA BLANCA', '185/75R14', 14, 'Auto', 1150, 1580, 1770, 'A-01', 4, 16, 7, 3, 2, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 7),
    ('63', '63', 'ROADWING', 'RW-02', '185/75R14', 14, 'Auto', 1200, 1640, 1837, 'A-02', 4, 16, 8, 4, 0, 2, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 8),
    ('64', '64', 'SUNFULL', 'MAX TERRA M/T', '185/14C', 14, 'Camioneta LT', 1280, 1750, 1960, 'B-04', 4, 16, 12, 6, 2, 2, 2, 0, 0, 2, 0, 0, 0, 0, 0, 2, 10),
    ('65', '65', 'MAXIMO', 'DUREVO V1', '185/14C', 14, 'Camioneta LT', 1250, 1720, 1926, 'B-05', 4, 16, 6, 2, 0, 4, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 6),
    ('66', '66', 'ANTARES', 'INGENS A1', '185/65R14', 14, 'Auto', 1100, 1490, 1669, 'A-08', 4, 16, 8, 4, 4, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 8)
ON CONFLICT (id) DO UPDATE SET
    precio1 = EXCLUDED.precio1,
    precio2 = EXCLUDED.precio2,
    stock_total = EXCLUDED.stock_total,
    stock_helios = EXCLUDED.stock_helios;

-- H. APARTADO INICIAL VINCULADO AL INVENTARIO
INSERT INTO public.apartados (
    id, folio, llanta_id, sucursal, cantidad, cliente_id, cliente_nombre, cliente_telefono, cliente_placa,
    unit_price, total, anticipo, saldo_restante, fecha_limite, status, vendedor, notes
)
VALUES (
    'a0000001-0000-0000-0000-000000000001',
    'AP-2026-0001',
    '64',
    'Helios',
    2,
    'c1000000-0000-0000-0000-000000000001',
    'Transportes Acuña Express',
    '877-100-2233',
    'CU-8842-A',
    1750,
    3500,
    1500,
    2000,
    CURRENT_DATE + INTERVAL '15 days',
    'VIGENTE',
    'Harold Anguiano',
    'Apartado de 2 llantas Sunfull 185/14C con anticipo de $1,500. Restan $2,000 por liquidar.'
)
ON CONFLICT (folio) DO NOTHING;
`;
