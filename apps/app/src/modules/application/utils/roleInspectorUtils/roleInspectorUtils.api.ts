/**
 * The layers of the role inspector, in the order it shows them. Here, not in `roleInspectorUtils.ts`, so the flag list
 * of the debug panel reads them without loading the kit's token map.
 */
export const roleLayers = ['colour', 'text', 'spacing'] as const;

export type RoleLayer = (typeof roleLayers)[number];

/**
 * The name a person reads for each layer.
 */
export const roleLayerLabels: Record<RoleLayer, string> = {
    colour: 'Colour',
    text: 'Text',
    spacing: 'Spacing',
};

/**
 * The kit's CSS variables, each with the path of the token it holds (`--guk-space-gap-related` →
 * `space.role.gap-related.base`).
 */
export type TokenVariables = Record<string, string>;

/**
 * The kit's CSS variables, each with the description of its token or role group (`--guk-space-gap-related` → `Use
 * between the parts of one item or field: …`).
 */
export type TokenDescriptions = Record<string, string>;

export interface IRoleLine {
    /**
     * The line a person reads: `property: role`.
     */
    text: string;
    /**
     * What the role is for, undefined when the kit gives no description.
     */
    description?: string;
}

export interface IRoleEntry {
    /**
     * Layer of the role.
     */
    layer: RoleLayer;
    /**
     * What the class sets, in plain words (`background`, `padding x`, `type`, `modifier`).
     */
    property: string;
    /**
     * Token name of the role (`bg-surface-primary`, `body--unstepped`, `gap-related`, `strong`).
     */
    role: string;
    /**
     * Role without its exception pattern (`body` for `body--unstepped`).
     */
    baseRole: string;
    /**
     * Pattern of an exception (`unstepped` for `body--unstepped`), undefined for a role.
     */
    exception?: string;
    /**
     * What the role is for, from the kit's token descriptions; undefined for a modifier or a token without one.
     */
    description?: string;
    /**
     * Variant prefix of the class (`hover`, `md`, `group-hover`), undefined when the role always applies.
     */
    variant?: string;
}

export interface IInheritedTypeRole {
    /**
     * Typography role set on the nearest ancestor.
     */
    entry: IRoleEntry;
    /**
     * Short CSS path of that ancestor.
     */
    from: string;
}

export interface IElementRoles {
    /**
     * Colour roles: background, text, border, icon and ring.
     */
    colour: IRoleEntry[];
    /**
     * Typography roles and modifiers set on the element itself.
     */
    text: IRoleEntry[];
    /**
     * Typography role the element inherits when it sets none itself, undefined when it sets one or nothing above it
     * does.
     */
    inheritedText?: IInheritedTypeRole;
    /**
     * Spacing roles: padding, margin, gap and size.
     */
    spacing: IRoleEntry[];
}
