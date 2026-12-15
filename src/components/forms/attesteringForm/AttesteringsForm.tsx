import * as RemoteData from '@devexperts/remote-data-ts';
import { yupResolver } from '@hookform/resolvers/yup';
import { Alert, Button, Loader, Radio, RadioGroup } from '@navikt/ds-react';
import { useEffect, useState } from 'react';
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
    fritekstlagring?: {
        lagretTekst: string;
        lagre: (fritekst: string) => Promise<unknown>;
        status: ApiResult<object>;
        label: string;
    };
}

export const AttesteringsForm = (props: Props) => {
    const { formatMessage } = useI18n({ messages });

    const { fritekstlagring } = props;
    const {
        control,
        watch,
        handleSubmit,
        setValue,
        formState: { isSubmitting },
    } = useForm<AttesteringFormData>({
        resolver: yupResolver(schema),
        defaultValues: {
            fritekst: fritekstlagring?.lagretTekst ?? '',
            beslutning: null,
            grunn: null,
            kommentar: null,
        },
    });
    const [lagreFritekstStatus, lagreFritekst] = useApiCall(redigerFritekst);
    const fritekststatus = fritekstlagring?.status ?? lagreFritekstStatus;

    const fritekst = watch('fritekst') ?? '';
    const beslutning = watch('beslutning');
    const harUlagretTekst = !!fritekstlagring && fritekst !== fritekstlagring.lagretTekst;
    const lagringFeilet = !!fritekstlagring && RemoteData.isFailure(fritekstlagring.status);
    const lagringPågår = RemoteData.isPending(fritekststatus);
    const kanBrukeBrev = !lagringPågår && !harUlagretTekst && !lagringFeilet;
    const skalBlokkereBekreft =
        (!!fritekstlagring && isSubmitting) ||
        RemoteData.isPending(props.iverksett.status) ||
        RemoteData.isPending(props.underkjenn.status);
    const låsBrevfelt = !!fritekstlagring && skalBlokkereBekreft;

    const submitHandler = async (data: AttesteringFormData) => {
        if (skalBlokkereBekreft || !kanBrukeBrev) {
            return;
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
        if (fritekstlagring || !props.behandlingsId || !props.redigerbartBrev || !fritekstType) {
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
    }, [fritekstlagring, fritekstType, props.behandlingsId, props.redigerbartBrev, props.sakId, setValue]);

    const lagreStandardFritekst = (tekst: string) => {
        if (!fritekstType) {
            return;
        }

        return lagreFritekst({
            referanseId: props.behandlingsId,
            sakId: props.sakId,
            type: fritekstType,
            fritekst: tekst,
        });
    };

    const ekstraMottakerReferanseType =
        props.redigerbartBrev && (behandlingstype === 'SØKNAD' || behandlingstype === 'REVURDERING')
            ? behandlingstype
            : null;

    return (
        <div className={styles.redigerContainer}>
            <Oppsummeringspanel ikon={Oppsummeringsikon.Blyant} farge={Oppsummeringsfarge.Blå} tittel={'Beslutning'}>
                <form className={styles.container} onSubmit={handleSubmit(submitHandler)}>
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
                    {beslutning === Beslutning.UNDERKJENN && (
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
                        <Button loading={skalBlokkereBekreft} disabled={skalBlokkereBekreft || !kanBrukeBrev}>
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
            {props.redigerbartBrev && (fritekstlagring || fritekstType) && (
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
                            onClick={() =>
                                lastNedBrevBehandling({
                                    sakId: props.sakId,
                                    behandlingId: props.behandlingsId,
                                })
                            }
                            disabled={låsBrevfelt || !kanBrukeBrev}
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
                                            disabled={låsBrevfelt}
                                        >
                                            {formatMessage('knapp.rediger')}
                                            {RemoteData.isPending(seBrevStatus) && <Loader />}
                                        </Button>
                                    ) : (
                                        <TextareaWithAutosaveRhf
                                            textarea={{
                                                name: 'fritekst',
                                                label: fritekstlagring?.label ?? formatMessage('input.fritekst.label'),
                                                control,
                                                value: fritekst,
                                                readOnly: låsBrevfelt,
                                            }}
                                            save={{
                                                handleSave: fritekstlagring?.lagre ?? lagreStandardFritekst,
                                                status: fritekststatus,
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
