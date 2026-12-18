---
"@aragon/app": patch
---

The debug panel's "Design system" group gets a "Show roles" switch for designers, with the list of flags right below it: while it is on, the hovered element is outlined and a small label lists its colour, text and spacing roles (inherited text roles and exceptions marked). Flag in the label (or Alt-click) notes the role the element should have; flagged elements of the page get a "Flagged" marker, and hovering one shows its flag to edit or remove. The panel lists the flags of this browser and exports them as Markdown (copied) and JSON (downloaded), and a rule now separates its groups of options. The inspector loads with the switch only, so other users never receive it.
