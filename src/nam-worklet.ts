import { NeuralAmpModelerCore } from '@hpcc-js/wasm-nam-core'
import type { NeuralAmpModel } from '@hpcc-js/wasm-nam-core'

declare const sampleRate: number
declare const currentTime: number
declare class AudioWorkletProcessor {
  constructor(options: { processorOptions: { model: string } })
  readonly port: MessagePort
}
declare function registerProcessor(name: string, processor: typeof AudioWorkletProcessor): void

export type NamMessage =
  | { type: 'ready'; sampleRate: number }
  | { type: 'level'; peak: number }
  | { type: 'error'; message: string }

class NamProcessor extends AudioWorkletProcessor {
  private model: NeuralAmpModel | undefined
  private disposed = false
  private input = new Float32Array(128)
  private lastMeterTime = 0

  constructor(options: { processorOptions: { model: string } }) {
    super(options)
    this.port.onmessage = () => this.dispose()
    void this.initialize(options.processorOptions.model)
  }

  private async initialize(json: string) {
    try {
      const nam = await NeuralAmpModelerCore.load()
      if (this.disposed) return
      this.model = nam.loadModel(json, { prewarm: false })
      if (this.model.inputChannels() !== 1 || this.model.outputChannels() !== 1) {
        throw new Error('This live demo supports mono NAM models only.')
      }
      const expected = this.model.expectedSampleRate()
      if (expected > 0 && expected !== sampleRate) {
        throw new Error(`This model needs ${expected} Hz; the audio context uses ${sampleRate} Hz.`)
      }
      this.model.reset(sampleRate, 128)
      this.model.prewarm()
      this.port.postMessage({ type: 'ready', sampleRate } satisfies NamMessage)
    } catch (error) {
      this.fail(error)
    }
  }

  private dispose() {
    this.disposed = true
    this.model?.delete()
    this.model = undefined
    NeuralAmpModelerCore.unload()
  }

  private fail(error: unknown) {
    console.error('NAM audio processing failed', error)
    this.port.postMessage({
      type: 'error',
      message: error instanceof Error ? error.message : 'The NAM model could not be processed.',
    } satisfies NamMessage)
    this.dispose()
  }

  process(inputs: Float32Array[][], outputs: Float32Array[][]) {
    const output = outputs[0]?.[0]
    if (!output) return !this.disposed
    output.fill(0)
    if (!this.model || this.disposed) return !this.disposed
    try {
      if (output.length !== this.input.length) {
        this.input = new Float32Array(output.length)
        this.model.reset(sampleRate, output.length)
      }
      this.input.fill(0)
      const input = inputs[0]?.[0]
      if (input) this.input.set(input)
      const processed = this.model.process(this.input, output.length)
      let peak = 0
      for (let frame = 0; frame < output.length; frame++) {
        const value = processed[frame]
        if (!Number.isFinite(value)) throw new Error('The model produced invalid audio. Processing stopped.')
        peak = Math.max(peak, Math.abs(value))
        output[frame] = Math.max(-1, Math.min(1, value))
      }
      if (currentTime - this.lastMeterTime >= 0.1) {
        this.lastMeterTime = currentTime
        this.port.postMessage({ type: 'level', peak } satisfies NamMessage)
      }
      return true
    } catch (error) {
      output.fill(0)
      this.fail(error)
      return false
    }
  }
}

registerProcessor('nam-live', NamProcessor)
