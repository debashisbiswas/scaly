import { AudioContext } from "react-native-audio-api"

export type DroneOptions = {
  frequency: number
}

/** Peak amplitude of the drone's output samples. */
export const DRONE_GAIN = 0.18

export function createDrone(options: DroneOptions) {
  let audioContext: AudioContext | null = null
  let oscillator: ReturnType<AudioContext["createOscillator"]> | null = null
  let gainNode: ReturnType<AudioContext["createGain"]> | null = null
  let analyser: ReturnType<AudioContext["createAnalyser"]> | null = null
  let running = false
  let frequency = options.frequency

  const getAudioContext = () => {
    if (!audioContext) {
      audioContext = new AudioContext()
    }

    return audioContext
  }

  // Sits between the drone and the speakers so its output can be drawn.
  const getAnalyser = (context: AudioContext) => {
    if (!analyser) {
      analyser = context.createAnalyser()
      analyser.fftSize = 2048
      analyser.connect(context.destination)
    }

    return analyser
  }

  const start = () => {
    if (running) {
      return
    }

    const context = getAudioContext()
    oscillator = context.createOscillator()
    gainNode = context.createGain()

    oscillator.type = "sine"
    oscillator.frequency.value = frequency

    gainNode.gain.setValueAtTime(0.001, context.currentTime)
    gainNode.gain.exponentialRampToValueAtTime(
      DRONE_GAIN,
      context.currentTime + 0.03,
    )

    oscillator.connect(gainNode)
    gainNode.connect(getAnalyser(context))

    oscillator.start(context.currentTime)
    running = true
  }

  const stop = () => {
    if (!running) {
      return
    }

    if (audioContext && oscillator && gainNode) {
      const stopAt = audioContext.currentTime + 0.03
      gainNode.gain.exponentialRampToValueAtTime(0.001, stopAt)
      oscillator.stop(stopAt)
    }

    oscillator = null
    gainNode = null
    running = false
  }

  const dispose = () => {
    stop()

    analyser = null

    if (audioContext) {
      audioContext.close()
      audioContext = null
    }
  }

  const toggle = () => {
    if (running) {
      stop()
    } else {
      start()
    }

    return running
  }

  return {
    start,
    stop,
    toggle,
    dispose,
    setFrequency: (nextFrequency: number) => {
      frequency = nextFrequency

      if (oscillator) {
        oscillator.frequency.value = nextFrequency
      }
    },
    isRunning: () => running,
    /**
     * Fills `samples` with the drone's most recent output and returns the
     * sample rate, or returns null if the drone has never played.
     */
    readWaveform: (samples: Float32Array) => {
      if (!audioContext || !analyser) {
        return null
      }

      analyser.getFloatTimeDomainData(samples)
      return audioContext.sampleRate
    },
  }
}
