import { useEffect, useState } from 'react'

import {
  RECOVERY_DURATION,
} from '../constants/experiments'

export default function useChaosExperiment() {
  const [experiment, setExperiment] = useState(null)
  const [history, setHistory] = useState([])
  const [now, setNow] = useState(Date.now)

  const status = experiment?.status ?? 'idle'

  const isActive =
    status === 'running' ||
    status === 'recovering'

  const remaining = isActive
    ? Math.max(
        0,
        Math.ceil((experiment.deadline - now) / 1000)
      )
    : 0

  useEffect(() => {
    if (!isActive) return

    const timer = window.setInterval(() => {
      setNow(Date.now())
    }, 250)

    return () => window.clearInterval(timer)
  }, [isActive])

  useEffect(() => {
    if (!isActive || remaining > 0) return

    if (status === 'running') {
      const timestamp = Date.now()

      setExperiment((current) => {
        if (current?.status !== 'running') {
          return current
        }

        return {
          ...current,
          status: 'recovering',
          deadline:
            timestamp + RECOVERY_DURATION * 1000,
          timeline: [
            ...current.timeline,
            {
              time: timestamp,
              message: 'Injection duration completed.',
            },
            {
              time: timestamp,
              message: 'Simulated recovery initiated.',
            },
          ],
        }
      })
    }

    if (status === 'recovering') {
      const timestamp = Date.now()

      setExperiment((current) => {
        if (current?.status !== 'recovering') {
          return current
        }

        return {
          ...current,
          status: current.stopped
            ? 'stopped'
            : 'completed',
          endedAt: timestamp,
          timeline: [
            ...current.timeline,
            {
              time: timestamp,
              message:
                'Simulated recovery completed.',
            },
          ],
        }
      })
    }
  }, [isActive, remaining, status])

  useEffect(() => {
    if (
      status !== 'completed' &&
      status !== 'stopped'
    ) {
      return
    }

    setHistory((current) => {
      if (
        current.some(
          (item) => item.id === experiment.id
        )
      ) {
        return current
      }

      return [experiment, ...current]
    })
  }, [experiment, status])

  function startExperiment(config) {
    if (isActive) return

    const timestamp = Date.now()

    setNow(timestamp)

    setExperiment({
      ...config,
      id: `EXP-${crypto.randomUUID().slice(0, 8)}`,
      status: 'running',
      startedAt: timestamp,
      deadline:
        timestamp + config.duration * 1000,
      stopped: false,
      timeline: [
        {
          time: timestamp,
          message: 'Experiment initialized.',
        },
        {
          time: timestamp,
          message:
            `${config.typeName} simulated on ${config.serviceName}.`,
        },
        {
          time: timestamp,
          message:
            'Dependency impact calculated.',
        },
      ],
    })
  }

  function stopExperiment() {
    if (status !== 'running') return

    const timestamp = Date.now()

    setNow(timestamp)

    setExperiment((current) => ({
      ...current,
      status: 'recovering',
      stopped: true,
      deadline:
        timestamp + RECOVERY_DURATION * 1000,
      timeline: [
        ...current.timeline,
        {
          time: timestamp,
          message:
            'Experiment stopped by operator.',
        },
        {
          time: timestamp,
          message:
            'Simulated recovery initiated.',
        },
      ],
    }))
  }

  function resetExperiment() {
    if (isActive) return

    setExperiment(null)
  }

  function clearHistory() {
    if (isActive) return

    setHistory([])
  }

  const progress =
    status === 'running'
      ? Math.min(
          100,
          Math.max(
            0,
            Math.round(
              (1 - remaining / experiment.duration) * 100
            )
          )
        )
      : status === 'idle'
        ? 0
        : 100

  return {
    experiment,
    history,
    status,
    isActive,
    remaining,
    progress,
    startExperiment,
    stopExperiment,
    resetExperiment,
    clearHistory,
  }
}
