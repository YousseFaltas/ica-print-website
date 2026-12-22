import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261222171749 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "ica_order_manufacturing_revision" drop constraint if exists "ica_order_manufacturing_revision_line_unique";`);
    this.addSql(`create table if not exists "ica_manufacturing_revision" ("id" text not null, "product_id" text not null, "variant_id" text null, "design_version" text not null, "revision_number" integer not null, "stl_object_key" text not null, "stl_file_name" text not null, "stl_size_bytes" integer not null, "print_duration_minutes" integer null, "filaments" jsonb not null, "total_production_cost_egp" real not null, "notes" text null, "is_current" boolean not null default true, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "ica_manufacturing_revision_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_ica_manufacturing_revision_deleted_at" ON "ica_manufacturing_revision" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_ica_manufacturing_revision_product_id" ON "ica_manufacturing_revision" ("product_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_ica_manufacturing_revision_variant_id" ON "ica_manufacturing_revision" ("variant_id") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "ica_order_manufacturing_revision" ("id" text not null, "order_id" text not null, "order_line_item_id" text not null, "variant_id" text not null, "revision_id" text not null, "source" text check ("source" in ('variant_override', 'product_default')) not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "ica_order_manufacturing_revision_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_ica_order_manufacturing_revision_deleted_at" ON "ica_order_manufacturing_revision" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_ica_order_manufacturing_revision_order_id" ON "ica_order_manufacturing_revision" ("order_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_ica_order_manufacturing_revision_line_unique" ON "ica_order_manufacturing_revision" ("order_line_item_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_ica_order_manufacturing_revision_revision_id" ON "ica_order_manufacturing_revision" ("revision_id") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "ica_manufacturing_revision" cascade;`);

    this.addSql(`drop table if exists "ica_order_manufacturing_revision" cascade;`);
  }

}
