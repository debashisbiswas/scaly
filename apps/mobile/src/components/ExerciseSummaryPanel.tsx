import {
  type ReactNode,
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react"
import { type HostInstance, Text, type TextStyle, View } from "react-native"
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated"

// Font size every word shrinks or grows to in the line above the staff.
const STAFF_LINE_FONT_SIZE = 20
const TRANSITION_MS = 420

type PieceStyle = TextStyle & { fontSize: number; lineHeight: number }

const PIECE_STYLES = {
  key: {
    fontSize: 72,
    lineHeight: 78,
    fontWeight: "700",
    color: "#1f2835",
    letterSpacing: -1.5,
  },
  variant: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: "600",
    color: "#4b5563",
  },
  family: { fontSize: 20, lineHeight: 34, color: "#4b5563" },
  octaves: { fontSize: 20, lineHeight: 26, color: "#6b7280" },
  tempo: {
    fontSize: 48,
    lineHeight: 54,
    fontWeight: "700",
    color: "#1f2835",
  },
  bpm: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: "600",
    color: "#6b7280",
  },
} satisfies Record<string, PieceStyle>

type PieceKind = keyof typeof PIECE_STYLES

type Piece = { id: string; kind: PieceKind; text: string }

type Point = { x: number; y: number }

type Layouts = { summary: Record<string, Point>; staff: Record<string, Point> }

function staffScale(kind: PieceKind) {
  return STAFF_LINE_FONT_SIZE / PIECE_STYLES[kind].fontSize
}

// A piece's summary style shrunk to the staff line's size. Scaling the
// summary text by staffScale lands exactly on text laid out with this style.
function staffLineStyle(kind: PieceKind): TextStyle {
  const style: PieceStyle = PIECE_STYLES[kind]
  const scale = staffScale(kind)

  return {
    ...style,
    fontSize: style.fontSize * scale,
    lineHeight: style.lineHeight * scale,
    letterSpacing:
      style.letterSpacing === undefined
        ? undefined
        : style.letterSpacing * scale,
  }
}

function toWordPieces(kind: PieceKind, label: string): Piece[] {
  return label
    .split(" ")
    .map((word, index) => ({ id: `${kind}-${index}`, kind, text: word }))
}

function MovingPiece(props: {
  piece: Piece
  from: Point
  to: Point
  progress: SharedValue<number>
}) {
  const { from, to, progress } = props
  const scale = staffScale(props.piece.kind)

  const animatedStyle = useAnimatedStyle(() => {
    const p = progress.value

    return {
      transform: [
        { translateX: (to.x - from.x) * p },
        { translateY: (to.y - from.y) * p },
        { scale: 1 + (scale - 1) * p },
      ],
    }
  })

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: "absolute",
          left: from.x,
          top: from.y,
          transformOrigin: "left top",
        },
        animatedStyle,
      ]}
    >
      <Text style={PIECE_STYLES[props.piece.kind]}>{props.piece.text}</Text>
    </Animated.View>
  )
}

/**
 * The exercise's key, name, octaves and tempo. With the staff hidden they're
 * laid out large in three columns; with it shown they move and shrink into one
 * line above the staff.
 *
 * Both layouts are always rendered invisibly and measured. The visible words
 * are positioned absolutely and animated between their two measured spots.
 */
