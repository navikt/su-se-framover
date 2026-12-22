import * as RemoteData from '@devexperts/remote-data-ts';
import { BodyShort, Heading, Loader, VStack } from '@navikt/ds-react';
import { useEffect, useRef, useState } from 'react';
import { useLocation, useMatch, useNavigate } from 'react-router-dom';
import {
    beregnHistoriskInfotrygdRevurdering,
    hentHistoriskInfotrygdRevurdering,
    simulerHistoriskInfotrygdRevurdering,
} from '~src/api/historiskAlderssakApi';
import LinkAsButton from '~src/components/linkAsButton/LinkAsButton';
import AvsluttHistoriskInfotrygdRevurdering from '~src/features/historiskAlderssak/AvsluttHistoriskInfotrygdRevurdering';
import HistoriskAlderssakApiErrorAlert from '~src/features/historiskAlderssak/HistoriskAlderssakApiErrorAlert';
import { hentFnrFraNavigasjon } from '~src/features/historiskAlderssak/HistoriskAlderssakUtils';
import historiskStyles from '~src/features/historiskAlderssak/HistoriskAlderssakVisning.module.less';
import HistoriskInfotrygdBeregning from '~src/features/historiskAlderssak/HistoriskInfotrygdBeregning';
import HistoriskInfotrygdEtterBeregning from '~src/features/historiskAlderssak/HistoriskInfotrygdEtterBeregning';
import HistoriskInfotrygdRevurderingsdetaljer from '~src/features/historiskAlderssak/HistoriskInfotrygdRevurderingsdetaljer';
import { pipe } from '~src/lib/fp';
import { useApiCall } from '~src/lib/hooks';
import * as Routes from '~src/lib/routes';
import { VisDokumenter } from '~src/pages/saksbehandling/dokumenter/DokumenterPage';
import { DokumentIdType } from '~src/types/dokument/Dokument';
import { HistoriskInfotrygdRevurdering as HistoriskInfotrygdRevurderingType } from '~src/types/HistoriskInfotrygdRevurdering';

