import { useEffect, useRef } from "react"
import { View } from "react-native"
import Animated, {
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated"

import { DRONE_GAIN } from "@/core/drone"

const DOT_COUNT = 40
const DOT_SIZE = 2
// How much of the signal to show. A fixed time window means higher drones
// show more cycles.
const WINDOW_SECONDS = 0.005

function WaveformDot(props: {
  index: number
  levels: SharedValue<number[]>
  amplitude: number
  left: number
  color: string
}) {
  const { index, levels, amplitude } = props
  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: -(levels.value[index] ?? 0) * amplitude }],
  }))

  return (
    <Animated.View
      style={[
        {
          position: "absolute",
          left: props.left,
          width: DOT_SIZE,
          height: DOT_SIZE,
          borderRadius: DOT_SIZE / 2,
          backgroundColor: props.color,
        },
        style,
      ]}
    />
  )
}

/**
 * The drone's live output, drawn as a line of dots like an oscilloscope.
 * Each frame is aligned to a rising zero crossing so the wave holds still.
 */
export default function DroneWaveform(props: {
  readWaveform: (samples: Float32Array) => number | null
  active: boolean
  width: number
  height: number
  color: string
}) {
  const { readWaveform, active } = props
  const levels = useSharedValue<number[]>(new Array(DOT_COUNT).fill(0))
  const samples = useRef(new Float32Array(2048))

  useEffect(() => {
    if (!active) {
      return
    }

    let frame: number | null = null

    const draw = () => {
      const buffer = samples.current
      const sampleRate = readWaveform(buffer)

      if (sampleRate !== null) {
        const windowLength = Math.min(
          buffer.length,
          Math.round(sampleRate * WINDOW_SECONDS),
        )
        const lastStart = buffer.length - windowLength
        let start = lastStart

        for (let i = 1; i <= lastStart; i++) {
          if (buffer[i - 1] < 0 && buffer[i] >= 0) {
            start = i
            break
          }
        }

        const next: number[] = []
        for (let dot = 0; dot < DOT_COUNT; dot++) {
          const offset = Math.round(
            (dot / (DOT_COUNT - 1)) * (windowLength - 1),
          )
          next.push(
            Math.max(-1, Math.min(1, buffer[start + offset] / DRONE_GAIN)),
          )
        }
        levels.value = next
      }

      frame = requestAnimationFrame(draw)
    }

    draw()

    return () => {
      if (frame !== null) {
        cancelAnimationFrame(frame)
      }
    }
  }, [active, readWaveform, levels])

  const amplitude = (props.height - DOT_SIZE) / 2

  return (
    <View
      style={{
        width: props.width,
        height: props.height,
        justifyContent: "center",
      }}
    >
      {Array.from({ length: DOT_COUNT }, (_, index) => (
        <WaveformDot
          key={index}
          index={index}
          levels={levels}
          amplitude={amplitude}
          // Neighbouring dots overlap, so they read as a continuous line.
          left={(index / (DOT_COUNT - 1)) * (props.width - DOT_SIZE)}
          color={props.color}
        />
      ))}
    </View>
  )
}
