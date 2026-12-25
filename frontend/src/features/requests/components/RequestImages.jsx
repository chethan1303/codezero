import { useState } from 'react'
import { Dialog } from '@base-ui/react/dialog'
import { X } from 'lucide-react'

function getSecureImageUrl(value) {
  if (typeof value !== 'string') return undefined

  try {
    const url = new URL(value)
    return url.protocol === 'https:' ? url.href : undefined
  } catch {
    return undefined
  }
}

export function RequestImages({ images }) {
  const [preview, setPreview] = useState(null)

  if (!Array.isArray(images) || images.length === 0) return null

  return (
    <Dialog.Root
      open={Boolean(preview)}
      onOpenChange={(open) => {
        if (!open) setPreview(null)
      }}
    >
      <section aria-label="Problem images" className="mt-4">
        <h4 className="mb-2 text-sm font-semibold text-slate-800">Problem images</h4>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {images.map((image, index) => {
            const imageUrl = image.status === 'Uploaded'
              ? getSecureImageUrl(image.secureUrl)
              : undefined

            return (
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50" key={image._id || index}>
                {imageUrl ? (
                  <Dialog.Trigger
                    aria-label={`Preview problem image ${index + 1}`}
                    className="block w-full cursor-zoom-in"
                    onClick={() => setPreview({ imageUrl, index })}
                    type="button"
                  >
                    <img
                      alt={`Problem image ${index + 1}`}
                      className="aspect-square w-full object-cover transition hover:opacity-90"
                      decoding="async"
                      loading="lazy"
                      src={imageUrl}
                    />
                  </Dialog.Trigger>
                ) : (
                  <p
                    className="flex aspect-square items-center justify-center p-3 text-center text-xs text-slate-500"
                    role={image.status === 'Failed' ? 'alert' : 'status'}
                  >
                    {image.status === 'Failed'
                      ? `Image ${index + 1} upload failed`
                      : `Image ${index + 1}: ${image.status || 'Unavailable'}`}
                  </p>
                )}
              </div>
            )
          })}
        </div>
      </section>

      {preview && (
        <Dialog.Portal>
          <Dialog.Backdrop className="fixed inset-0 z-[100] bg-slate-950/70 backdrop-blur-sm" />
          <Dialog.Popup className="fixed left-1/2 top-1/2 z-[101] w-[min(92vw,56rem)] -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-white/20 bg-white p-3 shadow-2xl outline-none sm:p-5">
            <Dialog.Title className="sr-only">
              Problem image {preview.index + 1} preview
            </Dialog.Title>
            <button
              aria-label="Close image preview"
              className="absolute right-3 top-3 z-10 rounded-full bg-white/90 p-2 text-slate-700 shadow transition hover:bg-white"
              onClick={() => setPreview(null)}
              type="button"
            >
              <X aria-hidden="true" className="size-5" />
            </button>
            <img
              alt={`Problem image ${preview.index + 1}`}
              className="mx-auto max-h-[82vh] w-full rounded-xl object-contain"
              src={preview.imageUrl}
            />
          </Dialog.Popup>
        </Dialog.Portal>
      )}
    </Dialog.Root>
  )
}
