import { useEffect } from "react"
import { Stack } from "expo-router"
import * as SplashScreen from "expo-splash-screen"
import { useFonts } from "expo-font"
import { Inter_600SemiBold } from "@expo-google-fonts/inter"
import { GestureHandlerRootView } from "react-native-gesture-handler"

import { useRememberSignedInAccount } from "@/api/auth"
import { useFlowPositionsBackfill } from "@/db/backfillFlowPositions"
import { usePracticeRatingsBackfill } from "@/db/backfillPracticeRatings"
import { useLogDbBootStatus } from "@/db/bootstrap"
import { useDbMigrations } from "@/db/migrate"
import { useBackgroundSync } from "@/sync/backgroundSync"
import { FlowStoreProvider } from "@/providers/FlowStoreProvider"
import { fullScreenGestureEnabled } from "@/config"

SplashScreen.preventAutoHideAsync()

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_600SemiBold,

    // TODO: 3mb to display a few icons? Maybe find an alternative...
    BravuraText: require("./assets/fonts/BravuraText.otf"),
  })
  const { success, error } = useDbMigrations()
  useLogDbBootStatus({ success, error })
  const isRatingsBackfillDone = usePracticeRatingsBackfill(success)
  const isPositionsBackfillDone = useFlowPositionsBackfill(success)
  const isBackfillDone = isRatingsBackfillDone && isPositionsBackfillDone
  useRememberSignedInAccount()
  useBackgroundSync()

  useEffect(() => {
    const fontsReady = fontsLoaded || Boolean(fontError)
    const dbReady = (success && isBackfillDone) || Boolean(error)

    if (fontsReady && dbReady) {
      SplashScreen.hideAsync()
    }
  }, [fontsLoaded, fontError, success, isBackfillDone, error])

  if (error) {
    throw error
  }

  if ((!fontsLoaded && !fontError) || !success || !isBackfillDone) {
    return null
  }

  // TODO: We can disable fullScreenGestureEnabled here, but how do we just
  // disable it for a single screen?
  // Or maybe disabling it for all screens is fine for now?
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <FlowStoreProvider>
        <Stack
          screenOptions={{
            headerShown: false,
            animationTypeForReplace: "pop",
            fullScreenGestureEnabled,
          }}
        />
      </FlowStoreProvider>
    </GestureHandlerRootView>
  )
}
