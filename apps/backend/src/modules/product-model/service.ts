import { randomUUID } from "node:crypto"
import type { Context } from "@medusajs/framework/types"
import {
  InjectTransactionManager,
  MedusaContext,
  MedusaError,
  MedusaService,
} from "@medusajs/framework/utils"
import type { EntityManager } from "@medusajs/framework/mikro-orm/postgresql"
import { ProductModel } from "./models/product-model"

export const MAX_ATTEMPTS = 5
export const MAX_REDELIVERIES = 5
const LEASE_SECONDS = 180
const REDELIVERY_SECONDS = 600

export const VIEWS = ["entera", "frente", "detalle"] as const

type ViewSettings = {
  entera?: number
  frente?: number
  detalle?: number
  width?: number
  focus?: [number, number]
}

type Part = { id: string; material: string; file: string }

type Finish = { hex: string; roughness: number }

export type Combination = {
  id: string
  name: string
  variant_ids: string[]
  materials: Record<string, Finish>
}

export type Size = { width: number; depth: number; height: number }

type RenderRequest = {
  id?: string
  product_id: string
  parts: Part[]
  combinations: Combination[]
  views: ViewSettings
  viewer?: boolean
}

export type RenderJob = Required<RenderRequest> & {
  id: string
  status: "queued" | "rendering" | "ready" | "failed"
  photos: Record<string, string>
  model_file: string | null
  size: Size | null
  lease: string | null
  attempts: number
  error: string | null
  applied_at: Date | null
  notified_at: Date | null
  delivery_attempts: number
}

export type Delivery = { replaced: string | null }

const COLUMNS =
  "id, product_id, status, parts, combinations, views, photos, viewer, model_file, size, lease, attempts, error, applied_at, notified_at, delivery_attempts"

const HELD =
  "id = ? and lease = ? and status = 'rendering' and deleted_at is null"

export const photoKey = (combination: string, view: string) =>
  `${combination}/${view}`

export const expectedPhotos = (job: RenderJob): string[] =>
  job.combinations.flatMap(({ id }) => VIEWS.map((view) => photoKey(id, view)))

const invalid = (message: string) =>
  new MedusaError(MedusaError.Types.INVALID_DATA, message)

class ProductModelModuleService extends MedusaService({ ProductModel }) {
  async enqueue(request: RenderRequest): Promise<RenderJob> {
    return (await this.createProductModels({
      ...request,
      photos: {},
    } as any)) as unknown as RenderJob
  }

  async ofProduct(productId: string): Promise<RenderJob | null> {
    const [job] = await this.run(
      `select ${COLUMNS} from product_model
       where product_id = ? and deleted_at is null`,
      [productId],
    )
    return job ?? null
  }

  async markApplied(id: string): Promise<void> {
    await this.run(
      `update product_model set applied_at = now(), updated_at = now()
       where id = ? returning id`,
      [id],
    )
  }

  async markNotified({ id, status, lease }: RenderJob): Promise<void> {
    await this.run(
      `update product_model set notified_at = now(), updated_at = now()
       where id = ? and status = ? and lease = ? returning id`,
      [id, status, lease],
    )
  }

  async claim(): Promise<RenderJob | null> {
    const [job] = await this.run(
      `update product_model
       set status = 'rendering', lease = ?, attempts = attempts + 1,
           lease_expires_at = now() + make_interval(secs => ?), updated_at = now()
       where id = (
         select id from product_model
         where deleted_at is null and attempts < ?
           and (status = 'queued' or (status = 'rendering' and lease_expires_at < now()))
         order by created_at, id
         limit 1
         for update skip locked
       )
       returning ${COLUMNS}`,
      [randomUUID(), LEASE_SECONDS, MAX_ATTEMPTS],
    )
    return job ?? null
  }

  async heartbeat(id: string, lease: string): Promise<boolean> {
    const rows = await this.run(
      `update product_model
       set lease_expires_at = now() + make_interval(secs => ?)
       where ${HELD} returning id`,
      [LEASE_SECONDS, id, lease],
    )
    return rows.length > 0
  }

