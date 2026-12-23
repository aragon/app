/*
 * Takes the user to the first error of a form, as the app does on a failed submit (formErrorUtils.focusFirstError): the
 * page scrolls until the field is in the middle, and the field takes the focus. Loaded by the wizards that check a form.
 *
 *   focusFirstError()   call it after the state that shows the errors is set; it waits for them to be drawn.
 *
 * It looks in the open dialog when there is one, else in the whole page. A field with an error is found by its message
 * (the kit marks a critical alert), or by data-field-error on a control that shows its error by colour alone.
 */
window.focusFirstError = (() => {
    const ERROR = '[role="alert"][data-variant="critical"], [data-field-error]';
    const SHOWN = ':not([aria-hidden="true"]):not([tabindex="-1"])';
    const ENTRY = `input:not([type="hidden"]):not(:disabled)${SHOWN}, textarea:not(:disabled)${SHOWN}, select:not(:disabled)${SHOWN}, [contenteditable="true"]`;
    const FOCUSABLE = `${ENTRY}, button:not(:disabled)${SHOWN}`;
    const isShown = (el) => el.getClientRects().length > 0;

    // The field a message belongs to: the closest element around it that also holds a control.
    const fieldOf = (error, root) => {
        for (let el = error; el && el !== root && el.tagName !== 'FORM'; el = el.parentElement) {
            if (el.matches(FOCUSABLE)) {
                return { field: el, control: el };
            }
            for (const selector of [ENTRY, FOCUSABLE]) {
                const control = [...el.querySelectorAll(selector)].find(isShown);
                if (control) {
                    return { field: el, control };
                }
            }
        }
        return { field: error, control: null };
    };

    return () => {
        let frames = 0;
        const look = () => {
            frames += 1;
            const dialogs = document.querySelectorAll('[role="dialog"], [role="alertdialog"]');
            const root = dialogs[dialogs.length - 1] || document.body;
            const error = [...root.querySelectorAll(ERROR)].find(isShown);
            // The errors are drawn a frame or two after the state is set; a contract call's fields check themselves first.
            if (frames < 4 || (!error && frames < 40)) {
                requestAnimationFrame(look);
                return;
            }
            if (!error) {
                return;
            }
            const { field, control } = fieldOf(error, root);
            const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            field.scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' });
            if (control) {
                control.focus({ preventScroll: true });
            }
        };
        requestAnimationFrame(look);
    };
})();
