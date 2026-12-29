import type { InjectionKey } from 'vue'
import type { LayersApi } from './useLayers'

/** MapView creates one layer state and provides it; panels (FE-11) inject it. */
export const layersKey: InjectionKey<LayersApi> = Symbol('layers')
