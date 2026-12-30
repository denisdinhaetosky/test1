import type { InjectionKey } from 'vue'
import type { DrawApi } from './useDraw'

/** `MapView` calls `useDraw` once and provides the result; the toolbar and the Analysis tab inject it (FE-26, FE-28). */
export const drawKey: InjectionKey<DrawApi> = Symbol('draw')
