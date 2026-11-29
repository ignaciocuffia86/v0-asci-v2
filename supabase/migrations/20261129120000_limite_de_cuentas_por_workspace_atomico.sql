-- LIMITE DE 100 CUENTAS POR WORKSPACE, ATOMICO
-- ===================================================================
-- addAccountToCampaign (app/actions/v3/campaigns.ts) cuenta las cuentas del
-- workspace y despues inserta, en dos pedidos separados. Si llegan dos altas al
-- mismo tiempo con 99 cuentas, las dos leen 99, las dos pasan el chequeo y el
-- workspace queda con 101.
--
-- Este trigger repite el chequeo dentro de la transaccion del INSERT, detras de
-- un advisory lock por workspace: la segunda alta espera a que la primera haga
-- commit, cuenta de nuevo, ve 100 y falla con el mismo mensaje que ya devuelve
-- la server action. El chequeo de la server action queda igual: sigue dando la
-- respuesta rapida en el caso normal.
--
-- SECURITY INVOKER a proposito: la policy de v3.campaign_accounts ya deja ver
-- todas las cuentas del workspace del usuario, que es lo que hay que contar.

CREATE OR REPLACE FUNCTION v3.enforce_workspace_account_limit()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_workspace_id uuid;
  v_total integer;
BEGIN
  SELECT c.workspace_id INTO v_workspace_id
  FROM v3.campaigns c
  WHERE c.id = NEW.campaign_id;

  IF v_workspace_id IS NULL THEN
    RETURN NEW;
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended('v3.campaign_accounts:' || v_workspace_id::text, 0));

  SELECT count(*) INTO v_total
  FROM v3.campaign_accounts ca
  JOIN v3.campaigns c ON c.id = ca.campaign_id
  WHERE c.workspace_id = v_workspace_id;

  IF v_total >= 100 THEN
    RAISE EXCEPTION 'Account limit reached (100 per workspace). Upgrade to add more.'
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_workspace_account_limit ON v3.campaign_accounts;
CREATE TRIGGER trg_enforce_workspace_account_limit
  BEFORE INSERT ON v3.campaign_accounts
  FOR EACH ROW EXECUTE FUNCTION v3.enforce_workspace_account_limit();
