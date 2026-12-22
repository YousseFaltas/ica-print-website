import { mkdtemp, rm } from "fs/promises"
import os from "os"
import path from "path"
import {
  ManufacturingRevisionRecord,
  buildStlObjectKey,
  isValidStlContent,
  nextRevisionNumber,
  resolveApplicableRevision,
  sumFilamentCost,
  validateStlUpload,
} from "../ica-manufacturing"
import {
  DOWNLOAD_URL_TTL_SECONDS,
  LocalManufacturingStorage,
  R2ManufacturingStorage,
  getManufacturingStorage,
  isR2Configured,
} from "../ica-manufacturing-storage"
import { S3Client } from "@aws-sdk/client-s3"

function asciiStl() {
  return Buffer.from(
    [
      "solid cube",
      "  facet normal 0 0 1",
      "    outer loop",
      "      vertex 0 0 0",
      "      vertex 1 0 0",
      "      vertex 0 1 0",
      "    endloop",
      "  endfacet",
      "endsolid cube",
    ].join("\n")
  )
}

function binaryStl(triangles: number) {
  const buffer = Buffer.alloc(84 + triangles * 50)
  buffer.write("binary stl", 0)
  buffer.writeUInt32LE(triangles, 80)
  return buffer
}

function revision(
  overrides: Partial<ManufacturingRevisionRecord> & { id: string }
): ManufacturingRevisionRecord {
  return {
    product_id: "prod_1",
    variant_id: null,
    design_version: "v1",
    revision_number: 1,
    stl_object_key: buildStlObjectKey("prod_1"),
    stl_file_name: "design.stl",
    stl_size_bytes: 100,
    print_duration_minutes: 60,
    filaments: [],
    total_production_cost_egp: 0,
    notes: null,
    is_current: true,
    created_at: "2026-12-01T00:00:00.000Z",
    ...overrides,
  }
}

describe("manufacturing STL validation", () => {
  it("accepts ASCII and binary STL content", () => {
    expect(isValidStlContent(asciiStl())).toBe(true)
    expect(isValidStlContent(binaryStl(3))).toBe(true)
  })

  it("rejects content that is not an STL", () => {
    expect(isValidStlContent(Buffer.from("hello world, not a model"))).toBe(false)
    expect(isValidStlContent(Buffer.from("solid without facets"))).toBe(false)
    const truncated = binaryStl(3).subarray(0, 150)
    expect(isValidStlContent(truncated)).toBe(false)
  })

  it("rejects uploads without the .stl extension", () => {
    const content = asciiStl()
    expect(() =>
      validateStlUpload({
        originalname: "design.obj",
        buffer: content,
        size: content.length,
      })
    ).toThrow(/\.stl/)
    expect(() =>
      validateStlUpload({
        originalname: "design.STL",
        buffer: content,
        size: content.length,
      })
    ).not.toThrow()
  })
})

