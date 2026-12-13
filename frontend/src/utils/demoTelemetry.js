export const TIME_RANGES = [
  { label: '5 minutes', value: 5 },
  { label: '15 minutes', value: 15 },
  { label: '1 hour', value: 60 },
  { label: '6 hours', value: 360 },
  { label: '24 hours', value: 1440 },
]

export function generateDemoTelemetry(
  service = 'all',
  minutes = 60
) {
  const points = 60

  const seed = String(service)
    .split('')
    .reduce((sum, char) => sum + char.charCodeAt(0), 0)

  const multiplier = service === 'all'
    ? 1
    : 0.15 + (seed % 30) / 100

  const end = Date.now()

  return Array.from({ length: points }, (_, index) => {
    const wave = Math.sin(index * 0.35 + seed)
    const variation = Math.cos(index * 0.83 + seed)
    const spike = index % 19 === 0 ? 1.8 : 1

    const timestamp =
      end - ((points - 1 - index) / (points - 1))
      * minutes * 60000

    const requests = Math.max(
      0,
      Math.round(
        (240 + wave * 45 + variation * 25)
        * multiplier * spike
      )
    )

    const p50 = Math.round(35 + (wave + 1) * 12)
    const p95 = Math.round(p50 * 2.5 * spike)
    const p99 = Math.round(p95 * 1.6)

    const errorRate = Number(
      Math.max(
        0,
        (0.4 + (variation + 1) * 0.5) * spike
      ).toFixed(2)
    )

    return {
      timestamp,
      time: new Date(timestamp).toLocaleTimeString(
        [],
        { hour: '2-digit', minute: '2-digit' }
      ),
      requests,
      p50,
      p95,
      p99,
      errorRate,
    }
  })
}
