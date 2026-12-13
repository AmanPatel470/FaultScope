
import {
  BrowserRouter,
  Routes,
  Route,
} from 'react-router-dom'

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
import BlastRadius from './pages/BlastRadius'
import Experiments from './pages/Experiments'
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

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>

      <BrowserRouter>

        <Routes>

          <Route element={<DashboardLayout />}>

            <Route
              index
              element={<Overview />}
            />

            <Route
              path="services"
              element={<Services />}
            />

            <Route
              path="topology"
              element={<Topology />}
            />

            <Route
              path="telemetry"
              element={<Telemetry />}
            />

            <Route
              path="anomalies"
              element={<Anomalies />}
            />

            <Route
              path="blast-radius"
              element={<BlastRadius />}
            />

            <Route
              path="experiments"
              element={<Experiments />}
            />

            <Route
              path="incidents"
              element={
                <Placeholder
                  title="Incidents"
                  description="Investigate infrastructure disruptions."
                />
              }
            />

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
