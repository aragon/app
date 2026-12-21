import { Button, Heading, TextArea } from '@aragon/gov-ui-kit';
import { DismissableLayer } from '@radix-ui/react-dismissable-layer';
import { FocusScope } from '@radix-ui/react-focus-scope';
import { type FormEvent, useMemo, useState } from 'react';
import { sanitizePlainTextMultiline } from '@/shared/security';
import type { IRoleFlag } from '../../../utils/roleFlagUtils';
import {
    type RoleLayer,
    roleInspectorUtils,
    roleLayerLabels,
    roleLayers,
} from '../../../utils/roleInspectorUtils';
import type { IRoleFlagFormProps } from './roleFlagForm.api';

export const RoleFlagForm: React.FC<IRoleFlagFormProps> = (props) => {
    const { roles, initialValues, onSubmit, onCancel } = props;

    const title = initialValues == null ? 'Flag this element' : 'Edit flag';

    const options = useMemo(
        () => roleInspectorUtils.getIntendedRoleOptions(),
        [],
    );
    const [intendedRoles, setIntendedRoles] = useState<
        IRoleFlag['intendedRoles']
    >(initialValues?.intendedRoles ?? {});
    const [note, setNote] = useState(initialValues?.note ?? '');

    const handleRoleChange = (layer: RoleLayer, role: string) =>
        setIntendedRoles((current) => {
            const { [layer]: _previous, ...others } = current;
            return role === '' ? others : { ...others, [layer]: role };
        });

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        onSubmit({ intendedRoles, note: sanitizePlainTextMultiline(note) });
    };

    // Over an open dialog: its own focus scope pauses the dialog's focus trap, so its fields take focus, and as the top
    // layer it takes Escape, which cancels the form and leaves the dialog open. The dialog makes the body ignore the
    // pointer: the form takes it back.
    return (
        <FocusScope
            asChild={true}
            onMountAutoFocus={(event) => event.preventDefault()}
        >
            <DismissableLayer asChild={true} onEscapeKeyDown={onCancel}>
                <form
                    aria-label={title}
                    className="pointer-events-auto fixed bottom-4 left-4 z-[60] flex max-h-[80vh] w-[360px] flex-col gap-group overflow-y-auto rounded-xl border border-surface-secondary bg-surface-primary p-inset-surface shadow-surface-md"
                    data-debug-panel=""
                    onSubmit={handleSubmit}
                >
                    <Heading as="h3" typeClassName="type-title-group">
                        {title}
                    </Heading>
                    {roleLayers.map((layer) => {
                        const current = roleInspectorUtils.formatLayer(
                            roles,
                            layer,
                        );
                        const selectId = `role-flag-${layer}`;

                        return (
                            <div
                                className="flex flex-col gap-tight"
                                key={layer}
                            >
                                <label
                                    className="type-label text-surface-primary"
                                    htmlFor={selectId}
                                >
                                    {roleLayerLabels[layer]} should be
                                </label>
                                <span className="type-caption type-mono text-surface-secondary">
                                    Now:{' '}
                                    {current.length > 0
                                        ? current.join('; ')
                                        : 'none'}
                                </span>
                                <select
                                    className="rounded-lg border border-surface-secondary bg-surface-primary px-inset-item py-inset-tight type-body-compact text-surface-primary"
                                    id={selectId}
                                    onChange={(event) =>
                                        handleRoleChange(
                                            layer,
                                            event.target.value,
                                        )
                                    }
                                    value={intendedRoles[layer] ?? ''}
                                >
                                    <option value="">No change</option>
                                    {options[layer].map((role) => (
                                        <option key={role} value={role}>
                                            {role}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        );
                    })}
                    <TextArea
                        label="Note"
                        onChange={(event) => setNote(event.target.value)}
                        placeholder="Why should it change?"
                        value={note}
                    />
                    <div className="flex justify-end gap-related">
                        <Button onClick={onCancel} size="sm" variant="tertiary">
                            Cancel
                        </Button>
                        <Button size="sm" type="submit" variant="primary">
                            Save flag
                        </Button>
                    </div>
                </form>
            </DismissableLayer>
        </FocusScope>
    );
};
