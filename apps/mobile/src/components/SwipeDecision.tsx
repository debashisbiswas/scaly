import { StyleSheet, useWindowDimensions } from "react-native"
import { Ionicons } from "@expo/vector-icons"
import * as Haptics from "expo-haptics"
import { Gesture } from "react-native-gesture-handler"
import Animated, {
  DerivedValue,
  Easing,
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated"

export type SwipeDirection = "left" | "right"

// How far the card has to be dragged, or how fast it has to be flicked, for
// letting go to count as a decision.
const COMMIT_DISTANCE = 120
const COMMIT_VELOCITY = 900

function triggerThresholdHaptic() {
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
}

// Drives a card that is swiped left or right, or flung by a button, to make a
// decision. The card flies off screen, then onDecide runs. If it succeeds the
// card pops back in at the center, showing whatever the caller renders next;
// if it fails the card springs back.
//
// Called at the top of the component like any hook; `bind` is called while
// rendering, once the decision handler exists.
export function useSwipeDecision() {
  const { width: screenWidth } = useWindowDimensions()
  const translateX = useSharedValue(0)
  // 0 while the next card is hidden, 1 once it is fully shown
  const entrance = useSharedValue(1)
  const isDeciding = useSharedValue(false)
  const isPastThreshold = useSharedValue(false)

  // -1 (fully committed left) to 1 (fully committed right)
  const progress = useDerivedValue(() =>
    Math.max(-1, Math.min(1, translateX.value / COMMIT_DISTANCE)),
  )

  const cardStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, entrance.value),
    transform: [
      { translateX: translateX.value },
      { rotate: `${(translateX.value / screenWidth) * 12}deg` },
      { scale: 0.9 + entrance.value * 0.1 },
    ],
  }))

  async function settle(
    direction: SwipeDirection,
    onDecide: (direction: SwipeDirection) => Promise<boolean>,
  ) {
    const decided = await onDecide(direction)

    if (decided) {
      translateX.set(0)
      entrance.set(0)
      entrance.set(
        withTiming(1, { duration: 320, easing: Easing.out(Easing.back(1.6)) }),
      )
    } else {
      translateX.set(withSpring(0, { damping: 18, stiffness: 220 }))
    }

    isDeciding.set(false)
  }

  function bind(onDecide: (direction: SwipeDirection) => Promise<boolean>) {
    const commit = (direction: SwipeDirection) => {
      void settle(direction, onDecide)
    }

    const fling = (direction: SwipeDirection) => {
      "worklet"
      if (isDeciding.value) {
        return
      }

      isDeciding.value = true
      isPastThreshold.value = false
      translateX.value = withTiming(
        (direction === "right" ? 1 : -1) * screenWidth * 1.2,
        { duration: 260, easing: Easing.in(Easing.quad) },
        (finished) => {
          if (finished) {
            runOnJS(commit)(direction)
          }
        },
      )
    }

    const gesture = Gesture.Pan()
      .activeOffsetX([-10, 10])
      .failOffsetY([-24, 24])
      .onUpdate((event) => {
        if (isDeciding.value) {
          return
        }

        translateX.value = event.translationX

        const isPast = Math.abs(event.translationX) >= COMMIT_DISTANCE
        if (isPast !== isPastThreshold.value) {
          isPastThreshold.value = isPast
          if (isPast) {
            runOnJS(triggerThresholdHaptic)()
          }
        }
      })
      .onEnd((event) => {
        if (isDeciding.value) {
          return
        }

        const isFlick =
          Math.abs(event.velocityX) > COMMIT_VELOCITY &&
          Math.sign(event.velocityX) === Math.sign(translateX.value)

        if (Math.abs(translateX.value) >= COMMIT_DISTANCE || isFlick) {
          fling(translateX.value > 0 ? "right" : "left")
        } else {
          isPastThreshold.value = false
          translateX.value = withSpring(0, { damping: 18, stiffness: 220 })
        }
      })

    return { gesture, fling }
  }

  return { progress, cardStyle, bind }
}

// A colored wash and icon over the card that fades in as it is dragged
// toward `direction`.
export function SwipeTint(props: {
  progress: DerivedValue<number>
  direction: SwipeDirection
  color: string
  icon: keyof typeof Ionicons.glyphMap
}) {
  const { progress, direction } = props

  const washStyle = useAnimatedStyle(() => {
    const amount = direction === "right" ? progress.value : -progress.value

    return {
      opacity: interpolate(amount, [0, 1], [0, 1], Extrapolation.CLAMP),
    }
  })
  // The icon grows in as the drag nears the commit point
  const iconStyle = useAnimatedStyle(() => {
    const amount = direction === "right" ? progress.value : -progress.value

    return {
      transform: [
        {
          scale: interpolate(amount, [0, 1], [0.5, 1], Extrapolation.CLAMP),
        },
      ],
    }
  })

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        {
          borderRadius: 14,
          // ~15% alpha
          backgroundColor: `${props.color}26`,
          justifyContent: "center",
          alignItems: "center",
        },
        washStyle,
      ]}
    >
      <Animated.View
        style={[
          {
            width: 96,
            height: 96,
            borderRadius: 48,
            backgroundColor: props.color,
            justifyContent: "center",
            alignItems: "center",
          },
          iconStyle,
        ]}
      >
        <Ionicons name={props.icon} size={52} color="#fff" />
      </Animated.View>
    </Animated.View>
  )
}
