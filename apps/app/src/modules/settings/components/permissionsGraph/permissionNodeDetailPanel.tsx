'use client';

import {
    AddressOutput,
    AlertCard,
    Button,
    ChainEntityType,
    DefinitionList,
    IconType,
    Tag,
    useBlockExplorer,
} from '@aragon/gov-ui-kit';
import { useTranslations } from '@/shared/components/translationsProvider';
import type { IPermissionGraphNode } from '../../types';
import { permissionEntityUtils } from '../../utils/permissionEntityUtils';
import { getPermissionNodeTypeKey } from './permissionGraphNode';
import { useDraggablePanel } from './useDraggablePanel';

export interface IPermissionNodeDetailPanelProps {
    chainId?: number;
    node: IPermissionGraphNode;
    onClose: () => void;
}

export const PermissionNodeDetailPanel: React.FC<
    IPermissionNodeDetailPanelProps
> = (props) => {
    const { chainId, node, onClose } = props;
    const { t } = useTranslations();
    const { buildEntityUrl } = useBlockExplorer({ chainId });
    const { panelRef, headerProps, style } = useDraggablePanel();
    const sentinel = permissionEntityUtils.getSentinel(node.address);
    const isSentinelAddress = sentinel != null;
    // "Anyone" is ANY_ADDR as the party only; as the target it reads as a target.
    const isAnyoneSentinel = sentinel === 'anyAddress' && node.role === 'who';

    // A node with no name is only an address, shown through the widget.
    const isAddressLabel = node.label == null;

    const explorerUrl = isSentinelAddress
        ? undefined
        : buildEntityUrl({
              type: ChainEntityType.ADDRESS,
              id: node.address,
          });

    return (
        <div
            className="absolute z-30 flex w-[320px] flex-col overflow-hidden rounded-surface border border-surface-secondary-panel bg-surface-primary shadow-overlay"
            ref={panelRef}
            style={style}
        >
            <div
                className="flex cursor-grab touch-none items-start justify-between gap-related border-b border-surface-secondary p-inset-surface-flat--fixed-16 select-none active:cursor-grabbing"
                {...headerProps}
            >
                <div className="flex min-w-0 flex-col gap-tight">
                    <div className="flex min-w-0 items-center gap-related--fixed-8">
                        {isAddressLabel ? (
                            <AddressOutput
                                address={node.address}
                                className="text-surface-primary-panel-title"
                            />
                        ) : (
                            <p className="truncate text-surface-primary-panel-title">
                                {node.label}
                            </p>
                        )}
                        {node.tag != null && (
                            <Tag label={node.tag} variant="primary" />
                        )}
                    </div>
                    <p className="truncate type-supporting--compact-detail text-surface-secondary">
                        {node.versionName ?? t(getPermissionNodeTypeKey(node))}
                    </p>
                </div>
                <div onPointerDown={(event) => event.stopPropagation()}>
                    <Button
                        aria-label={t(
                            'app.settings.daoPermissionsPage.graphView.detail.close',
                        )}
                        iconLeft={IconType.CLOSE}
                        onClick={onClose}
                        size="sm"
                        variant="tertiary"
                    />
                </div>
            </div>
            <div className="p-inset-surface-flat--fixed-16">
                {isAnyoneSentinel ? (
                    <AlertCard
                        message={t(
                            'app.settings.daoPermissionsPage.graphView.detail.anyone.title',
                        )}
                        variant="info"
                    >
                        {t(
                            'app.settings.daoPermissionsPage.graphView.detail.anyone.description',
                        )}
                    </AlertCard>
                ) : (
                    <DefinitionList.Container>
                        <DefinitionList.Item
                            term={t(
                                'app.settings.daoPermissionsPage.graphView.detail.type',
                            )}
                        >
                            {t(getPermissionNodeTypeKey(node))}
                        </DefinitionList.Item>
                        {!isSentinelAddress && (
                            <DefinitionList.Item
                                term={t(
                                    'app.settings.daoPermissionsPage.graphView.detail.address',
                                )}
                            >
                                <AddressOutput
                                    address={node.address}
                                    href={explorerUrl}
                                    mode="address"
                                />
                            </DefinitionList.Item>
                        )}
                    </DefinitionList.Container>
                )}
            </div>
        </div>
    );
};
