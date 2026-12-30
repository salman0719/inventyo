-- Demo accounts: set auth.users.created_at when the demo account is created.
--
-- create_demo_account (0045, kept by 0048) inserted into auth.users without
-- created_at. GoTrue sets that column itself for real sign-ups, but the demo
-- insert left it null on Supabase. The admin Accounts screen sorts by created_at
-- and prints it as "joined <date>", so a null crashed the page.
--
-- 1. Backfill existing demo users from the demo_accounts row, which has the
--    actual creation time.
UPDATE auth.users u
   SET created_at = d.created_at
  FROM demo_accounts d
 WHERE d.user_id = u.id
   AND u.created_at IS NULL;--> statement-breakpoint

-- 2. Re-create create_demo_account exactly as 0048, plus created_at = now()
--    on the demo auth user. The signature, guards and rules do not change.
CREATE OR REPLACE FUNCTION "private"."create_demo_account"(
  p_name text,
  p_dataset text,
  p_payload jsonb,
  p_token_hash text,
  p_token_expires_at timestamp with time zone
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_name text := regexp_replace(btrim(coalesce(p_name, '')), '\s+', ' ', 'g');
  v_user_id uuid := gen_random_uuid();
  v_business_id uuid;
  v_email text;
BEGIN
  IF coalesce(current_setting('role', true), 'none') = 'authenticated'
     AND NOT private.is_platform_admin() THEN
    RAISE EXCEPTION 'Only a platform admin can create a demo account.'
      USING ERRCODE = '42501';
  END IF;

  IF char_length(v_name) < 2 OR char_length(v_name) > 80 THEN
    RAISE EXCEPTION 'Enter a business name of 2 to 80 characters.'
      USING ERRCODE = '22023';
  END IF;

  IF p_dataset IS NULL OR p_dataset NOT IN ('cafe', 'retail') THEN
    RAISE EXCEPTION 'Choose the cafe or retail demo data.'
      USING ERRCODE = '22023';
  END IF;

  IF p_token_hash IS NULL OR p_token_hash !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'That demo link is not valid.' USING ERRCODE = '22023';
  END IF;

  IF p_token_expires_at IS NOT NULL
     AND (p_token_expires_at <= now()
          OR p_token_expires_at > now() + interval '30 days') THEN
    RAISE EXCEPTION 'A demo link must expire within 30 days.'
      USING ERRCODE = '22023';
  END IF;

  v_email := 'demo-' || substr(replace(v_user_id::text, '-', ''), 1, 12)
             || '@demo.inventyo.invalid';

  -- No password, no identity: Supabase Auth cannot sign this account in. Token
  -- links are the only way in, and deleting it leaves no way back by email.
  INSERT INTO auth.users
    (id, aud, role, email, email_confirmed_at, created_at,
     raw_app_meta_data, raw_user_meta_data)
  VALUES (
    v_user_id,
    'authenticated',
    'authenticated',
    v_email,
    now(),
    now(),
    jsonb_build_object('provider', 'demo', 'providers', jsonb_build_array('demo')),
    jsonb_build_object('full_name', 'Demo guest')
  );

  INSERT INTO businesses (name, business_type)
  VALUES (v_name, p_dataset)
  RETURNING id INTO v_business_id;

  INSERT INTO business_members (business_id, user_id, role)
  VALUES (v_business_id, v_user_id, 'owner');

  INSERT INTO demo_accounts
    (user_id, business_id, dataset, created_by, token_hash,
     token_created_at, token_expires_at, token_created_by)
  VALUES
    (v_user_id, v_business_id, p_dataset, v_actor, p_token_hash,
     now(), p_token_expires_at, v_actor);

  PERFORM private.seed_demo_payload(v_business_id, p_payload, v_user_id);

  RETURN jsonb_build_object(
    'userId', v_user_id,
    'businessId', v_business_id,
    'businessName', v_name,
    'email', v_email,
    'dataset', p_dataset,
    'expiresAt', p_token_expires_at
  );
END;
$$;
COMMENT ON FUNCTION "private"."create_demo_account"(text, text, jsonb, text, timestamp with time zone)
  IS 'Admin-only: creates an inert demo auth user, its business, the owner membership, a link hash with a chosen expiry (at most 30 days) or no expiry, and the seeded baseline.';--> statement-breakpoint
REVOKE ALL ON FUNCTION "private"."create_demo_account"(text, text, jsonb, text, timestamp with time zone) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION "private"."create_demo_account"(text, text, jsonb, text, timestamp with time zone) TO "authenticated";
