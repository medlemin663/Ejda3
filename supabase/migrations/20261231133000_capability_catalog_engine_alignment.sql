-- TIMINIT catalog and engine alignment.
-- Seeds the 28 top-level capability families explicitly listed in timinit3.md.
-- Detailed sub-capabilities and their legal/document requirements are added only
-- from verified source rows; no fees or commission rates are inferred here.

insert into public.capability_taxonomy
  (id, parent_id, level, code, name_ar, country, is_active, sort_order, kyc_level, entity_types, operational_tags)
values
  ('commerce_ecommerce', null, 1, 'commerce_ecommerce', 'التجارة الإلكترونية', 'MR', true, 10, 1, '{}', '{commerce}'),
  ('groceries_food', null, 1, 'groceries_food', 'البقالة والأغذية', 'MR', true, 20, 1, '{}', '{commerce,food}'),
  ('restaurants', null, 1, 'restaurants', 'المطاعم', 'MR', true, 30, 1, '{}', '{food,services}'),
  ('urban_transport', null, 1, 'urban_transport', 'النقل الحضري', 'MR', true, 40, 1, '{}', '{transport,urban}'),
  ('intercity_transport', null, 1, 'intercity_transport', 'النقل بين المدن', 'MR', true, 50, 1, '{}', '{transport,intercity}'),
  ('desert_transport', null, 1, 'desert_transport', 'النقل الصحراوي', 'MR', true, 60, 1, '{}', '{transport,desert}'),
  ('logistics', null, 1, 'logistics', 'اللوجستيك', 'MR', true, 70, 1, '{}', '{logistics,cargo}'),
  ('ports', null, 1, 'ports', 'الموانئ', 'MR', true, 80, 1, '{}', '{logistics,ports}'),
  ('fishing', null, 1, 'fishing', 'الصيد', 'MR', true, 90, 1, '{}', '{fishing,commerce}'),
  ('livestock', null, 1, 'livestock', 'الثروة الحيوانية', 'MR', true, 100, 1, '{}', '{livestock,commerce}'),
  ('agriculture', null, 1, 'agriculture', 'الزراعة', 'MR', true, 110, 1, '{}', '{agriculture,commerce}'),
  ('water_energy', null, 1, 'water_energy', 'المياه والطاقة', 'MR', true, 120, 1, '{}', '{utilities,services}'),
  ('real_estate', null, 1, 'real_estate', 'العقارات', 'MR', true, 130, 1, '{}', '{real_estate,brokerage}'),
  ('automotive', null, 1, 'automotive', 'السيارات', 'MR', true, 140, 1, '{}', '{automotive,commerce}'),
  ('home_services', null, 1, 'home_services', 'الخدمات المنزلية', 'MR', true, 150, 1, '{}', '{services,home}'),
  ('health', null, 1, 'health', 'الصحة', 'MR', true, 160, 1, '{}', '{health,services}'),
  ('education', null, 1, 'education', 'التعليم', 'MR', true, 170, 1, '{}', '{education,services}'),
  ('finance_payments', null, 1, 'finance_payments', 'المال والمدفوعات', 'MR', true, 180, 1, '{}', '{finance,payments}'),
  ('jobs', null, 1, 'jobs', 'الوظائف', 'MR', true, 190, 1, '{}', '{jobs,matching}'),
  ('travel_hajj', null, 1, 'travel_hajj', 'السفر والحج', 'MR', true, 200, 1, '{}', '{travel,booking}'),
  ('events', null, 1, 'events', 'المناسبات', 'MR', true, 210, 1, '{}', '{events,services}'),
  ('telecom', null, 1, 'telecom', 'الاتصالات', 'MR', true, 220, 1, '{}', '{telecom,services}'),
  ('construction', null, 1, 'construction', 'المقاولات', 'MR', true, 230, 1, '{}', '{construction,projects}'),
  ('mining', null, 1, 'mining', 'التعدين', 'MR', true, 240, 1, '{}', '{mining,logistics}'),
  ('administrative_services', null, 1, 'administrative_services', 'الخدمات الإدارية', 'MR', true, 250, 1, '{}', '{administration,services}'),
  ('cross_border_trade', null, 1, 'cross_border_trade', 'التجارة العابرة للحدود', 'MR', true, 260, 1, '{}', '{trade,cross_border}'),
  ('security', null, 1, 'security', 'الأمن', 'MR', true, 270, 1, '{}', '{security,services}'),
  ('entertainment', null, 1, 'entertainment', 'الترفيه', 'MR', true, 280, 1, '{}', '{entertainment,services}')
on conflict (id) do update
set name_ar = excluded.name_ar,
    sort_order = excluded.sort_order,
    operational_tags = excluded.operational_tags,
    updated_at = now();

-- The architecture in section 3 of timinit3.md defines eight distinct core engines.
-- Preserve the earlier keys for migration compatibility, but disable the combined
-- trip_fleet alias and the auxiliary backhaul key; their workflows belong to trips,
-- fleet, opportunities and routing rather than a ninth core engine.
insert into public.engine_definitions(engine_key, name_ar, description, is_enabled)
values
  ('trips','محرك الرحلات','تخطيط الرحلات ومقاطعها ومحطاتها وربط الشحنات بها.',false),
  ('fleet','محرك الأسطول','إدارة أهلية المركبات والسائقين والسعات والتوافر.',false),
  ('tracking','محرك التتبع','تسجيل أحداث العملية ومواقعها وأدلة الاستلام والتسليم.',false)
on conflict (engine_key) do update
set name_ar = excluded.name_ar,
    description = excluded.description,
    is_enabled = false,
    updated_at = now();

update public.engine_definitions
set is_enabled = false, updated_at = now()
where engine_key in ('trip_fleet','backhaul');

-- Applicant submission is allowed only when no required document/fee is outstanding
-- and any explicitly required reason satisfies its configured length bounds.
drop policy if exists "Applicants create own draft capability applications"
  on public.capability_applications;
create policy "Applicants submit eligible capability applications"
  on public.capability_applications for insert to authenticated
  with check (
    applicant_id = (select auth.uid())
    and status = 'submitted'
    and submitted_at is not null
    and (business_id is null or (select public.is_business_owner(business_id)))
    and reviewed_at is null
    and reviewed_by is null
    and activated_at is null
    and not exists (
      select 1
      from public.capability_requirements r
      where r.capability_id = capability_applications.capability_id
        and r.is_required
        and (r.requirement_type = 'fee' or (r.requirement_type = 'document' and r.document_required))
    )
    and not exists (
      select 1
      from public.capability_requirements r
      where r.capability_id = capability_applications.capability_id
        and r.is_required
        and r.requirement_type = 'reason'
        and (
          length(trim(coalesce(capability_applications.reason_text, ''))) < coalesce(r.reason_min_chars, 0)
          or length(trim(coalesce(capability_applications.reason_text, ''))) > coalesce(r.reason_max_chars, 500)
        )
    )
  );

comment on table public.capability_taxonomy is
  'Seeded with the 28 top-level capability families from timinit3.md; sub-capabilities are loaded from verified catalog data.';
