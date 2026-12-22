import { TEMPO_BUCKETS } from "./constants"

export namespace TempoSetting {
  type Single = {
    kind: "single"
    bpm: number
  }

  type Range = {
    kind: "range"
    minBpm: number
    maxBpm: number
  }

  export type Shape = Single | Range

  export function practiceBpm(setting: Shape) {
    if (setting.kind === "single") {
      return setting.bpm
    }

    // A range here is one of the tempo buckets. Practicing at the bottom of the
    // bucket keeps tempos looking even rather than something like 111 bpm.
    return setting.minBpm
  }

  export function contains(setting: Shape, bpm: number) {
    if (setting.kind === "single") {
      return bpm === setting.bpm
    }

    return bpm >= setting.minBpm && bpm <= setting.maxBpm
  }

  export function expand(setting: Shape): Shape[] {
    if (setting.kind === "single") {
      return [setting]
    }

    return TEMPO_BUCKETS.filter(
      (bucket) =>
        bucket.maxBpm >= setting.minBpm && bucket.minBpm <= setting.maxBpm,
    ).map((bucket) => ({
      kind: "range",
      minBpm: bucket.minBpm,
      maxBpm: bucket.maxBpm,
    }))
  }
}