describe("manufacturing revisions", () => {
  it("numbers revisions separately for the product default and each variant", () => {
    const revisions = [
      revision({ id: "a", revision_number: 1 }),
      revision({ id: "b", revision_number: 2 }),
      revision({ id: "c", variant_id: "variant_1", revision_number: 1 }),
    ]
    expect(nextRevisionNumber(revisions, null)).toBe(3)
    expect(nextRevisionNumber(revisions, "variant_1")).toBe(2)
    expect(nextRevisionNumber(revisions, "variant_2")).toBe(1)
  })

  it("sums filament costs", () => {
    expect(
      sumFilamentCost([
        { name: "Black", color_swatch_id: null, grams: 40, cost_egp: 12.5 },
        { name: "Gold", color_swatch_id: null, grams: 10, cost_egp: 4.25 },
      ])
    ).toBe(16.75)
  })

  it("prefers the current variant override over the product default", () => {
    const revisions = [
      revision({ id: "default", revision_number: 1 }),
      revision({ id: "override", variant_id: "variant_1" }),
    ]
    expect(resolveApplicableRevision(revisions, "variant_1")).toMatchObject({
      revision: { id: "override" },
      source: "variant_override",
    })
    expect(resolveApplicableRevision(revisions, "variant_2")).toMatchObject({
      revision: { id: "default" },
      source: "product_default",
    })
  })

  it("ignores revisions that are no longer current", () => {
    const revisions = [
      revision({ id: "old", is_current: false, revision_number: 1 }),
      revision({
        id: "new",
        revision_number: 2,
        created_at: "2026-12-02T00:00:00.000Z",
      }),
    ]
    expect(resolveApplicableRevision(revisions, "variant_1")?.revision.id).toBe(
      "new"
    )
  })

  it("selects the latest revision that existed when an older order was placed", () => {
    const revisions = [
      revision({
        id: "first",
        is_current: false,
        created_at: "2026-12-01T00:00:00.000Z",
      }),
      revision({
        id: "second",
        is_current: false,
        revision_number: 2,
        created_at: "2026-12-05T00:00:00.000Z",
      }),
      revision({
        id: "third",
        revision_number: 3,
        created_at: "2026-12-10T00:00:00.000Z",
      }),
    ]
    expect(
      resolveApplicableRevision(
        revisions,
        "variant_1",
        "2026-12-07T00:00:00.000Z"
      )?.revision.id
    ).toBe("second")
    expect(
      resolveApplicableRevision(
        revisions,
        "variant_1",
        "2026-11-01T00:00:00.000Z"
      )
    ).toBeNull()
  })

  it("uses an override that existed at order time before a later product default", () => {
    const revisions = [
      revision({
        id: "override",
        variant_id: "variant_1",
        created_at: "2026-12-01T00:00:00.000Z",
        is_current: false,
      }),
      revision({
        id: "default",
        created_at: "2026-12-03T00:00:00.000Z",
      }),
    ]
    expect(
      resolveApplicableRevision(
        revisions,
        "variant_1",
        "2026-12-04T00:00:00.000Z"
      )
    ).toMatchObject({ revision: { id: "override" }, source: "variant_override" })
  })
})

describe("manufacturing storage", () => {
  it("generates server-side object keys", () => {
    expect(buildStlObjectKey("prod_01ABC")).toMatch(
      /^manufacturing\/prod_01ABC\/[a-f0-9-]{36}\.stl$/
    )
  })

  it("stores and reads files from the private local directory", async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), "ica-manufacturing-"))
    try {
      const storage = new LocalManufacturingStorage(root)
      const key = buildStlObjectKey("prod_1")
      await storage.put(key, asciiStl())
      const access = await storage.download(key)
      expect(access.type).toBe("file")
      if (access.type === "file") {
        expect(access.content.equals(asciiStl())).toBe(true)
      }
      await expect(
        storage.put(key, asciiStl())
      ).rejects.toThrow()
      await expect(
        storage.download("manufacturing/../../etc/passwd")
      ).rejects.toThrow(/Invalid manufacturing storage key/)
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })

  it("creates short-lived signed R2 download URLs", async () => {
    const client = new S3Client({
      region: "auto",
      endpoint: "https://account123.r2.cloudflarestorage.com",
      credentials: {
        accessKeyId: "test-access-key",
        secretAccessKey: "test-secret-key",
      },
    })
    const storage = new R2ManufacturingStorage("ica-private", client)
    const key = buildStlObjectKey("prod_1")
    const access = await storage.download(key, "organizer.stl")
    expect(access.type).toBe("url")
    if (access.type === "url") {
      const url = new URL(access.url)
      expect(url.host).toBe("ica-private.account123.r2.cloudflarestorage.com")
      expect(url.pathname).toBe(`/${key}`)
      expect(url.protocol).toBe("https:")
      expect(url.searchParams.get("X-Amz-Expires")).toBe(
        String(DOWNLOAD_URL_TTL_SECONDS)
      )
      expect(url.searchParams.get("X-Amz-Signature")).toBeTruthy()
      expect(url.searchParams.get("response-content-disposition")).toContain(
        "organizer.stl"
      )
      expect(access.expires_in).toBe(300)
    }
  })

  it("requires R2 configuration in production and uses local storage otherwise", () => {
    expect(isR2Configured({})).toBe(false)
    expect(() =>
      getManufacturingStorage({ NODE_ENV: "production" } as NodeJS.ProcessEnv)
    ).toThrow(/not configured/)
    expect(
      getManufacturingStorage({ NODE_ENV: "development" } as NodeJS.ProcessEnv)
        .kind
    ).toBe("local")
    expect(
      getManufacturingStorage({
        NODE_ENV: "production",
        R2_ACCOUNT_ID: "account123",
        R2_ACCESS_KEY_ID: "key",
        R2_SECRET_ACCESS_KEY: "secret",
        R2_BUCKET: "ica-private",
      } as NodeJS.ProcessEnv).kind
    ).toBe("r2")
  })
})
