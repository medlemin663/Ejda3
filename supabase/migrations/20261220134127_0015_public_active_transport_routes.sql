-- Allow public catalog reads for active transport routes.
-- Keep all writes protected by the existing RLS policies.

GRANT SELECT ON TABLE public.routes TO anon;

DROP POLICY IF EXISTS "Public active routes" ON public.routes;
CREATE POLICY "Public active routes"
  ON public.routes
  FOR SELECT
  TO anon
  USING (is_active = true);