  async held(id: string, lease: string): Promise<RenderJob | null> {
    const [job] = await this.run(
      `select ${COLUMNS} from product_model where ${HELD}`,
      [id, lease],
    )
    return job ?? null
  }

  async recordPhoto(
    id: string,
    lease: string,
    combination: string,
    view: string,
    file: string,
  ): Promise<Delivery | null> {
    const job = await this.held(id, lease)
    if (!job) return null
    const key = photoKey(combination, view)
    if (!expectedPhotos(job).includes(key)) {
      throw invalid(`Nobody asked for the photo ${key}`)
    }
    const [delivery] = await this.run<Delivery>(
      `with old as (
         select id as old_id, photos ->> ? as replaced
         from product_model where ${HELD} for update
       )
       update product_model
       set photos = photos || jsonb_build_object(?::text, ?::text),
           attempts = 0, updated_at = now()
       from old where id = old_id returning replaced`,
      [key, id, lease, key, file],
    )
    return delivery ?? null
  }

  async recordModel(
    id: string,
    lease: string,
    file: string,
  ): Promise<Delivery | null> {
    const [delivery] = await this.run<Delivery>(
      `with old as (
         select id as old_id, model_file as replaced
         from product_model where ${HELD} for update
       )
       update product_model set model_file = ?, updated_at = now()
       from old where id = old_id returning replaced`,
      [id, lease, file],
    )
    return delivery ?? null
  }

  async complete(
    id: string,
    lease: string,
    size: Size,
  ): Promise<RenderJob | null> {
    const [finished] = await this.run(
      `select ${COLUMNS} from product_model
       where id = ? and lease = ? and status = 'ready' and deleted_at is null`,
      [id, lease],
    )
    if (finished) return finished
    const job = await this.held(id, lease)
    if (!job) return null
    const missing = expectedPhotos(job).filter((key) => !job.photos[key])
    if (!job.model_file) missing.push("model")
    if (missing.length > 0) {
      throw invalid(`The job is not finished, missing: ${missing.join(", ")}`)
    }
    const [ready] = await this.run(
      `update product_model
       set status = 'ready', size = ?::jsonb, error = null, updated_at = now()
       where ${HELD} returning ${COLUMNS}`,
      [JSON.stringify(size), id, lease],
    )
    return ready ?? null
  }

  async fail(
    id: string,
    lease: string,
    error: string,
    permanent: boolean,
  ): Promise<RenderJob | null> {
    const [job] = await this.run(
      `update product_model
       set status = case when ? or attempts >= ? then 'failed' else 'queued' end,
           error = ?, updated_at = now()
       where ${HELD} returning ${COLUMNS}`,
      [permanent, MAX_ATTEMPTS, error, id, lease],
    )
    return job ?? null
  }

  async failAbandoned(): Promise<RenderJob[]> {
    return this.run(
      `update product_model
       set status = 'failed', updated_at = now(),
           error = coalesce(error, 'The render service stopped too many times')
       where status = 'rendering' and lease_expires_at < now()
         and attempts >= ? and deleted_at is null
       returning ${COLUMNS}`,
      [MAX_ATTEMPTS],
    )
  }

  async undelivered(): Promise<RenderJob[]> {
    return this.run(
      `update product_model
       set delivery_attempts = delivery_attempts + 1, updated_at = now()
       where status in ('ready', 'failed') and notified_at is null and deleted_at is null
         and delivery_attempts < ?
         and updated_at
           < now() - make_interval(secs => ? * power(2, delivery_attempts))
       returning ${COLUMNS}`,
      [MAX_REDELIVERIES, REDELIVERY_SECONDS],
    )
  }

  async retry(id: string): Promise<boolean> {
    const rows = await this.run(
      `update product_model
       set status = 'queued', attempts = 0, error = null, notified_at = null,
           delivery_attempts = 0, updated_at = now()
       where id = ? and status = 'failed' and deleted_at is null returning id`,
      [id],
    )
    return rows.length > 0
  }

  @InjectTransactionManager()
  protected async run<T = RenderJob>(
    sql: string,
    values: unknown[],
    @MedusaContext() context: Context<EntityManager> = {},
  ): Promise<T[]> {
    return context.transactionManager!.execute(sql, values)
  }
}

export default ProductModelModuleService
