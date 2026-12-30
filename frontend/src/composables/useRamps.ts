import { ref } from 'vue'
import { getRamps, type Ramp } from '../lib/api'

const ramps = ref<Ramp[]>([])
let loading: Promise<void> | null = null

/**
 * The color ramps of the server (docs/api-contract.md `GET /api/render/ramps`), fetched once for the whole page.
 * A failed fetch is tried again the next time a Style block asks; until then the list is empty.
 */
export function useRamps() {
  if (!loading) {
    loading = getRamps()
      .then((items) => {
        ramps.value = items
      })
      .catch(() => {
        loading = null
      })
  }
  return ramps
}
