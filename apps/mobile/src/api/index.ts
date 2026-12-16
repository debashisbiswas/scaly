import Constants from "expo-constants"
import { createApiClient } from "./client"

const DEV_SERVER_PORT = 3000

// In dev, reuse the host the device used to reach Metro (e.g.
// "192.168.1.20:8081"), so simulators and physical devices on the same network
// all find the local server without configuration.
function devServerUrl() {
  const metroHost = Constants.expoConfig?.hostUri?.split(":")[0] ?? "localhost"
  return `http://${metroHost}:${DEV_SERVER_PORT}`
}

const PRODUCTION_API_URL = "https://scaly-api.fly.dev"

export const apiUrl =
  process.env.EXPO_PUBLIC_API_URL ??
  (__DEV__ ? devServerUrl() : PRODUCTION_API_URL)

export const api = createApiClient(apiUrl)
