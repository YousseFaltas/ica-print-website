import { timingSafeEqual } from "crypto"
import { revalidateTag } from "next/cache"
import { NextRequest, NextResponse } from "next/server"

const REVALIDATE_TAGS = ["ica-products", "ica-categories"]

function secretsMatch(provided: string | null, expected: string) {
  if (!provided) {
    return false
  }
  const providedBuffer = Buffer.from(provided)
  const expectedBuffer = Buffer.from(expected)
  if (providedBuffer.length !== expectedBuffer.length) {
    return false
  }
  return timingSafeEqual(providedBuffer, expectedBuffer)
}

export async function POST(request: NextRequest) {
  const expected = process.env.REVALIDATE_SECRET

  if (!expected) {
    return NextResponse.json(
      { revalidated: false, message: "Revalidation is not configured" },
      { status: 503 }
    )
  }

  if (!secretsMatch(request.headers.get("x-revalidate-secret"), expected)) {
    return NextResponse.json(
      { revalidated: false, message: "Invalid revalidation secret" },
      { status: 401 }
    )
  }

  for (const tag of REVALIDATE_TAGS) {
    revalidateTag(tag, { expire: 0 })
  }

  return NextResponse.json({
    revalidated: true,
    tags: REVALIDATE_TAGS,
    now: Date.now(),
  })
}
