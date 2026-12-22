import * as RemoteData from '@devexperts/remote-data-ts';
import { Alert, BodyShort, Button, Heading, Modal, Select } from '@navikt/ds-react';
import { useEffect } from 'react';
import { Controller, FormProvider, useForm, useFormContext } from 'react-hook-form';
import * as VedtakActions from '~src/features/VedtakActions';
import { ApiResult, useAsyncActionCreator } from '~src/lib/hooks';
import { useI18n } from '~src/lib/i18n';
import { Klage } from '~src/types/Klage';
import { OmgjøringsGrunn, OmgjøringsÅrsak } from '~src/types/Revurdering';
import { Søknadsbehandling } from '~src/types/Søknadsbehandling';
import messages from './omgjøringsmodal-nb';

export interface Omgjøringsform {
    omgjøringsårsak: OmgjøringsÅrsak;
    omgjøringGrunn: OmgjøringsGrunn;
    klageId?: string;
}

export const OmgjøringModal = ({
    åpenModal,
    setÅpenModal,
    startNyBehandling,
    startNysøknadsbehandlingStatus,
    klager,
}: {
    åpenModal: boolean;
    setÅpenModal: (åpen: boolean) => void;
    startNyBehandling: (formdata: Omgjøringsform) => void;
    startNysøknadsbehandlingStatus: ApiResult<Søknadsbehandling>;
    klager: Klage[];
}) => {
    const { formatMessage } = useI18n({ messages });
    const status = startNysøknadsbehandlingStatus;
    const form = useForm<Omgjøringsform>();
    const { handleSubmit } = form;

    useEffect(() => {
        if (åpenModal) {
            form.reset();
        }
    }, [åpenModal, form.reset]);

    const onSubmit = (formdata: Omgjøringsform) => {
        const body = {
            ...formdata,
            klageId: formdata.omgjøringsårsak === OmgjøringsÅrsak.OMGJØRING_EGET_TILTAK ? undefined : formdata.klageId,
        };
        startNyBehandling(body);
    };

    return (
        <Modal open={åpenModal} onClose={() => setÅpenModal(false)} aria-label={'omgjøringavslåttvedtak'}>
            <Modal.Header>
                <Heading size="medium">{formatMessage('omgjøring.header')}</Heading>
                <BodyShort>{formatMessage('info')}</BodyShort>
            </Modal.Header>
            <Modal.Body>
                <FormProvider {...form}>
                    <form onSubmit={handleSubmit(onSubmit)}>
                        <OmgjøringSkjema klager={klager} />
                        <Button type="submit" loading={RemoteData.isPending(status)}>
                            Lagre
                        </Button>
                        {RemoteData.isSuccess(status) && (
                            <BodyShort>{formatMessage('info.opprettet.omgjøring')}</BodyShort>
                        )}
                        {RemoteData.isFailure(status) && (
                            <Alert variant="error">
                                {`Vi kunne ikke opprette omgjøringen nå. Feil: ${status.error.body.message}`}
                            </Alert>
                        )}
                    </form>
                </FormProvider>
            </Modal.Body>
        </Modal>
    );
};

export const RedigerOgjøringModal = ({
    åpenModal,
    setÅpenModal,
    klager,
    initialValues,
    sakId,
    behandlingId,
    onOppdatert,
}: {
    åpenModal: boolean;
    setÅpenModal: (åpen: boolean) => void;
    klager: Klage[];
    initialValues: Omgjøringsform;
    sakId: string;
    behandlingId: string;
    onOppdatert: () => void;
}) => {
    const { formatMessage } = useI18n({ messages });
    const [status, oppdaterOmgjørings] = useAsyncActionCreator(VedtakActions.oppdaterOmgjøringsårsakOgGrunn);
    const form = useForm<Omgjøringsform>({
        defaultValues: initialValues,
    });
    const { handleSubmit } = form;

    useEffect(() => {
        if (åpenModal) {
            form.reset(initialValues);
        }
    }, [åpenModal, initialValues, form.reset]);

    const onSubmit = (formdata: Omgjøringsform) => {
        const body = {
            ...formdata,
            klageId: formdata.omgjøringsårsak === OmgjøringsÅrsak.OMGJØRING_EGET_TILTAK ? undefined : formdata.klageId,
        };
        oppdaterOmgjørings({ sakId, behandlingId, body });
    };

    return (
        <Modal
            open={åpenModal}
            onClose={() => {
                if (RemoteData.isPending(status)) {
                    return;
                }
                setÅpenModal(false);
                if (RemoteData.isSuccess(status)) {
                    onOppdatert();
                }
            }}
            aria-label="redigerOmgjøring"
        >
            <Modal.Header>
                <Heading size="medium">{formatMessage('omgjøring.endring.header')}</Heading>
                <BodyShort>{formatMessage('infoEndring')}</BodyShort>
            </Modal.Header>
            <Modal.Body>
                <FormProvider {...form}>
                    <form onSubmit={handleSubmit(onSubmit)}>
                        <OmgjøringSkjema klager={klager} />
                        <Button type="submit" loading={RemoteData.isPending(status)}>
                            Lagre endringer
                        </Button>
                        {RemoteData.isSuccess(status) && (
                            <BodyShort>{formatMessage('info.oppdatert.omgjøring')}</BodyShort>
                        )}
                        {RemoteData.isFailure(status) && (
                            <Alert variant="error">
                                {`Vi kunne ikke oppdatere omgjøringen nå. Feil: ${status.error.body.message}`}
                            </Alert>
                        )}
                    </form>
                </FormProvider>
            </Modal.Body>
        </Modal>
    );
};

