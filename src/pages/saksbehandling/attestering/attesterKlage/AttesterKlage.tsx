import * as RemoteData from '@devexperts/remote-data-ts';
import { Alert } from '@navikt/ds-react';
import { useCallback, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ApiErrorCode } from '~src/components/apiErrorAlert/apiErrorCode.ts';
import AttesteringsForm from '~src/components/forms/attesteringForm/AttesteringsForm';
import OppsummeringAvKlage from '~src/components/oppsummering/oppsummeringAvKlage/OppsummeringAvKlage';
import * as klageActions from '~src/features/klage/klageActions';
import * as sakSlice from '~src/features/saksoversikt/sak.slice';
import { ApiResult, useAsyncActionCreator } from '~src/lib/hooks';
import { useI18n } from '~src/lib/i18n';
import * as Routes from '~src/lib/routes';
import { useAppDispatch } from '~src/redux/Store';
import { simpleRejectedActionToRemoteData } from '~src/redux/utils';
import { UnderkjennelseGrunn, UnderkjennelseGrunnBehandling } from '~src/types/Behandling';
import { Klage } from '~src/types/Klage';
import { Vedtak } from '~src/types/Vedtak';
import {
    erKlageDelvisOmgjortKA,
    erKlageINoenFormForAvvist,
    erKlageOpprettholdt,
    erKlageTilAttestering,
    erKlageTilAttesteringAvvist,
} from '~src/utils/klage/klageUtils';
import styles from './attesterKlage.module.less';
import messages from './attesterKlage-nb';

