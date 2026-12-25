import { scrollUtils } from './scrollUtils';

describe('scrollUtils utils', () => {
    const createElements = (overflowY: string, overflowing: boolean) => {
        const parent = document.createElement('div');
        const child = document.createElement('div');
        parent.style.overflowY = overflowY;
        parent.appendChild(child);
        document.body.appendChild(parent);
        Object.defineProperty(parent, 'scrollHeight', { value: 500 });
        Object.defineProperty(parent, 'clientHeight', {
            value: overflowing ? 100 : 500,
        });

        return { parent, child };
    };

    afterEach(() => {
        document.body.innerHTML = '';
    });

    describe('getScrollContainer', () => {
        it('returns the nearest ancestor that scrolls', () => {
            const { parent, child } = createElements('auto', true);
            expect(scrollUtils.getScrollContainer(child)).toBe(parent);
        });

        it('returns the ancestor for the scroll overflow value', () => {
            const { parent, child } = createElements('scroll', true);
            expect(scrollUtils.getScrollContainer(child)).toBe(parent);
        });

        it('skips an ancestor whose content does not overflow', () => {
            const { child } = createElements('auto', false);
            expect(scrollUtils.getScrollContainer(child)).toBe(window);
        });

        it('skips an ancestor whose overflow-y does not scroll', () => {
            const { child } = createElements('hidden', true);
            expect(scrollUtils.getScrollContainer(child)).toBe(window);
        });

        it('falls back to the window when no ancestor scrolls', () => {
            const element = document.createElement('div');
            document.body.appendChild(element);
            expect(scrollUtils.getScrollContainer(element)).toBe(window);
        });
    });
});
