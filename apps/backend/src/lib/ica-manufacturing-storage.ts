import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3"
import { getSignedUrl } from "@aws-sdk/s3-request-presigner"
import { MedusaError } from "@medusajs/framework/utils"
import { mkdir, readFile, unlink, writeFile } from "fs/promises"
import path from "path"
import { assertSafeObjectKey } from "./ica-manufacturing"

export const DOWNLOAD_URL_TTL_SECONDS = 5 * 60

export type DownloadAccess =
  | { type: "url"; url: string; expires_in: number }
  | { type: "file"; content: Buffer }

export interface ManufacturingStorage {
  readonly kind: "r2" | "local"
  put(key: string, content: Buffer): Promise<void>
  remove(key: string): Promise<void>
  download(key: string, fileName: string): Promise<DownloadAccess>
}

function contentDisposition(fileName: string) {
  const safe = fileName.replace(/["\r\n\\]/g, "_")
  return `attachment; filename="${safe}"`
}

export function r2Endpoint(env: NodeJS.ProcessEnv = process.env): string | null {
  if (env.R2_ENDPOINT) {
    return env.R2_ENDPOINT.replace(/\/+$/, "")
  }
  if (env.R2_ACCOUNT_ID) {
    return `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`
  }
  return null
}

export function isR2Configured(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(
    r2Endpoint(env) &&
      env.R2_ACCESS_KEY_ID &&
      env.R2_SECRET_ACCESS_KEY &&
      env.R2_BUCKET
  )
}

export class R2ManufacturingStorage implements ManufacturingStorage {
  readonly kind = "r2" as const
  private readonly client: S3Client

  constructor(
    private readonly bucket: string,
    client: S3Client
  ) {
    this.client = client
  }

  static fromEnv(env: NodeJS.ProcessEnv = process.env) {
    const endpoint = r2Endpoint(env)
    if (!endpoint || !isR2Configured(env)) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "Private manufacturing storage is not configured. Set the R2 environment variables."
      )
    }
    const client = new S3Client({
      region: "auto",
      endpoint,
      credentials: {
        accessKeyId: env.R2_ACCESS_KEY_ID as string,
        secretAccessKey: env.R2_SECRET_ACCESS_KEY as string,
      },
    })
    return new R2ManufacturingStorage(env.R2_BUCKET as string, client)
  }

  async put(key: string, content: Buffer) {
    assertSafeObjectKey(key)
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: content,
        ContentType: "model/stl",
      })
    )
  }

  async remove(key: string) {
    assertSafeObjectKey(key)
    await this.client.send(
      new DeleteObjectCommand({ Bucket: this.bucket, Key: key })
    )
  }

  async download(key: string, fileName: string): Promise<DownloadAccess> {
    assertSafeObjectKey(key)
    const url = await getSignedUrl(
      this.client,
      new GetObjectCommand({
        Bucket: this.bucket,
        Key: key,
        ResponseContentDisposition: contentDisposition(fileName),
        ResponseContentType: "application/octet-stream",
      }),
      { expiresIn: DOWNLOAD_URL_TTL_SECONDS }
    )
    return { type: "url", url, expires_in: DOWNLOAD_URL_TTL_SECONDS }
  }
}

export class LocalManufacturingStorage implements ManufacturingStorage {
  readonly kind = "local" as const

  constructor(private readonly root: string) {}

  private filePath(key: string) {
    assertSafeObjectKey(key)
    const resolved = path.resolve(this.root, key)
    if (!resolved.startsWith(path.resolve(this.root) + path.sep)) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Invalid manufacturing storage key"
      )
    }
    return resolved
  }

  async put(key: string, content: Buffer) {
    const target = this.filePath(key)
    await mkdir(path.dirname(target), { recursive: true })
    await writeFile(target, content, { flag: "wx" })
  }

  async remove(key: string) {
    await unlink(this.filePath(key)).catch(() => undefined)
  }

  async download(key: string): Promise<DownloadAccess> {
    const content = await readFile(this.filePath(key)).catch(() => null)
    if (!content) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        "The STL file for this revision was not found in storage"
      )
    }
    return { type: "file", content }
  }
}

export function localStorageRoot(env: NodeJS.ProcessEnv = process.env) {
  return path.resolve(
    env.ICA_MANUFACTURING_LOCAL_DIR ||
      path.join(process.cwd(), "private-manufacturing")
  )
}

export function getManufacturingStorage(
  env: NodeJS.ProcessEnv = process.env
): ManufacturingStorage {
  if (isR2Configured(env)) {
    return R2ManufacturingStorage.fromEnv(env)
  }
  if (env.NODE_ENV === "production") {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "Private manufacturing storage is not configured. Set R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY and R2_BUCKET."
    )
  }
  return new LocalManufacturingStorage(localStorageRoot(env))
}
