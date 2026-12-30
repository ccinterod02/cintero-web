import { Migration } from "@medusajs/framework/mikro-orm/migrations"

export class Migration20261230005500 extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      `alter table if exists "product_model" add column if not exists "notified_at" timestamptz null, add column if not exists "delivery_attempts" integer not null default 0;`,
    )
    this.addSql(
      `update "product_model" set "notified_at" = "applied_at" where "applied_at" is not null;`,
    )
  }

  override async down(): Promise<void> {
    this.addSql(
      `alter table if exists "product_model" drop column if exists "notified_at", drop column if exists "delivery_attempts";`,
    )
  }
}
