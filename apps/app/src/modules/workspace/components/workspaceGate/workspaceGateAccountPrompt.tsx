'use client';

import {
    addressUtils,
    Button,
    Card,
    Heading,
    Radio,
    RadioGroup,
} from '@aragon/gov-ui-kit';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useState, useTransition } from 'react';
import { useTranslations } from '@/shared/components/translationsProvider';
import { daoUtils } from '@/shared/utils/daoUtils';
import { useWorkspaceAccounts } from '../../api/workspaceQueryService';
import { useWorkspaceList } from '../../api/workspaceService';
import { workspaceUtils } from '../../utils/workspaceUtils';

export interface IWorkspaceGateAccountPromptProps {
    /**
     * ID of the account the link is scoped to, already validated as one by `workspaceUtils.resolveAccountScope`.
     */
    accountId: string;
}

/**
 * Rendered by `WorkspaceGate` in place of the page when the link names a workspace the registry does not hold and
 * an account, e.g. a link shared from another device: it offers to open the same page in one of the reader's
 * workspaces instead.
 *
 * The page is carried over as is (`workspaceUtils.getWorkspaceSwapUrl`), with `router.replace` so that Back does not
 * land on the dead link again. The list is never empty: `WorkspaceGate` creates the default workspace before any of
 * its states shows.
 */
export const WorkspaceGateAccountPrompt: React.FC<
    IWorkspaceGateAccountPromptProps
> = (props) => {
    const { accountId } = props;

    const { t } = useTranslations();
    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const [isNavigating, startTransition] = useTransition();

    const { network, address } = daoUtils.parseDaoId(accountId);
    const { data: accountInfos } = useWorkspaceAccounts({
        body: { accounts: [{ network, address }] },
    });
    const accountLabel =
        workspaceUtils.findAccountInfo(accountInfos, { network, address })
            ?.name ?? addressUtils.truncateAddress(address);

    const { data: workspaces } = useWorkspaceList();

    const options = (workspaces ?? []).map(({ id, name }) => ({
        id,
        label: name,
    }));

    const [selectedId, setSelectedId] = useState<string>();
    const activeId = selectedId ?? options[0]?.id;

    const openInWorkspace = (workspaceId: string) =>
        startTransition(() =>
            router.replace(
                workspaceUtils.getWorkspaceSwapUrl(
                    pathname,
                    workspaceId,
                    searchParams.toString(),
                ),
            ),
        );

    const handleConfirm = () => {
        if (activeId != null) {
            openInWorkspace(activeId);
        }
    };

    return (
        <div className="flex grow items-center justify-center px-group py-section-wide">
            <Card className="flex w-full max-w-[480px] flex-col gap-section p-inset-surface-wide--24-32">
                <div className="flex flex-col gap-tight--4-8">
                    <Heading
                        as="h1"
                        typeClassName="type-title-page--gate-prompt"
                    >
                        {t('app.workspace.workspaceGateAccountPrompt.heading')}
                    </Heading>
                    <p className="type-supporting text-surface-secondary">
                        {t(
                            'app.workspace.workspaceGateAccountPrompt.description',
                            { account: accountLabel },
                        )}
                    </p>
                </div>
                <RadioGroup
                    label={t('app.workspace.workspaceGateAccountPrompt.label')}
                    onValueChange={setSelectedId}
                    // Controlled from the first render: no workspace is selected while the list loads.
                    value={activeId ?? ''}
                >
                    {options.map(({ id, label }) => (
                        <Radio key={id} label={label} value={id} />
                    ))}
                </RadioGroup>
                <div className="flex flex-col gap-group--fixed-12 md:flex-row">
                    <Button
                        disabled={activeId == null}
                        isLoading={isNavigating}
                        onClick={handleConfirm}
                        size="md"
                        variant="primary"
                    >
                        {t(
                            'app.workspace.workspaceGateAccountPrompt.action.confirm',
                        )}
                    </Button>
                    <Button
                        href="/create/workspace"
                        size="md"
                        variant="tertiary"
                    >
                        {t(
                            'app.workspace.workspaceGateAccountPrompt.action.create',
                        )}
                    </Button>
                </div>
            </Card>
        </div>
    );
};
