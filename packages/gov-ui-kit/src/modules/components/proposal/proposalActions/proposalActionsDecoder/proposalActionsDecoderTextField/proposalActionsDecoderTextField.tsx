import { InputText, TextArea } from '../../../../../../core';
import { ProposalActionsDecoderMode } from '../proposalActionsDecoder.api';
import { proposalActionsDecoderUtils } from '../proposalActionsDecoderUtils';
import type { IProposalActionsDecoderTextFieldProps } from './proposalActionsDecoderTextField.api';
import { ProposalActionsDecoderTextFieldEdit } from './proposalActionsDecoderTextFieldEdit';

export const ProposalActionsDecoderTextField: React.FC<IProposalActionsDecoderTextFieldProps> = (props) => {
    const { parameter, mode, hideLabels, component = 'input', fieldName, formPrefix, className } = props;
    const { name, notice, value, type } = parameter;

    const label = (
        <>
            {name} <span className="text-surface-secondary">({type})</span>
        </>
    );
    const inputLabels = hideLabels ? undefined : { label, helpText: notice };
    const formFieldName = proposalActionsDecoderUtils.getFieldName(fieldName, formPrefix);

    const commonProps = { className, ...inputLabels };
    const fieldProps = { parameter, component, fieldName: formFieldName, ...commonProps };

    if (mode === ProposalActionsDecoderMode.EDIT) {
        return <ProposalActionsDecoderTextFieldEdit {...fieldProps} />;
    }

    // READ and WATCH: the value of the action given, which may be derived for display and differ from the form.
    const Component = component === 'textarea' ? TextArea : InputText;

    return <Component disabled={true} value={value?.toString()} {...commonProps} />;
};