export default function ExerciseSummaryPanel(props: {
  keyLabel: string
  variantLabel: string
  familyLabel: string
  octaveCount: number
  tempo: number
  showStaff: boolean
  renderStaff: (size: { width: number; height: number }) => ReactNode
}) {
  const panelRef = useRef<HostInstance>(null)
  const summaryRefs = useRef<Record<string, HostInstance | null>>({})
  const staffLineRefs = useRef<Record<string, HostInstance | null>>({})
  const pendingMeasure = useRef<number | null>(null)
  const [layouts, setLayouts] = useState<Layouts>({ summary: {}, staff: {} })
  const [staffSize, setStaffSize] = useState({ width: 0, height: 0 })
  const progress = useSharedValue(props.showStaff ? 1 : 0)

  useEffect(() => {
    progress.value = withTiming(props.showStaff ? 1 : 0, {
      duration: TRANSITION_MS,
      easing: Easing.inOut(Easing.cubic),
    })
  }, [props.showStaff, progress])

  const dividerStyle = useAnimatedStyle(() => ({
    opacity: 1 - progress.value,
  }))
  const separatorStyle = useAnimatedStyle(() => ({ opacity: progress.value }))

  const keyPiece: Piece = { id: "key", kind: "key", text: props.keyLabel }
  const variantPieces = toWordPieces("variant", props.variantLabel)
  const familyPieces = toWordPieces("family", props.familyLabel)
  const octavesPiece: Piece = {
    id: "octaves",
    kind: "octaves",
    text: `${props.octaveCount} octave${props.octaveCount === 1 ? "" : "s"}`,
  }
  const tempoPiece: Piece = {
    id: "tempo",
    kind: "tempo",
    text: String(props.tempo),
  }
  const bpmPiece: Piece = { id: "bpm", kind: "bpm", text: "BPM" }
  const pieces = [
    keyPiece,
    ...variantPieces,
    ...familyPieces,
    octavesPiece,
    tempoPiece,
    bpmPiece,
  ]

  const measure = useCallback(() => {
    const panel = panelRef.current

    if (!panel) {
      return
    }

    const measureInto = (
      layout: keyof Layouts,
      refs: RefObject<Record<string, HostInstance | null>>,
    ) => {
      for (const [id, node] of Object.entries(refs.current)) {
        node?.measureLayout(panel, (x, y) => {
          setLayouts((previous) => {
            const current = previous[layout][id]

            if (current && current.x === x && current.y === y) {
              return previous
            }

            return {
              ...previous,
              [layout]: { ...previous[layout], [id]: { x, y } },
            }
          })
        })
      }
    }

    measureInto("summary", summaryRefs)
    measureInto("staff", staffLineRefs)
  }, [])

  // Any layout change can move words in either layout, so re-measure them
  // all once per frame.
  const scheduleMeasure = useCallback(() => {
    if (pendingMeasure.current !== null) {
      cancelAnimationFrame(pendingMeasure.current)
    }

    pendingMeasure.current = requestAnimationFrame(() => {
      pendingMeasure.current = null
      measure()
    })
  }, [measure])

  // When the words change (e.g. the next exercise), measure before the frame
  // is painted. measureLayout calls back synchronously, so the moving words
  // never draw a frame at the previous exercise's positions.
  useLayoutEffect(measure, [
    measure,
    props.keyLabel,
    props.variantLabel,
    props.familyLabel,
    props.octaveCount,
    props.tempo,
  ])

  useEffect(
    () => () => {
      if (pendingMeasure.current !== null) {
        cancelAnimationFrame(pendingMeasure.current)
      }
    },
    [],
  )

  const summaryWord = (piece: Piece) => (
    <Text
      key={piece.id}
      ref={(node) => {
        summaryRefs.current[piece.id] = node
      }}
      onLayout={scheduleMeasure}
      style={[PIECE_STYLES[piece.kind], { opacity: 0 }]}
    >
      {piece.text}
    </Text>
  )

  const staffLineWord = (piece: Piece) => (
    <Text
      key={piece.id}
      ref={(node) => {
        staffLineRefs.current[piece.id] = node
      }}
      onLayout={scheduleMeasure}
      style={[staffLineStyle(piece.kind), { opacity: 0 }]}
    >
      {piece.text}
    </Text>
  )

  const separator = (
    <Animated.Text
      style={[
        { fontSize: STAFF_LINE_FONT_SIZE, color: "#6b7280" },
        separatorStyle,
      ]}
    >
      ·
    </Animated.Text>
  )

  const column = {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
  } as const

  const wordRow = {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    columnGap: 7,
  } as const

  const divider = (
    <Animated.View
      style={[
        { width: 1, marginVertical: 24, backgroundColor: "#E5E7EB" },
        dividerStyle,
      ]}
    />
  )

  return (
    <View ref={panelRef} style={{ flex: 1 }} onLayout={scheduleMeasure}>
      {/* Three-column layout, measured but with invisible words */}
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        pointerEvents="none"
        style={{
          position: "absolute",
          top: 0,
          right: 0,
          bottom: 0,
          left: 0,
          paddingHorizontal: 16,
          paddingVertical: 12,
          flexDirection: "row",
        }}
      >
        <View style={column}>{summaryWord(keyPiece)}</View>
        {divider}
        <View style={column}>
          <View style={wordRow}>{variantPieces.map(summaryWord)}</View>
          <View style={[wordRow, { marginTop: 8 }]}>
            {familyPieces.map(summaryWord)}
          </View>
          <View style={{ marginTop: 8 }}>{summaryWord(octavesPiece)}</View>
        </View>
        {divider}
        <View style={column}>
          {summaryWord(tempoPiece)}
          <View style={{ marginTop: 8 }}>{summaryWord(bpmPiece)}</View>
        </View>
      </View>

      {/* Staff layout: one line of words above the staff */}
      <View
        style={{
          flex: 1,
          paddingHorizontal: 16,
          paddingVertical: 12,
          gap: 8,
        }}
      >
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          pointerEvents="none"
          style={{
            flexDirection: "row",
            alignItems: "baseline",
            justifyContent: "center",
            columnGap: 5,
          }}
        >
          {staffLineWord(keyPiece)}
          {variantPieces.map(staffLineWord)}
          {familyPieces.map(staffLineWord)}
          {separator}
          {staffLineWord(octavesPiece)}
          {separator}
          {staffLineWord(tempoPiece)}
          {staffLineWord(bpmPiece)}
        </View>

        <View
          style={{ flex: 1 }}
          onLayout={(event) => {
            const { width, height } = event.nativeEvent.layout
            setStaffSize({ width, height })
          }}
        >
          {props.showStaff ? (
            <Animated.View
              entering={FadeIn.duration(220).delay(TRANSITION_MS - 120)}
              exiting={FadeOut.duration(120)}
              style={{ flex: 1 }}
            >
              {props.renderStaff(staffSize)}
            </Animated.View>
          ) : null}
        </View>
      </View>

      {/* The visible words, moving between the two layouts */}
      {pieces.map((piece) => {
        const from = layouts.summary[piece.id]
        const to = layouts.staff[piece.id]

        return from && to ? (
          <MovingPiece
            key={piece.id}
            piece={piece}
            from={from}
            to={to}
            progress={progress}
          />
        ) : null
      })}
    </View>
  )
}
