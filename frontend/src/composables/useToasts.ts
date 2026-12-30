import { getCurrentScope, inject, onScopeDispose, shallowRef } from 'vue'
import { createToastQueue, type Toast, type ToastInput } from '../lib/toasts'
import { toastsKey } from './toastsKey'

/** Creates the notification queue. Call once (in `MapView`) and `provide(toastsKey, …)`; others use `useToasts()`. */
export function createToasts() {
  const toasts = shallowRef<Toast[]>([])
  const queue = createToastQueue((next) => (toasts.value = next))
  if (getCurrentScope()) onScopeDispose(() => queue.clear())
  return {
    toasts,
    show: (toast: ToastInput) => queue.add(toast),
    update: queue.update,
    dismiss: queue.dismiss,
    pause: queue.pause,
    resume: queue.resume,
  }
}

export type ToastsApi = ReturnType<typeof createToasts>

/** The queue provided by `MapView`. */
export function useToasts(): ToastsApi {
  const api = inject(toastsKey)
  if (!api) throw new Error('useToasts() needs a parent that provides toastsKey (MapView).')
  return api
}
