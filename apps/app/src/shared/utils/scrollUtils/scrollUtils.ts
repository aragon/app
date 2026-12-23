class ScrollUtils {
    /**
     * The nearest ancestor of the element that scrolls (e.g. the dialog the element sits in), else the window.
     */
    getScrollContainer = (element: HTMLElement): HTMLElement | Window => {
        let parent = element.parentElement;

        while (parent != null) {
            const { overflowY } = window.getComputedStyle(parent);
            const scrolls =
                /(auto|scroll|overlay)/.test(overflowY) &&
                parent.scrollHeight > parent.clientHeight;

            if (scrolls) {
                return parent;
            }

            parent = parent.parentElement;
        }

        return window;
    };
}

export const scrollUtils = new ScrollUtils();
