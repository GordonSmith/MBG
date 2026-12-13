import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

let Processor
globalThis.sampleRate = 48000
globalThis.currentTime = 0.2
globalThis.AudioWorkletProcessor = class {
  port = {
    messages: [],
    postMessage(message) {
      this.messages.push(message)
      this.onmessageposted?.(message)
    },
  }
}
globalThis.registerProcessor = (_name, implementation) => { Processor = implementation }
await import('../src/nam-worklet.ts')
const demo = await readFile(new URL('../public/audio/demo.nam', import.meta.url), 'utf8')

async function initialize(model) {
  const processor = new Processor({ processorOptions: { model } })
  const message = await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Worklet initialization timed out')), 5000)
    processor.port.onmessageposted = message => {
      if (message.type === 'ready' || message.type === 'error') {
        clearTimeout(timeout)
        resolve(message)
      }
    }
  })
  return { processor, message }
}

test('real NAM worklet processes audio, reports a level, and stops on disposal', async () => {
  const { processor, message } = await initialize(demo)
  assert.equal(message.type, 'ready')
  const input = Float32Array.from({ length: 128 }, (_, frame) => 0.05 * Math.sin(frame * 0.1))
  const output = new Float32Array(128)
  assert.equal(processor.process([[input]], [[output]]), true)
  assert(output.every(Number.isFinite))
  assert(output.some(value => value !== 0))
  assert.notDeepEqual(output, input)
  assert(output.every(value => Math.abs(value) <= 1))
  assert(processor.port.messages.some(message => message.type === 'level' && message.peak > 0))
  processor.port.onmessage({ data: { type: 'dispose' } })
  assert.equal(processor.process([[input]], [[output]]), false)
  assert(output.every(value => value === 0))
})

test('invalid model and mismatched sample rate produce errors instead of live audio', async () => {
  for (const model of ['{}', JSON.stringify({ ...JSON.parse(demo), sample_rate: 44100 })]) {
    const { processor, message } = await initialize(model)
    assert.equal(message.type, 'error')
    assert(message.message.length > 0)
    const output = new Float32Array(128).fill(0.5)
    assert.equal(processor.process([[new Float32Array(128)]], [[output]]), false)
    assert(output.every(value => value === 0))
  }
})
