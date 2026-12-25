import {
    CardEmptyState,
    InputContainer,
    invariant,
    RadioCard,
    RadioGroup,
    SmartContractFunctionDataListItem,
} from '@aragon/gov-ui-kit';
import { useFieldArray, useFormContext } from 'react-hook-form';
import {
    type ICreateProcessFormData,
    ProcessPermission,
} from '@/modules/createDao/components/createProcessForm/createProcessFormDefinitions';
import { ProposalActionType } from '@/modules/governance/api/governanceService';
import {
    ActionComposer,
    ActionItemId,
} from '@/modules/governance/components/actionComposer';
import type { IProposalActionData } from '@/modules/governance/components/createProposalForm/createProposalFormDefinitions';
import { daoActionComposerUtils } from '@/modules/governance/utils/daoActionComposerUtils';
import { proposalActionUtils } from '@/modules/governance/utils/proposalActionUtils';
import { useAllDaoPermissions, useDao } from '@/shared/api/daoService';
import { useTranslations } from '@/shared/components/translationsProvider';
import { useFormField } from '@/shared/hooks/useFormField';
import { daoUtils } from '@/shared/utils/daoUtils';

export interface ICreateProcessFormPermissionsProps {
    /**
     * ID of the DAO.
     */
    daoId: string;
}

const compareActionSelectors = (
    actionOne: IProposalActionData,
    actionTwo: IProposalActionData,
) => {
    const selectorOne = proposalActionUtils.actionToFunctionSelector(actionOne);
    const selectorTwo = proposalActionUtils.actionToFunctionSelector(actionTwo);

    return actionOne.to === actionTwo.to && selectorOne === selectorTwo;
};

export const CreateProcessFormPermissions: React.FC<
    ICreateProcessFormPermissionsProps
> = (props) => {
    const { daoId } = props;

    const { t } = useTranslations();
    const { getFieldState } = useFormContext();

    const { network, address: daoAddress } = daoUtils.parseDaoId(daoId);
    const { data: daoPermissions } = useAllDaoPermissions({
        urlParams: { network, daoAddress },
    });
    const { data: dao } = useDao({ urlParams: { id: daoId } });
    const account =
        dao == null
            ? undefined
            : daoActionComposerUtils.getAccount({
                  daoId,
                  dao,
                  permissions: daoPermissions,
                  t,
              });

    const { ANY, SELECTED } = ProcessPermission;

    const {
        onChange: onProcessPermissionChange,
        value: processPermission,
        ...processPermissionField
    } = useFormField<ICreateProcessFormData, 'permissions'>('permissions', {
        label: t(
            'app.createDao.createProcessForm.permissions.permissionField.label',
        ),
        defaultValue: ANY,
    });

    const validateActions = (actions: IProposalActionData[]) => {
        const hasInvalidActions = actions.some(
            ({ inputData }) => inputData == null,
        );
        invariant(
            !hasInvalidActions,
            'CreateProcessFormPermissions: actions with invalid inputData found in list.',
        );

        const hasDuplicateActions = actions.some(
            (action, index) =>
                actions.findIndex((current) =>
                    compareActionSelectors(action, current),
                ) !== index,
        );

        if (hasDuplicateActions) {
            return 'app.createDao.createProcessForm.permissions.permissionField.error.duplicate';
        }

        return true;
    };

    const {
        fields: permissionSelectors,
        append: appendPermissionSelector,
        remove: removePermissionSelector,
    } = useFieldArray<ICreateProcessFormData, 'permissionSelectors'>({
        name: 'permissionSelectors',
        rules: { validate: validateActions },
    });

    const addPermissionSelector = (actions: IProposalActionData[]) =>
        appendPermissionSelector(actions);

    const { message: fieldErrorMessage } =
        getFieldState('permissionSelectors').error?.root ?? {};
    const fieldAlert = fieldErrorMessage
        ? { message: t(fieldErrorMessage), variant: 'critical' as const }
        : undefined;

    return (
        <div className="flex flex-col gap-section">
            <RadioGroup
                className="flex gap-group md:!flex-row"
                helpText={t(
                    'app.createDao.createProcessForm.permissions.permissionField.helpText',
                )}
                onValueChange={onProcessPermissionChange}
                value={processPermission}
                {...processPermissionField}
            >
                <RadioCard
                    className="min-w-0"
                    description={t(
                        'app.createDao.createProcessForm.permissions.permissionField.anyDescription',
                    )}
                    label={t(
                        'app.createDao.createProcessForm.permissions.permissionField.anyLabel',
                    )}
                    value={ANY}
                />
                <RadioCard
                    className="min-w-0"
                    description={t(
                        'app.createDao.createProcessForm.permissions.permissionField.specificDescription',
                    )}
                    label={t(
                        'app.createDao.createProcessForm.permissions.permissionField.specificLabel',
                    )}
                    value={SELECTED}
                />
            </RadioGroup>
            {processPermission === ANY && (
                <CardEmptyState
                    description={t(
                        'app.createDao.createProcessForm.permissions.anyEmptyState.description',
                    )}
                    heading={t(
                        'app.createDao.createProcessForm.permissions.anyEmptyState.heading',
                    )}
                    isStacked={false}
                    objectIllustration={{ object: 'SETTINGS' }}
                />
            )}
            {processPermission === SELECTED && (
                <>
                    {permissionSelectors.length === 0 ? (
                        <CardEmptyState
                            heading={t(
                                'app.createDao.createProcessForm.permissions.specificEmptyState.heading',
                            )}
                            isStacked={false}
                            objectIllustration={{ object: 'SETTINGS' }}
                        />
                    ) : (
                        // Named after the list, so a failed submit scrolls to the list's own error and focuses the list,
                        // not its first row's Remove button.
                        <fieldset
                            className="m-0 w-full min-w-0 border-0 p-0"
                            name="permissionSelectors"
                            tabIndex={-1}
                        >
                            <InputContainer
                                alert={fieldAlert}
                                className="w-full"
                                id="selectors"
                                useCustomWrapper={true}
                            >
                                {permissionSelectors.map((action, index) => (
                                    <SmartContractFunctionDataListItem.Structure
                                        contractAddress={action.to}
                                        contractName={
                                            action.inputData?.contract
                                        }
                                        functionName={
                                            action.inputData?.function
                                        }
                                        functionSelector={proposalActionUtils.actionToFunctionSelector(
                                            action,
                                        )}
                                        key={action.id}
                                        onRemove={() =>
                                            removePermissionSelector(index)
                                        }
                                    />
                                ))}
                            </InputContainer>
                        </fieldset>
                    )}
                    {account != null && (
                        <ActionComposer
                            account={account}
                            excludeActionTypes={[
                                ProposalActionType.TRANSFER,
                                ActionItemId.RAW_CALLDATA,
                            ]}
                            hideWalletConnect={true}
                            layout="button"
                            onAddAction={addPermissionSelector}
                        />
                    )}
                </>
            )}
        </div>
    );
};
