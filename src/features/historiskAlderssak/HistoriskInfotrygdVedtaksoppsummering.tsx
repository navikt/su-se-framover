import { BodyShort, ExpansionCard, Heading, Label, VStack } from '@navikt/ds-react';
import type {
    HistoriskInfotrygdFradragForMåned,
    HistoriskInfotrygdVedtaksoppsummering,
    HistoriskInfotrygdVedtaksoppsummeringForMåned,
} from '~src/types/HistoriskInfotrygdRevurdering';
import { formatDate, formatDateTime, formatMonthYear, parseNonNullableIsoDateOnly } from '~src/utils/date/dateUtils';
import { formatCurrency } from '~src/utils/format/formatUtils';

import styles from './HistoriskAlderssakVisning.module.less';
import { opphørsgrunner } from './HistoriskInfotrygdOpphør';
import { bosituasjoner } from './HistoriskInfotrygdYtelse';

const erObjekt = (verdi: unknown): verdi is Record<string, unknown> => typeof verdi === 'object' && verdi !== null;
const erTekst = (verdi: unknown): verdi is string => typeof verdi === 'string' && verdi.trim() !== '';
const erTidspunkt = (verdi: unknown): verdi is string => erTekst(verdi) && Number.isFinite(Date.parse(verdi));
const erDato = (verdi: unknown): verdi is string => erTidspunkt(verdi) && /^\d{4}-\d{2}-\d{2}$/.test(verdi);
const erAktør = (verdi: unknown): verdi is { navIdent: string } => erObjekt(verdi) && erTekst(verdi.navIdent);

const erFradrag = (verdi: unknown): verdi is HistoriskInfotrygdFradragForMåned =>
    erObjekt(verdi) &&
    erTekst(verdi.type) &&
    (verdi.beskrivelse === null || typeof verdi.beskrivelse === 'string') &&
    Number.isFinite(verdi.månedsbeløp) &&
    (verdi.tilhører === 'BRUKER' || verdi.tilhører === 'EPS') &&
    (verdi.utenlandskInntekt === null ||
        (erObjekt(verdi.utenlandskInntekt) &&
            typeof verdi.utenlandskInntekt.valuta === 'string' &&
            /^[A-Z]{3}$/.test(verdi.utenlandskInntekt.valuta) &&
            Number.isFinite(verdi.utenlandskInntekt.kurs) &&
            Number.isFinite(verdi.utenlandskInntekt.beløpIUtenlandskValuta)));

const erMånedsresultat = (verdi: unknown): verdi is HistoriskInfotrygdVedtaksoppsummeringForMåned =>
    erObjekt(verdi) &&
    typeof verdi.måned === 'string' &&
    /^\d{4}-(0[1-9]|1[0-2])$/.test(verdi.måned) &&
    (verdi.resultat === 'YTELSE' || verdi.resultat === 'OPPHØR') &&
    (verdi.bosituasjon === null || erTekst(verdi.bosituasjon)) &&
    (verdi.sats === null || Number.isFinite(verdi.sats)) &&
    (verdi.vedtattStønad === null || Number.isFinite(verdi.vedtattStønad)) &&
    (verdi.opphørsgrunn === null || erTekst(verdi.opphørsgrunn)) &&
    (verdi.fradrag === null || (Array.isArray(verdi.fradrag) && verdi.fradrag.every(erFradrag)));

export const erVedtaksoppsummering = (verdi: unknown): verdi is HistoriskInfotrygdVedtaksoppsummering =>
    erObjekt(verdi) &&
    erTekst(verdi.id) &&
    erTekst(verdi.revurderingId) &&
    erTekst(verdi.sakId) &&
    (verdi.type === 'ENDRING' || verdi.type === 'OPPHØR') &&
    erTidspunkt(verdi.iverksatt) &&
    erObjekt(verdi.periode) &&
    erDato(verdi.periode.fraOgMed) &&
    erDato(verdi.periode.tilOgMed) &&
    erAktør(verdi.saksbehandler) &&
    erObjekt(verdi.attestering) &&
    erTidspunkt(verdi.attestering.tidspunkt) &&
    erAktør(verdi.attestering) &&
    Array.isArray(verdi.måneder) &&
    verdi.måneder.length > 0 &&
    verdi.måneder.every(erMånedsresultat);

const formatBeløp = (beløp: number) => formatCurrency(beløp, { numDecimals: Number.isInteger(beløp) ? 0 : 2 });

const opphørsgrunnForVisning = (kode: string) => {
    switch (kode) {
        case 'FOR_HØY_INNTEKT':
            return 'For høy inntekt';
        case 'SU_UNDER_MINSTEGRENSE':
            return 'Stønaden er under minstegrensen';
        case 'UFØRHET':
            return 'Uførhet';
        default:
            return opphørsgrunner.find((grunn) => grunn.value === kode)?.label ?? kode;
    }
};

