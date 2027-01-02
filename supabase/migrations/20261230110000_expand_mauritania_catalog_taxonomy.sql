-- Expand TIMINIT's Mauritania-first catalogue taxonomy.
-- Additive and repeat-safe: existing category IDs and product links are preserved.
with roots(slug,sector,name_ar,name_fr,name_en,modes,keywords,attrs,sort_order) as (
  values
  ('real-estate','market','العقارات','Immobilier','Real estate',array['sale','rent'],array['عقار','منزل','أرض','محل','شقة','immobilier','house','land'], '{"property_type":{"type":"select","options":["house","apartment","shop","office","land","farm"]},"area_m2":{"type":"number","min":0},"bedrooms":{"type":"number","min":0},"bathrooms":{"type":"number","min":0},"furnished":{"type":"boolean"},"documents":{"type":"text"}}'::jsonb,10),
  ('vehicles','market','المركبات ووسائل النقل','Véhicules','Vehicles',array['sale','rent'],array['سيارة','شاحنة','حافلة','دراجة','مركبة','voiture','truck','vehicle'], '{"make":{"type":"text"},"model":{"type":"text"},"year":{"type":"number","min":1950,"max":2100},"mileage_km":{"type":"number","min":0},"fuel":{"type":"select","options":["diesel","petrol","electric","hybrid"]},"transmission":{"type":"select","options":["manual","automatic"]},"seats":{"type":"number","min":1}}'::jsonb,20),
  ('livestock','market','المواشي والحيوانات','Bétail et animaux','Livestock and animals',array['sale'],array['مواشي','إبل','أغنام','ماعز','بقر','حيوانات','bétail','camel','sheep'], '{"species":{"type":"select","options":["camel","sheep","goat","cattle","horse","poultry","other"]},"sex":{"type":"select","options":["male","female"]},"age":{"type":"text"},"fat_level":{"type":"select","options":["lean","medium","fat"]},"purpose":{"type":"select","options":["meat","milk","breeding","work"]},"vaccination":{"type":"text"}}'::jsonb,30),
  ('agriculture','market','الزراعة والمحاصيل','Agriculture et cultures','Agriculture and crops',array['sale'],array['زراعة','محاصيل','حبوب','خضروات','تمور','agriculture','crops','dates','grains'], '{"crop_type":{"type":"select","options":["dates","rice","wheat","millet","vegetables","fruit","fodder","other"]},"variety":{"type":"text"},"quantity":{"type":"number","min":0},"unit":{"type":"select","options":["kg","ton","bag","crate","piece"]},"harvest_date":{"type":"date"},"origin":{"type":"text"}}'::jsonb,40),
  ('food','market','المواد الغذائية والمشروبات','Alimentation et boissons','Food and beverages',array['sale'],array['غذاء','مواد غذائية','أرز','سكر','زيت','طعام','alimentation','food','rice'], '{"brand":{"type":"text"},"weight_or_volume":{"type":"text"},"expiry_date":{"type":"date"},"origin":{"type":"text"}}'::jsonb,50),
  ('clothing','market','الملابس والأزياء','Vêtements et mode','Clothing and fashion',array['sale','rent'],array['ملابس','ملحفة','دراعة','أحذية','أزياء','vêtements','clothing','fashion'], '{"audience":{"type":"select","options":["women","men","children","unisex"]},"size":{"type":"text"},"color":{"type":"text"},"condition":{"type":"select","options":["new","used"]},"rental_period":{"type":"text"}}'::jsonb,60),
  ('electronics','market','الإلكترونيات والاتصالات','Électronique et télécommunications','Electronics and telecom',array['sale'],array['إلكترونيات','هاتف','حاسوب','شاحن','electronic','phone','computer'], '{"brand":{"type":"text"},"model":{"type":"text"},"storage":{"type":"text"},"warranty":{"type":"text"},"condition":{"type":"select","options":["new","used","refurbished"]}}'::jsonb,70),
  ('home-goods','market','المنزل والأثاث والتجهيزات','Maison et ameublement','Home and furniture',array['sale','rent'],array['منزل','أثاث','أجهزة منزلية','مطبخ','maison','furniture','appliance'], '{"item_type":{"type":"text"},"dimensions":{"type":"text"},"material":{"type":"text"},"condition":{"type":"select","options":["new","used"]}}'::jsonb,80),
  ('wholesale','market','الجملة والتوزيع','Gros et distribution','Wholesale and distribution',array['sale'],array['جملة','توزيع','مورد','سوق الجملة','grossiste','wholesale','supplier'], '{"minimum_order":{"type":"number","min":1},"unit_price":{"type":"number","min":0},"supply_capacity":{"type":"text"},"delivery_terms":{"type":"text"}}'::jsonb,90),
  ('restaurants','market','المطاعم والمأكولات الجاهزة','Restaurants et plats préparés','Restaurants and prepared food',array['sale','service'],array['مطعم','وجبات','طعام','مشروبات','restaurant','meal','food'], '{"cuisine":{"type":"text"},"serving_size":{"type":"text"},"preorder_required":{"type":"boolean"},"pickup_available":{"type":"boolean"},"delivery_available":{"type":"boolean"}}'::jsonb,100),
  ('professional-services','services','الخدمات المهنية','Services professionnels','Professional services',array['service'],array['محاسب','محام','ترجمة','استشارة','خدمات مهنية','conseil','professional service'], '{"specialty":{"type":"text"},"qualification":{"type":"text"},"remote_available":{"type":"boolean"},"service_area":{"type":"text"}}'::jsonb,110),
  ('maintenance-services','services','الصيانة والإصلاح','Maintenance et réparation','Maintenance and repair',array['service'],array['صيانة','إصلاح','كهرباء','سباكة','تكييف','maintenance','repair'], '{"trade":{"type":"select","options":["electricity","plumbing","air_conditioning","automotive","appliances","construction","other"]},"on_site":{"type":"boolean"},"warranty_days":{"type":"number","min":0}}'::jsonb,120),
  ('education-services','services','التعليم والتدريب','Éducation et formation','Education and training',array['service'],array['تعليم','دروس','تدريب','تكوين','education','training','tutoring'], '{"subject":{"type":"text"},"level":{"type":"text"},"delivery_mode":{"type":"select","options":["in_person","online","both"]},"session_minutes":{"type":"number","min":1}}'::jsonb,130),
  ('personal-services','services','الخدمات الشخصية والمناسبات','Services personnels et événements','Personal and event services',array['service'],array['تصوير','حلاقة','تجميل','تنظيف','مناسبات','photography','beauty','events'], '{"service_type":{"type":"text"},"home_visit":{"type":"boolean"},"booking_required":{"type":"boolean"}}'::jsonb,140),
  ('property-rentals','rental','تأجير العقارات والإقامة','Location immobilière et hébergement','Property rental and lodging',array['rent'],array['إيجار','سكن','شقة','منزل','غرفة','خيمة','location','lodging','room'], '{"property_type":{"type":"select","options":["house","apartment","room","camp","tent","office"]},"period":{"type":"select","options":["hour","day","week","month","year"]},"capacity":{"type":"number","min":1},"furnished":{"type":"boolean"}}'::jsonb,150),
  ('equipment-rentals','rental','تأجير المعدات والآلات','Location de matériel et machines','Equipment and machinery rental',array['rent'],array['تأجير معدات','مولد','آلة','معدات بناء','location matériel','equipment rental'], '{"equipment_type":{"type":"text"},"power_or_capacity":{"type":"text"},"period":{"type":"select","options":["hour","day","week","month"]},"operator_included":{"type":"boolean"},"deposit_mru":{"type":"number","min":0}}'::jsonb,160),
  ('transport-passenger','transport','نقل الركاب والرحلات','Transport de voyageurs','Passenger transport',array['service'],array['نقل ركاب','رحلات','حافلة','سيارة أجرة','transport voyageurs','passenger'], '{"origin":{"type":"text"},"destination":{"type":"text"},"departure_schedule":{"type":"text"},"vehicle_type":{"type":"text"},"stops_allowed":{"type":"boolean"}}'::jsonb,170),
  ('transport-cargo','transport','نقل البضائع والشحن','Transport de marchandises','Cargo and freight',array['service'],array['نقل بضائع','شحن','حمولة','توصيل','fret','cargo','freight'], '{"origin":{"type":"text"},"destination":{"type":"text"},"cargo_type":{"type":"text"},"max_weight_kg":{"type":"number","min":0},"vehicle_type":{"type":"text"},"insurance":{"type":"boolean"}}'::jsonb,180),
  ('moving-services','transport','نقل الأثاث والانتقال','Déménagement','Moving and relocation',array['service'],array['نقل أثاث','انتقال','ترحيل','déménagement','moving'], '{"origin_neighborhood":{"type":"text"},"destination_neighborhood":{"type":"text"},"helpers_included":{"type":"boolean"},"packing_available":{"type":"boolean"}}'::jsonb,190)
)
insert into public.categories(slug,sector,name_ar,name_fr,name_en,parent_id,transaction_modes,keywords,attributes_schema,sort_order,is_active)
select r.slug,r.sector,r.name_ar,r.name_fr,r.name_en,null,r.modes,r.keywords,r.attrs,r.sort_order,true
from roots r
on conflict (slug) do update set
  sector=excluded.sector,
  name_ar=excluded.name_ar,
  name_fr=excluded.name_fr,
  name_en=excluded.name_en,
  parent_id=null,
  transaction_modes=excluded.transaction_modes,
  keywords=excluded.keywords,
  attributes_schema=excluded.attributes_schema,
  sort_order=excluded.sort_order,
  is_active=true;

