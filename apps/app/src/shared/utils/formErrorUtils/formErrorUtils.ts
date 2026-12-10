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

// Not for people: hidden inputs, and copies kept out of reach on purpose (such as the "bubble" input Radix renders
// inside a checkbox, radio or switch, which carries the field's name).
const hiddenSelector = '[type="hidden"], [aria-hidden="true"], [tabindex="-1"]';
const notHidden = ':not([aria-hidden="true"]):not([tabindex="-1"])';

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
     * The fields with an error, each with its path and what react-hook-form registered for it, in no particular order.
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
                // `ref` is the field's element, `root` an error of a whole list: neither is a field of its own.
                if (key !== 'ref' && key !== 'root') {
                    collect(child, path === '' ? key : `${path}.${key}`);
                }
            }
        };

        collect(errors, '');

        return entries;
    };

    /**
     * Scrolls to the first field with an error in page order, roughly centred, and focuses it, so the keyboard lands
     * there too. A field is found by the element react-hook-form registered for it (`field.ref`) or by its `name`
     * attribute, inside the container. An element hidden from people stands for its parent. The focus goes to the
     * element when a person can focus it, else to the first enabled control inside it, else to its first focusable
     * element (such as a select button), else nowhere. Does nothing when no field with an error is on screen.
     */
    focusFirstError = <TFormData extends FieldValues>(
        errors: FieldErrors<TFormData>,
        container: Element | Document = document,
    ) => {
        const entries = this.getErrorEntries(errors);
        const paths = new Set(entries.map(({ path }) => path));

        const named = Array.from(
            container.querySelectorAll<HTMLElement>('[name]'),
        ).filter((element) => paths.has(element.getAttribute('name') ?? ''));
        const registered = entries
            .map(({ ref }) => ref)
            .filter(
                (ref): ref is HTMLElement =>
                    ref instanceof HTMLElement && container.contains(ref),
            );

        const [first] = [...named, ...registered].sort((a, b) =>
            a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING
                ? -1
                : 1,
        );

        if (first == null) {
            return;
        }

        const isHidden =
            first.matches(hiddenSelector) ||
            first.getClientRects().length === 0;
        const field = isHidden ? (first.parentElement ?? first) : first;
        const target = field.matches(focusableSelector)
            ? field
            : (field.querySelector<HTMLElement>(entryControlSelector) ??
              field.querySelector<HTMLElement>(focusableSelector));
        const reducedMotion =
            typeof window.matchMedia === 'function' &&
            window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        field.scrollIntoView({
            block: 'center',
            behavior: reducedMotion ? 'auto' : 'smooth',
        });
        target?.focus({ preventScroll: true });
    };
}

export const formErrorUtils = new FormErrorUtils();
