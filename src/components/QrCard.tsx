import { useEffect, useRef, useState } from 'react'
import QRCode from 'qrcode'
import { Download, Copy, Check } from 'lucide-react'
import { downloadDataUrl, downloadText } from '../lib/qr'
import { Button } from './ui'

interface QrCardProps {
  value: string
  filenameBase: string
  title: string
  subtitle?: string
}

const QR_OPTIONS = {
  width: 1024,
  margin: 2,
  errorCorrectionLevel: 'M' as const,
  color: { dark: '#0b0910', light: '#ffffff' },
}

export default function QrCard({ value, filenameBase, title, subtitle }: QrCardProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!canvasRef.current || !value) return
    QRCode.toCanvas(canvasRef.current, value, QR_OPTIONS).catch(() =>
      setError('Could not render QR preview.')
    )
  }, [value])

  const handleDownloadPng = async () => {
    const dataUrl = await QRCode.toDataURL(value, QR_OPTIONS)
    downloadDataUrl(dataUrl, `${filenameBase}.png`)
  }

  const handleDownloadSvg = async () => {
    const svg = await QRCode.toString(value, { ...QR_OPTIONS, type: 'svg' })
    downloadText(svg, `${filenameBase}.svg`, 'image/svg+xml')
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      setError('Could not copy the link.')
    }
  }

  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-night-600 bg-night-800/60 p-5">
      <div className="text-center">
        <p className="font-semibold text-white">{title}</p>
        {subtitle && <p className="mt-0.5 text-xs text-brand-200/50">{subtitle}</p>}
      </div>
      <div className="rounded-xl bg-white p-2">
        <canvas ref={canvasRef} className="h-40 w-40" />
      </div>
      {error && <p className="text-xs text-red-300">{error}</p>}
      <div className="flex flex-wrap items-center justify-center gap-2">
        <Button variant="secondary" onClick={handleDownloadPng} className="px-3 py-2 text-xs">
          <Download size={14} /> PNG
        </Button>
        <Button variant="secondary" onClick={handleDownloadSvg} className="px-3 py-2 text-xs">
          <Download size={14} /> SVG
        </Button>
        <Button variant="ghost" onClick={handleCopy} className="px-3 py-2 text-xs">
          {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? 'Copied' : 'Copy link'}
        </Button>
      </div>
    </div>
  )
}
