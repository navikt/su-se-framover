import * as RemoteData from '@devexperts/remote-data-ts';
import { Alert, Heading, Loader, VStack } from '@navikt/ds-react';
import { useEffect } from 'react';
import { useLocation, useMatch } from 'react-router-dom';
import {
    hentHistoriskInfotrygdRevurdering,
    hentHistoriskInfotrygdVedtaksoppsummering,
} from '~src/api/historiskAlderssakApi';
import LinkAsButton from '~src/components/linkAsButton/LinkAsButton';
import HistoriskAlderssakApiErrorAlert from '~src/features/historiskAlderssak/HistoriskAlderssakApiErrorAlert';
import { hentFnrFraNavigasjon } from '~src/features/historiskAlderssak/HistoriskAlderssakUtils';
import styles from '~src/features/historiskAlderssak/HistoriskAlderssakVisning.module.less';
import HistoriskInfotrygdRevurderingsdetaljer from '~src/features/historiskAlderssak/HistoriskInfotrygdRevurderingsdetaljer';
import HistoriskInfotrygdSimulering from '~src/features/historiskAlderssak/HistoriskInfotrygdSimulering';
import HistoriskInfotrygdVedtaksoppsummering, {
    erVedtaksoppsummering,
} from '~src/features/historiskAlderssak/HistoriskInfotrygdVedtaksoppsummering';
import { useApiCall } from '~src/lib/hooks';
import * as Routes from '~src/lib/routes';
import { VisDokumenter } from '~src/pages/saksbehandling/dokumenter/DokumenterPage';
import { DokumentIdType } from '~src/types/dokument/Dokument';
import type { HistoriskInfotrygdVedtaksoppsummering as Vedtaksoppsummering } from '~src/types/HistoriskInfotrygdRevurdering';

const IverksattBehandling = ({ oppsummering }: { oppsummering: Vedtaksoppsummering }) => {
    const { revurderingId, sakId } = oppsummering;
    const [behandling, hentBehandling] = useApiCall(hentHistoriskInfotrygdRevurdering);

    useEffect(() => {
        hentBehandling(revurderingId);
    }, [hentBehandling, revurderingId]);

    const svar = RemoteData.isSuccess(behandling) ? behandling.value : undefined;
    const revurdering = svar?.id === revurderingId && svar.sakId === sakId ? svar : undefined;

    return (
        <VStack gap="6">
            <HistoriskInfotrygdRevurderingsdetaljer revurdering={revurdering} vedtak={oppsummering} />
            <HistoriskInfotrygdVedtaksoppsummering oppsummering={oppsummering} />
            {RemoteData.isPending(behandling) && <Loader title="Henter behandlingsdetaljer og simulering" />}
            {RemoteData.isFailure(behandling) && <HistoriskAlderssakApiErrorAlert error={behandling.error} />}
            {RemoteData.isSuccess(behandling) && !revurdering && (
                <Alert variant="error">
                    Kunne ikke vise behandlingsdetaljer eller simulering. Feil behandling i svaret.
                </Alert>
            )}
            {revurdering && <HistoriskInfotrygdSimulering behandling={revurdering} lesemodus />}
            <section aria-labelledby="historisk-vedtak-dokumenter">
                <Heading id="historisk-vedtak-dokumenter" level="2" size="medium">
                    Dokumenter for behandlingen
                </Heading>
                <VisDokumenter
                    id={revurderingId}
                    idType={DokumentIdType.HistoriskInfotrygdRevurdering}
                    lesemodus
                    visVedtaksbrevknapp
                    ingenBrevTekst={
                        revurdering?.vedtaksbrevvalg === 'IKKE_SEND'
                            ? 'Det ble valgt å ikke sende vedtaksbrev. Fant ingen andre brev.'
                            : undefined
                    }
                />
            </section>
        </VStack>
    );
};

const Vedtaksinnhold = ({ vedtakId, sakId }: { vedtakId: string; sakId: string }) => {
    const [vedtak, hentVedtak] = useApiCall(hentHistoriskInfotrygdVedtaksoppsummering);

    useEffect(() => {
        hentVedtak(vedtakId);
    }, [hentVedtak, vedtakId]);

    if (RemoteData.isFailure(vedtak)) return <HistoriskAlderssakApiErrorAlert error={vedtak.error} />;
    if (!RemoteData.isSuccess(vedtak)) return <Loader title="Henter vedtaksoppsummering" />;

    const oppsummering = vedtak.value;
    if (!erVedtaksoppsummering(oppsummering) || oppsummering.id !== vedtakId || oppsummering.sakId !== sakId) {
        return (
            <Alert variant="error">Kunne ikke vise oppsummeringen. Svaret mangler riktige vedtaksopplysninger.</Alert>
        );
    }

    return <IverksattBehandling oppsummering={oppsummering} />;
};

const HistoriskInfotrygdVedtak = () => {
    const { sakId, vedtakId } = Routes.useRouteParams<typeof Routes.historiskInfotrygdVedtak>();
    const erDriftsinngang = useMatch(Routes.historiskInfotrygdVedtakDrift.absPath) !== null;
    const location = useLocation();
    const fnr = erDriftsinngang ? hentFnrFraNavigasjon(location.state) : null;

    if (!sakId || !vedtakId) return <Alert variant="error">Mangler saks-ID eller vedtaks-ID.</Alert>;

    return (
        <section className={styles.side} aria-labelledby="historisk-vedtak-tittel">
            <VStack gap="6">
                <Heading id="historisk-vedtak-tittel" level="1" size="large">
                    Historisk vedtak
                </Heading>
                <Vedtaksinnhold key={`${sakId}/${vedtakId}`} sakId={sakId} vedtakId={vedtakId} />
                <div>
                    <LinkAsButton
                        variant="secondary"
                        href={
                            erDriftsinngang
                                ? Routes.historiskAlderssakDrift.createURL()
                                : Routes.historiskAlderssak.createURL({ sakId })
                        }
                        state={fnr ? { fnr } : undefined}
                    >
                        Tilbake til Infotrygd-saken
                    </LinkAsButton>
                </div>
            </VStack>
        </section>
    );
};

export default HistoriskInfotrygdVedtak;