const HistoriskInfotrygdRevurdering = () => {
    const { revurderingId, sakId } = Routes.useRouteParams<typeof Routes.historiskInfotrygdRevurdering>();
    const erDriftsinngang = useMatch(Routes.historiskInfotrygdRevurderingDrift.absPath) !== null;
    const location = useLocation();
    const navigate = useNavigate();
    const fnr = erDriftsinngang ? hentFnrFraNavigasjon(location.state) : null;
    const [opprettetRevurdering, setOpprettetRevurdering] = useState<HistoriskInfotrygdRevurderingType | null>(() => {
        const state = location.state as { opprettetRevurdering?: HistoriskInfotrygdRevurderingType } | null;
        const behandling = state?.opprettetRevurdering;
        return behandling && behandling.id === revurderingId && behandling.sakId === sakId ? behandling : null;
    });
    const hoppOverFørsteHenting = useRef(opprettetRevurdering !== null);
    const [revurdering, hentRevurdering] = useApiCall(hentHistoriskInfotrygdRevurdering);
    const [oppfriskStatus, oppfriskRevurdering] = useApiCall(hentHistoriskInfotrygdRevurdering);
    const [beregnStatus, beregn, nullstillBeregning] = useApiCall(beregnHistoriskInfotrygdRevurdering);
    const [simuleringsstatus, simuler, nullstillSimulering] = useApiCall(simulerHistoriskInfotrygdRevurdering);
    const [beregnetBehandling, setBeregnetBehandling] = useState<HistoriskInfotrygdRevurderingType | null>(null);

    useEffect(() => {
        if (opprettetRevurdering) {
            navigate(location.pathname, { replace: true, state: fnr ? { fnr } : null });
        }
    }, []);

    useEffect(() => {
        nullstillBeregning();
        nullstillSimulering();
        if (hoppOverFørsteHenting.current) {
            hoppOverFørsteHenting.current = false;
            return;
        }
        setBeregnetBehandling(null);
        setOpprettetRevurdering(null);
        if (revurderingId) {
            hentRevurdering(revurderingId);
        }
    }, [hentRevurdering, revurderingId, nullstillBeregning, nullstillSimulering]);

    // Oppdaterer i bakgrunnen slik at innholdet ikke erstattes av en laster og monteres på nytt.
    const lastRevurderingPåNytt = (id: string) => {
        oppfriskRevurdering(id, (behandling) => {
            setBeregnetBehandling(behandling);
            nullstillSimulering();
        });
    };

    return (
        <section className={historiskStyles.side} aria-labelledby="historisk-revurdering-tittel">
            <VStack gap="6">
                <div>
                    <Heading id="historisk-revurdering-tittel" level="1" size="large" spacing>
                        Historisk revurdering
                    </Heading>
                    <BodyShort>Revurdering av ytelse som tidligere ble behandlet i Infotrygd.</BodyShort>
                </div>

                {pipe(
                    opprettetRevurdering !== null && opprettetRevurdering.id === revurderingId
                        ? RemoteData.success(opprettetRevurdering)
                        : revurdering,
                    RemoteData.fold(
                        () => null,
                        () => <Loader title="Henter historisk revurdering" size="large" />,
                        (error) => <HistoriskAlderssakApiErrorAlert error={error} />,
                        (resultat) => {
                            const gjeldendeRevurdering =
                                beregnetBehandling && beregnetBehandling.id === resultat.id
                                    ? beregnetBehandling
                                    : resultat;

                            return (
                                <VStack gap="6">
                                    <HistoriskInfotrygdRevurderingsdetaljer revurdering={gjeldendeRevurdering} />
                                    {RemoteData.isFailure(oppfriskStatus) && (
                                        <HistoriskAlderssakApiErrorAlert error={oppfriskStatus.error} />
                                    )}
                                    {!['AVSLUTTET', 'ATTESTERT', 'IVERKSATT'].includes(gjeldendeRevurdering.status) && (
                                        <HistoriskInfotrygdBeregning
                                            behandling={gjeldendeRevurdering}
                                            beregnStatus={beregnStatus}
                                            onBeregn={beregn}
                                            disabled={
                                                RemoteData.isPending(simuleringsstatus) ||
                                                RemoteData.isPending(oppfriskStatus)
                                            }
                                            onOppdatert={(behandling) => {
                                                setBeregnetBehandling(behandling);
                                                nullstillSimulering();
                                            }}
                                        />
                                    )}
                                    <HistoriskInfotrygdEtterBeregning
                                        behandling={gjeldendeRevurdering}
                                        onOppdatert={() => lastRevurderingPåNytt(gjeldendeRevurdering.id)}
                                        onIverksatt={(behandling) => {
                                            setBeregnetBehandling(behandling);
                                            lastRevurderingPåNytt(gjeldendeRevurdering.id);
                                        }}
                                        simuleringsstatus={simuleringsstatus}
                                        onSimuler={(id) => simuler(id, setBeregnetBehandling)}
                                        disabled={
                                            RemoteData.isPending(beregnStatus) || RemoteData.isPending(oppfriskStatus)
                                        }
                                    />
                                    {['OPPRETTET', 'BEREGNET', 'SIMULERT', 'UNDERKJENT'].includes(
                                        gjeldendeRevurdering.status,
                                    ) && (
                                        <AvsluttHistoriskInfotrygdRevurdering
                                            revurderingId={gjeldendeRevurdering.id}
                                            onAvsluttet={() => lastRevurderingPåNytt(gjeldendeRevurdering.id)}
                                            disabled={
                                                RemoteData.isPending(beregnStatus) ||
                                                RemoteData.isPending(simuleringsstatus) ||
                                                RemoteData.isPending(oppfriskStatus)
                                            }
                                        />
                                    )}
                                    <section aria-labelledby="historisk-revurdering-dokumenter">
                                        <Heading id="historisk-revurdering-dokumenter" level="2" size="medium">
                                            Dokumenter for behandlingen
                                        </Heading>
                                        <VisDokumenter
                                            id={gjeldendeRevurdering.id}
                                            idType={DokumentIdType.HistoriskInfotrygdRevurdering}
                                        />
                                    </section>
                                </VStack>
                            );
                        },
                    ),
                )}

                {sakId && (
                    <div>
                        <LinkAsButton
                            variant="secondary"
                            state={fnr ? { fnr } : undefined}
                            href={
                                erDriftsinngang
                                    ? Routes.historiskAlderssakDrift.createURL()
                                    : Routes.historiskAlderssak.createURL({ sakId })
                            }
                        >
                            Tilbake til Infotrygd-saken
                        </LinkAsButton>
                    </div>
                )}
            </VStack>
        </section>
    );
};

export default HistoriskInfotrygdRevurdering;
