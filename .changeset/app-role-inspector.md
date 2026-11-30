---
"@aragon/app": patch
---

The debug panel's "Design system" group gets a "Show roles" switch for designers: while it is on, the hovered element is outlined and a small label lists its colour, text and spacing roles (inherited text roles and exceptions marked). Option/Alt + click, or Flag in the label, notes the role the element should have; the panel lists the flags of this browser and exports them as Markdown (copied) and JSON (downloaded). The inspector loads with the switch only, so other users never receive it.