-- Add useful subcategories under the new roots. Each insert is safe to re-run.
with children(parent_slug,slug,sector,name_ar,name_fr,name_en,modes,keywords,attrs,sort_order) as (
  values
  ('real-estate','houses','market','منازل وفلل','Maisons et villas','Houses and villas',array['sale','rent'],array['منزل','فيلا','دار','house','villa'],'{"bedrooms":{"type":"number","min":0},"bathrooms":{"type":"number","min":0},"yard":{"type":"boolean"}}'::jsonb,1),
  ('real-estate','apartments','market','شقق','Appartements','Apartments',array['sale','rent'],array['شقة','appartement','apartment'],'{"floor":{"type":"number"},"bedrooms":{"type":"number","min":0},"furnished":{"type":"boolean"}}'::jsonb,2),
  ('real-estate','commercial-property','market','محلات ومكاتب','Locaux et bureaux','Shops and offices',array['sale','rent'],array['محل','مكتب','boutique','office'],'{"frontage_m":{"type":"number","min":0},"area_m2":{"type":"number","min":0}}'::jsonb,3),
  ('real-estate','land-farms','market','أراضٍ ومزارع','Terrains et fermes','Land and farms',array['sale','rent'],array['أرض','مزرعة','terrain','farm'],'{"area_m2":{"type":"number","min":0},"water_access":{"type":"boolean"},"title_deed":{"type":"boolean"}}'::jsonb,4),
  ('vehicles','cars','market','سيارات','Voitures','Cars',array['sale','rent'],array['سيارة','voiture','car'],'{"make":{"type":"text"},"year":{"type":"number"},"fuel":{"type":"text"},"mileage_km":{"type":"number"}}'::jsonb,1),
  ('vehicles','trucks-buses','market','شاحنات وحافلات','Camions et bus','Trucks and buses',array['sale','rent'],array['شاحنة','حافلة','camion','bus'],'{"capacity_tons":{"type":"number","min":0},"seats":{"type":"number","min":1},"license_class":{"type":"text"}}'::jsonb,2),
  ('vehicles','motorcycles','market','دراجات نارية','Motos','Motorcycles',array['sale','rent'],array['دراجة نارية','moto','motorcycle'],'{"engine_cc":{"type":"number","min":0},"year":{"type":"number"}}'::jsonb,3),
  ('livestock','camels','market','الإبل','Chameaux','Camels',array['sale'],array['إبل','ناقة','جمل','camel'],'{"age":{"type":"text"},"purpose":{"type":"text"},"milk_yield":{"type":"text"},"fat_level":{"type":"text"}}'::jsonb,1),
  ('livestock','sheep-goats','market','الأغنام والماعز','Ovins et caprins','Sheep and goats',array['sale'],array['غنم','ماعز','خروف','sheep','goat'],'{"age":{"type":"text"},"sex":{"type":"text"},"fat_level":{"type":"text"},"purpose":{"type":"text"}}'::jsonb,2),
  ('livestock','cattle','market','الأبقار','Bovins','Cattle',array['sale'],array['بقر','أبقار','vache','cattle'],'{"age":{"type":"text"},"breed":{"type":"text"},"milk_or_meat":{"type":"text"}}'::jsonb,3),
  ('agriculture','dates','market','التمور','Dattes','Dates',array['sale'],array['تمر','تمور','dates'],'{"variety":{"type":"text"},"harvest_year":{"type":"number"},"grade":{"type":"text"},"packaging":{"type":"text"}}'::jsonb,1),
  ('agriculture','grains','market','الحبوب والأعلاف','Céréales et fourrage','Grains and fodder',array['sale'],array['حبوب','أرز','قمح','أعلاف','grains','fodder'],'{"crop":{"type":"text"},"quantity_kg":{"type":"number","min":0},"harvest_year":{"type":"number"}}'::jsonb,2),
  ('agriculture','vegetables-fruit','market','الخضروات والفواكه','Fruits et légumes','Vegetables and fruit',array['sale'],array['خضروات','فواكه','légumes','fruit'],'{"crop":{"type":"text"},"origin":{"type":"text"},"quantity_kg":{"type":"number","min":0}}'::jsonb,3),
  ('clothing','women-clothing','market','ملابس نسائية','Vêtements femme','Women clothing',array['sale','rent'],array['نساء','ملحفة','ثوب','women'],'{"size":{"type":"text"},"fabric":{"type":"text"},"occasion":{"type":"text"}}'::jsonb,1),
  ('clothing','men-clothing','market','ملابس رجالية','Vêtements homme','Men clothing',array['sale','rent'],array['رجال','دراعة','ثوب','men'],'{"size":{"type":"text"},"fabric":{"type":"text"}}'::jsonb,2),
  ('clothing','children-clothing','market','ملابس أطفال','Vêtements enfant','Children clothing',array['sale','rent'],array['أطفال','children'],'{"age_range":{"type":"text"},"size":{"type":"text"}}'::jsonb,3),
  ('clothing','shoes-accessories','market','أحذية وإكسسوارات','Chaussures et accessoires','Shoes and accessories',array['sale'],array['أحذية','حقائب','إكسسوارات','shoes','accessories'],'{"size":{"type":"text"},"material":{"type":"text"}}'::jsonb,4),
  ('restaurants','restaurants-cafes','market','مطاعم ومقاهٍ','Restaurants et cafés','Restaurants and cafes',array['sale','service'],array['مطعم','مقهى','restaurant','cafe'],'{"cuisine":{"type":"text"},"seating_capacity":{"type":"number","min":0},"reservation":{"type":"boolean"}}'::jsonb,1),
  ('restaurants','prepared-meals','market','وجبات وطلبات طعام','Plats préparés','Prepared meals',array['sale'],array['وجبة','طعام','طلب طعام','meal','food order'],'{"meal_type":{"type":"text"},"preorder":{"type":"boolean"},"delivery":{"type":"boolean"}}'::jsonb,2),
  ('equipment-rentals','construction-equipment','rental','معدات البناء','Matériel de construction','Construction equipment',array['rent'],array['معدات بناء','خلاطة','رافعة','construction'],'{"equipment_type":{"type":"text"},"capacity":{"type":"text"},"operator":{"type":"boolean"}}'::jsonb,1),
  ('equipment-rentals','event-equipment','rental','معدات المناسبات والخيام','Matériel événementiel et tentes','Event equipment and tents',array['rent'],array['خيمة','كراسي','معدات مناسبات','tent','event'],'{"guest_capacity":{"type":"number","min":1},"setup_included":{"type":"boolean"}}'::jsonb,2),
  ('equipment-rentals','generators-tools','rental','مولدات وأدوات','Groupes électrogènes et outils','Generators and tools',array['rent'],array['مولد','أدوات','generator','tools'],'{"power_kw":{"type":"number","min":0},"fuel":{"type":"text"}}'::jsonb,3),
  ('property-rentals','rooms-lodging','rental','غرف ونزل','Chambres et auberges','Rooms and lodging',array['rent'],array['غرفة','نزل','فندق','room','lodging'],'{"capacity":{"type":"number","min":1},"private_bathroom":{"type":"boolean"},"air_conditioning":{"type":"boolean"}}'::jsonb,1),
  ('property-rentals','camps-tents','rental','مخيمات وخيام','Campements et tentes','Camps and tents',array['rent'],array['مخيم','خيمة','camp','tent'],'{"capacity":{"type":"number","min":1},"meals_included":{"type":"boolean"},"location_description":{"type":"text"}}'::jsonb,2),
  ('professional-services','accounting-legal','services','محاسبة وخدمات قانونية','Comptabilité et services juridiques','Accounting and legal services',array['service'],array['محاسبة','قانون','محام','accounting','legal'],'{"specialty":{"type":"text"},"license_or_qualification":{"type":"text"}}'::jsonb,1),
  ('professional-services','translation-design','services','ترجمة وتصميم','Traduction et design','Translation and design',array['service'],array['ترجمة','تصميم','translation','design'],'{"languages":{"type":"text"},"portfolio_url":{"type":"text"}}'::jsonb,2),
  ('maintenance-services','automotive-repair','services','صيانة السيارات','Réparation automobile','Automotive repair',array['service'],array['ميكانيكا','سيارات','automotive'],'{"vehicle_type":{"type":"text"},"mobile_service":{"type":"boolean"}}'::jsonb,1),
  ('maintenance-services','home-repair','services','صيانة المنازل','Réparation maison','Home repair',array['service'],array['كهرباء','سباكة','تكييف','home repair'],'{"trade":{"type":"text"},"emergency_service":{"type":"boolean"}}'::jsonb,2),
  ('transport-cargo','parcel-delivery','transport','طرود وتوصيل','Colis et livraison','Parcel delivery',array['service'],array['طرود','توصيل','livraison','parcel'],'{"same_day":{"type":"boolean"},"max_weight_kg":{"type":"number","min":0}}'::jsonb,1),
  ('transport-cargo','freight-heavy','transport','شحن ونقل حمولات','Fret et charges lourdes','Freight and heavy cargo',array['service'],array['شحن','حمولات','fret','heavy cargo'],'{"max_weight_tons":{"type":"number","min":0},"vehicle_type":{"type":"text"}}'::jsonb,2)
)
insert into public.categories(slug,sector,name_ar,name_fr,name_en,parent_id,transaction_modes,keywords,attributes_schema,sort_order,is_active)
select ch.slug,ch.sector,ch.name_ar,ch.name_fr,ch.name_en,parent.id,ch.modes,ch.keywords,ch.attrs,ch.sort_order,true
from children ch
join public.categories parent on parent.slug=ch.parent_slug
on conflict (slug) do update set
  sector=excluded.sector,
  name_ar=excluded.name_ar,
  name_fr=excluded.name_fr,
  name_en=excluded.name_en,
  parent_id=excluded.parent_id,
  transaction_modes=excluded.transaction_modes,
  keywords=excluded.keywords,
  attributes_schema=excluded.attributes_schema,
  sort_order=excluded.sort_order,
  is_active=true;

