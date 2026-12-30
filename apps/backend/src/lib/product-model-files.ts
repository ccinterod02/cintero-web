import { randomUUID } from "node:crypto"
import { createWriteStream } from "node:fs"
import { mkdir, readdir, rename, rm, stat } from "node:fs/promises"
import { basename, join, resolve } from "node:path"
import { Transform, type Readable } from "node:stream"
import { pipeline } from "node:stream/promises"
import { MedusaError } from "@medusajs/framework/utils"

const MEGABYTE = 1024 * 1024

const FILE_KINDS = {
  part: {
    extension: "stl",
    signature: Buffer.alloc(0),
    limit: 100 * MEGABYTE,
  },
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

const modelsFolder = () =>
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
      if (bytes === 0 || !start.equals(signature)) {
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

const UPLOADS = "uploads"
const UPLOAD_LIFETIME_MS = 24 * 60 * 60 * 1000
const PART_NAME = /^part-[0-9a-f-]{36}\.stl$/

const forgetOldUploads = async () => {
  const oldest = Date.now() - UPLOAD_LIFETIME_MS
  for (const file of await readdir(join(modelsFolder(), UPLOADS))) {
    const found = await stat(modelFilePath(UPLOADS, file)).catch(() => null)
    if (found && found.mtimeMs < oldest) await removeModelFile(UPLOADS, file)
  }
}

export const saveUpload = async (content: Readable): Promise<string> => {
  const file = await saveModelFile(UPLOADS, "part", content)
  await forgetOldUploads()
  return file
}

export const isUploaded = async (file: string): Promise<boolean> => {
  if (!PART_NAME.test(file)) return false
  try {
    return (await stat(modelFilePath(UPLOADS, file))).isFile()
  } catch {
    return false
  }
}

const moveFiles = async (from: string, to: string, files: string[]) => {
  await mkdir(join(modelsFolder(), basename(to)), { recursive: true })
  for (const file of files) {
    await rename(modelFilePath(from, file), modelFilePath(to, file))
  }
}

export const takeUploads = async (id: string, files: string[]) => {
  const taken: string[] = []
  try {
    for (const file of files) {
      await moveFiles(UPLOADS, id, [file])
      taken.push(file)
    }
  } catch (error) {
    await returnUploads(id, taken)
    throw error
  }
}

export const returnUploads = async (id: string, files: string[]) => {
  await moveFiles(id, UPLOADS, files)
  await removeModelFiles(id)
}

export const removeModelFiles = (id: string) =>
  rm(join(modelsFolder(), basename(id)), { recursive: true, force: true })

const JOB_FOLDER = /^pmodel_/

export const abandonedFolders = async (): Promise<string[]> => {
  const oldest = Date.now() - UPLOAD_LIFETIME_MS
  const names = await readdir(modelsFolder()).catch((error) => {
    if (error.code === "ENOENT") return []
    throw error
  })
  const found = await Promise.all(
    names
      .filter((name) => JOB_FOLDER.test(name))
      .map(async (name) => {
        const folder = await stat(join(modelsFolder(), name)).catch(() => null)
        return folder && folder.mtimeMs < oldest ? [name] : []
      }),
  )
  return found.flat()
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
