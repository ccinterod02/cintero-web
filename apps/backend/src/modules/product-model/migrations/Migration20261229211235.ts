import { Migration } from "@medusajs/framework/mikro-orm/migrations"

export class Migration20261229211235 extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      `alter table if exists "product_model" drop constraint if exists "product_model_product_id_unique";`,
    )
    this.addSql(
      `create table if not exists "product_model" ("id" text not null, "product_id" text not null, "status" text check ("status" in ('queued', 'rendering', 'ready', 'failed')) not null default 'queued', "parts" jsonb not null, "combinations" jsonb not null, "views" jsonb not null, "photos" jsonb not null, "viewer" boolean not null default true, "model_file" text null, "size" jsonb null, "lease" text null, "lease_expires_at" timestamptz null, "attempts" integer not null default 0, "error" text null, "applied_at" timestamptz null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "product_model_pkey" primary key ("id"));`,
    )
    this.addSql(
      `alter table "product_model" add column if not exists "applied_at" timestamptz null;`,
    )
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_product_model_deleted_at" ON "product_model" ("deleted_at") WHERE deleted_at IS NULL;`,
    )
    this.addSql(
      `CREATE UNIQUE INDEX IF NOT EXISTS "IDX_product_model_product_id_unique" ON "product_model" ("product_id") WHERE deleted_at IS NULL;`,
    )
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_product_model_status_lease_expires_at" ON "product_model" ("status", "lease_expires_at") WHERE deleted_at IS NULL;`,
    )
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "product_model" cascade;`)
  }
}
