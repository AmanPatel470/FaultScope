import { useQuery } from '@tanstack/react-query'
import { fetchServiceHealth } from '../services/healthApi'

export default function useServiceHealth() {
  return useQuery({
    queryKey: ['service-health'],
    queryFn: fetchServiceHealth,

    refetchInterval: 5000,
    refetchIntervalInBackground: false,

    staleTime: 4000,
    retry: false,
    refetchOnWindowFocus: true,
  })
}