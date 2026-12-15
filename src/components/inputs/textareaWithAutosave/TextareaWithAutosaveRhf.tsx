import * as RemoteData from '@devexperts/remote-data-ts';
import { BodyShort, Button, Loader, Textarea } from '@navikt/ds-react';
import { Control, Controller, FieldValues, Path } from 'react-hook-form';

import { ErrorIcon, SuccessIcon } from '~src/assets/Icons';
import ApiErrorAlert from '~src/components/apiErrorAlert/ApiErrorAlert';
import { ApiResult, useAutosaveOnUpdate } from '~src/lib/hooks';
import { useI18n } from '~src/lib/i18n';
import { fjernOverflødigLinjeskift } from '~src/utils/fritekst/fritekstUtil.ts';
import styles from './TextareaWithAutosave.module.less';

const messages = {
    'knapp.seBrev': 'Se brev',
};

// Brukes der felt som skal autolagres er under react hook forms
const TextareaWithAutosaveRhf = <T extends object, U extends FieldValues>(props: {
    textarea: {
        name: Path<U>;
        label: string;
        control: Control<U>;
        value: string;
        description?: string[];
        readOnly?: boolean;
    };
    save: {
        handleSave: (fritekst: string) => void | Promise<unknown>;
        status: ApiResult<T>;
    };
    brev?: {
        handleSeBrev: () => void;
        status: ApiResult<Blob>;
    };
}) => {
    const { formatMessage } = useI18n({ messages });
    const { isSaving } = useAutosaveOnUpdate(props.textarea.value, async () => {
        await props.save.handleSave(props.textarea.value);
    });
    const lagringPågår = isSaving || RemoteData.isPending(props.save.status);

    return (
        <div className={styles.fritekstOgVisBrevContainer}>
            <Controller
                control={props.textarea.control}
                name={props.textarea.name}
                render={({ field, fieldState }) => (
                    <Textarea
                        className={styles.textarea}
                        {...field}
                        readOnly={props.textarea.readOnly}
                        onPaste={(e) => {
                            if (props.textarea.readOnly) {
                                return;
                            }

                            e.preventDefault();
                            field.onChange(fjernOverflødigLinjeskift(e, field.value ?? ''));
                        }}
                        description={
                            props.textarea.description && (
                                <div className={styles.textareaLabel}>
                                    <div>
                                        {props.textarea.description.map((desc) => (
                                            <BodyShort key={desc}>{desc}</BodyShort>
                                        ))}
                                    </div>
                                    <div>
                                        {lagringPågår ? <Loader size="small" /> : null}
                                        {!lagringPågår && RemoteData.isSuccess(props.save.status) ? (
                                            <SuccessIcon width={20} />
                                        ) : null}
                                        {!lagringPågår && RemoteData.isFailure(props.save.status) ? (
                                            <ErrorIcon width={20} />
                                        ) : null}
                                    </div>
                                </div>
                            )
                        }
                        minRows={5}
                        label={
                            <div className={styles.textareaLabel}>
                                {props.textarea.label}
                                {!props.textarea.description && (
                                    <div>
                                        {lagringPågår ? <Loader size="small" /> : null}
                                        {!lagringPågår && RemoteData.isSuccess(props.save.status) ? (
                                            <SuccessIcon width={20} />
                                        ) : null}
                                        {!lagringPågår && RemoteData.isFailure(props.save.status) ? (
                                            <ErrorIcon width={20} />
                                        ) : null}
                                    </div>
                                )}
                            </div>
                        }
                        value={field.value ?? ''}
                        error={fieldState.error?.message}
                    />
                )}
            />
            {!lagringPågår && RemoteData.isFailure(props.save.status) && (
                <ApiErrorAlert variant="error" error={props.save.status.error} />
            )}
            {props.brev && (
                <div className={styles.buttonOgApiErrorContainer}>
                    <Button
                        type="button"
                        className={styles.seBrevButton}
                        variant="secondary"
                        onClick={props.brev?.handleSeBrev}
                        loading={props.brev && (RemoteData.isPending(props.brev.status) || lagringPågår)}
                    >
                        {formatMessage('knapp.seBrev')}
                    </Button>
                    {RemoteData.isFailure(props.brev.status) && <ApiErrorAlert error={props.brev.status.error} />}
                </div>
            )}
        </div>
    );
};

export default TextareaWithAutosaveRhf;
