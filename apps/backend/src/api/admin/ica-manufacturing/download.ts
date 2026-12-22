import { MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { ManufacturingRevisionRecord } from "../../../lib/ica-manufacturing"
import { getManufacturingStorage } from "../../../lib/ica-manufacturing-storage"

export async function sendRevisionDownload(
  res: MedusaResponse,
  revision: ManufacturingRevisionRecord
) {
  const access = await getManufacturingStorage().download(
    revision.stl_object_key,
    revision.stl_file_name
  )

  res.setHeader("Cache-Control", "private, no-store")

  if (access.type === "url") {
    return res.json({
      revision_id: revision.id,
      file_name: revision.stl_file_name,
      url: access.url,
      expires_in: access.expires_in,
    })
  }

  const fileName = revision.stl_file_name.replace(/["\r\n\\]/g, "_")
  res.setHeader("Content-Type", "application/octet-stream")
  res.setHeader("Content-Disposition", `attachment; filename="${fileName}"`)
  res.setHeader("X-Revision-Id", revision.id)
  return res.status(200).send(access.content)
}

export function revisionNotFound(message: string) {
  return new MedusaError(MedusaError.Types.NOT_FOUND, message)
}