const Detalj = ({ navn, verdi }: { navn: string; verdi: string }) => (
    <div>
        <Label as="dt" size="small">
            {navn}
        </Label>
        <BodyShort as="dd">{verdi}</BodyShort>
    </div>
);

const Fradrag = ({ fradrag }: { fradrag: HistoriskInfotrygdFradragForMåned[] | null }) => {
    if (fradrag === null) return <BodyShort>Opplysninger om fradrag mangler.</BodyShort>;
    if (fradrag.length === 0) return <BodyShort>Ingen fradrag.</BodyShort>;

    return (
        <ul>
            {fradrag.map(({ type, beskrivelse, månedsbeløp, tilhører, utenlandskInntekt }, indeks) => (
                <li key={`${type}-${tilhører}-${indeks}`}>
                    <BodyShort>
                        {type}
                        {beskrivelse ? ` (${beskrivelse})` : ''}: {formatBeløp(månedsbeløp)} (
                        {tilhører === 'BRUKER' ? 'bruker' : 'ektefelle, partner eller samboer'})
                    </BodyShort>
                    {utenlandskInntekt && (
                        <BodyShort size="small">
                            Utenlandsk inntekt:{' '}
                            {formatCurrency(utenlandskInntekt.beløpIUtenlandskValuta, {
                                currency: utenlandskInntekt.valuta,
                            })}
                            . Kurs: {utenlandskInntekt.kurs.toLocaleString('nb-NO')}.
                        </BodyShort>
                    )}
                </li>
            ))}
        </ul>
    );
};

const Vedtaksoppsummering = ({ oppsummering }: { oppsummering: HistoriskInfotrygdVedtaksoppsummering }) => (
    <VStack gap="4">
        <dl className={styles.detaljer}>
            <Detalj navn="Vedtakstype" verdi={oppsummering.type === 'ENDRING' ? 'Endring' : 'Opphør'} />
            <Detalj
                navn="Periode"
                verdi={`${formatDate(oppsummering.periode.fraOgMed)}–${formatDate(oppsummering.periode.tilOgMed)}`}
            />
            <Detalj navn="Saksbehandler" verdi={oppsummering.saksbehandler.navIdent} />
            <Detalj navn="Attestant" verdi={oppsummering.attestering.navIdent} />
            <Detalj navn="Attestert" verdi={formatDateTime(oppsummering.attestering.tidspunkt)} />
            <Detalj navn="Iverksatt" verdi={formatDateTime(oppsummering.iverksatt)} />
        </dl>
        <Heading level="2" size="small">
            Vilkår og beregning per måned
        </Heading>
        {oppsummering.måneder.map(({ måned, resultat, bosituasjon, sats, fradrag, vedtattStønad, opphørsgrunn }) => {
            const stønad = vedtattStønad === null ? 'Beløp ikke tilgjengelig' : formatBeløp(vedtattStønad);
            return (
                <ExpansionCard key={måned} size="small" aria-label={`Vedtaksberegning for ${måned}`}>
                    <ExpansionCard.Header>
                        <ExpansionCard.Title as="h3">
                            {formatMonthYear(parseNonNullableIsoDateOnly(`${måned}-01`))}
                        </ExpansionCard.Title>
                        <ExpansionCard.Description>
                            {resultat === 'YTELSE' ? 'Ytelse' : 'Opphør'}. Vedtatt stønad: {stønad}
                        </ExpansionCard.Description>
                    </ExpansionCard.Header>
                    <ExpansionCard.Content>
                        <VStack gap="3">
                            <dl className={styles.detaljer}>
                                <Detalj
                                    navn="Bosituasjon"
                                    verdi={
                                        bosituasjoner.find((valg) => valg.value === bosituasjon)?.label ??
                                        bosituasjon ??
                                        'Opplysninger mangler'
                                    }
                                />
                                <Detalj
                                    navn="Sats"
                                    verdi={sats === null ? 'Beløp ikke tilgjengelig' : formatBeløp(sats)}
                                />
                                {resultat === 'OPPHØR' && (
                                    <Detalj
                                        navn="Opphørsgrunn"
                                        verdi={
                                            opphørsgrunn ? opphørsgrunnForVisning(opphørsgrunn) : 'Opplysninger mangler'
                                        }
                                    />
                                )}
                            </dl>
                            <Label>Fradrag</Label>
                            <Fradrag fradrag={fradrag} />
                        </VStack>
                    </ExpansionCard.Content>
                </ExpansionCard>
            );
        })}
    </VStack>
);

export default Vedtaksoppsummering;
