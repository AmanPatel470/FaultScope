import axios from 'axios'
import { SERVICES } from '../constants/services'

const client = axios.create({
  baseURL: '/gateway',
  timeout: 5000,
})

export async function fetchServiceHealth({ signal } = {}) {
  const [gateway, downstream] = await Promise.allSettled([
    client.get('/health', { signal }),
    client.get('/health/services', {
      signal,
      validateStatus: (status) =>
        status === 200 || status === 503,
    }),
  ])

  const gatewayData =
    gateway.status === 'fulfilled'
      ? gateway.value.data
      : null

  const downstreamData =
    downstream.status === 'fulfilled'
      ? downstream.value.data
      : null

  const gatewayHealthy =
    gatewayData?.service === 'api-gateway' &&
    gatewayData?.status === 'ok'

  const downstreamAvailable =
    Array.isArray(downstreamData?.services)

  if (!gatewayHealthy && !downstreamAvailable) {
    throw new Error('Unable to retrieve gateway health')
  }

  const services = SERVICES.map((service) => {
    if (service.id === 'api-gateway') {
      return {
        ...service,
        status: gatewayHealthy ? 'up' : 'unknown',
        latencyMs: null,
        uptimeSeconds: gatewayData?.uptimeSeconds ?? null,
      }
    }

    const health = downstreamAvailable
      ? downstreamData.services.find(
          (item) => item.service === service.id
        )
      : null

    return {
      ...service,
      status: ['up', 'down'].includes(health?.status)
        ? health.status
        : 'unknown',
      latencyMs: Number.isFinite(health?.latencyMs)
        ? health.latencyMs
        : null,
    }
  })

  return {
    services,
    timestamp: new Date().toISOString(),
    partial: !gatewayHealthy || !downstreamAvailable,
    healthy: services.filter((s) => s.status === 'up').length,
    unhealthy: services.filter((s) => s.status === 'down').length,
    unknown: services.filter((s) => s.status === 'unknown').length,
    total: services.length,
  }
}