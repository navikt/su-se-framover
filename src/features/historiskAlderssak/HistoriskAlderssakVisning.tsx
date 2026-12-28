import * as RemoteData from '@devexperts/remote-data-ts';
import { Alert, BodyShort, Box, Button, ExpansionCard, Heading, HStack, Label, Loader, VStack } from '@navikt/ds-react';
import { useEffect, useState } from 'react';

import {
    hentHistoriskeInfotrygdRevurderinger,
    hentHistoriskeMånedsbeløp,
    hentHistoriskeVedtaksperioder,
} from '~src/api/historiskAlderssakApi';
import LinkAsButton from '~src/components/linkAsButton/LinkAsButton';
import { pipe } from '~src/lib/fp';
import { useApiCall } from '~src/lib/hooks';
import { HistoriskMånedsbeløpsperiode, HistoriskVedtaksperiode } from '~src/types/HistoriskAlderssak';
import {
    HistoriskInfotrygdRevurdering,
    HistoriskInfotrygdRevurderingIOversikt,
} from '~src/types/HistoriskInfotrygdRevurdering';
import { formatDate, formatDateTime, formatMonthYear } from '~src/utils/date/dateUtils';
import { formatCurrency } from '~src/utils/format/formatUtils';

import HistoriskAlderssakApiErrorAlert from './HistoriskAlderssakApiErrorAlert';
import {
    behandlingstypeForVisning,
    bosituasjonForVisning,
    endringskoderForVisning,
    fradragskoderForVisning,
    godkjentAvOsForVisning,
    hentSperredeVedtaksperioder,
    opphørsgrunnForVisning,
    resultatForVisning,
    SperretVedtaksperiode,
    saksreferanseForVisning,
    sperredeMånederForInfotrygdVedtak,
} from './HistoriskAlderssakUtils';
import styles from './HistoriskAlderssakVisning.module.less';
import HistoriskInfotrygdVedtaksliste, { Oppsummeringslenke } from './HistoriskInfotrygdVedtaksliste';
import OpprettHistoriskInfotrygdRevurdering from './OpprettHistoriskInfotrygdRevurdering';

const formatPeriode = (periode: HistoriskVedtaksperiode): string => {
    if (periode.fraOgMed && periode.tilOgMed) {
        return `${formatDate(periode.fraOgMed)}–${formatDate(periode.tilOgMed)}`;
    }
    if (periode.fraOgMed) {
        return `Fra ${formatDate(periode.fraOgMed)}`;
    }
    if (periode.tilOgMed) {
        return `Til ${formatDate(periode.tilOgMed)}`;
    }
    return 'Periode ikke registrert';
};

const Månedsbeløp = (props: { perioder: HistoriskMånedsbeløpsperiode[] }) => {
    if (props.perioder.length === 0) {
        return <Alert variant="info">Ingen månedsbeløp er registrert for vedtaket.</Alert>;
    }

    return (
        <ul className={styles.månedsbeløpsliste} aria-label="Månedsbeløp for vedtaket">
            {props.perioder.map((periode, index) => (
                <li key={periode.linjeId ?? `${periode.fraOgMed}-${periode.tilOgMed}-${index}`}>
                    <Box background="surface-subtle" borderWidth="1" borderRadius="medium" padding="4">
                        <dl className={styles.månedsbeløpsdetaljer}>
                            <div>
                                <Label as="dt" size="small">
                                    Fra og med
                                </Label>
                                <BodyShort as="dd">
                                    {periode.fraOgMed ? formatDate(periode.fraOgMed) : 'Ikke registrert'}
                                </BodyShort>
                            </div>
                            <div>
                                <Label as="dt" size="small">
                                    Til og med
                                </Label>
                                <BodyShort as="dd">
                                    {periode.tilOgMed ? formatDate(periode.tilOgMed) : 'Ikke registrert'}
                                </BodyShort>
                            </div>
                            <div>
                                <Label as="dt" size="small">
                                    Sats
                                </Label>
                                <BodyShort as="dd">{formatCurrency(periode.sats)}</BodyShort>
                            </div>
                            <div>
                                <Label as="dt" size="small">
                                    Fradrag
                                </Label>
                                <dd className={styles.fradrag}>
                                    <BodyShort>{formatCurrency(periode.fradrag)}</BodyShort>
                                    {periode.fradragskoder.length === 0 ? (
                                        <BodyShort size="small">Ingen fradragskoder</BodyShort>
                                    ) : (
                                        <ul className={styles.kodeliste} aria-label="Fradrag som inngår">
                                            {fradragskoderForVisning(periode.fradragskoder).map((kode, kodeindeks) => (
                                                <li key={`${kode}-${kodeindeks}`}>
                                                    <BodyShort size="small">{kode}</BodyShort>
                                                </li>
                                            ))}
                                        </ul>
                                    )}
                                </dd>
                            </div>
                            <div>
                                <Label as="dt" size="small">
                                    Beløp
                                </Label>
                                <BodyShort as="dd" weight="semibold">
                                    {formatCurrency(periode.beløp)}
                                </BodyShort>
                            </div>
                            <div>
                                <Label as="dt" size="small">
                                    Linje-ID
                                </Label>
                                <BodyShort as="dd">{periode.linjeId ?? 'Ikke registrert'}</BodyShort>
                            </div>
                        </dl>
                    </Box>
                </li>
            ))}
        </ul>
    );
};

