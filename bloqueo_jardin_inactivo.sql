-- ============================================================
-- Bloqueo total de jardines inactivos (jardines.activo = false)
-- Correr en Supabase > SQL Editor.
-- ============================================================

-- 1. get_user_jardin_id() devuelve NULL si el jardín del usuario está inactivo.
--    Todas las políticas RLS que comparan "jardin_id = get_user_jardin_id()"
--    dejan de devolver/permitir filas para ese jardín.
CREATE OR REPLACE FUNCTION public.get_user_jardin_id() RETURNS uuid AS $$
  SELECT p.jardin_id
  FROM public.profiles p
  JOIN public.jardines j ON j.id = p.jardin_id
  WHERE p.id = auth.uid() AND COALESCE(j.activo, true) = true
  LIMIT 1;
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- 2. El usuario puede seguir leyendo la fila de SU jardín (aunque esté inactivo)
--    para que la app pueda detectar el estado y mostrar el aviso de bloqueo.
DROP POLICY IF EXISTS "Usuarios ven su propio jardin" ON public.jardines;
CREATE POLICY "Usuarios ven su propio jardin" ON public.jardines FOR SELECT USING (
  id = (SELECT jardin_id FROM public.profiles WHERE id = auth.uid() LIMIT 1)
);

-- 3. Las familias leen los registros de su hijo sin pasar por get_user_jardin_id():
--    se agrega la condición de jardín activo.
DROP POLICY IF EXISTS "Familias ven registros de su hijo" ON public.registros_diarios;
CREATE POLICY "Familias ven registros de su hijo" ON public.registros_diarios FOR SELECT USING (
  nino_id IN (SELECT child_id FROM public.profiles WHERE id = auth.uid())
  AND jardin_id = public.get_user_jardin_id()
);
