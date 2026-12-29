import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { FILAMENTS } from "../../../../lib/filaments"

export const GET = async (
  _req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) => {
  res.json({ colors: FILAMENTS })
}
