import { addMonths, eachMonthOfInterval } from 'date-fns';

import {
    HistoriskBehandlingstype,
    HistoriskBosituasjon,
    HistoriskOpphørsgrunn,
    HistoriskResultat,
    HistoriskSaksreferanse,
    HistoriskVedtaksperiode,
} from '~src/types/HistoriskAlderssak';
import type {
    HistoriskInfotrygdRevurderingIOversikt,
    HistoriskInfotrygdVedtakIOversikt,
} from '~src/types/HistoriskInfotrygdRevurdering';
import type { Periode } from '~src/types/Periode';
import { parseValidIsoDateOnly, startenPåMnd } from '~src/utils/date/dateUtils';

export type SperretVedtaksperiode = {
    behandling: HistoriskInfotrygdRevurderingIOversikt;
    vedtak: HistoriskInfotrygdVedtakIOversikt;
    måneder: Periode<Date>;
};

const erVedtakIOversikt = (verdi: unknown): verdi is HistoriskInfotrygdVedtakIOversikt =>
    typeof verdi === 'object' &&
    verdi !== null &&
    'id' in verdi &&
    typeof verdi.id === 'string' &&
    verdi.id.trim() !== '' &&
    'iverksatt' in verdi &&
    typeof verdi.iverksatt === 'string' &&
    Number.isFinite(Date.parse(verdi.iverksatt)) &&
    'type' in verdi &&
    (verdi.type === 'ENDRING' || verdi.type === 'OPPHØR');

const parseMåned = (dato: unknown): Date | null => {
    const parsed = typeof dato === 'string' ? parseValidIsoDateOnly(dato) : null;
    return parsed ? startenPåMnd(parsed) : null;
};

export const hentSperredeVedtaksperioder = (
    oversikt: HistoriskInfotrygdRevurderingIOversikt[],
): SperretVedtaksperiode[] | null => {
    if (!Array.isArray(oversikt)) return null;

    const perioder: SperretVedtaksperiode[] = [];
    for (const behandling of oversikt) {
        if (!behandling || typeof behandling !== 'object') return null;
        const { periode, vedtak, sakId } = behandling;
        if (vedtak === null) continue;
        if (!erVedtakIOversikt(vedtak) || typeof sakId !== 'string' || !sakId.trim()) return null;

        const fraOgMed = parseMåned(periode?.fraOgMed);
        const tilOgMed = parseMåned(periode?.tilOgMed);
        if (!fraOgMed || !tilOgMed || fraOgMed > tilOgMed) return null;

        perioder.push({ behandling, vedtak, måneder: { fraOgMed, tilOgMed } });
    }
    return perioder;
};

export const overlapperSperretMåned = (fra: Date, til: Date, sperredePerioder: SperretVedtaksperiode[]): boolean => {
    const fraMåned = startenPåMnd(fra);
    const tilMåned = startenPåMnd(til);
    return sperredePerioder.some(({ måneder }) => fraMåned <= måneder.tilOgMed && tilMåned >= måneder.fraOgMed);
};

export const sperredeMånederForInfotrygdVedtak = (
    periode: Pick<HistoriskVedtaksperiode, 'fraOgMed' | 'tilOgMed'>,
    sperredePerioder: SperretVedtaksperiode[],
): SperretVedtaksperiode[] => {
    const fra = parseMåned(periode.fraOgMed);
    const til = parseMåned(periode.tilOgMed);
    if (!fra && !til) return [];

    const vedtakForMåned = new Map<number, SperretVedtaksperiode>();
    // Som i backend vinner nyeste iverksettelse, med vedtaks-ID som siste sorteringsnøkkel.
    const nanosekunder = (tidspunkt: string) => Number(tidspunkt.match(/\.(\d+)/)?.[1]?.padEnd(9, '0') ?? 0);
    const sortertePerioder = sperredePerioder.toSorted((a, b) => {
        const tidspunktA = a.vedtak.iverksatt;
        const tidspunktB = b.vedtak.iverksatt;
        return (
            Date.parse(tidspunktA) - Date.parse(tidspunktB) ||
            nanosekunder(tidspunktA) - nanosekunder(tidspunktB) ||
            a.vedtak.id.localeCompare(b.vedtak.id)
        );
    });
    for (const rad of sortertePerioder) {
        const fraOgMed = fra && fra > rad.måneder.fraOgMed ? fra : rad.måneder.fraOgMed;
        const tilOgMed = til && til < rad.måneder.tilOgMed ? til : rad.måneder.tilOgMed;
        if (fraOgMed > tilOgMed) continue;
        for (const måned of eachMonthOfInterval({ start: fraOgMed, end: tilOgMed })) {
            vedtakForMåned.set(måned.getTime(), rad);
        }
    }

    const perioder: SperretVedtaksperiode[] = [];
    for (const [tid, rad] of [...vedtakForMåned].toSorted(([a], [b]) => a - b)) {
        const måned = new Date(tid);
        const forrige = perioder.at(-1);
        if (forrige?.vedtak.id === rad.vedtak.id && addMonths(forrige.måneder.tilOgMed, 1).getTime() === tid) {
            forrige.måneder.tilOgMed = måned;
        } else {
            perioder.push({ ...rad, måneder: { fraOgMed: måned, tilOgMed: måned } });
        }
    }
    return perioder;
};

