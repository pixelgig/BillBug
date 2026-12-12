'use client'

import * as React from "react"

/**
 * Render mode for the invoice page. The editable canvas renders with
 * readOnly=false (the default), the live preview renders the SAME component
 * tree with readOnly=true. Keeping one component for both — switched only by
 * this flag — is what guarantees the preview is pixel-identical to the canvas
 * for every template (the per-template styling lives in global CSS keyed on
 * the section class names, which both modes preserve).
 */
const RenderModeContext = React.createContext({ readOnly: false, blankForm: false })

export function RenderModeProvider({
  readOnly,
  blankForm = false,
  children,
}: {
  readOnly: boolean
  blankForm?: boolean
  children: React.ReactNode
}) {
  return (
    <RenderModeContext.Provider value={{ readOnly, blankForm }}>
      {children}
    </RenderModeContext.Provider>
  )
}

/** Returns true when the invoice is being rendered as a static preview. */
export function useReadOnly() {
  return React.useContext(RenderModeContext).readOnly
}

export function useBlankForm() {
  return React.useContext(RenderModeContext).blankForm
}
