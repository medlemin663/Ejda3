-- Enforce balanced double-entry ledger transactions at commit time.
-- Deferred constraint triggers allow a transaction header and its entries to
-- be inserted in one SQL transaction, while rejecting incomplete or unbalanced
-- postings before that transaction can commit.

create or replace function public.assert_ledger_transaction_balanced()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_transaction_ids uuid[];
  v_transaction_id uuid;
  v_entry_count bigint;
  v_debits numeric(14,2);
  v_credits numeric(14,2);
begin
  if tg_table_name = 'ledger_transactions' then
    if tg_op = 'DELETE' then
      v_transaction_ids := array[old.id];
    else
      v_transaction_ids := array[new.id];
    end if;
  elsif tg_op = 'DELETE' then
    v_transaction_ids := array[old.transaction_id];
  elsif tg_op = 'UPDATE' then
    v_transaction_ids := array[new.transaction_id];
    if old.transaction_id is distinct from new.transaction_id then
      v_transaction_ids := array_append(v_transaction_ids, old.transaction_id);
    end if;
  else
    v_transaction_ids := array[new.transaction_id];
  end if;

  foreach v_transaction_id in array v_transaction_ids loop
    -- A deleted transaction has no posting left to validate.
    if not exists (
      select 1 from public.ledger_transactions where id = v_transaction_id
    ) then
      continue;
    end if;

    select
      count(*),
      coalesce(sum(debit_mru), 0),
      coalesce(sum(credit_mru), 0)
    into v_entry_count, v_debits, v_credits
    from public.ledger_entries
    where transaction_id = v_transaction_id;

    if v_entry_count < 2 or v_debits <= 0 or v_credits <= 0
       or v_debits <> v_credits then
      raise exception
        'Ledger transaction % is not balanced (entries %, debits %, credits %)',
        v_transaction_id, v_entry_count, v_debits, v_credits;
    end if;
  end loop;

  return null;
end;
$$;

drop trigger if exists ledger_transaction_balance_check
  on public.ledger_transactions;
create constraint trigger ledger_transaction_balance_check
after insert or update or delete on public.ledger_transactions
deferrable initially deferred
for each row
execute function public.assert_ledger_transaction_balanced();

drop trigger if exists ledger_entry_balance_check
  on public.ledger_entries;
create constraint trigger ledger_entry_balance_check
after insert or update or delete on public.ledger_entries
deferrable initially deferred
for each row
execute function public.assert_ledger_transaction_balanced();
