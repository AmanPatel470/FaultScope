import {
  LayoutDashboard,
  Layers3,
  Network,
  Activity,
  Radar,
  GitFork,
  FlaskConical,
  TriangleAlert,
} from 'lucide-react'

export const navigation = [
  {
    label: 'Workspace',
    items: [
      { label: 'Overview', path: '/', icon: LayoutDashboard },
      { label: 'Services', path: '/services', icon: Layers3 },
      { label: 'Topology', path: '/topology', icon: Network },
      { label: 'Telemetry', path: '/telemetry', icon: Activity },
    ],
  },
  {
    label: 'Intelligence',
    items: [
      { label: 'Anomalies', path: '/anomalies', icon: Radar },
      { label: 'Blast radius', path: '/blast-radius', icon: GitFork },
      { label: 'Experiments', path: '/experiments', icon: FlaskConical },
      { label: 'Incidents', path: '/incidents', icon: TriangleAlert },
    ],
  },
]