import { useEffect, useRef, useState } from 'react'
import type { NamMessage } from './nam-worklet'
import workletUrl from './nam-worklet.ts?worker&url'

type AudioSession = {
  context: AudioContext
  stream?: MediaStream
  source?: MediaStreamAudioSourceNode
  processor?: AudioWorkletNode
  gain?: GainNode
  limiter?: DynamicsCompressorNode
  cancelInitialization?: () => void
}

const maxModelBytes = 20 * 1024 * 1024

function readModel(json: string): { sampleRate: number } {
  const model: unknown = JSON.parse(json)
  if (typeof model !== 'object' || model === null ||
    !('architecture' in model) || typeof model.architecture !== 'string' ||
    !('config' in model) || typeof model.config !== 'object' || model.config === null ||
    !('weights' in model) || !Array.isArray(model.weights) ||
    !model.weights.length || !model.weights.every(value => typeof value === 'number' && Number.isFinite(value))) {
    throw new Error('Choose a valid NAM model with architecture, config, and numeric weights.')
  }
  const rate = 'sample_rate' in model ? model.sample_rate : 48000
  if (typeof rate !== 'number' || !Number.isInteger(rate) || rate < 8000 || rate > 192000) {
    throw new Error('The model sample_rate must be between 8000 and 192000 Hz.')
  }
  return { sampleRate: rate }
}

async function closeSession(session: AudioSession) {
  session.cancelInitialization?.()
  session.stream?.getTracks().forEach(track => track.stop())
  session.source?.disconnect()
  session.processor?.port.postMessage({ type: 'dispose' })
  session.processor?.disconnect()
  session.gain?.disconnect()
  session.limiter?.disconnect()
  if (session.context.state !== 'closed') await session.context.close()
  session.processor?.port.close()
}

