
export const TOPOLOGY_LAYOUT = [
  {
    id: 'gateway',
    port: 3000,
    position: { x: 300, y: 0 },
  },
  {
    id: 'auth',
    port: 3001,
    position: { x: 40, y: 180 },
  },
  {
    id: 'order',
    port: 3002,
    position: { x: 300, y: 180 },
  },
  {
    id: 'payment',
    port: 3003,
    position: { x: 40, y: 360 },
  },
  {
    id: 'inventory',
    port: 3004,
    position: { x: 300, y: 360 },
  },
  {
    id: 'notification',
    port: 3005,
    position: { x: 560, y: 360 },
  },
]

export const TOPOLOGY_DEPENDENCIES = [
  {
    id: 'gateway-auth',
    source: 'gateway',
    target: 'auth',
  },
  {
    id: 'gateway-order',
    source: 'gateway',
    target: 'order',
  },
  {
    id: 'order-payment',
    source: 'order',
    target: 'payment',
  },
  {
    id: 'order-inventory',
    source: 'order',
    target: 'inventory',
  },
  {
    id: 'order-notification',
    source: 'order',
    target: 'notification',
  },
]
