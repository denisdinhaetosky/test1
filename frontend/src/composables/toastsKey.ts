import type { InjectionKey } from 'vue'
import type { ToastsApi } from './useToasts'

export const toastsKey: InjectionKey<ToastsApi> = Symbol('toasts')
