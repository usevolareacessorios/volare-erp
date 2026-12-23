"use client"

import { useEffect, useRef, useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { ImagePlus, Star, Trash2, UploadCloud } from "lucide-react"

export type PendingPhoto = { key: string; file: File; preview: string }

interface Props {
  photos: PendingPhoto[]
  onChange: (update: (prev: PendingPhoto[]) => PendingPhoto[]) => void
  disabled?: boolean
}

const MAX_SIZE = 5 * 1024 * 1024

/** Escolha de fotos antes de o produto existir. O envio acontece depois do cadastro. */
export function ProductPhotoPicker({ photos, onChange, disabled = false }: Props) {
  const [error, setError] = useState("")
  const inputRef = useRef<HTMLInputElement>(null)

  // Libera as prévias da memória ao sair da tela
  const photosRef = useRef(photos)
  useEffect(() => { photosRef.current = photos }, [photos])
  useEffect(() => () => photosRef.current.forEach((p) => URL.revokeObjectURL(p.preview)), [])

  function addFiles(files: FileList | null) {
    if (disabled || !files) return
    setError("")
    const added: PendingPhoto[] = []
    for (const file of Array.from(files)) {
      if (!file.type.startsWith("image/")) {
        setError("Apenas imagens são permitidas.")
      } else if (file.size > MAX_SIZE) {
        setError(`"${file.name}" passa de 5 MB e não foi incluída.`)
      } else {
        added.push({ key: crypto.randomUUID(), file, preview: URL.createObjectURL(file) })
      }
    }
    if (added.length > 0) onChange((prev) => [...prev, ...added])
  }

  function remove(photo: PendingPhoto) {
    URL.revokeObjectURL(photo.preview)
    onChange((prev) => prev.filter((p) => p.key !== photo.key))
  }

  // A primeira foto enviada vira a principal
  function makePrimary(photo: PendingPhoto) {
    onChange((prev) => [photo, ...prev.filter((p) => p.key !== photo.key)])
  }

  return (
    <Card>
      <CardHeader><CardTitle className="text-sm">Fotos do produto</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          aria-label="Escolher fotos do produto"
          onChange={(e) => { addFiles(e.target.files); e.target.value = "" }}
        />

        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => { e.preventDefault(); addFiles(e.dataTransfer.files) }}
        >
          {photos.length === 0 ? (
            <button
              type="button"
              disabled={disabled}
              onClick={() => inputRef.current?.click()}
              className="w-full border-2 border-dashed border-border rounded-lg p-6 flex flex-col items-center gap-2 text-center hover:bg-[var(--hover-bg)] transition-colors"
            >
              <UploadCloud className="w-7 h-7 text-muted-foreground" />
              <span className="text-sm text-muted-foreground">
                Arraste imagens aqui ou <span className="text-primary font-medium underline">clique para selecionar</span>
              </span>
              <span className="text-xs text-muted-foreground">PNG, JPG, WEBP — máx. 5 MB cada</span>
            </button>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-3">
              {photos.map((photo, index) => (
                <div key={photo.key} className="relative rounded-lg overflow-hidden border border-border aspect-square bg-muted">
                  {/* Prévia local (blob:), que o next/image não otimiza */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={photo.preview} alt={photo.file.name} className="w-full h-full object-cover" />
                  <div className="absolute top-1 left-1">
                    {index === 0 ? (
                      <span title="Foto principal" className="block bg-[var(--color-gold-500)] text-white rounded-full p-1">
                        <Star className="w-3.5 h-3.5 fill-white" />
                      </span>
                    ) : (
                      <button
                        type="button"
                        title="Definir como principal"
                        aria-label="Definir como principal"
                        disabled={disabled}
                        onClick={() => makePrimary(photo)}
                        className="block bg-black/50 hover:bg-black/70 text-white rounded-full p-1 transition-colors"
                      >
                        <Star className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    title="Remover"
                    aria-label="Remover foto"
                    disabled={disabled}
                    onClick={() => remove(photo)}
                    className="absolute top-1 right-1 bg-black/50 hover:bg-red-500 text-white rounded-full p-1 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
              <button
                type="button"
                disabled={disabled}
                onClick={() => inputRef.current?.click()}
                className="aspect-square rounded-lg border-2 border-dashed border-border flex flex-col items-center justify-center gap-1 text-muted-foreground hover:bg-[var(--hover-bg)] transition-colors"
              >
                <ImagePlus className="w-5 h-5" />
                <span className="text-xs">Adicionar</span>
              </button>
            </div>
          )}
        </div>

        {error && <p className="text-xs text-destructive">{error}</p>}
        {photos.length > 0 && (
          <p className="text-xs text-muted-foreground">
            A foto com a estrela dourada é a principal. As fotos são enviadas ao cadastrar o produto.
          </p>
        )}
      </CardContent>
    </Card>
  )
}