const HistoriskPeriode = (props: {
    periode: HistoriskVedtaksperiode;
    fnr: string;
    sperredePerioder: SperretVedtaksperiode[];
    driftsFødselsnummer?: string;
}) => {
    const { periode } = props;
    const sperredeMåneder = sperredeMånederForInfotrygdVedtak(periode, props.sperredePerioder);
    const [åpen, setÅpen] = useState(false);
    const [månedsbeløp, hentMånedsbeløp] = useApiCall(hentHistoriskeMånedsbeløp);

    const lastMånedsbeløp = () => hentMånedsbeløp({ vedtakId: periode.vedtakId, fnr: props.fnr });

    const handleToggle = (skalÅpnes: boolean) => {
        setÅpen(skalÅpnes);

        if (skalÅpnes && RemoteData.isInitial(månedsbeløp)) {
            lastMånedsbeløp();
        }
    };

    return (
        <li className={styles.tidslinjeelement}>
            <span className={styles.tidslinjemarkør} aria-hidden />
            <Box background="surface-default" borderWidth="1" borderRadius="medium" padding="5">
                <VStack gap="5">
                    <HStack gap="4" justify="space-between" align="start" wrap>
                        <VStack gap="1">
                            <Heading level="3" size="small">
                                {formatPeriode(periode)}
                            </Heading>
                            <BodyShort weight="semibold">{behandlingstypeForVisning(periode)}</BodyShort>
                        </VStack>
                    </HStack>

                    {sperredeMåneder.length > 0 && (
                        <ul>
                            {sperredeMåneder.map((rad) => {
                                const { fraOgMed, tilOgMed } = rad.måneder;
                                const fra = formatMonthYear(fraOgMed);
                                const til = formatMonthYear(tilOgMed);
                                return (
                                    <li key={`${rad.vedtak.id}-${fra}`}>
                                        <BodyShort>
                                            Allerede revurdert: {fra === til ? fra : `${fra}–${til}`}.{' '}
                                            <Oppsummeringslenke
                                                {...rad}
                                                driftsFødselsnummer={props.driftsFødselsnummer}
                                            />
                                        </BodyShort>
                                    </li>
                                );
                            })}
                        </ul>
                    )}

                    <dl className={styles.detaljer}>
                        <div>
                            <Label as="dt" size="small">
                                Resultat
                            </Label>
                            <BodyShort as="dd">{resultatForVisning(periode)}</BodyShort>
                        </div>
                        <div>
                            <Label as="dt" size="small">
                                Bosituasjon
                            </Label>
                            <BodyShort as="dd">{bosituasjonForVisning(periode)}</BodyShort>
                        </div>
                        <div>
                            <Label as="dt" size="small">
                                Årlig ytelsesbeløp
                            </Label>
                            <BodyShort as="dd">
                                {periode.årligYtelsesbeløp === null
                                    ? 'Ikke registrert'
                                    : formatCurrency(periode.årligYtelsesbeløp, { numDecimals: 0 })}
                            </BodyShort>
                        </div>
                        <div>
                            <Label as="dt" size="small">
                                Registrert
                            </Label>
                            <BodyShort as="dd">
                                {periode.registrertTidspunkt
                                    ? formatDateTime(periode.registrertTidspunkt)
                                    : 'Ikke registrert'}
                            </BodyShort>
                        </div>
                        <div>
                            <Label as="dt" size="small">
                                Stønads-ID
                            </Label>
                            <BodyShort as="dd">{periode.stønadId}</BodyShort>
                        </div>
                        <div>
                            <Label as="dt" size="small">
                                Vedtaks-ID
                            </Label>
                            <BodyShort as="dd">{periode.vedtakId}</BodyShort>
                        </div>
                        <div>
                            <Label as="dt" size="small">
                                Oppdrag-ID
                            </Label>
                            <BodyShort as="dd">{periode.oppdragId ?? 'Ikke registrert'}</BodyShort>
                        </div>
                        <div>
                            <Label as="dt" size="small">
                                Opphørsgrunn
                            </Label>
                            <BodyShort as="dd">{opphørsgrunnForVisning(periode)}</BodyShort>
                        </div>
                        <div>
                            <Label as="dt" size="small">
                                Revurderingsdato i Infotrygd
                            </Label>
                            <BodyShort as="dd">
                                {periode.revurderingsdato ? formatDate(periode.revurderingsdato) : 'Ikke registrert'}
                            </BodyShort>
                        </div>
                        <div>
                            <Label as="dt" size="small">
                                Endringskoder i Infotrygd
                            </Label>
                            <BodyShort as="dd">
                                {periode.endringskoder.length > 0
                                    ? endringskoderForVisning(periode.endringskoder).join(', ')
                                    : 'Ingen endringskoder'}
                            </BodyShort>
                        </div>
                        <div>
                            <Label as="dt" size="small">
                                Saksreferanse
                            </Label>
                            <BodyShort as="dd">{saksreferanseForVisning(periode.saksreferanse)}</BodyShort>
                        </div>
                        <div>
                            <Label as="dt" size="small">
                                Behandlende kontor
                            </Label>
                            <BodyShort as="dd">
                                {periode.saksreferanse.behandlendeKontor ?? 'Ikke registrert'}
                            </BodyShort>
                        </div>
                        <div>
                            <Label as="dt" size="small">
                                Sendt til Oppdrag
                            </Label>
                            <BodyShort as="dd">
                                {periode.sendtTilOs ? formatDateTime(periode.sendtTilOs) : 'Ikke registrert'}
                            </BodyShort>
                        </div>
                        <div>
                            <Label as="dt" size="small">
                                Mottatt fra Oppdrag
                            </Label>
                            <BodyShort as="dd">
                                {periode.mottattFraOs ? formatDateTime(periode.mottattFraOs) : 'Ikke registrert'}
                            </BodyShort>
                        </div>
                        <div>
                            <Label as="dt" size="small">
                                Godkjent av Oppdrag
                            </Label>
                            <BodyShort as="dd">{godkjentAvOsForVisning(periode.godkjentAvOs)}</BodyShort>
                        </div>
                    </dl>

                    <ExpansionCard
                        className={styles.vedtakskort}
                        open={åpen}
                        onToggle={handleToggle}
                        aria-label={`Månedsbeløp for vedtak ${formatPeriode(periode)}`}
                    >
                        <ExpansionCard.Header>
                            <ExpansionCard.Title as="h3" size="small">
                                Månedsbeløp
                            </ExpansionCard.Title>
                            <ExpansionCard.Description>
                                Vis sats, fradrag og beregnet beløp for vedtaket.
                            </ExpansionCard.Description>
                        </ExpansionCard.Header>
                        <ExpansionCard.Content>
                            {pipe(
                                månedsbeløp,
                                RemoteData.fold(
                                    () => null,
                                    () => <Loader title="Henter månedsbeløp" size="medium" />,
                                    (error) => (
                                        <VStack gap="3" align="start">
                                            <HistoriskAlderssakApiErrorAlert error={error} />
                                            <Button
                                                type="button"
                                                variant="secondary"
                                                size="small"
                                                onClick={lastMånedsbeløp}
                                            >
                                                Prøv igjen
                                            </Button>
                                        </VStack>
                                    ),
                                    (perioder) => <Månedsbeløp perioder={perioder} />,
                                ),
                            )}
                        </ExpansionCard.Content>
                    </ExpansionCard>
                </VStack>
            </Box>
        </li>
    );
};