-- Refresh metadata for categories that may already have existed before this migration.
update public.categories c
set parent_id=p.id
from public.categories p
where c.slug in (
  'houses','apartments','commercial-property','land-farms','cars','trucks-buses','motorcycles',
  'camels','sheep-goats','cattle','dates','grains','vegetables-fruit','women-clothing','men-clothing',
  'children-clothing','shoes-accessories','restaurants-cafes','prepared-meals','construction-equipment',
  'event-equipment','generators-tools','rooms-lodging','camps-tents','accounting-legal',
  'translation-design','automotive-repair','home-repair','parcel-delivery','freight-heavy'
)
and p.slug=case
  when c.slug in ('houses','apartments','commercial-property','land-farms') then 'real-estate'
  when c.slug in ('cars','trucks-buses','motorcycles') then 'vehicles'
  when c.slug in ('camels','sheep-goats','cattle') then 'livestock'
  when c.slug in ('dates','grains','vegetables-fruit') then 'agriculture'
  when c.slug in ('women-clothing','men-clothing','children-clothing','shoes-accessories') then 'clothing'
  when c.slug in ('restaurants-cafes','prepared-meals') then 'restaurants'
  when c.slug in ('construction-equipment','event-equipment','generators-tools') then 'equipment-rentals'
  when c.slug in ('rooms-lodging','camps-tents') then 'property-rentals'
  when c.slug in ('accounting-legal','translation-design') then 'professional-services'
  when c.slug in ('automotive-repair','home-repair') then 'maintenance-services'
  when c.slug in ('parcel-delivery','freight-heavy') then 'transport-cargo'
end;

