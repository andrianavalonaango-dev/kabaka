-- Convertit les anciens plans hebdomadaires en dates ponctuelles.
-- Chaque ancien créneau est placé sur la prochaine occurrence de son jour de semaine.
alter table public.meal_plans add column if not exists meal_date date;

update public.meal_plans
set meal_date = current_date + (
  (
    case day_key
      when 'lun' then 1
      when 'mar' then 2
      when 'mer' then 3
      when 'jeu' then 4
      when 'ven' then 5
      when 'sam' then 6
      when 'dim' then 7
    end - extract(isodow from current_date)::integer + 7
  ) % 7
)
where meal_date is null;

alter table public.meal_plans alter column meal_date set not null;
alter table public.meal_plans drop constraint if exists meal_plans_circle_id_day_key_slot_key;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'meal_plans_circle_date_slot_unique'
      and conrelid = 'public.meal_plans'::regclass
  ) then
    alter table public.meal_plans
      add constraint meal_plans_circle_date_slot_unique
      unique (circle_id, meal_date, slot);
  end if;
end;
$$;