const OmgjøringSkjema = ({ klager }: { klager: Klage[] }) => {
    const { formatMessage } = useI18n({ messages });
    const form = useFormContext<Omgjøringsform>();
    const omgjøringsÅrsak = form.watch('omgjøringsårsak');

    return (
        <>
            <Controller
                rules={{ required: 'Omgjøringsårsak er obligatorisk' }}
                control={form.control}
                name={'omgjøringsårsak'}
                render={({ field: { value, ...field }, fieldState }) => (
                    <Select
                        id={field.name}
                        label={formatMessage('input.årsak.label')}
                        error={fieldState.error?.message}
                        value={value ?? ''}
                        {...field}
                        onChange={(e) => {
                            field.onChange(e);
                            if (e.target.value === OmgjøringsÅrsak.OMGJØRING_EGET_TILTAK) {
                                form.setValue('klageId', '');
                            }
                        }}
                    >
                        <option value="" disabled>
                            {formatMessage('input.årsak.value')}
                        </option>
                        {Object.values(OmgjøringsÅrsak).map((grunn) => (
                            <option value={grunn} key={grunn}>
                                {formatMessage(grunn)}
                            </option>
                        ))}
                    </Select>
                )}
            />
            {omgjøringsÅrsak && omgjøringsÅrsak !== OmgjøringsÅrsak.OMGJØRING_EGET_TILTAK && (
                <>
                    {klager.length > 0 ? (
                        <Controller
                            control={form.control}
                            name={'klageId'}
                            rules={{
                                required: 'Klageid er obligatorisk for denne omgjøringsårsaken',
                            }}
                            render={({ field: { value, ...field }, fieldState }) => (
                                <Select
                                    id={field.name}
                                    label={formatMessage('klage.knyttet.mot')}
                                    error={fieldState.error?.message}
                                    value={value ?? ''}
                                    {...field}
                                >
                                    <option value="" disabled>
                                        {formatMessage('klage.mottattdato')}
                                    </option>
                                    {klager.map((klage) => (
                                        <option value={klage.id} key={klage.id}>
                                            {klage.datoKlageMottatt}
                                        </option>
                                    ))}
                                </Select>
                            )}
                        />
                    ) : (
                        <Alert variant="warning">{formatMessage('klage.ingen.klager.varsel')}</Alert>
                    )}
                </>
            )}
            <Controller
                rules={{ required: 'Omgjøringsgrunn er obligatorisk' }}
                control={form.control}
                name={'omgjøringGrunn'}
                render={({ field: { value, ...field }, fieldState }) => (
                    <Select
                        id={field.name}
                        label={formatMessage('input.omgjøringsgrunn.label')}
                        error={fieldState.error?.message}
                        value={value ?? ''}
                        {...field}
                    >
                        <option value="" disabled>
                            {formatMessage('input.omgjøringsgrunn.value')}
                        </option>
                        {Object.values(OmgjøringsGrunn).map((grunn) => (
                            <option value={grunn} key={grunn}>
                                {formatMessage(grunn)}
                            </option>
                        ))}
                    </Select>
                )}
            />
        </>
    );
};
