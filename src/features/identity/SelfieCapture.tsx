import { useCallback, useEffect, useRef, useState } from 'react'
import { Camera, RotateCcw } from 'lucide-react'
import { btnOutline, btnPrimary } from '@/components/ui/buttons'

interface SelfieCaptureProps {
  value: Blob | null
  onChange: (selfie: Blob | null) => void
}

/**
 * Takes the selfie live with the device camera. There is deliberately no file picker:
 * the photo must be taken now, not chosen from the gallery.
 */
export function SelfieCapture({ value, onChange }: SelfieCaptureProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const [cameraOn, setCameraOn] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [preview, setPreview] = useState<string | null>(null)

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    setCameraOn(false)
  }, [])

  useEffect(() => stopCamera, [stopCamera])

  useEffect(() => {
    if (!value) {
      setPreview(null)
      return
    }
    const url = URL.createObjectURL(value)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [value])

  async function startCamera() {
    setError(null)
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Votre navigateur ne permet pas d’utiliser la caméra. Ouvrez cette page sur un téléphone ou un navigateur récent.')
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false })
      streamRef.current = stream
      setCameraOn(true)
      onChange(null)
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          void videoRef.current.play()
        }
      })
    } catch {
      setError('Accès à la caméra refusé. Autorisez la caméra dans votre navigateur puis réessayez.')
    }
  }

  function takePhoto() {
    const video = videoRef.current
    if (!video || video.videoWidth === 0) return
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    canvas.getContext('2d')?.drawImage(video, 0, 0, canvas.width, canvas.height)
    canvas.toBlob(
      (blob) => {
        if (!blob) return
        onChange(blob)
        stopCamera()
      },
      'image/jpeg',
      0.9
    )
  }

  return (
    <div className="space-y-3">
      <div className="relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-2xl bg-[var(--chart-track)]">
        {cameraOn && <video ref={videoRef} playsInline muted className="h-full w-full -scale-x-100 object-cover" />}
        {!cameraOn && preview && <img src={preview} alt="Votre selfie" className="h-full w-full object-cover" />}
        {!cameraOn && !preview && (
          <p className="flex flex-col items-center gap-2 px-6 text-center text-sm text-[var(--color-text-muted)]">
            <Camera size={28} aria-hidden />
            Visage bien éclairé, de face, sans lunettes de soleil ni casquette.
          </p>
        )}
      </div>

      {error && (
        <p role="alert" className="text-sm text-[var(--color-danger)]">
          {error}
        </p>
      )}

      <div className="flex flex-wrap gap-3">
        {cameraOn ? (
          <>
            <button type="button" onClick={takePhoto} className={btnPrimary}>
              <Camera size={16} aria-hidden />
              Prendre la photo
            </button>
            <button type="button" onClick={stopCamera} className={btnOutline}>
              Annuler
            </button>
          </>
        ) : (
          <button type="button" onClick={() => void startCamera()} className={value ? btnOutline : btnPrimary}>
            {value ? <RotateCcw size={16} aria-hidden /> : <Camera size={16} aria-hidden />}
            {value ? 'Reprendre la photo' : 'Ouvrir la caméra'}
          </button>
        )}
      </div>
    </div>
  )
}
