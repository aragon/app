'use client';

import {
    AddressDisplayBoundary,
    DialogAlert,
    DialogAlertFooter,
    invariant,
} from '@aragon/gov-ui-kit';
import type { IDialogComponentProps } from '@/shared/components/dialogProvider';
import { useDialogContext } from '@/shared/components/dialogProvider';
import { useTranslations } from '@/shared/components/translationsProvider';
import { ApplicationDialogId } from '../../constants/applicationDialogId';

export interface IAragonProfileReleaseAlertDialogParams {
    /** Full Aragon ENS name being released, e.g. "alice.aragon.eth". */
    ensName: string;
}

export interface IAragonProfileReleaseAlertDialogProps
    extends IDialogComponentProps<IAragonProfileReleaseAlertDialogParams> {}

export const AragonProfileReleaseAlertDialog: React.FC<
    IAragonProfileReleaseAlertDialogProps
> = (props) => {
    const { location } = props;
    invariant(
        location.params != null,
        'AragonProfileReleaseAlertDialog: required params must be set.',
    );
    const { ensName } = location.params;

    const { t } = useTranslations();
    const { open, close } = useDialogContext();

    const handleCancel = () => close(location.id);

    const handleConfirm = () => {
        open(ApplicationDialogId.ARAGON_PROFILE_RELEASE_TRANSACTION, {
            params: { ensName },
        });
    };

    // It leads to a transaction: a decision surface, where addresses show their name and full address together.
    return (
        <AddressDisplayBoundary>
            <DialogAlert.Header
                title={t(
                    'app.application.aragonProfileReleaseAlertDialog.title',
                )}
            />
            <DialogAlert.Content>
                <p className="pb-4 text-base leading-normal font-normal text-neutral-500">
                    {t(
                        'app.application.aragonProfileReleaseAlertDialog.description',
                        { ensName },
                    )}
                </p>
            </DialogAlert.Content>
            <DialogAlertFooter
                actionButton={{
                    label: t(
                        'app.application.aragonProfileReleaseAlertDialog.actions.confirm',
                    ),
                    onClick: handleConfirm,
                }}
                cancelButton={{
                    label: t(
                        'app.application.aragonProfileReleaseAlertDialog.actions.cancel',
                    ),
                    onClick: handleCancel,
                }}
            />
        </AddressDisplayBoundary>
    );
};
