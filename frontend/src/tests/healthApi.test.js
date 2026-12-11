import { describe, it, expect, vi, beforeEach } from 'vitest'

const { mockGet } = vi.hoisted(() => ({
  mockGet: vi.fn(),
}))

vi.mock('axios', () => ({
  default: {
    create: () => ({
      get: mockGet,
    }),
  },
}))

import { fetchServiceHealth } from '../services/healthApi'

const gateway = {
  data: {
    service: 'api-gateway',
    status: 'ok',
    uptimeSeconds: 100,
  },
}

const downstreamServices = [
  'auth-service',
  'order-service',
  'payment-service',
  'inventory-service',
  'notification-service',
]

function downstream(failedService = null) {
  return {
    status: failedService ? 503 : 200,
    data: {
      status: failedService ? 'degraded' : 'ok',
      services: downstreamServices.map((service) => ({
        service,
        status: service === failedService ? 'down' : 'up',
        latencyMs: 3.2,
      })),
    },
  }
}

describe('Service health API', () => {
  beforeEach(() => {
    mockGet.mockReset()
  })

  it('reports all six services as operational', async () => {
    mockGet
      .mockResolvedValueOnce(gateway)
      .mockResolvedValueOnce(downstream())

    const result = await fetchServiceHealth()

    expect(result.total).toBe(6)
    expect(result.healthy).toBe(6)
    expect(result.unhealthy).toBe(0)
    expect(result.unknown).toBe(0)
    expect(result.partial).toBe(false)
  })

  it('detects a payment service failure', async () => {
    mockGet
      .mockResolvedValueOnce(gateway)
      .mockResolvedValueOnce(downstream('payment-service'))

    const result = await fetchServiceHealth()

    expect(result.healthy).toBe(5)
    expect(result.unhealthy).toBe(1)

    expect(
      result.services.find((s) => s.id === 'payment-service')
        .status
    ).toBe('down')
  })

  it('accepts degraded HTTP 503 health responses', async () => {
    mockGet
      .mockResolvedValueOnce(gateway)
      .mockResolvedValueOnce(downstream('payment-service'))

    await fetchServiceHealth()

    const options = mockGet.mock.calls[1][1]

    expect(options.validateStatus(503)).toBe(true)
    expect(options.validateStatus(200)).toBe(true)
    expect(options.validateStatus(500)).toBe(false)
  })

  it('detects service recovery', async () => {
    mockGet
      .mockResolvedValueOnce(gateway)
      .mockResolvedValueOnce(downstream('payment-service'))
      .mockResolvedValueOnce(gateway)
      .mockResolvedValueOnce(downstream())

    const failed = await fetchServiceHealth()
    const recovered = await fetchServiceHealth()

    expect(failed.unhealthy).toBe(1)
    expect(recovered.unhealthy).toBe(0)
    expect(recovered.healthy).toBe(6)
  })

  it('rejects when the gateway is unreachable', async () => {
    mockGet.mockRejectedValue(new Error('Network error'))

    await expect(fetchServiceHealth()).rejects.toThrow(
      'Unable to retrieve gateway health'
    )
  })

  it('marks downstream services unknown when checks fail', async () => {
    mockGet
      .mockResolvedValueOnce(gateway)
      .mockRejectedValueOnce(new Error('Timeout'))

    const result = await fetchServiceHealth()

    expect(result.healthy).toBe(1)
    expect(result.unknown).toBe(5)
    expect(result.unhealthy).toBe(0)
    expect(result.partial).toBe(true)
  })

  it('handles missing service observations', async () => {
    mockGet
      .mockResolvedValueOnce(gateway)
      .mockResolvedValueOnce({
        data: {
          services: [],
        },
      })

    const result = await fetchServiceHealth()

    expect(result.healthy).toBe(1)
    expect(result.unknown).toBe(5)
  })

  it('preserves health-check latency', async () => {
    mockGet
      .mockResolvedValueOnce(gateway)
      .mockResolvedValueOnce(downstream())

    const result = await fetchServiceHealth()

    const payment = result.services.find(
      (s) => s.id === 'payment-service'
    )

    expect(payment.latencyMs).toBe(3.2)
  })
})