-- Enforce MFA at the database boundary for point-redemption reviews.
-- The server action already checks aal2, but authenticated users can call
-- the SECURITY DEFINER RPC directly; the database must enforce the same rule.

CREATE OR REPLACE FUNCTION public.review_point_redemption(
  p_redemption_id uuid,
  p_status text,
  p_reference text,
  p_reason text DEFAULT ''
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_redemption record;
  v_operation_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF COALESCE(auth.jwt() ->> 'aal', 'aal1') <> 'aal2' THEN
    RAISE EXCEPTION 'Multi-factor authentication required';
  END IF;

  IF NOT public.has_role(auth.uid(), 'super_admin') THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;

  IF p_status NOT IN ('processing', 'completed', 'rejected', 'failed') THEN
    RAISE EXCEPTION 'Invalid status';
  END IF;

  SELECT *
    INTO v_redemption
    FROM public.point_redemptions
   WHERE id = p_redemption_id
   FOR UPDATE;

  IF NOT FOUND OR v_redemption.status IN ('completed', 'rejected', 'failed') THEN
    RAISE EXCEPTION 'Redemption already closed';
  END IF;

  IF p_status = 'completed' AND char_length(trim(p_reference)) < 3 THEN
    RAISE EXCEPTION 'Manual settlement reference required';
  END IF;

  UPDATE public.point_redemptions
     SET status = p_status,
         provider_reference = nullif(trim(p_reference), ''),
         failure_reason = nullif(trim(p_reason), ''),
         reviewed_by = auth.uid(),
         reviewed_at = now()
   WHERE id = p_redemption_id;

  IF p_status = 'completed' THEN
    UPDATE public.loyalty_accounts
       SET pending_points = pending_points - v_redemption.points,
           redeemed_points = redeemed_points + v_redemption.points,
           updated_at = now()
     WHERE user_id = v_redemption.user_id;

    INSERT INTO public.loyalty_transactions(user_id, operation_id, points, kind, description)
    VALUES (v_redemption.user_id, v_redemption.operation_id, 0, 'redemption_completed', 'اكتملت التسوية اليدوية للاستبدال');

    UPDATE public.operations
       SET status = 'completed',
           financial_status = 'closed',
           updated_at = now()
     WHERE id = v_redemption.operation_id;

    INSERT INTO public.ledger_accounts(code, name, account_type)
    VALUES
      ('POINT_REDEMPTION_EXPENSE', 'تكلفة استبدال النقاط', 'expense'),
      ('MANUAL_PAYOUT_CLEARING', 'مقاصة الصرف اليدوي', 'asset')
    ON CONFLICT (code) DO NOTHING;

  ELSIF p_status IN ('rejected', 'failed') THEN
    UPDATE public.loyalty_accounts
       SET pending_points = pending_points - v_redemption.points,
           available_points = available_points + v_redemption.points,
           updated_at = now()
     WHERE user_id = v_redemption.user_id;

    INSERT INTO public.loyalty_transactions(user_id, operation_id, points, kind, description)
    VALUES (v_redemption.user_id, v_redemption.operation_id, v_redemption.points, 'redemption_release', 'استعادة نقاط طلب استبدال لم يكتمل');

    UPDATE public.operations
       SET status = 'cancelled',
           updated_at = now()
     WHERE id = v_redemption.operation_id;
  END IF;

  INSERT INTO public.notifications(user_id, operation_id, title, body, kind)
  VALUES (v_redemption.user_id, v_redemption.operation_id, 'تحديث استبدال النقاط', 'حالة الطلب: ' || p_status, 'loyalty');

  INSERT INTO public.admin_audit_logs(actor_id, target_id, action, details)
  VALUES (
    auth.uid(),
    v_redemption.user_id,
    'review_point_redemption',
    jsonb_build_object('redemption', p_redemption_id, 'status', p_status, 'reference', p_reference)
  );

  RETURN p_redemption_id;
END;
$function$;