const HistoriskePerioder = (props: {
    perioder: HistoriskVedtaksperiode[];
    fnr: string;
    sperredePerioder: SperretVedtaksperiode[];
    driftsFødselsnummer?: string;
}) => {
    if (props.perioder.length === 0) {
        return <Alert variant="info">Ingen historiske vedtaksperioder ble funnet.</Alert>;
    }

    return (
        <ol className={styles.tidslinje} aria-label="Historiske vedtaksperioder">
            {props.perioder.map((periode) => (
                <HistoriskPeriode
                    key={`${periode.stønadId}-${periode.vedtakId}`}
                    periode={periode}
                    fnr={props.fnr}
                    sperredePerioder={props.sperredePerioder}
                    driftsFødselsnummer={props.driftsFødselsnummer}
                />
            ))}
        </ol>
    );
};

const HistoriskeRevurderinger = (props: {
    revurderinger: HistoriskInfotrygdRevurderingIOversikt[];
    onVelg: (revurderingId: string, sakId: string) => void;
    tittel: string;
    tommelding: string;
}) => (
    <section aria-label={props.tittel}>
        <VStack gap="4">
            <Heading level="2" size="medium">
                {props.tittel}
            </Heading>
            {props.revurderinger.length === 0 ? (
                <Alert variant="info">{props.tommelding}</Alert>
            ) : (
                <ul className={styles.behandlingsliste}>
                    {props.revurderinger.map((revurdering) => (
                        <li key={revurdering.id}>
                            <Box background="surface-default" borderWidth="1" borderRadius="medium" padding="4">
                                <HStack gap="4" align="center" justify="space-between" wrap>
                                    <div>
                                        <Heading level="3" size="small">
                                            {formatDate(revurdering.periode.fraOgMed)}–
                                            {formatDate(revurdering.periode.tilOgMed)}
                                        </Heading>
                                        <BodyShort>{revurdering.status.replaceAll('_', ' ').toLowerCase()}</BodyShort>
                                    </div>
                                    <Button
                                        type="button"
                                        variant="secondary"
                                        onClick={() => props.onVelg(revurdering.id, revurdering.sakId)}
                                    >
                                        Åpne behandling
                                    </Button>
                                </HStack>
                            </Box>
                        </li>
                    ))}
                </ul>
            )}
        </VStack>
    </section>
);

