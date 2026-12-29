import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { FileTooLarge, saveUpload } from "../../../../lib/product-model-files"

export const POST = async (
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) => {
  try {
    res.status(201).json({ file: await saveUpload(req) })
  } catch (error) {
    if (!(error instanceof FileTooLarge)) throw error
    res.status(413).json({ message: "The file is larger than 100 MB" })
  }
}
