export const EXPERIMENT_TYPES = [
  {
    id: 'outage',
    name: 'Service outage',
    description:
      'Simulate a service becoming completely unavailable.',
  },
  {
    id: 'latency',
    name: 'Latency injection',
    description:
      'Simulate additional response latency in a service.',
  },
  {
    id: 'errors',
    name: 'Error injection',
    description:
      'Simulate an increased percentage of failed requests.',
  },
]

export const EXPERIMENT_DURATIONS = [
  15,
  30,
  60,
  120,
]

export const RECOVERY_DURATION = 5

export const EXPERIMENT_STATUS = {
  IDLE: 'idle',
  RUNNING: 'running',
  RECOVERING: 'recovering',
  COMPLETED: 'completed',
  STOPPED: 'stopped',
}
