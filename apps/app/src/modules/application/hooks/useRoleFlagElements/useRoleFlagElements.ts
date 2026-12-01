import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { IRoleFlag } from '../../utils/roleFlagUtils';
import { roleInspectorUtils } from '../../utils/roleInspectorUtils';

export interface IRoleFlagElement {
    /**
     * The saved flag.
     */
    flag: IRoleFlag;
    /**
     * The element of the current page the flag was saved on.
     */
    element: Element;
}

/**
 * Delay in ms between two look-ups while the page keeps changing.
 */
export const roleFlagElementsThrottle = 300;

const isInspectorNode = (node: Node) =>
    node instanceof Element && node.closest('[data-debug-panel]') != null;

/**
 * Finds the elements of the current page that have a saved flag. Looks again on route change and, while the page has
 * flags, when its content changes (throttled; changes inside the debug panel and the inspector are ignored). A flag
 * whose element is not found is left out.
 */
export const useRoleFlagElements = (flags: IRoleFlag[]): IRoleFlagElement[] => {
    const pathname = usePathname();
    const [found, setFound] = useState<IRoleFlagElement[]>([]);

    useEffect(() => {
        const pageFlags = flags.filter((flag) => flag.pathname === pathname);

        const update = () => {
            // Always a new list: the caller re-renders and re-measures the elements, which may have moved.
            setFound(
                pageFlags.flatMap((flag) => {
                    const element = roleInspectorUtils.findFlagElement(flag);
                    return element == null ? [] : [{ flag, element }];
                }),
            );
        };

        update();

        if (pageFlags.length === 0) {
            return;
        }

        let timeout: number | undefined;
        const observer = new MutationObserver((records) => {
            if (
                timeout != null ||
                records.every(({ target }) => isInspectorNode(target))
            ) {
                return;
            }

            timeout = window.setTimeout(() => {
                timeout = undefined;
                update();
            }, roleFlagElementsThrottle);
        });
        observer.observe(document.body, { childList: true, subtree: true });

        return () => {
            observer.disconnect();
            window.clearTimeout(timeout);
        };
    }, [flags, pathname]);

    return found;
};
