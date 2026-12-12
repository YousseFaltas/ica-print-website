const BYTES_PER_MB = 1_000_000

export function formatFileSize(bytes: number) {
  if (bytes >= BYTES_PER_MB) {
    return `${(bytes / BYTES_PER_MB).toLocaleString(undefined, {
      maximumFractionDigits: 2,
    })} MB`
  }

  if (bytes >= 1_000) {
    return `${(bytes / 1_000).toLocaleString(undefined, {
      maximumFractionDigits: 2,
    })} KB`
  }

  return `${bytes} B`
}