const AttesterKlage = (props: { sakId: string; klage: Klage; klagensVedtak: Vedtak }) => {
    const { formatMessage } = useI18n({ messages });
    const navigate = useNavigate();
    const [, fetchSak] = useAsyncActionCreator(sakSlice.fetchSakByIdEllerNummer);
    const [oversendStatus, oversend] = useAsyncActionCreator(klageActions.oversend);
    const [avvisStatus, avvis] = useAsyncActionCreator(klageActions.iverksattAvvist);
    const [underkjennStatus, underkjenn] = useAsyncActionCreator(klageActions.underkjenn);
    const dispatch = useAppDispatch();
    const [lagreFritekstStatus, setLagreFritekstStatus] = useState<ApiResult<Klage>>(RemoteData.initial);
    const starttekst = props.klage.fritekstTilBrev ?? '';
    const [bekreftelsePågår, setBekreftelsePågår] = useState(false);

    const sisteFritekst = useRef(starttekst);
    const lagretFritekst = useRef(starttekst);
    const pågåendeLagring = useRef<Promise<boolean> | null>(null);
    const harLagringskonflikt = useRef(false);

    const oppdaterFritekst = useCallback((tekst: string) => {
        sisteFritekst.current = tekst;
    }, []);

    const lagreKlagebrev = async (): Promise<boolean> => {
        while (pågåendeLagring.current !== null || lagretFritekst.current !== sisteFritekst.current) {
            if (harLagringskonflikt.current) {
                return false;
            }

            if (pågåendeLagring.current) {
                const lagret = await pågåendeLagring.current;
                if (!lagret) {
                    return false;
                }
                continue;
            }

            if (lagretFritekst.current === sisteFritekst.current) {
                return true;
            }

            const tekst = sisteFritekst.current;
            setLagreFritekstStatus(RemoteData.pending);

            const lagring = dispatch(
                klageActions.lagreKlagebrevFritekst({
                    sakId: props.sakId,
                    klageId: props.klage.id,
                    fritekst: tekst,
                }),
            ).then((action) => {
                if (klageActions.lagreKlagebrevFritekst.fulfilled.match(action)) {
                    lagretFritekst.current = tekst;
                    setLagreFritekstStatus(RemoteData.success(action.payload));
                    return true;
                }

                if (action.payload?.body.code === ApiErrorCode.KLAGEN_ER_ENDRET) {
                    harLagringskonflikt.current = true;
                }

                setLagreFritekstStatus(simpleRejectedActionToRemoteData(action));
                return false;
            });

            pågåendeLagring.current = lagring;

            const lagret = await lagring.finally(() => {
                pågåendeLagring.current = null;
            });

            if (!lagret) {
                return false;
            }
        }
        return !harLagringskonflikt.current;
    };

    if (!erKlageTilAttestering(props.klage)) {
        return (
            <div>
                <Alert variant="error">{formatMessage('feil.klageErIkkeTilAttestering')}</Alert>
                <Link to={Routes.saksoversiktValgtSak.createURL({ sakId: props.sakId })}>
                    {formatMessage('knapp.tilbake')}
                </Link>
            </div>
        );
    }

    const iverksettCallback = () => {
        if (erKlageTilAttesteringAvvist(props.klage)) {
            return avvisCallbackOgStatus();
        } else {
            return oversendCallbackOgStatus();
        }
    };

    const avvisCallbackOgStatus = () => {
        return {
            callback: () =>
                avvis({ sakId: props.sakId, klageId: props.klage.id }, async () => {
                    await fetchSak({ sakId: props.sakId }, () => {
                        Routes.navigateToSakIntroWithMessage(
                            navigate,
                            formatMessage('notification.avvist'),
                            props.sakId,
                        );
                    });
                }),
            status: avvisStatus,
        };
    };

    const oversendCallbackOgStatus = () => {
        return {
            callback: () =>
                oversend(
                    {
                        sakId: props.sakId,
                        klageId: props.klage.id,
                    },
                    () => {
                        Routes.navigateToSakIntroWithMessage(
                            navigate,
                            formatMessage('notification.oversendt'),
                            props.sakId,
                        );
                    },
                ),
            status: oversendStatus,
        };
    };

    const underkjennCallback = (grunn: UnderkjennelseGrunn, kommentar: string) =>
        underkjenn(
            {
                sakId: props.sakId,
                klageId: props.klage.id,
                grunn: grunn as UnderkjennelseGrunnBehandling,
                kommentar: kommentar,
            },
            () => {
                Routes.navigateToSakIntroWithMessage(navigate, formatMessage('notification.underkjent'), props.sakId);
            },
        );

    return (
        <div className={styles.mainContentContainer}>
            <AttesteringsForm
                behandlingsId={props.klage.id}
                behandlingstype="KLAGE"
                redigerbartBrev={true}
                sakId={props.sakId}
                klagebrev={{
                    fritekst: starttekst,
                    onFritekstChange: oppdaterFritekst,
                    lagre: lagreKlagebrev,
                    status: lagreFritekstStatus,
                    label: erKlageTilAttesteringAvvist(props.klage)
                        ? formatMessage('brev.avvisning.label')
                        : formatMessage('brev.oversendelse.label'),
                    bekreftelsePågår,
                    onBekreftelseChange: setBekreftelsePågår,
                }}
                iverksett={{
                    fn: iverksettCallback().callback,
                    status: iverksettCallback().status,
                }}
                underkjenn={{
                    fn: underkjennCallback,
                    status: underkjennStatus,
                    underkjennelsesgrunner: Object.values(UnderkjennelseGrunnBehandling),
                }}
                radioTexts={{
                    bekreftText:
                        erKlageOpprettholdt(props.klage) || erKlageDelvisOmgjortKA(props.klage)
                            ? formatMessage('radio.overførTilKlageinstans')
                            : erKlageINoenFormForAvvist(props.klage)
                              ? formatMessage('radio.godkjennAvvisning')
                              : undefined,
                }}
            />
            <OppsummeringAvKlage
                klage={props.klage}
                klagensVedtak={props.klagensVedtak}
                førForhåndsvisning={lagreKlagebrev}
                deaktiverForhåndsvisning={bekreftelsePågår}
            />
        </div>
    );
};

export default AttesterKlage;
