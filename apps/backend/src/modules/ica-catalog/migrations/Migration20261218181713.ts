import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261218181713 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "ica_variant_print_config" drop constraint if exists "ica_variant_print_config_variant_id_unique";`);
    this.addSql(`alter table if exists "ica_product_print_spec" drop constraint if exists "ica_product_print_spec_product_id_unique";`);
    this.addSql(`alter table if exists "ica_color_swatch" drop constraint if exists "ica_color_swatch_slug_unique";`);
    this.addSql(`create table if not exists "ica_color_swatch" ("id" text not null, "slug" text not null, "name" text not null, "name_ar" text null, "family" text check ("family" in ('black', 'white', 'gray', 'red', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink', 'brown', 'beige', 'gold', 'silver', 'bronze', 'transparent', 'multicolor')) not null, "hex" text null, "swatch_image_url" text null, "fallback_hex" text null, "finish" text null, "finish_ar" text null, "is_archived" boolean not null default false, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "ica_color_swatch_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_ica_color_swatch_deleted_at" ON "ica_color_swatch" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_ica_color_swatch_slug_unique" ON "ica_color_swatch" ("slug") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_ica_color_swatch_family" ON "ica_color_swatch" ("family") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_ica_color_swatch_is_archived" ON "ica_color_swatch" ("is_archived") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "ica_product_print_spec" ("id" text not null, "product_id" text not null, "material" text not null, "material_ar" text null, "length_mm" real not null, "width_mm" real not null, "height_mm" real not null, "weight_g" real not null, "finish" text null, "finish_ar" text null, "care" text null, "care_ar" text null, "contents" text null, "contents_ar" text null, "assembly" text null, "assembly_ar" text null, "piece_count" integer null, "intended_use" text null, "intended_use_ar" text null, "default_fulfillment_mode" text check ("default_fulfillment_mode" in ('ready_to_ship', 'made_to_order')) not null default 'made_to_order', "is_active" boolean not null default true, "default_prep_min_days" integer null, "default_prep_max_days" integer null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "ica_product_print_spec_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_ica_product_print_spec_deleted_at" ON "ica_product_print_spec" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_ica_product_print_spec_product_id_unique" ON "ica_product_print_spec" ("product_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_ica_product_print_spec_is_active" ON "ica_product_print_spec" ("is_active") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "ica_variant_print_config" ("id" text not null, "variant_id" text not null, "product_id" text not null, "combination_name" text not null, "combination_name_ar" text null, "fulfillment_mode_override" text check ("fulfillment_mode_override" in ('ready_to_ship', 'made_to_order')) null, "is_paused" boolean not null default false, "prep_min_days_override" integer null, "prep_max_days_override" integer null, "max_mto_quantity" integer null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "ica_variant_print_config_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_ica_variant_print_config_deleted_at" ON "ica_variant_print_config" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_ica_variant_print_config_variant_id_unique" ON "ica_variant_print_config" ("variant_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_ica_variant_print_config_product_id" ON "ica_variant_print_config" ("product_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_ica_variant_print_config_is_paused" ON "ica_variant_print_config" ("is_paused") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "ica_variant_region_assignment" ("id" text not null, "variant_print_config_id" text not null, "color_swatch_id" text not null, "region_name" text not null, "region_name_ar" text null, "rank" integer not null default 0, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "ica_variant_region_assignment_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_ica_variant_region_assignment_variant_print_config_id" ON "ica_variant_region_assignment" ("variant_print_config_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_ica_variant_region_assignment_color_swatch_id" ON "ica_variant_region_assignment" ("color_swatch_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_ica_variant_region_assignment_deleted_at" ON "ica_variant_region_assignment" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_ica_variant_region_assignment_config_rank" ON "ica_variant_region_assignment" ("variant_print_config_id", "rank") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_ica_variant_region_assignment_color_swatch" ON "ica_variant_region_assignment" ("color_swatch_id") WHERE deleted_at IS NULL;`);

    this.addSql(`alter table if exists "ica_variant_region_assignment" add constraint "ica_variant_region_assignment_variant_print_config_id_foreign" foreign key ("variant_print_config_id") references "ica_variant_print_config" ("id") on update cascade on delete cascade;`);
    this.addSql(`alter table if exists "ica_variant_region_assignment" add constraint "ica_variant_region_assignment_color_swatch_id_foreign" foreign key ("color_swatch_id") references "ica_color_swatch" ("id") on update cascade;`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "ica_variant_region_assignment" drop constraint if exists "ica_variant_region_assignment_color_swatch_id_foreign";`);

    this.addSql(`alter table if exists "ica_variant_region_assignment" drop constraint if exists "ica_variant_region_assignment_variant_print_config_id_foreign";`);

    this.addSql(`drop table if exists "ica_color_swatch" cascade;`);

    this.addSql(`drop table if exists "ica_product_print_spec" cascade;`);

    this.addSql(`drop table if exists "ica_variant_print_config" cascade;`);

    this.addSql(`drop table if exists "ica_variant_region_assignment" cascade;`);
  }

}
