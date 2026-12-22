import { useLocalSearchParams, useRouter } from "expo-router"
import { useEffect, useRef, useState } from "react"
import { Ionicons } from "@expo/vector-icons"
import { Note as TonalNote } from "tonal"
import { Host, Button } from "@expo/ui"
import Storage from "expo-sqlite/kv-store"
import * as Haptics from "expo-haptics"
import { GestureDetector } from "react-native-gesture-handler"
import Animated, {
  DerivedValue,
  Easing,
  Extrapolation,
  interpolate,
  interpolateColor,
  SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated"

import {
  AppState,
  type AppStateStatus,
  Modal,
  Pressable,
  Text,
  View,
} from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"

import ExerciseSummaryPanel from "@/components/ExerciseSummaryPanel"
import { PANEL } from "@/components/flow-builder/theme"
import {
  type SwipeDirection,
  SwipeTint,
  useSwipeDecision,
} from "@/components/SwipeDecision"
import PracticeStaff from "@/components/PracticeStaff"
import { getExerciseDefinitionByMode } from "@/core/flows"
import { PracticeRating } from "@/core/flows/practiceRating"
import { useFlowStore } from "@/providers/FlowStoreProvider"
import { createMetronome } from "@/core/metronome"
import { createDrone } from "@/core/drone"
import {
  DRONE_TRANSPOSITION_OPTIONS,
  type DroneTransposition,
  isDroneTransposition,
  transposeDroneFrequency,
} from "@/core/droneTransposition"
import { TempoSetting } from "@/core/flows/tempo-setting"
import { PracticeData } from "@/core/flows/practiceData"
import { PracticeSession } from "@/core/flows/practiceSession"
import { BackgroundSync } from "@/sync/backgroundSync"

const DRONE_TRANSPOSITION_STORAGE_KEY = "practice.droneTransposition"

function SideToggleButton(props: {
  label: string
  detail?: string
  active?: boolean
  icon: keyof typeof Ionicons.glyphMap
  /**
   * Progress (0–1) of a ring rippling out from the icon circle, e.g. on each
   * metronome beat. The ring is brightest at 0 and invisible at 1.
   */
  pulse?: SharedValue<number>
  onPress?: () => void
  onSettingsPress?: () => void
}) {
  const { pulse } = props
  const activeProgress = useSharedValue(props.active ? 1 : 0)

  useEffect(() => {
    activeProgress.value = withTiming(props.active ? 1 : 0, { duration: 150 })
  }, [props.active, activeProgress])

  const circleStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(
      activeProgress.value,
      [0, 1],
      ["#ffffff", "#3b4452"],
    ),
  }))
  // The white active icon fades in over the gray one.
  const activeIconStyle = useAnimatedStyle(() => ({
    opacity: activeProgress.value,
  }))
  const labelStyle = useAnimatedStyle(() => ({
    color: interpolateColor(
      activeProgress.value,
      [0, 1],
      ["#7c8491", "#252e3c"],
    ),
  }))

  const pulseStyle = useAnimatedStyle(() => {
    const progress = pulse?.value ?? 1

    return {
      opacity: 1 - progress,
      transform: [{ scale: 1 + progress * 0.6 }],
    }
  })

  return (
    <View
      style={{
        alignItems: "center",
        width: 74,
        position: "relative",
      }}
    >
      <Pressable
        onPress={props.onPress}
        style={{
          alignItems: "center",
          gap: 4,
          opacity: props.active || props.onPress ? 1 : 0.65,
        }}
      >
        <View>
          {pulse ? (
            <Animated.View
              pointerEvents="none"
              style={[
                {
                  position: "absolute",
                  width: 38,
                  height: 38,
                  borderRadius: 19,
                  borderWidth: 2,
                  borderColor: "#8992a0",
                },
                pulseStyle,
              ]}
            />
          ) : null}
          <Animated.View
            style={[
              {
                width: 38,
                height: 38,
                borderRadius: 19,
                justifyContent: "center",
                alignItems: "center",
              },
              circleStyle,
            ]}
          >
            <Ionicons name={props.icon} size={20} color="#8992a0" />
            <Animated.View style={[{ position: "absolute" }, activeIconStyle]}>
              <Ionicons name={props.icon} size={20} color="#ffffff" />
            </Animated.View>
          </Animated.View>
        </View>
        <Animated.Text
          style={[{ fontSize: 15, fontWeight: "500" }, labelStyle]}
        >
          {props.label}
        </Animated.Text>
        {props.detail ? (
          <Text style={{ fontSize: 11, color: "#8a919d", marginTop: -3 }}>
            {props.detail}
          </Text>
        ) : null}
      </Pressable>

      {props.onSettingsPress ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${props.label} settings`}
          hitSlop={8}
          onPress={props.onSettingsPress}
          style={{
            position: "absolute",
            top: 20,
            right: 5,
            width: 24,
            height: 24,
            borderRadius: 12,
            justifyContent: "center",
            alignItems: "center",
            backgroundColor: "#eef1f5",
            borderWidth: 1,
            borderColor: "#cfd5de",
          }}
        >
          <Ionicons name="settings-sharp" size={13} color="#727c8b" />
        </Pressable>
      ) : null}
    </View>
  )
}

function TopBarButton(props: {
  label: string
  icon: keyof typeof Ionicons.glyphMap
  onPress: () => void
}) {
  return (
    <Pressable
      onPress={props.onPress}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        minHeight: 36,
      }}
    >
      <Ionicons name={props.icon} size={22} color="#252e3c" />
      <Text style={{ fontSize: 17, color: "#252e3c", fontWeight: "600" }}>
        {props.label}
      </Text>
    </Pressable>
  )
}

const SIDE_COLUMN_WIDTH = 74
const EXERCISE_AREA_GAP = 10

// Which rating each swipe direction, and the button on that side, gives.
const SWIPE_RATINGS = {
  left: "miss",
  right: "pass",
} as const satisfies Record<SwipeDirection, PracticeRating.Rating>

function RatingButton(props: {
  direction: SwipeDirection
  progress: DerivedValue<number>
  onPress: (direction: SwipeDirection) => void
}) {
  const { direction, progress } = props
  const rating = PracticeRating.DEFINITIONS[SWIPE_RATINGS[direction]]
  const pressed = useSharedValue(0)
  const buttonSize = 70

  // Grows as the card is dragged toward this button's side, and dips while
  // pressed.
  const style = useAnimatedStyle(() => {
    const amount = direction === "right" ? progress.value : -progress.value

    return {
      transform: [
        {
          scale:
            interpolate(amount, [0, 1], [1, 1.2], Extrapolation.CLAMP) -
            pressed.value * 0.1,
        },
      ],
    }
  })

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={rating.label}
      onPressIn={() => pressed.set(withTiming(1, { duration: 80 }))}
      onPressOut={() => pressed.set(withSpring(0, { damping: 12 }))}
      onPress={() => {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)
        props.onPress(direction)
      }}
    >
      <Animated.View
        style={[
          {
            width: buttonSize,
            height: buttonSize,
            borderRadius: buttonSize / 2,
            justifyContent: "center",
            alignItems: "center",
            backgroundColor: rating.color,
          },
          style,
        ]}
      >
        {rating.icon ? (
          <Ionicons name={rating.icon} size={34} color="#fff" />
        ) : (
          <Text style={{ color: "#fff", fontWeight: "700" }}>
            {rating.label}
          </Text>
        )}
      </Animated.View>
    </Pressable>
  )
}

export default function Practice() {
  const router = useRouter()
  const [showNotes, setShowNotes] = useState(false)

  const { id: flowId } = useLocalSearchParams<{ id: string }>()
  const { flows, getFlowById } = useFlowStore()
  const [session, setSession] = useState<PracticeSession.Shape>(
    PracticeSession.empty,
  )
  const [isLoadingExercise, setIsLoadingExercise] = useState(true)
  const [isSavingRating, setIsSavingRating] = useState(false)
  const [isMetronomeRunning, setIsMetronomeRunning] = useState(false)
  const [isDroneRunning, setIsDroneRunning] = useState(false)
  const [droneTransposition, setDroneTransposition] =
    useState<DroneTransposition>("concert")
  const [isDroneSettingsOpen, setIsDroneSettingsOpen] = useState(false)
  const metronomeRef = useRef<ReturnType<typeof createMetronome> | null>(null)
  const droneRef = useRef<ReturnType<typeof createDrone> | null>(null)
  const metronomePulse = useSharedValue(1)
  const swipe = useSwipeDecision()

  const flow = getFlowById(flowId)
  const savedFlow = flows.find((storedFlow) => storedFlow.id === flowId)

  useEffect(() => {
    let cancelled = false

    async function load() {
      setIsLoadingExercise(true)

      try {
        const queue = flow ? await PracticeData.loadQueue(flow) : []

        if (!cancelled) {
          setSession(PracticeSession.start(queue))
        }
      } catch (error) {
        console.log("[practice] failed to load candidate exercises", {
          flowId: flowId,
          source: "flow-config",
          error,
        })

        if (!cancelled) {
          setSession(PracticeSession.empty)
        }
      } finally {
        if (!cancelled) {
          setIsLoadingExercise(false)
        }
      }
    }

    load()

    return () => {
      cancelled = true
    }
  }, [flowId, flow])

  const exercise = PracticeSession.current(session)
  const tempo = exercise ? TempoSetting.practiceBpm(exercise.spec.tempo) : null
  const concertDroneFrequency = exercise
    ? (TonalNote.freq(`${exercise.spec.key}4`) ?? null)
    : null
  const droneFrequency =
    concertDroneFrequency === null
      ? null
      : transposeDroneFrequency(concertDroneFrequency, droneTransposition)

  useEffect(() => {
    let cancelled = false

    Storage.getItemAsync(DRONE_TRANSPOSITION_STORAGE_KEY)
      .then((storedTransposition) => {
        if (
          !cancelled &&
          storedTransposition &&
          isDroneTransposition(storedTransposition)
        ) {
          setDroneTransposition(storedTransposition)
        }
      })
      .catch((error) => {
        console.warn("[practice] failed to load drone transposition", error)
      })

    return () => {
      cancelled = true
    }
  }, [])

  const selectDroneTransposition = (transposition: DroneTransposition) => {
    setDroneTransposition(transposition)
    setIsDroneSettingsOpen(false)

    Storage.setItemAsync(DRONE_TRANSPOSITION_STORAGE_KEY, transposition).catch(
      (error) => {
        console.warn("[practice] failed to save drone transposition", error)
      },
    )
  }

  const handleMetronomeToggle = () => {
    if (tempo === null) {
      return
    }

    if (!metronomeRef.current) {
      metronomeRef.current = createMetronome({
        bpm: tempo,
        onBeat: () => {
          // Jump straight to the brightest frame so the peak lands on the beat,
          // then let the ring expand and fade.
          metronomePulse.value = withSequence(
            withTiming(0, { duration: 0 }),
            withTiming(1, { duration: 450, easing: Easing.out(Easing.quad) }),
          )
        },
      })
    }

    setIsMetronomeRunning(metronomeRef.current.toggle())
  }

  const handleDroneToggle = () => {
    if (droneFrequency === null) {
      return
    }

    if (!droneRef.current) {
      droneRef.current = createDrone({ frequency: droneFrequency })
    }

    setIsDroneRunning(droneRef.current.toggle())
  }

  useEffect(() => {
    if (tempo !== null && metronomeRef.current) {
      metronomeRef.current.setBpm(tempo)
    }
  }, [tempo])

  useEffect(() => {
    if (droneFrequency !== null && droneRef.current) {
      droneRef.current.setFrequency(droneFrequency)
    }
  }, [droneFrequency])

  useEffect(() => {
    const disposePracticeAudio = () => {
      metronomeRef.current?.dispose()
      metronomeRef.current = null
      droneRef.current?.dispose()
      droneRef.current = null
    }

    const stopPracticeAudio = () => {
      disposePracticeAudio()
      setIsMetronomeRunning(false)
      setIsDroneRunning(false)
    }

    const handleAppStateChange = (nextAppState: AppStateStatus) => {
      if (nextAppState !== "active") {
        stopPracticeAudio()
      }
    }

    const subscription = AppState.addEventListener(
      "change",
      handleAppStateChange,
    )

    if (AppState.currentState !== "active") {
      stopPracticeAudio()
    }

    return () => {
      subscription.remove()
      disposePracticeAudio()
    }
  }, [])

  if (isLoadingExercise) {
    return (
      <SafeAreaView
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <Text style={{ fontSize: 32, color: "#202737" }}>
          Loading practice...
        </Text>
      </SafeAreaView>
    )
  }

  if (session.queue.length === 0) {
    return (
      <SafeAreaView
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          gap: 16,
        }}
      >
        <TopBarButton
          label="Back"
          icon="arrow-back"
          onPress={() => router.back()}
        />
        <Text style={{ fontSize: 48, color: "#202737" }}>
          No exercises possible within the current flow settings
        </Text>
      </SafeAreaView>
    )
  }

  if (!exercise) {
    return (
      <SafeAreaView
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          gap: 16,
        }}
      >
        <TopBarButton
          label="Back"
          icon="arrow-back"
          onPress={() => router.back()}
        />
        <Text style={{ fontSize: 48, color: "#202737" }}>
          Exercise not found
        </Text>
      </SafeAreaView>
    )
  }

  const octaveCount = exercise.spec.octaves
  const exerciseDefinition = getExerciseDefinitionByMode(exercise.spec.mode)

  // Resolves to whether the rating was saved and the session advanced.
  const handleRate = async (rating: PracticeRating.Rating) => {
    if (isSavingRating) {
      return false
    }

    setIsSavingRating(true)

    try {
      const practiceRating = await PracticeData.persistRating(
        flowId,
        exercise.spec,
        rating,
      )

      console.log("[practice] rating persisted", {
        flowId: flowId,
        ratingId: practiceRating.id,
        exerciseKey: exercise.exerciseKey,
        bpm: practiceRating.bpm,
        rating,
        action: "advance_to_next_exercise",
      })
      BackgroundSync.requestSoon()

      setSession((previous) =>
        PracticeSession.advance(
          PracticeSession.applyRating(previous, practiceRating),
        ),
      )

      return true
    } catch (error) {
      console.error("[practice] failed to persist rating", {
        flowId: flowId,
        exerciseKey: exercise.exerciseKey,
        rating,
        error,
      })

      return false
    } finally {
      setIsSavingRating(false)
    }
  }

  const { gesture: swipeGesture, fling } = swipe.bind((direction) =>
    handleRate(SWIPE_RATINGS[direction]),
  )

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: PANEL }}>
      {/* Landscape has no top inset, so the top bar needs its own room. */}
      <View style={{ flex: 1, paddingTop: 16 }}>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            marginBottom: 4,
          }}
        >
          {savedFlow ? (
            <TopBarButton
              label="Edit"
              icon="create-outline"
              onPress={() =>
                router.push({
                  pathname: "/flow-builder",
                  params: { flowId: savedFlow.id },
                })
              }
            />
          ) : (
            <View style={{ width: 72 }} />
          )}

          <View style={{ flex: 1 }}>
            <Text
              style={{
                textAlign: "center",
                fontSize: 14,
                color: "#8a919d",
                marginVertical: 10,
              }}
            >
              Play the exercise, then rate it below
            </Text>
          </View>

          <Host matchContents>
            <Button
              label="Done"
              onPress={router.back}
              style={{ borderRadius: 16 }}
            />
          </Host>
        </View>

        <View
          style={{
            flex: 1,
            flexDirection: "row",
            gap: EXERCISE_AREA_GAP,
            paddingVertical: 8,
            marginBottom: 12,
          }}
        >
          <GestureDetector gesture={swipeGesture}>
            <Animated.View
              style={[
                // Above the side column, so a card flung right passes over it
                {
                  flex: 1,
                  backgroundColor: "#fff",
                  borderRadius: 14,
                  zIndex: 1,
                },
                swipe.cardStyle,
              ]}
            >
              <ExerciseSummaryPanel
                keyLabel={exercise.spec.key}
                variantLabel={exerciseDefinition.variantLabel}
                familyLabel={exerciseDefinition.familyLabel}
                octaveCount={octaveCount}
                tempo={TempoSetting.practiceBpm(exercise.spec.tempo)}
                showStaff={showNotes}
                renderStaff={({ width, height }) => (
                  <PracticeStaff
                    exerciseSpec={exercise.spec}
                    width={width}
                    height={height}
                  />
                )}
              />
              <SwipeTint
                progress={swipe.progress}
                direction="left"
                color={PracticeRating.DEFINITIONS[SWIPE_RATINGS.left].color}
                icon="close"
              />
              <SwipeTint
                progress={swipe.progress}
                direction="right"
                color={PracticeRating.DEFINITIONS[SWIPE_RATINGS.right].color}
                icon="checkmark"
              />
            </Animated.View>
          </GestureDetector>

          <View
            style={{
              width: SIDE_COLUMN_WIDTH,
              gap: 14,
              alignItems: "center",
              alignSelf: "center",
              flexShrink: 0,
            }}
          >
            <SideToggleButton
              label="Staff"
              icon="musical-notes-outline"
              active={showNotes}
              onPress={() => setShowNotes((previous) => !previous)}
            />
            <SideToggleButton
              label="Metro"
              icon="timer-outline"
              active={isMetronomeRunning}
              pulse={metronomePulse}
              onPress={handleMetronomeToggle}
            />
            <SideToggleButton
              label="Drone"
              detail={
                droneTransposition === "concert"
                  ? "Concert"
                  : droneTransposition === "bb"
                    ? "Bb instr."
                    : droneTransposition === "eb"
                      ? "Eb instr."
                      : "F instr."
              }
              icon="pulse-outline"
              active={isDroneRunning}
              onPress={handleDroneToggle}
              onSettingsPress={() => setIsDroneSettingsOpen(true)}
            />
          </View>
        </View>

        {/* Inset by the side column so the buttons center under the exercise. */}
        <View style={{ marginRight: SIDE_COLUMN_WIDTH + EXERCISE_AREA_GAP }}>
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-around",
              alignItems: "center",
            }}
          >
            <RatingButton
              direction="left"
              progress={swipe.progress}
              onPress={fling}
            />
            <RatingButton
              direction="right"
              progress={swipe.progress}
              onPress={fling}
            />
          </View>
        </View>
      </View>

      <Modal
        animationType="fade"
        transparent
        visible={isDroneSettingsOpen}
        supportedOrientations={["landscape"]}
        onRequestClose={() => setIsDroneSettingsOpen(false)}
      >
        <View
          style={{
            flex: 1,
            justifyContent: "center",
            alignItems: "center",
            padding: 24,
          }}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close drone settings"
            onPress={() => setIsDroneSettingsOpen(false)}
            style={{
              position: "absolute",
              top: 0,
              right: 0,
              bottom: 0,
              left: 0,
              backgroundColor: "rgba(20, 27, 38, 0.38)",
            }}
          />

          <View
            style={{
              width: "100%",
              maxWidth: 420,
              borderRadius: 16,
              padding: 20,
              gap: 12,
              backgroundColor: "#fff",
              boxShadow: "0px 6px 24px rgba(0, 0, 0, 0.22)",
            }}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <Text
                style={{ fontSize: 22, fontWeight: "700", color: "#202737" }}
              >
                Drone pitch
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close drone settings"
                hitSlop={8}
                onPress={() => setIsDroneSettingsOpen(false)}
              >
                <Ionicons name="close" size={26} color="#596273" />
              </Pressable>
            </View>

            <View style={{ gap: 8 }}>
              {DRONE_TRANSPOSITION_OPTIONS.map((option) => {
                const selected = option.value === droneTransposition

                return (
                  <Pressable
                    key={option.value}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected }}
                    onPress={() => selectDroneTransposition(option.value)}
                    style={{
                      minHeight: 62,
                      borderRadius: 12,
                      borderWidth: 1,
                      borderColor: selected ? "#5587c2" : "#d8dee8",
                      backgroundColor: selected ? "#edf5ff" : "#fff",
                      paddingHorizontal: 14,
                      paddingVertical: 10,
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                    }}
                  >
                    <View style={{ gap: 3 }}>
                      <Text
                        style={{
                          fontSize: 16,
                          fontWeight: "600",
                          color: "#273142",
                        }}
                      >
                        {option.label}
                      </Text>
                      <Text style={{ fontSize: 13, color: "#727c8b" }}>
                        {option.description}
                      </Text>
                    </View>
                    {selected ? (
                      <Ionicons
                        name="checkmark-circle"
                        size={24}
                        color="#5587c2"
                      />
                    ) : null}
                  </Pressable>
                )
              })}
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  )
}
