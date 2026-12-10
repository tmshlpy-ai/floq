CREATE TABLE IF NOT EXISTS public.admin_device_bindings (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  token_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_device_bindings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.admin_device_bindings FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION private.verify_admin_device(p_token text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'private', 'extensions', 'pg_temp'
AS $$
DECLARE v_hash text; v_expected text;
BEGIN
  IF auth.uid() IS NULL OR NOT private.current_user_is_admin() THEN
    RAISE EXCEPTION 'هذه الوظيفة متاحة لمدير المنصة فقط.';
  END IF;
  IF p_token IS NULL OR length(p_token)<40 OR length(p_token)>200 THEN
    RAISE EXCEPTION 'تعذر التحقق من هذا الجهاز.';
  END IF;
  v_expected:=encode(extensions.digest(p_token,'sha256'),'hex');
  INSERT INTO public.admin_device_bindings(user_id,token_hash)
  VALUES(auth.uid(),v_expected)
  ON CONFLICT(user_id) DO NOTHING;
  SELECT token_hash INTO v_hash
  FROM public.admin_device_bindings
  WHERE user_id=auth.uid()
  FOR UPDATE;
  IF v_hash IS DISTINCT FROM v_expected THEN
    RAISE EXCEPTION 'لوحة الإدارة مرتبطة بجهاز آخر. لا يمكن الدخول من هذا الجهاز.';
  END IF;
  UPDATE public.admin_device_bindings SET last_seen_at=now() WHERE user_id=auth.uid();
END;
$$;

CREATE OR REPLACE FUNCTION public.verify_admin_device(p_token text)
RETURNS void
LANGUAGE sql
SET search_path TO 'pg_catalog','public','private','pg_temp'
AS $$ SELECT private.verify_admin_device(p_token); $$;

REVOKE ALL ON FUNCTION private.verify_admin_device(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.verify_admin_device(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.verify_admin_device(text) TO authenticated;
