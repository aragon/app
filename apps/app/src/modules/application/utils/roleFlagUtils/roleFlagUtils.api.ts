import type { RoleLayer } from '../roleInspectorUtils';

export interface IRoleFlag {
    /**
     * Unique id of the flag.
     */
    id: string;
    /**
     * When the flag was saved, as an ISO date.
     */
    createdAt: string;
    /**
     * Full URL of the page.
     */
    url: string;
    /**
     * Pathname of the page.
     */
    pathname: string;
    /**
     * Short CSS path of the flagged element.
     */
    cssPath: string;
    /**
     * First characters of the element's text.
     */
    text: string;
    /**
     * Classes of the element.
     */
    classList: string[];
    /**
     * Viewport width in px when the flag was saved.
     */
    viewportWidth: number;
    /**
     * Active token preview modes (`data-theme`, `data-typography`, `data-spacing`).
     */
    previewModes: Record<string, string>;
    /**
     * Roles the element has, per layer, formatted for a person.
     */
    currentRoles: Record<RoleLayer, string[]>;
    /**
     * Role the element should have, per layer; a layer left out keeps its roles.
     */
    intendedRoles: Partial<Record<RoleLayer, string>>;
    /**
     * Free-text note.
     */
    note: string;
}
