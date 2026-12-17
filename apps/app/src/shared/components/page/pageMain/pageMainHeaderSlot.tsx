'use client';

import { createContext, useContext } from 'react';

export interface IPageMainHeaderSlot {
    /**
     * Element beside the header actions that a filter of the page renders into, null until it is mounted.
     */
    element: HTMLElement | null;
}

/**
 * Set by `Page.Main` when it has a header: a filter of the page (the dropdown of `PluginFilterComponent`) renders
 * beside the header actions instead of in its own row above the list.
 */
export const PageMainHeaderSlotContext =
    createContext<IPageMainHeaderSlot | null>(null);

export const usePageMainHeaderSlot = (): IPageMainHeaderSlot | null =>
    useContext(PageMainHeaderSlotContext);