export const hentFnrFraNavigasjon = (state: unknown): string | null => {
    if (typeof state !== 'object' || state === null || !('fnr' in state)) {
        return null;
    }

    const fnr = state.fnr;
    return typeof fnr === 'string' && /^\d{11}$/.test(fnr) ? fnr : null;
};

const behandlingstypeTekst: Record<HistoriskBehandlingstype, string> = {
    SØKNAD: 'Søknad',
    REVURDERING: 'Revurdering',
    MASKINELL_OMREGNING: 'Maskinell omregning',
    MANUELL_OMREGNING: 'Manuell omregning',
    MANUELL_G_REGULERING: 'Manuell G-regulering',
    MASKINELL_SATSOMREGNING: 'Maskinell satsomregning',
    MASKINELL_BEREGNING: 'Maskinell beregning',
    FLYTTESAK: 'Flyttesak',
    KLAGE: 'Klage',
};

const resultatTekst: Record<HistoriskResultat, string> = {
    INNVILGET: 'Innvilget',
    DELVIS_INNVILGET: 'Delvis innvilget',
    FORTSATT_INNVILGET: 'Fortsatt innvilget',
    INNVILGET_NY_SITUASJON: 'Innvilget – ny situasjon',
    ØKNING: 'Økning',
    REDUSERT: 'Redusert',
    OPPHØRT: 'Opphørt',
    UENDRET: 'Uendret',
    AVSLÅTT: 'Avslått',
    ANNULLERT: 'Annullert',
};

const bosituasjonTekst: Record<HistoriskBosituasjon, string> = {
    ENSLIG: 'Enslig',
    EPS_OVER_67: 'Ektefelle, partner eller samboer over 67 år',
    EPS_UNDER_67: 'Ektefelle, partner eller samboer under 67 år',
    ENSLIG_MED_BOFELLESSKAP: 'Enslig med bofellesskap',
};

const opphørsgrunnTekst: Record<HistoriskOpphørsgrunn, string> = {
    ANNULLERT: 'Annullert',
    ALDERSPENSJON: 'Alderspensjon',
    ANNEN_ÅRSAK: 'Annen årsak',
    FLYTTET: 'Flyttet',
    HØY_INNTEKT: 'Høy inntekt',
    INSTITUSJON: 'Institusjon',
    LANGT_UTENLANDSOPPHOLD: 'Langt utenlandsopphold',
    STOR_FORMUE: 'Stor formue',
    FLYTTET_TIL_UTLANDET: 'Flyttet til utlandet',
    DØD: 'Død',
    UTENLANDSK_ADRESSE_ELLER_GIRONUMMER: 'Utenlandsk adresse eller gironummer',
};

const fradragskodeTekst: Partial<Record<string, string>> = {
    ARBE: 'Arbeidsinntekt, ektefelle',
    ARBM: 'Arbeidsinntekt, stønadsmottaker',
    FTRE: 'Ytelser fra folketrygden, ektefelle',
    FTRM: 'Ytelser fra folketrygden, stønadsmottaker',
    PENE: 'Andre norske pensjoner, ektefelle',
    PENM: 'Andre norske pensjoner, stønadsmottaker',
    UTLM: 'Utenlandske pensjoner, stønadsmottaker',
};

const endringskodeTekst: Partial<Record<string, string>> = {
    AN: 'Annullert',
    UA: 'Uaktuell',
    F: 'Førstegangsvedtak',
    O: 'Opphørt',
    E: 'Endring i beregningsgrunnlaget',
    G: 'G-regulering',
    NY: 'Ny',
    OO: 'Overført til ny løsning',
    S: 'Satsendring',
    IN: 'Nytt inntektsgrunnlag',
};

export const behandlingstypeForVisning = (periode: HistoriskVedtaksperiode): string =>
    periode.behandlingstype ? behandlingstypeTekst[periode.behandlingstype] : periode.behandlingstypeRaw;

export const resultatForVisning = (periode: HistoriskVedtaksperiode): string =>
    periode.resultat ? resultatTekst[periode.resultat] : periode.resultatRaw;

export const bosituasjonForVisning = (periode: HistoriskVedtaksperiode): string => {
    if (periode.bosituasjon) {
        return bosituasjonTekst[periode.bosituasjon];
    }

    return periode.bosituasjonRaw ?? 'Ikke registrert';
};

export const opphørsgrunnForVisning = (periode: HistoriskVedtaksperiode): string => {
    if (periode.opphørsgrunn) {
        return opphørsgrunnTekst[periode.opphørsgrunn];
    }

    return periode.opphørskodeRaw ?? 'Ikke registrert';
};

export const fradragskodeForVisning = (kode: string): string => fradragskodeTekst[kode] ?? kode;

export const fradragskoderForVisning = (koder: string[]): string[] => koder.map(fradragskodeForVisning);

export const endringskodeForVisning = (kode: string): string => endringskodeTekst[kode] ?? kode;

export const endringskoderForVisning = (koder: string[]): string[] => koder.map(endringskodeForVisning);

export const godkjentAvOsForVisning = (kode: string | null): string => {
    if (kode === 'J') return 'Ja';
    if (kode === 'N') return 'Nei';
    return kode ?? 'Ikke registrert';
};

export const saksreferanseForVisning = (saksreferanse: HistoriskSaksreferanse): string =>
    [saksreferanse.kontornummer, saksreferanse.saksblokk, saksreferanse.saksnummer]
        .map((verdi) => verdi ?? 'Ikke registrert')
        .join(' / ');