const HistoriskAlderssakVisning = (props: {
    sakId?: string;
    fnr: string;
    tilbakeHref: string;
    tilbakeTekst: string;
    onRevurderingOpprettet: (revurdering: HistoriskInfotrygdRevurdering) => void;
    onÅpneRevurdering: (revurderingId: string, sakId: string) => void;
}) => {
    const [vedtaksperioder, hentVedtaksperioder] = useApiCall(hentHistoriskeVedtaksperioder);
    const [revurderinger, hentRevurderinger] = useApiCall(hentHistoriskeInfotrygdRevurderinger);
    const sperredePerioder = RemoteData.isSuccess(revurderinger)
        ? hentSperredeVedtaksperioder(revurderinger.value)
        : null;
    const driftsFødselsnummer = props.sakId ? undefined : props.fnr;

    useEffect(() => {
        hentVedtaksperioder({ fnr: props.fnr });
        hentRevurderinger({ fnr: props.fnr });
    }, [hentRevurderinger, hentVedtaksperioder, props.fnr]);

    const oppdaterOversikt = () => hentRevurderinger({ fnr: props.fnr });

    return (
        <section className={styles.side} aria-labelledby="infotrygd-tittel">
            <VStack gap="6">
                <div>
                    <Heading id="infotrygd-tittel" level="1" size="large" spacing>
                        Infotrygd-sak
                    </Heading>
                    <BodyShort>Historiske revurderinger i SU-app og opprinnelige vedtak fra Infotrygd.</BodyShort>
                </div>

                {pipe(
                    revurderinger,
                    RemoteData.fold(
                        () => null,
                        () => <Loader title="Henter historiske revurderinger" size="large" />,
                        (error) => (
                            <VStack gap="3" align="start">
                                <HistoriskAlderssakApiErrorAlert error={error} />
                                <Button type="button" variant="secondary" onClick={oppdaterOversikt}>
                                    Hent revurderingsoversikten på nytt
                                </Button>
                            </VStack>
                        ),
                        (resultat) => {
                            if (!sperredePerioder) {
                                return (
                                    <Alert variant="error">
                                        Revurderingsoversikten mangler gyldige vedtaksopplysninger.
                                    </Alert>
                                );
                            }

                            const behandlinger = props.sakId
                                ? resultat.filter((behandling) => behandling.sakId === props.sakId)
                                : resultat;
                            const vedtak = sperredePerioder.filter(
                                ({ behandling }) => !props.sakId || behandling.sakId === props.sakId,
                            );
                            const manglerVedtaksopplysninger = behandlinger.some(
                                ({ status, vedtak }) => vedtak === null && status === 'IVERKSATT',
                            );

                            return (
                                <>
                                    <HistoriskeRevurderinger
                                        tittel="Åpne behandlinger"
                                        tommelding="Ingen åpne historiske behandlinger."
                                        revurderinger={behandlinger.filter(
                                            ({ status, vedtak }) =>
                                                vedtak === null &&
                                                [
                                                    'OPPRETTET',
                                                    'BEREGNET',
                                                    'SIMULERT',
                                                    'TIL_ATTESTERING',
                                                    'ATTESTERT',
                                                    'UNDERKJENT',
                                                ].includes(status),
                                        )}
                                        onVelg={props.onÅpneRevurdering}
                                    />
                                    <HistoriskInfotrygdVedtaksliste
                                        vedtak={vedtak}
                                        manglerVedtaksopplysninger={manglerVedtaksopplysninger}
                                        driftsFødselsnummer={driftsFødselsnummer}
                                    />
                                    <HistoriskeRevurderinger
                                        tittel="Avsluttede behandlinger uten vedtak"
                                        tommelding="Ingen historiske behandlinger er avsluttet uten vedtak."
                                        revurderinger={behandlinger.filter(
                                            ({ status, vedtak }) => status === 'AVSLUTTET' && vedtak === null,
                                        )}
                                        onVelg={props.onÅpneRevurdering}
                                    />
                                </>
                            );
                        },
                    ),
                )}

                <section aria-labelledby="opprinnelige-infotrygd-vedtak-tittel">
                    <VStack gap="6">
                        <div>
                            <Heading id="opprinnelige-infotrygd-vedtak-tittel" level="2" size="medium" spacing>
                                Opprinnelige vedtak fra Infotrygd
                            </Heading>
                            <BodyShort>
                                Saksreferansen vises som kontornummer / saksblokk / saksnummer. Behandlende kontor vises
                                separat.
                            </BodyShort>
                        </div>
                        {pipe(
                            vedtaksperioder,
                            RemoteData.fold(
                                () => null,
                                () => <Loader title="Henter historiske vedtaksperioder" size="large" />,
                                (error) => <HistoriskAlderssakApiErrorAlert error={error} />,
                                (perioder) => (
                                    <>
                                        <OpprettHistoriskInfotrygdRevurdering
                                            fnr={props.fnr}
                                            vedtaksperioder={perioder}
                                            sperredePerioder={sperredePerioder}
                                            onOppdaterOversikt={oppdaterOversikt}
                                            onOpprettet={props.onRevurderingOpprettet}
                                            onÅpneEksisterende={props.onÅpneRevurdering}
                                        />
                                        <HistoriskePerioder
                                            perioder={perioder}
                                            fnr={props.fnr}
                                            sperredePerioder={sperredePerioder ?? []}
                                            driftsFødselsnummer={driftsFødselsnummer}
                                        />
                                    </>
                                ),
                            ),
                        )}
                    </VStack>
                </section>

                <div>
                    <LinkAsButton variant="secondary" href={props.tilbakeHref}>
                        {props.tilbakeTekst}
                    </LinkAsButton>
                </div>
            </VStack>
        </section>
    );
};

export default HistoriskAlderssakVisning;
