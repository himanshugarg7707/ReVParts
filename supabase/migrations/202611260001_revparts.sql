-- ReVParts workspace. Apply with the Supabase CLI or SQL Editor.
create type public.revparts_staff_role as enum ('Super Admin','Inventory Manager','Inspector','Processing Staff','Sales Manager');
create type public.revparts_part_status as enum ('Extracted','Awaiting inspection','Under testing','Awaiting recovery decision','Processing','Pending approval','Listed','Reserved','Sold','Rejected','Recycled','Disposed');
create type public.revparts_order_status as enum ('Placed','Confirmed','Processing','Packed','Shipped','Delivered','Cancelled','Return requested');

create table public.revparts_staff (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 120),
  email text not null unique,
  role public.revparts_staff_role not null,
  updated_at timestamptz not null default now()
);
create table public.revparts_vehicles (
  id text primary key,
  record jsonb not null check (jsonb_typeof(record)='object' and record->>'id'=id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index revparts_vehicle_registration on public.revparts_vehicles (lower(record->>'registration'));
create unique index revparts_vehicle_vin on public.revparts_vehicles (lower(record->>'vin'));
create table public.revparts_categories (name text primary key);
insert into public.revparts_categories values
  ('Engines & engine components'),('Transmission & drivetrain'),('Electrical & electronics'),('Body & exterior'),
  ('Interior'),('Suspension & steering'),('Brakes'),('Wheels & tyres'),('Cooling'),('Accessories');
create table public.revparts_parts (
  id text primary key,
  vehicle_id text not null references public.revparts_vehicles(id),
  category text not null references public.revparts_categories(name),
  status public.revparts_part_status not null default 'Extracted',
  approved boolean not null default false,
  stock integer not null check (stock>=0),
  price numeric(14,2) not null check (price>=0),
  record jsonb not null check (jsonb_typeof(record)='object' and record->>'id'=id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  check (approved=(status in ('Listed','Reserved','Sold'))),
  check (status<>'Listed' or (stock>0 and price>0))
);
create index revparts_part_vehicle on public.revparts_parts(vehicle_id);
create index revparts_part_catalog on public.revparts_parts(category,status) where deleted_at is null;
create table public.revparts_part_images (
  part_id text references public.revparts_parts(id),
  position smallint check (position between 1 and 8),
  source text not null,
  primary key (part_id,position)
);
create index revparts_part_image_source on public.revparts_part_images(source);
create table public.revparts_part_compatibility (
  part_id text primary key references public.revparts_parts(id),
  makes text not null,
  models text not null,
  variants text not null,
  years text not null
);
create table public.revparts_inspections (
  part_id text primary key references public.revparts_parts(id),
  details jsonb not null check (jsonb_typeof(details)='object'),
  updated_at timestamptz not null default now()
);
create table public.revparts_recovery_assessments (
  part_id text primary key references public.revparts_parts(id),
  pathway text not null check (pathway in ('Direct reuse','Material recovery','Refurbishment / remanufacturing','Transformation','Specialized recycling','Authorized disposal')),
  comparison jsonb not null check (jsonb_typeof(comparison)='object'),
  updated_at timestamptz not null default now()
);
create table public.revparts_processing_jobs (
  part_id text primary key references public.revparts_parts(id),
  assigned_to uuid references auth.users(id) on delete set null,
  notes text not null,
  outcome text not null,
  updated_at timestamptz not null default now()
);
create table public.revparts_pricing (
  part_id text primary key references public.revparts_parts(id),
  costs jsonb not null check (jsonb_typeof(costs)='array' and jsonb_array_length(costs)=9),
  updated_at timestamptz not null default now()
);
create table public.revparts_qr_tokens (
  token text primary key check (token ~ '^RP-[A-F0-9]{32}$'),
  part_id text not null references public.revparts_parts(id),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  revoked_at timestamptz,
  check (active=(revoked_at is null))
);
create unique index revparts_one_live_token on public.revparts_qr_tokens(part_id) where active;
create table public.revparts_customers (
  id uuid primary key references auth.users(id) on delete cascade,
  profile jsonb not null default '{}' check (jsonb_typeof(profile)='object'),
  wishlist jsonb not null default '[]' check (jsonb_typeof(wishlist)='array'),
  updated_at timestamptz not null default now()
);
create table public.revparts_cart_items (
  owner uuid references auth.users(id) on delete cascade,
  part_id text references public.revparts_parts(id),
  quantity integer not null check (quantity between 1 and 1000),
  primary key (owner,part_id)
);
create table public.revparts_orders (
  id text primary key,
  owner uuid not null references auth.users(id),
  status public.revparts_order_status not null,
  placed_at timestamptz not null default now(),
  record jsonb not null check (jsonb_typeof(record)='object' and record->>'id'=id)
);
create index revparts_customer_orders on public.revparts_orders(owner,placed_at desc);
create table public.revparts_order_items (
  order_id text references public.revparts_orders(id) on delete restrict,
  part_id text references public.revparts_parts(id) on delete restrict,
  name text not null,
  unit_price numeric(14,2) not null check (unit_price>0),
  quantity integer not null check (quantity>0),
  primary key(order_id,part_id)
);
create index revparts_order_item_part on public.revparts_order_items(part_id);
create table public.revparts_settings (
  singleton boolean primary key default true check (singleton),
  currency text not null check (currency in ('INR','USD','EUR','GBP'))
);
insert into public.revparts_settings(currency) values ('INR');
create table public.revparts_audit (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor uuid,
  action text not null,
  entity text not null,
  entity_id text not null
);
create index revparts_audit_entity on public.revparts_audit(entity,entity_id,at desc);

alter table public.revparts_staff enable row level security;
alter table public.revparts_vehicles enable row level security;
alter table public.revparts_categories enable row level security;
alter table public.revparts_parts enable row level security;
alter table public.revparts_part_images enable row level security;
alter table public.revparts_part_compatibility enable row level security;
alter table public.revparts_inspections enable row level security;
alter table public.revparts_recovery_assessments enable row level security;
alter table public.revparts_processing_jobs enable row level security;
alter table public.revparts_pricing enable row level security;
alter table public.revparts_qr_tokens enable row level security;
alter table public.revparts_customers enable row level security;
alter table public.revparts_cart_items enable row level security;
alter table public.revparts_orders enable row level security;
alter table public.revparts_order_items enable row level security;
alter table public.revparts_settings enable row level security;
alter table public.revparts_audit enable row level security;
-- The private tables are reached only through role-checking functions.
revoke all on public.revparts_staff,public.revparts_vehicles,public.revparts_categories,public.revparts_parts,
  public.revparts_part_images,public.revparts_part_compatibility,public.revparts_inspections,public.revparts_recovery_assessments,public.revparts_processing_jobs,public.revparts_pricing,
  public.revparts_qr_tokens,public.revparts_customers,public.revparts_cart_items,public.revparts_orders,
  public.revparts_order_items,public.revparts_settings,public.revparts_audit from public,anon,authenticated;

create function public.revparts_role() returns text
language sql stable security definer set search_path = '' as $$
  select coalesce((select role::text from public.revparts_staff where id=auth.uid()),'Customer');
$$;
create function public.revparts_event(label text) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('date',now(),'label',label)
$$;
create function public.revparts_append(record jsonb,label text) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_set(record,'{history}',coalesce(record->'history','[]'::jsonb)||jsonb_build_array(public.revparts_event(label)),true)
$$;
create function public.revparts_part_record(p public.revparts_parts) returns jsonb
language sql stable set search_path = '' as $$
  select p.record || jsonb_build_object(
    'vehicleId',p.vehicle_id,'category',p.category,'status',p.status,'approved',p.approved,'stock',p.stock,'price',p.price,
    'images',coalesce((select jsonb_agg(i.source order by position) from public.revparts_part_images i where i.part_id=p.id),'[]'),
    'costs',(select c.costs from public.revparts_pricing c where c.part_id=p.id))
    || coalesce((select jsonb_build_object('makes',c.makes,'models',c.models,'variants',c.variants,'years',c.years)
      from public.revparts_part_compatibility c where c.part_id=p.id),'{}')
    || coalesce((select jsonb_build_object('inspection',i.details) from public.revparts_inspections i where i.part_id=p.id),'{}')
    || coalesce((select jsonb_build_object('assessment',a.comparison||jsonb_build_object('chosen',a.pathway))
      from public.revparts_recovery_assessments a where a.part_id=p.id),'{}')
    || coalesce((select jsonb_build_object('job',jsonb_build_object(
      'assignedTo',coalesce(j.assigned_to::text,''),'notes',j.notes,'outcome',j.outcome,
      'updatedAt',to_char(j.updated_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')))
      from public.revparts_processing_jobs j where j.part_id=p.id),'{}')
$$;
create function public.revparts_project_part(r jsonb) returns jsonb
language sql immutable set search_path = '' as $$
  select (select coalesce(jsonb_object_agg(key,value),'{}'::jsonb) from jsonb_each(r)
    where key=any(array['id','name','category','oem','brand','makes','models','variants','years','manufacture',
      'extraction','grade','damage','images','stock','price','original','status','warranty','returns',
      'description','approved','listingDate','active']))
    || jsonb_build_object('inspection',jsonb_build_object('performed',r#>'{inspection,performed}','result',r#>'{inspection,result}','wear',r#>'{inspection,wear}'),
                          'assessment',jsonb_build_object('chosen',r#>'{assessment,chosen}'))
$$;
create function public.revparts_order_record(o public.revparts_orders) returns jsonb
language sql stable set search_path = '' as $$
  select o.record||jsonb_build_object('items',coalesce((
    select jsonb_agg(jsonb_build_object('id',i.part_id,'name',i.name,'price',i.unit_price,'qty',i.quantity) order by i.part_id)
    from public.revparts_order_items i where i.order_id=o.id),'[]'::jsonb))
$$;
create function public.revparts_workspace() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  actor uuid:=auth.uid();
  staff_role text:=public.revparts_role();
  customer public.revparts_customers;
  cart jsonb;
begin
  select * into customer from public.revparts_customers where id=actor;
  select coalesce(jsonb_object_agg(part_id,quantity),'{}') into cart from public.revparts_cart_items where owner=actor;
  return jsonb_build_object('role',staff_role,'data',jsonb_build_object(
    'vehicles',(select coalesce(jsonb_agg(case when staff_role in ('Super Admin','Inventory Manager') then v.record else
      jsonb_build_object('id',v.id,'make',v.record->'make','model',v.record->'model','date',v.record->'date','status',v.record->'status') end order by v.record->>'date' desc),'[]') from public.revparts_vehicles v where staff_role<>'Customer'),
    'parts',(select coalesce(jsonb_agg(case when staff_role='Customer' then public.revparts_project_part(public.revparts_part_record(p)) else public.revparts_part_record(p) end order by p.record->>'extraction' desc),'[]')
      from public.revparts_parts p where p.deleted_at is null and (staff_role<>'Customer' or p.approved)),
    'orders',(select coalesce(jsonb_agg(
      case when staff_role not in ('Customer','Super Admin','Sales Manager') then
        jsonb_build_object('id',o.id,'date',o.record->'date','status',o.status,'items',(public.revparts_order_record(o)->'items'))
      else public.revparts_order_record(o) end order by o.placed_at desc),'[]')
      from public.revparts_orders o where o.owner=actor or staff_role<>'Customer'),
    'staff',(select coalesce(jsonb_agg(jsonb_build_object('id',s.id,'name',s.name,'email',
      case when staff_role='Super Admin' or s.id=actor then s.email else '' end,'role',s.role) order by s.name),'[]')
      from public.revparts_staff s where staff_role='Super Admin' or s.id=actor or (staff_role='Inventory Manager' and s.role='Processing Staff')),
    'currency',(select currency from public.revparts_settings),
    'carts',case when actor is null then '{}'::jsonb else jsonb_build_object(actor::text,cart) end,
    'wishlist',case when actor is null then '{}'::jsonb else jsonb_build_object(actor::text,coalesce(customer.wishlist,'[]')) end,
    'profiles',case when actor is null then '{}'::jsonb else jsonb_build_object(actor::text,coalesce(customer.profile,
      jsonb_build_object('name',coalesce(auth.jwt()->'user_metadata'->>'name',''),'email',coalesce(auth.jwt()->>'email',''),'address',''))) end
  ));
end
$$;
create function public.revparts_scan(scan_token text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select public.revparts_project_part(public.revparts_part_record(p))
  from public.revparts_qr_tokens q join public.revparts_parts p on p.id=q.part_id
  where q.token=scan_token and q.active and p.approved and p.deleted_at is null
$$;
create function public.revparts_audit_recent() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if public.revparts_role()<>'Super Admin' then raise exception 'Access restricted'; end if;
  return (select coalesce(jsonb_agg(to_jsonb(a)),'[]') from
    (select * from public.revparts_audit order by id desc limit 50) a);
end
$$;

create function public.revparts_listable(r jsonb) returns boolean language sql immutable set search_path = '' as $$
  select coalesce(r#>>'{inspection,performed}'='true'
    and r#>>'{inspection,result}'='Pass' and r#>>'{inspection,safety}'='true'
    and r#>>'{inspection,legal}'='true' and r#>>'{inspection,hazardous}'='false'
    and r#>>'{assessment,chosen}' in ('Direct reuse','Refurbishment / remanufacturing','Transformation')
    and (r#>>'{assessment,chosen}'='Direct reuse' or r#>>'{inspection,retest}'='true')
    and (r->>'price')::numeric>0 and (r->>'stock')::int>0,false)
$$;

create function public.revparts_recovery_valid(r jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
declare
  i jsonb:=r->'inspection';
  a jsonb:=r->'assessment';
  m jsonb:=a->'material';
  p jsonb:=a->'process';
  chosen text:=a->>'chosen';
  direct_gate boolean;
  material_gate boolean;
  advanced_gate boolean;
  has_clearance boolean:=coalesce((i->>'legal')::boolean,false);
  safe boolean:=coalesce((i->>'safety')::boolean,false);
  hazardous boolean:=coalesce((i->>'hazardous')::boolean,false);
  specialist boolean:=coalesce((p->>'specialist')::boolean,false);
  direct_value numeric:=coalesce((a->>'directEstimate')::numeric,(r->>'price')::numeric,0);
  material_value numeric;
  advanced_value numeric:=coalesce((p->>'value')::numeric,0);
  advanced_cost numeric;
  base_cost numeric;
  total_cost numeric;
  recommendation text;
begin
  if direct_value<0 or not coalesce(i->>'performed'='true' and i->>'result' in ('Pass','Fail'),false) then return false; end if;
  select coalesce(sum(value::numeric) filter(where ord<=3),0), coalesce(sum(value::numeric),0) into base_cost,total_cost
    from jsonb_array_elements(r->'costs') with ordinality as item(value,ord);
  if m is not null and (
    coalesce((m->>'weight')::numeric,-1) not between 0 and (r->>'weight')::numeric or
    coalesce((m->>'percent')::numeric,-1) not between 0 and 100 or
    least((m->>'unitPrice')::numeric,(m->>'processing')::numeric,(m->>'transport')::numeric)<0) then return false; end if;
  if p is not null and (
    p->>'path' not in ('Refurbishment / remanufacturing','Transformation','Specialized recycling') or
    coalesce((p->>'weight')::numeric,-1) not between 0 and (r->>'weight')::numeric or
    least((p->>'labour')::numeric,(p->>'materials')::numeric,(p->>'energy')::numeric,(p->>'transport')::numeric,
      (p->>'testing')::numeric,advanced_value,(p->>'hours')::numeric)<0) then return false; end if;
  direct_gate:=has_clearance and safe and not hazardous and i->>'result'='Pass';
  material_gate:=has_clearance and safe and not hazardous and coalesce(m->>'feasible'='true',false)
    and coalesce(trim(m->>'type'),'')<>'' and coalesce(trim(m->>'process'),'')<>''
    and coalesce((m->>'weight')::numeric,0)*coalesce((m->>'percent')::numeric,0)>0;
  advanced_gate:=has_clearance and coalesce(p->>'feasible'='true',false) and coalesce(trim(p->>'process'),'')<>''
    and coalesce(trim(p->>'safety'),'')<>'' and (case when hazardous then p->>'path'='Specialized recycling' and specialist else safe or specialist end);
  material_value:=coalesce((m->>'weight')::numeric*(m->>'percent')::numeric*(m->>'unitPrice')::numeric/100,0);
  advanced_cost:=base_cost+coalesce((p->>'labour')::numeric+(p->>'materials')::numeric+(p->>'energy')::numeric+
    (p->>'transport')::numeric+(p->>'testing')::numeric,0);
  recommendation:=case when direct_gate and direct_value>0 and direct_value>=total_cost then 'Direct reuse'
    when material_gate and material_value>0 and material_value>=base_cost+(m->>'processing')::numeric+(m->>'transport')::numeric then 'Material recovery'
    when advanced_gate and advanced_value>0 and advanced_value>=advanced_cost then p->>'path'
    else 'Authorized disposal' end;
  return coalesce(case chosen when 'Direct reuse' then direct_gate when 'Material recovery' then material_gate
    when 'Authorized disposal' then true else chosen=p->>'path' and advanced_gate end
    and (chosen=recommendation or coalesce(length(trim(a->>'override')),0)>0),false);
end
$$;

create function public.revparts_change(changes jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid:=auth.uid();
  staff_role text:=public.revparts_role();
  c jsonb;
  v jsonb;
  prior jsonb;
  entity text;
  eid text;
  state text;
  next_status public.revparts_part_status;
  next_order public.revparts_order_status;
  ap boolean;
  qr text;
  enabled boolean;
  allowable text[];
  target_user uuid;
  line record;
  updated_stock integer;
  is_edit boolean;
  is_inspect boolean;
  is_process boolean;
  is_sell boolean;
begin
  if actor is null then raise exception 'Authentication required'; end if;
  if jsonb_typeof(changes)<>'array' or jsonb_array_length(changes)>200 then raise exception 'Invalid update batch'; end if;
  is_edit:=staff_role in ('Super Admin','Inventory Manager');
  is_inspect:=staff_role in ('Super Admin','Inspector');
  is_process:=staff_role in ('Super Admin','Processing Staff');
  is_sell:=staff_role in ('Super Admin','Sales Manager');
  -- The cart and checkout share an owner lock. Part batches use a consistent lock order.
  perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
  for c in select value from jsonb_array_elements(changes) order by value->>'type',value->>'id' loop
    entity:=c->>'type'; eid:=c->>'id'; v:=nullif(c->'value','null'::jsonb); prior:=null;
    if eid is null or length(eid)>64 then raise exception 'Invalid entity identifier'; end if;
    if entity='vehicles' then
      if not is_edit then raise exception 'Vehicle access restricted'; end if;
      select record into prior from public.revparts_vehicles where id=eid for update;
      if prior is distinct from nullif(c->'previous','null') then raise exception 'Vehicle changed. Refresh and try again.'; end if;
      if v is null or v->>'id' is distinct from eid or coalesce(trim(v->>'vin'),'')='' or coalesce(trim(v->>'registration'),'')=''
        or coalesce(trim(v->>'make'),'')='' or coalesce(trim(v->>'model'),'')='' then raise exception 'Invalid vehicle'; end if;
      insert into public.revparts_vehicles(id,record) values (eid,v)
      on conflict(id) do update set record=excluded.record,updated_at=now();
    elsif entity='parts' then
      if staff_role='Customer' then raise exception 'Component access restricted'; end if;
      select public.revparts_part_record(p) into prior from public.revparts_parts p where id=eid and deleted_at is null for update;
      if prior is distinct from nullif(c->'previous','null') then raise exception 'Component changed. Refresh and try again.'; end if;
      if v is null then
        if not is_edit or prior is null then raise exception 'Component deletion restricted'; end if;
        if exists(select 1 from public.revparts_order_items where part_id=eid) then raise exception 'Component has order history'; end if;
        update public.revparts_qr_tokens set active=false,revoked_at=now() where part_id=eid and active;
        update public.revparts_parts set deleted_at=now(),updated_at=now() where id=eid;
      else
        next_status:=(v->>'status')::public.revparts_part_status;
        ap:=(v->>'approved')::boolean;
        qr:=coalesce(v->>'qr','');
        enabled:=coalesce((v->>'active')::boolean,false);
        state:=prior->>'status';
        if v->>'id' is distinct from eid or coalesce(trim(v->>'name'),'')='' or (v->>'weight')::numeric<=0
          or v->>'grade' not in ('A','B','C','D') or jsonb_typeof(v->'images')<>'array' or jsonb_array_length(v->'images')>8
          or (v->>'manufacture'<>'' and (v->>'manufacture')::date>(v->>'extraction')::date)
          or jsonb_typeof(v->'costs')<>'array' or jsonb_array_length(v->'costs')<>9
          or exists(select 1 from jsonb_array_elements(v->'costs') cost where jsonb_typeof(cost)<>'number' or cost::numeric<0)
          then raise exception 'Invalid part data'; end if;
        if prior is null then
          if not is_edit or ap is distinct from false or next_status is distinct from 'Extracted' or qr<>'' or enabled
             or v ? 'inspection' or v ? 'assessment' or (v->>'price')::numeric<>0 then raise exception 'New parts must start as extracted'; end if;
        else
          allowable:=array['history'];
          if staff_role='Processing Staff' and coalesce(prior#>>'{job,assignedTo}','') not in ('',actor::text)
            then raise exception 'This job is assigned to another staff member'; end if;
          if is_edit or is_process then allowable:=allowable||array['job']; end if;
          if (v->'job') is distinct from (prior->'job') and v ? 'job' then
            if not (v ? 'assessment') or state in ('Listed','Reserved','Sold','Recycled','Disposed')
              then raise exception 'Invalid processing job'; end if;
            if coalesce(v#>>'{job,assignedTo}','')<>'' and not exists(
              select 1 from public.revparts_staff where id::text=v#>>'{job,assignedTo}' and role='Processing Staff')
              then
                if not (staff_role='Super Admin' and actor::text=v#>>'{job,assignedTo}') then raise exception 'Select a processing staff member'; end if;
            end if;
            if staff_role='Processing Staff' and v#>>'{job,assignedTo}' is distinct from actor::text then raise exception 'Invalid job assignment'; end if;
          end if;
          if (v->'assessment') is distinct from (prior->'assessment') and v ? 'assessment' and not public.revparts_recovery_valid(v)
            then raise exception 'The recovery assessment does not pass its technical gates or needs an override explanation'; end if;
          if (v->'inspection') is distinct from (prior->'inspection') and v#>>'{inspection,retest}'='true'
            and not (state='Processing' and prior#>>'{assessment,chosen}' in ('Refurbishment / remanufacturing','Transformation'))
            then raise exception 'A retest requires an active advanced processing job'; end if;
          if is_edit then allowable:=allowable||array['name','category','subcategory','oem','brand','makes','models','variants','years','vehicleId','manufacture','extraction','weight','material','grade','functional','damage','images','video','location','stock','original','warranty','returns','notes','description']; end if;
          if is_inspect then allowable:=allowable||array['inspection','grade','functional']; end if;
          if is_inspect or is_process or is_edit then allowable:=allowable||array['assessment']; end if;
          if is_process or is_sell then allowable:=allowable||array['costs']; end if;
          if is_sell then allowable:=allowable||array['price']; end if;
          if is_sell then allowable:=allowable||array['qr','active','approved','listingDate']; end if;
          allowable:=allowable||array['status'];
          if (next_status not in ('Listed','Reserved','Sold') and not ap)
            then allowable:=allowable||array['approved','active']; end if;
          if is_sell and next_status='Under testing' and not (v ? 'inspection') and not (v ? 'assessment')
            then allowable:=allowable||array['inspection','assessment']; end if;
          if (v-allowable) is distinct from (prior-allowable) then raise exception 'This role cannot change those component fields'; end if;
          if state in ('Sold','Recycled','Disposed') and next_status::text<>state then raise exception 'Lifecycle is closed'; end if;
          if state in ('Sold','Recycled','Disposed') and (v->'stock') is distinct from (prior->'stock') then raise exception 'Lifecycle is closed'; end if;
          if next_status::text<>state then
            if next_status='Listed' and not (is_sell and state in ('Pending approval','Reserved') and public.revparts_listable(v))
              then raise exception 'Listing approval requires a passing assessment and Sales permission'; end if;
            if next_status='Reserved' and not (state='Listed' and (is_sell or (is_edit and (v->>'stock')::int=0)))
              then raise exception 'Invalid reservation'; end if;
            if next_status='Sold' then raise exception 'Sold status is managed by checkout'; end if;
            if next_status='Pending approval' and (state<>'Processing' or not (is_edit or is_inspect or is_process) or not public.revparts_listable(v))
              then raise exception 'Complete inspection and recovery before submitting a listing'; end if;
            if next_status='Awaiting recovery decision' and (not (is_edit or is_inspect or is_process) or not coalesce(v#>>'{inspection,performed}'='true' and v#>>'{inspection,result}' in ('Pass','Fail'),false))
              then raise exception 'A completed inspection is required'; end if;
            if next_status='Processing' and not (is_sell or ((is_edit or is_inspect or is_process) and v ? 'assessment'))
              then raise exception 'An assessment is required'; end if;
            if next_status='Recycled' and not (is_process and coalesce(length(trim(v#>>'{job,outcome}')),0)>0 and coalesce(v#>>'{assessment,chosen}' in ('Material recovery','Specialized recycling'),false))
              then raise exception 'Recycling requires the corresponding recovery assessment'; end if;
            if next_status='Disposed' and not (is_process and coalesce(length(trim(v#>>'{job,outcome}')),0)>0 and coalesce(v#>>'{assessment,chosen}'='Authorized disposal',false))
              then raise exception 'Disposal requires an authorized assessment'; end if;
            if next_status in ('Extracted','Awaiting inspection','Rejected','Under testing') and not
              (is_edit or (is_inspect and next_status='Under testing') or (is_sell and next_status in ('Under testing','Rejected')))
              then raise exception 'Status change restricted'; end if;
          end if;
          if ap and next_status in ('Listed','Reserved') and not public.revparts_listable(jsonb_set(v,'{stock}',to_jsonb(greatest(1,(v->>'stock')::int))))
            then raise exception 'Published components must pass listing requirements'; end if;
        end if;
        if enabled and (qr='' or (not ap and (qr is distinct from prior->>'qr' or prior->>'active' is distinct from 'true'))) then raise exception 'A live QR requires an approved component'; end if;
        insert into public.revparts_parts(id,vehicle_id,category,status,approved,stock,price,record)
        values(eid,v->>'vehicleId',v->>'category',next_status,ap,(v->>'stock')::integer,(v->>'price')::numeric,
          v-array['vehicleId','category','status','approved','stock','price','images','costs','makes','models','variants','years','inspection','assessment','job'])
        on conflict(id) do update set vehicle_id=excluded.vehicle_id,category=excluded.category,status=excluded.status,
        approved=excluded.approved,stock=excluded.stock,price=excluded.price,record=excluded.record,updated_at=now()
        where public.revparts_parts.deleted_at is null;
        if not found then raise exception 'Component identifier was previously removed'; end if;
        if (v->'images') is distinct from (prior->'images') then
          delete from public.revparts_part_images where part_id=eid;
          insert into public.revparts_part_images(part_id,position,source)
            select eid,ord::smallint,value from jsonb_array_elements_text(v->'images') with ordinality as image(value,ord);
        end if;
        if prior is null or (v->'makes',v->'models',v->'variants',v->'years') is distinct from (prior->'makes',prior->'models',prior->'variants',prior->'years') then
          insert into public.revparts_part_compatibility(part_id,makes,models,variants,years)
            values(eid,coalesce(v->>'makes',''),coalesce(v->>'models',''),coalesce(v->>'variants',''),coalesce(v->>'years',''))
            on conflict(part_id) do update set makes=excluded.makes,models=excluded.models,variants=excluded.variants,years=excluded.years;
        end if;
        if (v->'costs') is distinct from (prior->'costs') then
          insert into public.revparts_pricing(part_id,costs) values(eid,v->'costs')
            on conflict(part_id) do update set costs=excluded.costs,updated_at=now();
        end if;
        if (v->'inspection') is distinct from (prior->'inspection') then
          if not (v ? 'inspection') then delete from public.revparts_inspections where part_id=eid;
          else
            insert into public.revparts_inspections(part_id,details) values(eid,v->'inspection')
              on conflict(part_id) do update set details=excluded.details,updated_at=now();
          end if;
        end if;
        if (v->'assessment') is distinct from (prior->'assessment') then
          if not (v ? 'assessment') then delete from public.revparts_recovery_assessments where part_id=eid;
          else
            insert into public.revparts_recovery_assessments(part_id,pathway,comparison)
              values(eid,v#>>'{assessment,chosen}',(v->'assessment')-'chosen')
              on conflict(part_id) do update set pathway=excluded.pathway,comparison=excluded.comparison,updated_at=now();
          end if;
        end if;
        if (v->'job') is distinct from (prior->'job') then
          if not (v ? 'job') then delete from public.revparts_processing_jobs where part_id=eid;
          else
            insert into public.revparts_processing_jobs(part_id,assigned_to,notes,outcome,updated_at)
              values(eid,nullif(v#>>'{job,assignedTo}','')::uuid,coalesce(v#>>'{job,notes}',''),coalesce(v#>>'{job,outcome}',''),
                coalesce((v#>>'{job,updatedAt}')::timestamptz,now()))
              on conflict(part_id) do update set assigned_to=excluded.assigned_to,notes=excluded.notes,outcome=excluded.outcome,updated_at=excluded.updated_at;
          end if;
        end if;
        update public.revparts_qr_tokens set active=false,revoked_at=now() where part_id=eid and active and (not enabled or token<>qr);
        if qr<>'' and (qr is distinct from prior->>'qr' or enabled) then
          insert into public.revparts_qr_tokens(token,part_id,active,revoked_at) values(qr,eid,enabled,case when enabled then null else now() end)
          on conflict(token) do nothing;
          if not exists(select 1 from public.revparts_qr_tokens where token=qr and part_id=eid and (not enabled or active)) then raise exception 'QR token is unavailable'; end if;
        end if;
      end if;
    elsif entity='orders' then
      select public.revparts_order_record(o),o.owner,o.status::text into prior,target_user,state
      from public.revparts_orders o where id=eid for update;
      if v is null or prior is null or prior is distinct from nullif(c->'previous','null') or (prior-array['status','history']) is distinct from (v-array['status','history'])
        then raise exception 'Invalid or stale order update'; end if;
      next_order:=(v->>'status')::public.revparts_order_status;
      if not is_sell and not (staff_role='Customer' and actor=target_user and state='Delivered' and next_order='Return requested')
        then raise exception 'Order access restricted'; end if;
      if not ((next_order='Cancelled' and state in ('Placed','Confirmed','Processing','Packed')) or
        (next_order='Return requested' and state='Delivered') or
        (array_position(enum_range(null::public.revparts_order_status),next_order)>array_position(enum_range(null::public.revparts_order_status),state::public.revparts_order_status)
         and next_order in ('Confirmed','Processing','Packed','Shipped','Delivered') and state in ('Placed','Confirmed','Processing','Packed','Shipped')))
        then raise exception 'Invalid order status change'; end if;
      if next_order='Cancelled' then
        for line in select i.*,p.stock,p.status,p.approved,p.record from public.revparts_order_items i
          join public.revparts_parts p on p.id=i.part_id where i.order_id=eid order by p.id for update of p
        loop
          updated_stock:=line.stock+line.quantity;
          next_status:=case when line.status='Sold' and line.approved then 'Listed'::public.revparts_part_status else line.status end;
          update public.revparts_parts set stock=updated_stock,status=next_status,updated_at=now(),
            record=public.revparts_append(line.record,'Stock returned · '||eid)
            where id=line.part_id;
        end loop;
      end if;
      update public.revparts_orders set status=next_order,record=public.revparts_append((prior-'items')||jsonb_build_object('status',next_order),next_order::text) where id=eid;
    elsif entity='staff' then
      if staff_role<>'Super Admin' then raise exception 'Staff management restricted'; end if;
      if v is null then
        if actor::text=eid then raise exception 'You cannot remove your own staff access'; end if;
        delete from public.revparts_staff where id=eid::uuid;
      else
        select id into target_user from auth.users where lower(email)=lower(v->>'email');
        if target_user is null then raise exception 'Create this user in Supabase Auth first'; end if;
        if target_user=actor or actor::text=eid then raise exception 'You cannot change your own staff access'; end if;
        if eid ~* '^[0-9a-f-]{36}$' and target_user<>eid::uuid then raise exception 'Staff email must match the existing account'; end if;
        insert into public.revparts_staff(id,name,email,role) values(target_user,trim(v->>'name'),lower(v->>'email'),(v->>'role')::public.revparts_staff_role)
        on conflict(id) do update set name=excluded.name,email=excluded.email,role=excluded.role,updated_at=now();
        eid:=target_user::text;
      end if;
    elsif entity='settings' then
      if staff_role<>'Super Admin' then raise exception 'Settings access restricted'; end if;
      update public.revparts_settings set currency=v#>>'{}';
    elsif entity in ('carts','wishlist','profiles') then
      if actor::text<>eid or staff_role<>'Customer' then raise exception 'Account access restricted'; end if;
      if entity='carts' then
        if jsonb_typeof(v)<>'object' or (select count(*) from jsonb_object_keys(v))>100 then raise exception 'Invalid cart'; end if;
        select coalesce(jsonb_object_agg(part_id,quantity),'{}') into prior from public.revparts_cart_items where owner=actor;
        if c ? 'previous' and prior<>coalesce(nullif(c->'previous','null'),'{}') then raise exception 'Cart changed. Refresh and try again.'; end if;
        if exists(select 1 from jsonb_each(v) j left join public.revparts_parts p on p.id=j.key
          where jsonb_typeof(j.value)<>'number' or j.value::numeric<>trunc(j.value::numeric) or j.value::numeric<1
          or (j.value is distinct from (prior->j.key) and (p.id is null or p.deleted_at is not null or not p.approved or p.status<>'Listed' or j.value::numeric>p.stock)))
          then raise exception 'Cart quantity is unavailable'; end if;
        delete from public.revparts_cart_items where owner=actor;
        insert into public.revparts_cart_items(owner,part_id,quantity) select actor,key,value::int from jsonb_each(v);
      elsif entity='wishlist' then
        if jsonb_typeof(v)<>'array' or jsonb_array_length(v)>1000 then raise exception 'Invalid wishlist'; end if;
        insert into public.revparts_customers(id,wishlist) values (actor,v)
          on conflict(id) do update set wishlist=excluded.wishlist,updated_at=now();
      else
        if coalesce(length(trim(v->>'name')),0) not between 2 and 120 or coalesce(length(v->>'address'),0)>1200 then raise exception 'Invalid profile'; end if;
        v:=jsonb_build_object('name',trim(v->>'name'),'email',auth.jwt()->>'email','address',coalesce(v->>'address',''));
        insert into public.revparts_customers(id,profile) values(actor,v)
          on conflict(id) do update set profile=excluded.profile,updated_at=now();
      end if;
    else raise exception 'Unknown entity'; end if;
    if entity not in ('carts','wishlist','profiles') then
      insert into public.revparts_audit(actor,action,entity,entity_id) values(actor,
        case when v is null then 'Removed' when entity='orders' then next_order::text when entity='parts' and prior->>'status' is distinct from v->>'status' then v->>'status' else 'Saved' end,entity,eid);
    end if;
  end loop;
end
$$;

create function public.revparts_checkout(details jsonb) returns text
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid:=auth.uid();
  order_id text:='OR-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,16));
  customer_name text:=trim(details->>'name');
  email text:=trim(details->>'email');
  address text:=trim(details->>'address');
  line record;
  units integer;
  remaining integer;
  state public.revparts_part_status;
begin
  if actor is null or public.revparts_role()<>'Customer' then raise exception 'Customer authentication required'; end if;
  if coalesce(length(customer_name),0) not between 2 and 120 or coalesce(length(address),0) not between 12 and 1200
    or email is null or length(email)>254 or email !~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$'
    then raise exception 'Enter valid delivery details'; end if;
  perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
  select count(*) into units from public.revparts_cart_items where owner=actor;
  if units=0 then raise exception 'Your cart is empty'; end if;
  insert into public.revparts_orders(id,owner,status,record) values
    (order_id,actor,'Placed',public.revparts_append(jsonb_build_object('id',order_id,'owner',actor,'date',current_date,
    'name',customer_name,'email',email,'address',address,'status','Placed','shipping',149),'Placed'));
  for line in select c.quantity,p.* from public.revparts_cart_items c join public.revparts_parts p on p.id=c.part_id
    where c.owner=actor order by p.id for update of p
  loop
    if not line.approved or line.status<>'Listed' or line.deleted_at is not null or line.stock<line.quantity
      then raise exception 'Stock changed. Review the quantities in your cart.'; end if;
    insert into public.revparts_order_items(order_id,part_id,name,unit_price,quantity)
      values(order_id,line.id,line.record->>'name',line.price,line.quantity);
    remaining:=line.stock-line.quantity;
    state:=case when remaining=0 then 'Sold'::public.revparts_part_status else 'Listed'::public.revparts_part_status end;
    update public.revparts_parts set stock=remaining,status=state,updated_at=now(),
      record=public.revparts_append(line.record,'Order '||order_id||' placed')
      where id=line.id;
  end loop;
  delete from public.revparts_cart_items where owner=actor;
  insert into public.revparts_audit(actor,action,entity,entity_id) values (actor,'Placed','orders',order_id);
  return order_id;
end
$$;

revoke all on function public.revparts_role(),public.revparts_workspace(),public.revparts_scan(text),
  public.revparts_audit_recent(),public.revparts_change(jsonb),public.revparts_checkout(jsonb),
  public.revparts_listable(jsonb),public.revparts_recovery_valid(jsonb),public.revparts_project_part(jsonb),public.revparts_event(text),
  public.revparts_append(jsonb,text),public.revparts_order_record(public.revparts_orders),public.revparts_part_record(public.revparts_parts)
  from public,anon,authenticated;
grant execute on function public.revparts_workspace(),public.revparts_scan(text) to anon,authenticated;
grant execute on function public.revparts_role(),public.revparts_audit_recent(),public.revparts_change(jsonb),
  public.revparts_checkout(jsonb) to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values
  ('part-media','part-media',false,2097152,array['image/jpeg','image/png','image/webp']),
  ('vehicle-media','vehicle-media',false,2097152,array['image/jpeg','image/png','image/webp'])
  on conflict(id) do nothing;
create function public.revparts_visible_part_photo(object_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.revparts_role()<>'Customer' or exists(
    select 1 from public.revparts_parts p join public.revparts_part_images i on i.part_id=p.id
    where p.deleted_at is null and p.approved and i.source=('part-media/'||object_name)
  )
$$;
revoke all on function public.revparts_visible_part_photo(text) from public;
grant execute on function public.revparts_visible_part_photo(text) to anon,authenticated;
create policy revparts_part_photo_read on storage.objects for select to anon,authenticated
  using (bucket_id='part-media' and public.revparts_visible_part_photo(name));
create policy revparts_part_photo_upload on storage.objects for insert to authenticated
  with check (bucket_id='part-media' and public.revparts_role() in ('Super Admin','Inventory Manager'));
create policy revparts_vehicle_photo_upload on storage.objects for insert to authenticated
  with check (bucket_id='vehicle-media' and public.revparts_role() in ('Super Admin','Inventory Manager'));
create policy revparts_vehicle_photo_read on storage.objects for select to authenticated
  using (bucket_id='vehicle-media' and public.revparts_role() in ('Super Admin','Inventory Manager'));
