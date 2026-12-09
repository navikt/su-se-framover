import * as RemoteData from '@devexperts/remote-data-ts';
import { yupResolver } from '@hookform/resolvers/yup';
import { Alert, Button, Loader, Radio, RadioGroup } from '@navikt/ds-react';
import { useEffect, useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { FritekstTyper, hentFritekst, redigerFritekst } from '~src/api/fritekstApi.ts';
import { Brevtype } from '~src/api/mottakerClient.ts';
import * as PdfApi from '~src/api/pdfApi.ts';
import * as tilbakekrevingsApi from '~src/api/tilbakekrevingApi';
import ApiErrorAlert from '~src/components/apiErrorAlert/ApiErrorAlert';
import TextareaWithAutosaveRhf from '~src/components/inputs/textareaWithAutosave/TextareaWithAutosaveRhf.tsx';
import LinkAsButton from '~src/components/linkAsButton/LinkAsButton.tsx';
import EkstraMottakerPanel from '~src/components/mottaker/EkstraMottakerPanel';
import Oppsummeringspanel, {
    Oppsummeringsfarge,
    Oppsummeringsikon,
} from '~src/components/oppsummering/oppsummeringspanel/Oppsummeringspanel';
import { ApiResult, useApiCall, useBrevForhåndsvisning } from '~src/lib/hooks';
import { useI18n } from '~src/lib/i18n';
import * as Routes from '~src/lib/routes';
import { Nullable } from '~src/lib/types';
import yup from '~src/lib/validering';
import { UnderkjennelseGrunn, UnderkjennelseGrunnBehandling } from '~src/types/Behandling';
import { Klage } from '~src/types/Klage';
import { UnderkjennelseGrunnTilbakekreving } from '~src/types/ManuellTilbakekrevingsbehandling';
import { UnderkjennelseGrunnRegulering } from '~src/types/Regulering';
import styles from './attesteringsForm.module.less';
import messages from './attesteringsForm-nb';
import UnderkjennelsesForm from './UnderkjennelsesForm';

export interface AttesteringFormData {
    beslutning: Nullable<Beslutning>;
    grunn: Nullable<UnderkjennelseGrunn>;
    kommentar: Nullable<string>;
    fritekst: string;
}

export enum Beslutning {
    IVERKSETT = 'iverksett',
    UNDERKJENN = 'underkjenn',
}

const schema = yup.object<AttesteringFormData>({
    fritekst: yup.mixed<string>(),
    beslutning: yup.string().nullable().required().oneOf([Beslutning.IVERKSETT, Beslutning.UNDERKJENN]),
    grunn: yup.string<UnderkjennelseGrunn>().when('beslutning', {
        is: Beslutning.UNDERKJENN,
        then: yup
            .string()
            .required()
            .oneOf(
                [
                    ...Object.values(UnderkjennelseGrunnBehandling),
                    ...Object.values(UnderkjennelseGrunnTilbakekreving),
                    UnderkjennelseGrunnRegulering.REGULERING_ER_FEIL,
                ],
                'Du må velge en grunn',
            ),
        otherwise: yup.string<UnderkjennelseGrunn>().notRequired().nullable(),
    }),
    kommentar: yup.mixed<string>().when('beslutning', {
        is: Beslutning.UNDERKJENN,
        then: yup.string().required(),
    }),
});

export type AttesteringsBehandlingstype = 'SØKNAD' | 'REVURDERING' | 'KLAGE' | 'TILBAKEKREVING' | 'REGULERING';

interface Props {
    behandlingsId: string;
    redigerbartBrev: boolean;
    sakId: string;
    behandlingstype: AttesteringsBehandlingstype;
    iverksett: {
        fn: () => void | Promise<unknown>;
        status: ApiResult<unknown>;
    };
    underkjenn: {
        fn: (grunn: UnderkjennelseGrunn, kommentar: string) => void | Promise<unknown>;
        status: ApiResult<unknown>;
        underkjennelsesgrunner: UnderkjennelseGrunn[];
    };
    radioTexts?: {
        bekreftText?: string;
        underkjennText?: string;
    };
    onBeslutningChange?: (beslutning: Nullable<Beslutning>) => void;
    ekstraMottakerBrevtype?: Brevtype;
    klagebrev?: {
        fritekst: string;
        onFritekstChange: (fritekst: string) => void;
        lagre: (fritekst: string) => Promise<boolean>;
        status: ApiResult<Klage>;
        label: string;
        onBekreftelseChange: (pågår: boolean) => void;
    };
}

export const AttesteringsForm = (props: Props) => {
    const { formatMessage } = useI18n({ messages });

    const {
        control,
        watch,
        handleSubmit,
        setValue,
        getValues,
        formState: { isSubmitting },
    } = useForm<AttesteringFormData>({
        resolver: yupResolver(schema),
        defaultValues: {
            fritekst: props.klagebrev?.fritekst ?? '',
            beslutning: null,
            grunn: null,
            kommentar: null,
        },
    });
    const låsKlagebrev = Boolean(props.klagebrev) && isSubmitting;

    const [lagreFritekstStatus, lagreFritekst] = useApiCall(redigerFritekst);

    const onFritekstChange = props.klagebrev?.onFritekstChange;

    useEffect(() => {
        if (!onFritekstChange) {
            return;
        }

        const subscription = watch((values, { name }) => {
            if (name === 'fritekst') {
                onFritekstChange(values.fritekst ?? '');
            }
        });

        return () => subscription.unsubscribe();
    }, [watch, onFritekstChange]);

    const bekreftelsePågår = useRef(false);

    const submitHandler = async (data: AttesteringFormData) => {
        if (props.klagebrev) {
            const lagret = await props.klagebrev.lagre(data.fritekst);
            if (!lagret) {
                return;
            }
        }

        switch (data.beslutning) {
            case Beslutning.IVERKSETT:
                await props.iverksett.fn();
                break;
            case Beslutning.UNDERKJENN:
                await props.underkjenn.fn(data.grunn!, data.kommentar ?? '');
        }
    };

    const behandlingstype = props.behandlingstype;

    function lastNedBrev(behandlingstype: AttesteringsBehandlingstype) {
        const api = (args: { sakId: string; behandlingId: string; underAttestering?: boolean }) => {
            switch (behandlingstype) {
                case 'REVURDERING':
                    return PdfApi.fetchBrevutkastForRevurdering({
                        revurderingId: args.behandlingId,
                        sakId: args.sakId,
                    });
                case 'SØKNAD':
                    return PdfApi.fetchBrevutkastForSøknadsbehandling(args);
                case 'KLAGE':
                    return PdfApi.hentBrevutkastForKlage({ sakId: args.sakId, klageId: args.behandlingId });
                case 'TILBAKEKREVING':
                    return tilbakekrevingsApi.forhåndsvisVedtaksbrevTilbakekrevingsbehandling({
                        sakId: args.sakId,
                        behandlingId: args.behandlingId,
                    });
                default:
                    return Promise.resolve({ status: 'ok' as const, data: new Blob(), statusCode: 204 });
            }
        };
        return useBrevForhåndsvisning(api);
    }

    const [seBrevStatus, lastNedBrevBehandling] = lastNedBrev(behandlingstype);
    const [showInput, setShowInput] = useState(false);

    const fritekstType =
        behandlingstype === 'REVURDERING'
            ? FritekstTyper.VEDTAKSBREV_REVURDERING
            : behandlingstype === 'TILBAKEKREVING'
              ? FritekstTyper.VEDTAKSBREV_TILBAKEKREVING
              : behandlingstype === 'SØKNAD'
                ? FritekstTyper.VEDTAKSBREV_SØKNADSBEHANDLING
                : null;

    useEffect(() => {
        if (!props.behandlingsId || !props.redigerbartBrev || !fritekstType) {
            return;
        }
        hentFritekst({
            referanseId: props.behandlingsId,
            sakId: props.sakId,
            type: fritekstType,
        }).then((result) => {
            if (result.status === 'ok' && result.data) {
                setValue('fritekst', result.data.fritekst ?? '');
            }
        });
    }, [fritekstType, props.behandlingsId, props.redigerbartBrev, props.sakId, setValue]);

    const ekstraMottakerReferanseType =
        props.redigerbartBrev && (behandlingstype === 'SØKNAD' || behandlingstype === 'REVURDERING')
            ? behandlingstype
            : null;

    return (
        <div className={styles.redigerContainer}>
            <Oppsummeringspanel ikon={Oppsummeringsikon.Blyant} farge={Oppsummeringsfarge.Blå} tittel={'Beslutning'}>
                <form
                    className={styles.container}
                    onSubmit={async (event) => {
                        event.preventDefault();

                        if (props.klagebrev && bekreftelsePågår.current) {
                            return;
                        }

                        bekreftelsePågår.current = true;
                        props.klagebrev?.onBekreftelseChange(true);

                        try {
                            await handleSubmit(submitHandler)(event);
                        } finally {
                            bekreftelsePågår.current = false;
                            props.klagebrev?.onBekreftelseChange(false);
                        }
                    }}
                >
                    <Controller
                        control={control}
                        name={'beslutning'}
                        render={({ field, fieldState }) => (
                            <RadioGroup
                                {...field}
                                onChange={(beslutning: Beslutning) => {
                                    field.onChange(beslutning);
                                    props.onBeslutningChange?.(beslutning);
                                }}
                                legend={formatMessage('beslutning.label')}
                                error={fieldState.error?.message}
                                value={field.value ?? ''}
                            >
                                <Radio value={Beslutning.IVERKSETT}>
                                    {props.radioTexts?.bekreftText ?? formatMessage('beslutning.iverksett')}
                                </Radio>
                                <Radio value={Beslutning.UNDERKJENN}>
                                    {props.radioTexts?.underkjennText ?? formatMessage('beslutning.underkjenn')}
                                </Radio>
                            </RadioGroup>
                        )}
                    />
                    {watch('beslutning') === Beslutning.UNDERKJENN && (
                        <UnderkjennelsesForm
                            control={control}
                            underkjennelsesgrunn={props.underkjenn.underkjennelsesgrunner}
                        />
                    )}
                    <div className={styles.knapperContainer}>
                        <LinkAsButton
                            variant="secondary"
                            href={Routes.saksoversiktValgtSak.createURL({ sakId: props.sakId })}
                        >
                            {formatMessage('knapp.tilbake')}
                        </LinkAsButton>
                        <Button
                            loading={
                                (Boolean(props.klagebrev) && isSubmitting) ||
                                RemoteData.isPending(props.iverksett.status) ||
                                RemoteData.isPending(props.underkjenn.status)
                            }
                        >
                            {formatMessage('knapp.bekreft')}
                        </Button>
                    </div>
                    <div>
                        {RemoteData.isFailure(props.iverksett.status) && (
                            <ApiErrorAlert error={props.iverksett.status.error} />
                        )}
                        {RemoteData.isFailure(props.underkjenn.status) && (
                            <ApiErrorAlert error={props.underkjenn.status.error} />
                        )}
                    </div>
                </form>
            </Oppsummeringspanel>
            {props.redigerbartBrev && (
                <Oppsummeringspanel
                    ikon={Oppsummeringsikon.Task}
                    farge={Oppsummeringsfarge.Lilla}
                    tittel={'Rediger Brev'}
                >
                    <div className={styles.brevContainer}>
                        <Button
                            variant="secondary"
                            type="button"
                            className={styles.knapper}
                            onClick={async () => {
                                if (props.klagebrev) {
                                    const lagret = await props.klagebrev.lagre(getValues('fritekst'));
                                    if (!lagret) {
                                        return;
                                    }
                                }

                                lastNedBrevBehandling({
                                    sakId: props.sakId,
                                    behandlingId: props.behandlingsId,
                                });
                            }}
                            disabled={låsKlagebrev}
                        >
                            {formatMessage('knapp.vis')}
                        </Button>
                        <div className={styles.fritekstareaOuterContainer}>
                            <div className={styles.fritekstareaContainer}>
                                {RemoteData.isFailure(seBrevStatus) && (
                                    <Alert variant="error">{formatMessage('feilmelding.brevhentingFeilet')}</Alert>
                                )}
                                <div>
                                    {!showInput ? (
                                        <Button
                                            variant="secondary"
                                            className={styles.knapper}
                                            type="button"
                                            onClick={() => {
                                                setShowInput(true);
                                            }}
                                            disabled={låsKlagebrev}
                                        >
                                            {formatMessage('knapp.rediger')}
                                            {RemoteData.isPending(seBrevStatus) && <Loader />}
                                        </Button>
                                    ) : (
                                        <TextareaWithAutosaveRhf
                                            textarea={{
                                                name: 'fritekst',
                                                label: props.klagebrev?.label ?? formatMessage('input.fritekst.label'),
                                                control,
                                                value: watch('fritekst') ?? '',
                                                readOnly: låsKlagebrev,
                                            }}
                                            save={{
                                                handleSave: async () => {
                                                    const currentFritekst = getValues().fritekst ?? '';

                                                    if (props.klagebrev) {
                                                        await props.klagebrev.lagre(currentFritekst);
                                                        return;
                                                    }

                                                    if (!fritekstType) {
                                                        return;
                                                    }

                                                    lagreFritekst({
                                                        referanseId: props.behandlingsId,
                                                        sakId: props.sakId,
                                                        type: fritekstType,
                                                        fritekst: currentFritekst,
                                                    });
                                                },
                                                status: props.klagebrev?.status ?? lagreFritekstStatus,
                                            }}
                                        />
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                </Oppsummeringspanel>
            )}
            {ekstraMottakerReferanseType && (
                <EkstraMottakerPanel
                    sakId={props.sakId}
                    referanseId={props.behandlingsId}
                    referanseType={ekstraMottakerReferanseType}
                    brevtype={props.ekstraMottakerBrevtype ?? 'VEDTAK'}
                />
            )}
        </div>
    );
};

export default AttesteringsForm;
