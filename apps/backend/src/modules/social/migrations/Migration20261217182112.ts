import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261217182112 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "social_token" drop constraint if exists "social_token_channel_unique";`);
    this.addSql(`create table if not exists "social_token" ("id" text not null, "channel" text check ("channel" in ('instagram')) not null, "access_token" text not null, "seed_digest" text not null, "obtained_at" timestamptz not null, "expires_at" timestamptz null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "social_token_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_social_token_deleted_at" ON "social_token" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_social_token_channel_unique" ON "social_token" ("channel") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "social_token" cascade;`);
  }

}
