import { BrowserRouter, Routes, Route } from 'react-router-dom'

import {
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query'

import DashboardLayout from './components/layout/DashboardLayout'

import Overview from './pages/Overview'
import Services from './pages/Services'
import Topology from './pages/Topology'
import Telemetry from './pages/Telemetry'
import Anomalies from './pages/Anomalies'
import Placeholder from './pages/Placeholder'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 5000,
      refetchOnWindowFocus: false,
    },
  },
})

const pages = [
  {
    path: 'blast-radius',
    title: 'Blast radius',
    description: 'Analyse the potential impact of service failures.',
  },
  {
    path: 'experiments',
    title: 'Chaos experiments',
    description: 'Explore controlled failures and recovery evidence.',
  },
  {
    path: 'incidents',
    title: 'Incidents',
    description: 'Investigate infrastructure disruptions.',
  },
]

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route element={<DashboardLayout />}>

            <Route index element={<Overview />} />

            <Route path="services" element={<Services />} />

            <Route path="topology" element={<Topology />} />

            <Route path="telemetry" element={<Telemetry />} />

            <Route path="anomalies" element={<Anomalies />} />

            {pages.map(({ path, title, description }) => (
              <Route
                key={path}
                path={path}
                element={
                  <Placeholder
                    title={title}
                    description={description}
                  />
                }
              />
            ))}

            <Route
              path="*"
              element={
                <Placeholder
                  title="Page not found"
                  description="Select a module from the navigation."
                />
              }
            />

          </Route>
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  )
}
