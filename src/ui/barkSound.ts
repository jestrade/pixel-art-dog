import barkUrl from '../assets/bark.mp3'
import type { Dog } from '../game/dog'

/**
 * Plays `src/assets/bark.mp3` when the dog it watches starts barking.
 * Call `update(dog)` once per frame; it only reacts to the moment a bark begins, so holding
 * a bark does not repeat it. Shared by the 2D and 3D pages.
 *
 * The sound is fetched and decoded as soon as this is created. Browsers (iOS Safari above all)
 * only let audio start inside a tap or key press, so the context that plays it is created and
 * resumed on the first pointerdown or keydown on the page.
 */
export function createBarkSound(): { update(dog: Dog): void; dispose(): void } {
  let ctx: AudioContext | null = null
  let buffer: AudioBuffer | null = null
  let wasBarking = false

  // Decoding needs no user gesture with an offline context, and the buffer plays in any context.
  fetch(barkUrl)
    .then((response) => response.arrayBuffer())
    .then((data) => new OfflineAudioContext(1, 1, 44100).decodeAudioData(data))
    .then((decoded) => {
      buffer = decoded
    })
    .catch((error: unknown) => console.warn('Bark sound could not be loaded:', error))

  const unlock = () => {
    ctx ??= new AudioContext()
    if (ctx.state === 'suspended') void ctx.resume()
  }
  window.addEventListener('pointerdown', unlock, { capture: true })
  window.addEventListener('keydown', unlock, { capture: true })

  return {
    update(dog) {
      const barking = dog.action?.kind === 'bark'
      // A context still resuming plays the sound as soon as it is running.
      if (barking && !wasBarking && ctx && buffer) {
        const source = ctx.createBufferSource()
        source.buffer = buffer
        source.connect(ctx.destination)
        source.start()
      }
      wasBarking = barking
    },
    dispose() {
      window.removeEventListener('pointerdown', unlock, { capture: true })
      window.removeEventListener('keydown', unlock, { capture: true })
      void ctx?.close()
    },
  }
}
