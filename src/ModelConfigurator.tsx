import '@google/model-viewer'
import type { ModelViewerElement, RGBA } from '@google/model-viewer'
import { createElement, useEffect, useRef, useState } from 'react'
import { media } from './media'

type Material = NonNullable<ModelViewerElement['model']>['materials'][number]
type Finish = 'original' | 'matte' | 'polished'
type OriginalMaterial = {
  color: RGBA
  texture: NonNullable<Material['pbrMetallicRoughness']['baseColorTexture']>['texture']
  metalness: number
  roughness: number
}

const swatches = [
  { name: 'Lime', value: '#c5e86c' },
  { name: 'Coral', value: '#ee785f' },
  { name: 'Ice', value: '#91c8ea' },
  { name: 'Ink', value: '#303944' },
]

const selectClass = 'w-44 rounded-md border border-bg/25 bg-white px-3 py-2 text-base text-bg'
const textButton = 'min-h-11 text-sm underline decoration-bg/40 underline-offset-4 hover:decoration-accent'
const row = 'flex items-center justify-between gap-4 border-t border-bg/15 py-3 text-sm'

function ModelConfigurator() {
  const viewerRef = useRef<ModelViewerElement>(null)
  const originals = useRef<OriginalMaterial[]>([])
  const [materials, setMaterials] = useState<string[]>([])
  const [selected, setSelected] = useState(0)
  const [colors, setColors] = useState<Record<number, string>>({})
  const [finishes, setFinishes] = useState<Record<number, Finish>>({})
  const [rotating, setRotating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const viewer = viewerRef.current
    if (!viewer) return

    function onLoad() {
      const model = viewer?.model
      if (!model?.materials.length) {
        console.error('Loaded model has no configurable materials')
        setError('This model has no configurable materials.')
        return
      }
      originals.current = model.materials.map(({ pbrMetallicRoughness: pbr }) => ({
        color: [...pbr.baseColorFactor],
        texture: pbr.baseColorTexture?.texture ?? null,
        metalness: pbr.metallicFactor,
        roughness: pbr.roughnessFactor,
      }))
      setMaterials(model.materials.map((material, index) => material.name || `Material ${index + 1}`))
      setError(null)
    }

    function onError(event: Event) {
      console.error('Unable to load the sample 3D model', event)
      setError('The 3D model could not load. Close the viewer and try again. Your browser needs WebGL support.')
    }

    viewer.addEventListener('load', onLoad)
    viewer.addEventListener('error', onError)
    if (viewer.loaded) onLoad()
    return () => {
      viewer.removeEventListener('load', onLoad)
      viewer.removeEventListener('error', onError)
    }
  }, [])

  function configure(change: (material: Material) => void) {
    const material = viewerRef.current?.model?.materials[selected]
    if (!material) {
      console.error('Selected model material is unavailable', selected)
      setError('The selected material is unavailable. Close the viewer and try again.')
      return
    }
    change(material)
  }

  function changeColor(value: string) {
    configure(material => {
      material.pbrMetallicRoughness.baseColorTexture?.setTexture(null)
      material.pbrMetallicRoughness.setBaseColorFactor(value)
      setColors(current => ({ ...current, [selected]: value }))
    })
  }

  function changeFinish(finish: Finish) {
    configure(material => {
      const original = originals.current[selected]
      const pbr = material.pbrMetallicRoughness
      pbr.setMetallicFactor(finish === 'original' ? original.metalness : finish === 'polished' ? 0.85 : 0)
      pbr.setRoughnessFactor(finish === 'original' ? original.roughness : finish === 'polished' ? 0.15 : 0.85)
      setFinishes(current => ({ ...current, [selected]: finish }))
    })
  }

  function reset() {
    const viewer = viewerRef.current
    viewer?.model?.materials.forEach((material, index) => {
      const original = originals.current[index]
      material.pbrMetallicRoughness.setBaseColorFactor(original.color)
      material.pbrMetallicRoughness.baseColorTexture?.setTexture(original.texture)
      material.pbrMetallicRoughness.setMetallicFactor(original.metalness)
      material.pbrMetallicRoughness.setRoughnessFactor(original.roughness)
    })
    if (viewer) {
      viewer.cameraOrbit = '30deg 70deg auto'
      viewer.fieldOfView = 'auto'
      viewer.jumpCameraToGoal()
    }
    setColors({})
    setFinishes({})
    setSelected(0)
    setRotating(false)
  }

  const ready = materials.length > 0 && !error

  return (
    <div>
      {createElement('model-viewer', {
        ref: viewerRef,
        src: media.model,
        poster: media.modelPoster,
        alt: 'Interactive open-source toy car. Drag to orbit, scroll or pinch to zoom; arrow keys rotate.',
        'camera-controls': true,
        'camera-orbit': '30deg 70deg auto',
        'auto-rotate': rotating,
        'shadow-intensity': '1',
        'environment-image': 'neutral',
        'touch-action': 'pan-y',
        loading: 'eager',
      })}
      {!ready && !error && <p className="p-5 text-sm" role="status">Loading the sample model…</p>}
      {error && <p className="m-4 rounded-md border border-red-700/40 bg-red-100 p-4 text-sm text-red-900" role="alert">{error}</p>}
      <div className="px-5 pb-5">
        <p className="mb-5 text-center text-xs text-bg/70">Drag to orbit / Scroll or pinch to zoom / Arrow keys to rotate</p>
        <fieldset disabled={!ready} className="disabled:opacity-60">
          <legend className="mb-3 text-lg font-semibold tracking-tight">Make it yours</legend>
          <div className={row}>
            <label htmlFor="material">Surface to edit</label>
            <select id="material" className={selectClass} aria-describedby="surface-help" value={selected} onChange={event => setSelected(Number(event.target.value))}>
              {!materials.length && <option value="0">Loading…</option>}
              {materials.map((name, index) => <option key={index} value={index}>{name}</option>)}
            </select>
          </div>
          <p id="surface-help" className="my-2 text-xs text-bg/70 [overflow-wrap:anywhere]" aria-live="polite">
            {ready ? (
              <>Editing <strong>{materials[selected]}</strong>. Colour and finish apply only to this surface.</>
            ) : 'Choose a surface, then change its colour or finish.'}
          </p>
          <div className={row}>
            <span id="color-label">Colour</span>
            <div className="flex gap-1" role="group" aria-labelledby="color-label">
              {swatches.map(swatch => (
                <button
                  key={swatch.name}
                  className="size-11 rounded-md border border-bg/30 transition hover:scale-105 aria-pressed:outline-2 aria-pressed:outline-offset-2 aria-pressed:outline-bg"
                  style={{ backgroundColor: swatch.value }}
                  aria-label={swatch.name}
                  aria-pressed={colors[selected] === swatch.value}
                  onClick={() => changeColor(swatch.value)}
                />
              ))}
            </div>
          </div>
          <p className="mb-3 mt-2 text-xs text-bg/70">
            Swatches replace the original colour texture. Lighting and transparency affect the rendered shade.
          </p>
          <div className={row}>
            <label htmlFor="finish">Finish</label>
            <select id="finish" className={selectClass} value={finishes[selected] ?? 'original'} onChange={event => {
              const value = event.target.value
              if (value === 'original' || value === 'matte' || value === 'polished') changeFinish(value)
            }}>
              <option value="original">Original</option>
              <option value="matte">Matte</option>
              <option value="polished">Polished</option>
            </select>
          </div>
          <div className="mt-2 flex justify-between gap-4">
            <button className={textButton} aria-pressed={rotating} onClick={() => setRotating(current => !current)}>
              {rotating ? 'Stop rotation' : 'Auto rotate'}
            </button>
            <button className={textButton} onClick={reset}>Reset model</button>
          </div>
        </fieldset>
      </div>
    </div>
  )
}

export default ModelConfigurator
