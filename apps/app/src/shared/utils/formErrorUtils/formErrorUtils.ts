import type { FieldErrors, FieldValues } from 'react-hook-form';

export interface IFieldErrorEntry {
    /**
     * Path of the field, such as `actions.0.amount`, as react-hook-form names it.
     */
    path: string;
    /**
     * What react-hook-form registered for the field through `field.ref`, when anything was.
     */
    ref?: unknown;
}

// A field element not for people, which stands for its parent: a hidden input, or a copy kept out of reach on purpose
// (such as the "bubble" input Radix renders inside a checkbox, radio or switch, which carries the field's name).
const hiddenSelector = '[type="hidden"], [aria-hidden="true"]';
// Controls inside a field that the focus never goes to: those hidden from people or taken out of the tab order.
const notHidden = ':not([aria-hidden="true"]):not([tabindex="-1"])';

// An error message, as the kit's inline and card alerts mark theirs.
const errorMessageSelector = '[role="alert"][data-variant="critical"]';

// A control a person types into or picks from: what an invalid field's focus should land on first.
const entryControlSelector = [
    'input:not([type="hidden"]):not(:disabled)',
    'textarea:not(:disabled)',
    'select:not(:disabled)',
]
    .map((selector) => `${selector}${notHidden}`)
    .join(', ');
const focusableSelector = [
    entryControlSelector,
    `button:not(:disabled)${notHidden}`,
    `[tabindex]${notHidden}`,
].join(', ');

class FormErrorUtils {
    /**
     * Writes a field path the way react-hook-form's errors object nests it: a list index in brackets (`actions.[0]`,
     * `actions[0]`) becomes a plain segment (`actions.0`). Field names may use either form.
     */
    normalisePath = (path: string): string =>
        path.replace(/\.?\[(\d+)\]/g, '.$1').replace(/^\./, '');

    /**
     * Every error, each with its path and what react-hook-form registered for its field, in no particular order. An
     * error of a whole list has the path `<list>.root`, and no field of its own.
     */
    getErrorEntries = <TFormData extends FieldValues>(
        errors: FieldErrors<TFormData>,
    ): IFieldErrorEntry[] => {
        const entries: IFieldErrorEntry[] = [];

        const collect = (value: unknown, path: string) => {
            if (value == null || typeof value !== 'object') {
                return;
            }

            if (typeof (value as { type?: unknown }).type === 'string') {
                entries.push({ path, ref: (value as { ref?: unknown }).ref });
                return;
            }

            for (const [key, child] of Object.entries(value)) {
                // `ref` is the field's element, not an error.
                if (key !== 'ref') {
                    collect(child, path === '' ? key : `${path}.${key}`);
                }
            }
        };

        collect(errors, '');

        return entries;
    };

    /**
     * Scrolls to the first field with an error in page order, roughly centred, and focuses it, so the keyboard lands
     * there too. A field is found inside the container by the element registered for it: the element itself for a
     * `register` field, the element `useFormField` marked with `data-form-field` for the others; else by its `name`.
     * An element hidden from people stands for its parent. The focus goes to the element when a person can focus it,
     * else to the first shown, enabled control inside it, else to its first shown focusable element (such as a select
     * button), else nowhere. A field with an error but no element found still shows its error message: then the page
     * scrolls to the first error message instead, so a submit never stops with nothing in view.
     */
    focusFirstError = <TFormData extends FieldValues>(
        errors: FieldErrors<TFormData>,
        container: Element | Document = document,
    ) => {
        const fields = this.findFields(
            this.getErrorEntries(errors),
            container,
        ).filter((field): field is HTMLElement => field != null);

        const [first] = fields.sort((a, b) =>
            a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING
                ? -1
                : 1,
        );

        const reducedMotion =
            typeof window.matchMedia === 'function' &&
            window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const scrollOptions: ScrollIntoViewOptions = {
            block: 'center',
            behavior: reducedMotion ? 'auto' : 'smooth',
        };

        if (first == null) {
            const firstErrorMessage = Array.from(
                container.querySelectorAll<HTMLElement>(errorMessageSelector),
            ).find((element) => element.getClientRects().length > 0);
            firstErrorMessage?.scrollIntoView(scrollOptions);
            return;
        }

        const isHidden =
            first.matches(hiddenSelector) ||
            first.getClientRects().length === 0;
        const field = isHidden ? (first.parentElement ?? first) : first;
        // Only an element with a box can take the focus (not one hidden with `display: none`, say).
        const firstShown = (selector: string) =>
            Array.from(field.querySelectorAll<HTMLElement>(selector)).find(
                (element) => element.getClientRects().length > 0,
            );
        // A field element set to `tabindex="-1"` (such as a list's group) takes the focus itself: its first control may
        // be destructive, such as a row's Remove button.
        const target =
            field.matches(focusableSelector) ||
            field.getAttribute('tabindex') === '-1'
                ? field
                : (firstShown(entryControlSelector) ??
                  firstShown(focusableSelector));

        field.scrollIntoView(scrollOptions);
        target?.focus({ preventScroll: true });
    };

    // The element of each error's field inside the container: the one react-hook-form registered (`field.ref`), else
    // the first with its `name`; for the error of a whole list (`<list>.root`), the element named after the list.
    private findFields = (
        entries: IFieldErrorEntry[],
        container: Element | Document,
    ): (HTMLElement | undefined)[] => {
        const named = new Map<string, HTMLElement>();

        // `useFormField` marks the element given to a field's `ref` with its path; a plain input carries its `name`.
        for (const element of container.querySelectorAll<HTMLElement>(
            '[data-form-field], [name]',
        )) {
            const name = this.normalisePath(
                element.getAttribute('data-form-field') ??
                    element.getAttribute('name') ??
                    '',
            );

            if (!named.has(name)) {
                named.set(name, element);
            }
        }

        return entries.map(({ path: rawPath, ref }) => {
            if (ref instanceof HTMLElement && container.contains(ref)) {
                return ref;
            }

            const path = this.normalisePath(rawPath);

            return (
                named.get(path) ??
                (path.endsWith('.root')
                    ? named.get(path.slice(0, -'.root'.length))
                    : undefined)
            );
        });
    };
}

export const formErrorUtils = new FormErrorUtils();
