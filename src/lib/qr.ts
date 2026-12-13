import { publicBaseUrl } from './supabase'

export interface QrTargetOptions {
  slug: string
  tableCode?: string
  baseUrl?: string
}

export function buildQrTarget({ slug, tableCode, baseUrl }: QrTargetOptions): string {
  const base = (baseUrl ?? publicBaseUrl()).replace(/\/+$/, '')
  const medium = tableCode ? 'table' : 'restaurant'
  const path = tableCode ? `/r/${slug}/t/${tableCode}` : `/r/${slug}`
  return `${base}${path}?src=qr&utm_source=qr&utm_medium=${medium}&utm_campaign=${slug}`
}

export function downloadDataUrl(dataUrl: string, filename: string): void {
  const link = document.createElement('a')
  link.href = dataUrl
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
}

export function downloadText(content: string, filename: string, mime: string): void {
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  downloadDataUrl(url, filename)
  URL.revokeObjectURL(url)
}
