import type { InjectionKey } from 'vue'
import type { PickApi } from './usePickFeature'

/** `MapView` calls `usePickFeature` once and provides it; the Analysis tab injects it (FE-28). */
export const pickKey: InjectionKey<PickApi> = Symbol('pick')
