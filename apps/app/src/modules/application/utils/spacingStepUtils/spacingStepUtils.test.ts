import { spacingStepUtils } from './spacingStepUtils';

describe('spacingStep utils', () => {
    afterEach(() => {
        delete document.documentElement.dataset.spacing;
    });

    it('maps a gap name to one step', () => {
        expect(spacingStepUtils.getStep('gap-related')).toEqual('gap-sm');
        expect(spacingStepUtils.getStep('gap-group-stepped--16-24')).toEqual(
            'gap-md',
        );
        expect(spacingStepUtils.getStep('gap-section-wide')).toEqual(
            'layout-region',
        );
    });

    it('maps each axis of an inset name to its own step, one value per step', () => {
        expect(spacingStepUtils.getStep('inset-item', 'x')).toEqual('inset-lg');
        expect(spacingStepUtils.getStep('inset-item', 'y')).toEqual('inset-md');
        expect(spacingStepUtils.getStep('inset-item')).toEqual(
            'inset-lg / inset-md',
        );
        expect(spacingStepUtils.getStep('inset-surface')).toEqual('inset-lg');
        expect(spacingStepUtils.getStep('inset-page', 'x')).toEqual(
            'layout-margin',
        );
    });

    it('maps the spaces of a control size and leaves its height alone', () => {
        expect(spacingStepUtils.getStep('control-md', 'x')).toEqual('inset-md');
        expect(spacingStepUtils.getStep('control-md', 'gap')).toEqual('gap-xs');
        expect(spacingStepUtils.getStep('control-item', 'y')).toEqual(
            'inset-md',
        );
        expect(spacingStepUtils.getStep('control-md')).not.toContain('height');
    });

    it('reads the steps of the active Sio preview', () => {
        document.documentElement.dataset.spacing = 'simple-sio-updated';

        expect(spacingStepUtils.getStep('inset-surface-wide', 'x')).toEqual(
            'inset-lg',
        );
        expect(spacingStepUtils.isPreviewActive()).toBe(true);

        document.documentElement.dataset.spacing = 'simple-sio';

        expect(spacingStepUtils.getStep('inset-surface-wide', 'x')).toEqual(
            'inset-xl',
        );
    });

    it('is active only under the preview mode', () => {
        expect(spacingStepUtils.isPreviewActive()).toBe(false);
        document.documentElement.dataset.spacing = 'simple-sio';
        expect(spacingStepUtils.isPreviewActive()).toBe(true);
    });
});
