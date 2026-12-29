import { randomUUID } from "node:crypto"
import { createWriteStream } from "node:fs"
import { mkdir, readdir, rm } from "node:fs/promises"
import { basename, join, resolve } from "node:path"
import { Transform, type Readable } from "node:stream"
import { pipeline } from "node:stream/promises"
import { MedusaError } from "@medusajs/framework/utils"

const MEGABYTE = 1024 * 1024

export const FILE_KINDS = {
  photo: {
    extension: "jpg",
    signature: Buffer.from([0xff, 0xd8, 0xff]),
    limit: 20 * MEGABYTE,
  },
  model: {
    extension: "glb",
    signature: Buffer.from("glTF"),
    limit: 50 * MEGABYTE,
  },
}

export type FileKind = keyof typeof FILE_KINDS

export class FileTooLarge extends Error {}

export const modelsFolder = () =>
  resolve(process.env.PRODUCT_MODELS_DIR || "product-models")

export const modelFilePath = (id: string, file: string) =>
  join(modelsFolder(), basename(id), basename(file))

const checked = (kind: FileKind) => {
  const { signature, limit } = FILE_KINDS[kind]
  let start = Buffer.alloc(0)
  let bytes = 0
  return new Transform({
    transform(chunk: Buffer, _encoding, done) {
      bytes += chunk.length
      if (start.length < signature.length) {
        start = Buffer.concat([start, chunk]).subarray(0, signature.length)
      }
      done(null, bytes > limit ? undefined : chunk)
    },
    flush(done) {
      if (bytes > limit) return done(new FileTooLarge())
      if (!start.equals(signature)) {
        return done(
          new MedusaError(
            MedusaError.Types.INVALID_DATA,
            `The file is not a valid ${kind}`,
          ),
        )
      }
      done()
    },
  })
}

export const saveModelFile = async (
  id: string,
  kind: FileKind,
  content: Readable,
): Promise<string> => {
  const file = `${kind}-${randomUUID()}.${FILE_KINDS[kind].extension}`
  const path = modelFilePath(id, file)
  await mkdir(join(modelsFolder(), basename(id)), { recursive: true })
  try {
    await pipeline(content, checked(kind), createWriteStream(path))
  } catch (error) {
    await rm(path, { force: true })
    throw error
  }
  return file
}

export const removeUnusedFiles = async (id: string, used: string[]) => {
  const files = await readdir(join(modelsFolder(), basename(id)))
  await Promise.all(
    files
      .filter((file) => !used.includes(file))
      .map((file) => removeModelFile(id, file)),
  )
}

export const removeModelFile = (id: string, file: string) =>
  rm(modelFilePath(id, file), { force: true })
