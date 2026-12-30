import type { DrawMode } from './drawRegions'

/** Tools that Esc leaves: the three drawing tools (FE-26) and picking a feature on the map (FE-27). */
const TOOLS: DrawMode[] = ['rectangle', 'polygon', 'edit', 'pickFeature']

export interface EscapeContext {
  key: string
  defaultPrevented: boolean
  /** True when the key went to a popover, dialog or menu: those close themselves with Esc. */
  insideOverlay: boolean
  mode: DrawMode
}

/** Esc leaves the drawing tool, unless something else already used the key or a popover owns it. */
export function shouldLeaveToolOnEscape(context: EscapeContext): boolean {
  return context.key === 'Escape' && !context.defaultPrevented && !context.insideOverlay && TOOLS.includes(context.mode)
}

/** Id of the toolbar button of a tool, to give focus back to it after Esc. */
export const TOOL_BUTTON_ID: Partial<Record<DrawMode, string>> = {
  rectangle: 'mv-draw-rectangle',
  polygon: 'mv-draw-polygon',
  edit: 'mv-draw-edit',
  pickFeature: 'mv-pick-feature',
}
