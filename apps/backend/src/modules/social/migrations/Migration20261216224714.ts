import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261216224714 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "social_publication" drop constraint if exists "social_publication_product_id_channel_kind_unique";`);
    this.addSql(`create table if not exists "social_baseline" ("id" text not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "social_baseline_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_social_baseline_deleted_at" ON "social_baseline" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "social_publication" ("id" text not null, "product_id" text not null, "channel" text check ("channel" in ('instagram', 'facebook')) not null, "kind" text check ("kind" in ('post', 'story')) not null, "status" text check ("status" in ('pending', 'publishing', 'published', 'failed', 'uncertain', 'skipped')) not null default 'pending', "container_id" text null, "external_id" text null, "error" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "social_publication_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_social_publication_deleted_at" ON "social_publication" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_social_publication_product_id_channel_kind_unique" ON "social_publication" ("product_id", "channel", "kind") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "social_baseline" cascade;`);

    this.addSql(`drop table if exists "social_publication" cascade;`);
  }

}
