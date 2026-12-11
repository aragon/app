'use client';

import {
    DataList,
    Dialog,
    invariant,
    MemberDataListItem,
} from '@aragon/gov-ui-kit';
import type { IDialogComponentProps } from '@/shared/components/dialogProvider';
import { useDialogContext } from '@/shared/components/dialogProvider';
import { useTranslations } from '@/shared/components/translationsProvider';

export interface ISafeSelectOwnerDialogParams {
    /**
     * Title of the dialog.
     */
    title: string;
    /**
     * Owners to pick from.
     */
    owners: string[];
    /**
     * Callback called with the picked owner.
     */
    onOwnerSelected: (owner: string) => void;
}

export interface ISafeSelectOwnerDialogProps
    extends IDialogComponentProps<ISafeSelectOwnerDialogParams> {}

/**
 * Picks one of the owners of a Safe.
 */
export const SafeSelectOwnerDialog: React.FC<ISafeSelectOwnerDialogProps> = (
    props,
) => {
    const { location } = props;

    invariant(
        location.params != null,
        'SafeSelectOwnerDialog: required parameters must be set.',
    );

    const { title, owners, onOwnerSelected } = location.params;

    const { t } = useTranslations();
    const { close } = useDialogContext();

    // Closes only this dialog, so a parent dialog stays on the stack.
    const handleClose = () => close(location.id);

    const handleSelect = (owner: string) => {
        onOwnerSelected(owner);
        handleClose();
    };

    return (
        <>
            <Dialog.Header onClose={handleClose} title={title} />
            <Dialog.Content className="pt-inset-surface-flat--fixed-16 pb-inset-surface-wide">
                <DataList.Root
                    entityLabel={t(
                        'app.actions.safe.safeSelectOwnerDialog.entityLabel',
                    )}
                    itemsCount={owners.length}
                    pageSize={owners.length}
                >
                    <DataList.Container layoutClassName="grid grid-cols-1 sm:grid-cols-2">
                        {owners.map((owner) => (
                            <MemberDataListItem.Structure
                                address={owner}
                                className="min-w-0"
                                key={owner}
                                onClick={() => handleSelect(owner)}
                            />
                        ))}
                    </DataList.Container>
                </DataList.Root>
            </Dialog.Content>
        </>
    );
};
