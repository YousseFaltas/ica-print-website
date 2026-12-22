import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

const FIXTURE_FILE = /^[a-z0-9-]+\.svg$/

// Development fixture images live in the storefront's public folder, while
// saved order thumbnails use root-relative paths such as
// /dev-fixtures/organizer-midnight-gold.svg. The Admin dashboard runs on the
// backend origin, so send those requests to the storefront that serves them.
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const file = String(req.params.file ?? "")
  const storefrontUrl = process.env.STOREFRONT_URL?.replace(/\/+$/, "")

  if (
    process.env.NODE_ENV === "production" ||
    !storefrontUrl ||
    !FIXTURE_FILE.test(file)
  ) {
    res.status(404).send("Not found")
    return
  }

  res.redirect(302, `${storefrontUrl}/dev-fixtures/${file}`)
}
