import { Button, Heading, TextArea } from '@aragon/gov-ui-kit';
import { type FormEvent, useEffect, useMemo, useState } from 'react';
import { sanitizePlainTextMultiline } from '@/shared/security';
import type { IRoleFlag } from '../../../utils/roleFlagUtils';
import {
    type RoleLayer,
    roleInspectorUtils,
} from '../../../utils/roleInspectorUtils';
import { roleVocabularyUtils } from '../../../utils/roleVocabularyUtils';
import {
    roleInspectorLayerLabels,
    roleInspectorLayers,
} from '../roleInspectorLayers';
import type { IRoleFlagFormProps } from './roleFlagForm.api';

export const RoleFlagForm: React.FC<IRoleFlagFormProps> = (props) => {
    const { roles, cssPath, onSubmit, onCancel } = props;

    const options = useMemo(
        () => roleVocabularyUtils.getIntendedRoleOptions(),
        [],
    );
    const [intendedRoles, setIntendedRoles] = useState<
        IRoleFlag['intendedRoles']
    >({});
    const [note, setNote] = useState('');

    const handleRoleChange = (layer: RoleLayer, role: string) =>
        setIntendedRoles((current) => {
            const { [layer]: _previous, ...others } = current;
            return role === '' ? others : { ...others, [layer]: role };
        });

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        onSubmit({ intendedRoles, note: sanitizePlainTextMultiline(note) });
    };

    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                onCancel();
            }
        };

        document.addEventListener('keydown', handleKeyDown);

        return () => document.removeEventListener('keydown', handleKeyDown);
    }, [onCancel]);

    return (
        <form
            aria-label="Flag element"
            className="fixed bottom-4 left-4 z-[60] flex max-h-[80vh] w-[360px] flex-col gap-group overflow-y-auto rounded-xl border border-surface-secondary bg-surface-primary p-inset-surface shadow-surface-md"
            data-debug-panel=""
            onSubmit={handleSubmit}
        >
            <div className="flex flex-col gap-tight">
                <Heading as="h3" typeClassName="type-title-group">
                    Flag element
                </Heading>
                <span className="type-caption type-mono break-all text-surface-tertiary">
                    {cssPath}
                </span>
            </div>
            {roleInspectorLayers.map((layer) => {
                const current = roleInspectorUtils.formatLayer(roles, layer);
                const selectId = `role-flag-${layer}`;

                return (
                    <div className="flex flex-col gap-tight" key={layer}>
                        <label
                            className="type-label text-surface-primary"
                            htmlFor={selectId}
                        >
                            {roleInspectorLayerLabels[layer]} should be
                        </label>
                        <span className="type-caption type-mono text-surface-secondary">
                            Now:{' '}
                            {current.length > 0
                                ? current.join('; ')
                                : 'no role'}
                        </span>
                        <select
                            className="rounded-lg border border-surface-secondary bg-surface-primary px-inset-item py-inset-tight type-body-compact text-surface-primary"
                            id={selectId}
                            onChange={(event) =>
                                handleRoleChange(layer, event.target.value)
                            }
                            value={intendedRoles[layer] ?? ''}
                        >
                            <option value="">Keep as is</option>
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
                placeholder="Why it should change"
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
    );
};