function LiveAudio() {
  const sessionRef = useRef<AudioSession | null>(null)
  const generation = useRef(0)
  const [modelFile, setModelFile] = useState<File | null>(null)
  const [status, setStatus] = useState<'idle' | 'starting' | 'live'>('idle')
  const [error, setError] = useState<string | null>(null)
  const [volume, setVolume] = useState(10)
  const [peak, setPeak] = useState(0)
  const [rate, setRate] = useState<number | null>(null)
  const busy = status !== 'idle'

  useEffect(() => () => {
    generation.current++
    const session = sessionRef.current
    sessionRef.current = null
    if (session) void closeSession(session).catch(error => console.error('Unable to close NAM audio session', error))
  }, [])

  async function stop() {
    generation.current++
    const session = sessionRef.current
    sessionRef.current = null
    setStatus('idle')
    setPeak(0)
    if (session) {
      try {
        await closeSession(session)
      } catch (error) {
        console.error('Unable to stop NAM audio', error)
        setError('Audio cleanup failed. Reload the page to release audio resources.')
      }
    }
  }

  async function start() {
    if (sessionRef.current) return
    setError(null)
    setStatus('starting')
    const id = ++generation.current
    let session: AudioSession | undefined
    try {
      if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia || !window.AudioWorkletNode) {
        throw new Error('Live audio requires HTTPS or localhost and a browser with AudioWorklet support.')
      }
      if (modelFile && (modelFile.size > maxModelBytes || !modelFile.name.toLowerCase().endsWith('.nam'))) {
        throw new Error('Choose a .nam file no larger than 20 MB.')
      }
      const json = modelFile ? await modelFile.text() : await fetch(`${import.meta.env.BASE_URL}audio/demo.nam`).then(response => {
        if (!response.ok) throw new Error(`Unable to load the demo model (HTTP ${response.status}).`)
        return response.text()
      })
      if (id !== generation.current) return
      const { sampleRate } = readModel(json)
      const context = new AudioContext({ sampleRate, latencyHint: 'interactive' })
      session = { context }
      sessionRef.current = session
      await context.resume()
      if (id !== generation.current) return
      await context.audioWorklet.addModule(workletUrl)
      if (id !== generation.current) return
      const processor = new AudioWorkletNode(context, 'nam-live', {
        numberOfInputs: 1,
        numberOfOutputs: 1,
        outputChannelCount: [1],
        channelCount: 1,
        channelCountMode: 'explicit',
        processorOptions: { model: json },
      })
      session.processor = processor
      const activeSession = session
      await new Promise<void>((resolve, reject) => {
        const timeout = window.setTimeout(() => reject(new Error('NAM initialization timed out. Try a smaller model.')), 30000)
        activeSession.cancelInitialization = () => {
          window.clearTimeout(timeout)
          reject(new DOMException('Audio initialization cancelled.', 'AbortError'))
        }
        processor.onprocessorerror = () => {
          window.clearTimeout(timeout)
          reject(new Error('The audio processor stopped unexpectedly.'))
          if (id === generation.current) {
            setError('The audio processor stopped unexpectedly.')
            void stop()
          }
        }
        processor.port.onmessage = (event: MessageEvent<NamMessage>) => {
          if (event.data.type === 'ready') {
            window.clearTimeout(timeout)
            if (id === generation.current) setRate(event.data.sampleRate)
            resolve()
          } else if (event.data.type === 'error') {
            window.clearTimeout(timeout)
            reject(new Error(event.data.message))
            if (id === generation.current) {
              setError(event.data.message)
              void stop()
            }
          } else if (id === generation.current) {
            setPeak(event.data.peak)
          }
        }
      })
      session.cancelInitialization = undefined
      if (id !== generation.current) return
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      })
      if (id !== generation.current) {
        stream.getTracks().forEach(track => track.stop())
        return
      }
      session.stream = stream
      stream.getAudioTracks().forEach(track => track.addEventListener('ended', () => {
        if (id === generation.current) {
          setError('The audio input disconnected. Select Start live audio to try again.')
          void stop()
        }
      }))
      session.source = context.createMediaStreamSource(stream)
      session.gain = context.createGain()
      session.gain.gain.value = volume / 100
      const limiter = context.createDynamicsCompressor()
      session.limiter = limiter
      limiter.threshold.value = -6
      limiter.knee.value = 0
      limiter.ratio.value = 20
      limiter.attack.value = 0.003
      limiter.release.value = 0.1
      session.source.connect(processor)
      processor.connect(session.gain)
      session.gain.connect(limiter)
      limiter.connect(context.destination)
      setStatus('live')
    } catch (error) {
      if (id !== generation.current) return
      console.error('Unable to start live NAM audio', error)
      setError(error instanceof Error ? error.message : 'Live audio could not start.')
      await stop()
    }
  }

  return (
    <section id="audio" aria-labelledby="audio-title" className="border-t border-line bg-surface py-24">
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
      <p className="text-sm font-medium text-accent-text">04 · Sound · Neural amp modeler</p>
      <h2 id="audio-title" className="mt-3 text-4xl font-semibold tracking-tight text-balance sm:text-5xl">The sound studio.</h2>
      <div className="mt-10 grid gap-10 lg:grid-cols-2">
        <div className="space-y-4 text-muted">
          <h3 className="text-2xl font-semibold tracking-tight text-fg">Find your sound.</h3>
          <p>Stream your microphone or audio-interface input through a NAM amp model.
            Processing stays in your browser. Nothing is recorded or uploaded.</p>
          <p className="text-amber-300">Use headphones, start quietly, and avoid speakers:
            live monitoring can cause feedback. For guitar, use an audio interface.</p>
          <p className="text-sm">Demo: upstream Test LSTM, a small clean-amp test model by Steve Atkinson.{' '}
            <a className="underline" href="https://github.com/sdatkinson/NeuralAmpModelerCore/blob/main/example_models/lstm.nam">Source</a>{' / '}
            <a className="underline" href={`${import.meta.env.BASE_URL}audio/LICENSE.txt`}>MIT license</a>.
          </p>
        </div>
        <div className="flex min-w-0 flex-col gap-3 rounded-lg border border-line bg-panel p-6 text-sm">
          <label htmlFor="nam-file">Use your own NAM model (optional, mono, up to 20 MB)</label>
          <input id="nam-file" className="w-full min-w-0 max-w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-panel-hover file:px-4 file:py-2 file:text-fg" type="file" accept=".nam" disabled={busy} onChange={event => {
            setModelFile(event.target.files?.[0] ?? null)
            setError(null)
          }} />
          <p className="m-0 [overflow-wrap:anywhere]">Selected: {modelFile?.name ?? 'Test LSTM demo'}</p>
          {modelFile && <button disabled={busy} className="min-h-11 text-sm underline decoration-line-strong underline-offset-4 hover:decoration-accent disabled:opacity-50" onClick={() => {
            setModelFile(null)
            const input = document.getElementById('nam-file')
            if (input instanceof HTMLInputElement) input.value = ''
          }}>Use demo model</button>}
          <label htmlFor="nam-volume">Output volume: {volume}%</label>
          <input id="nam-volume" className="w-full accent-accent" type="range" min="0" max="100" disabled={status === 'starting'} value={volume} onChange={event => {
            const value = Number(event.target.value)
            setVolume(value)
            const session = sessionRef.current
            session?.gain?.gain.setTargetAtTime(value / 100, session.context.currentTime, 0.02)
          }} />
          <label htmlFor="nam-meter">Processed signal (before output volume)</label>
          <meter id="nam-meter" className="w-full accent-leaf" min="0" max="1" value={Math.min(1, peak)} />
          {peak > 1 && <p className="text-amber-300">Signal is clipping. Reduce your input level.</p>}
          <p role="status" className="font-medium text-leaf-text">
            {status === 'live' ? `Live · ${rate} Hz · mono` : status === 'starting' ? 'Preparing NAM and requesting audio input…' : 'Audio stopped'}
          </p>
          <div className="flex flex-wrap items-center gap-6">
            <button className="inline-flex min-h-11 items-center rounded-md bg-accent px-5 py-2.5 text-sm font-semibold text-bg transition-colors hover:bg-accent-hover disabled:opacity-50" disabled={busy} onClick={() => void start()}>Start live audio</button>
            <button className="min-h-11 text-sm underline decoration-line-strong underline-offset-4 hover:decoration-accent disabled:opacity-50" disabled={!busy} onClick={() => void stop()}>Stop audio</button>
          </div>
          {error && <p role="alert" className="rounded-md border border-red-400/50 bg-red-950/60 p-3 text-red-100">{error}</p>}
        </div>
      </div>
      </div>
    </section>
  )
}

export default LiveAudio
