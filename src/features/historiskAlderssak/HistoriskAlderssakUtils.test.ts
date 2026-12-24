import { HistoriskMånedsbeløpsperiode, HistoriskVedtaksperiode } from '~src/types/HistoriskAlderssak';
import type { HistoriskInfotrygdRevurderingIOversikt } from '~src/types/HistoriskInfotrygdRevurdering';

import {
    behandlingstypeForVisning,
    bosituasjonForVisning,
    endringskodeForVisning,
    endringskoderForVisning,
    fradragskodeForVisning,
    fradragskoderForVisning,
    godkjentAvOsForVisning,
    hentFnrFraNavigasjon,
    hentSperredeVedtaksperioder,
    opphørsgrunnForVisning,
    overlapperSperretMåned,
    resultatForVisning,
    saksreferanseForVisning,
    sperredeMånederForInfotrygdVedtak,
} from './HistoriskAlderssakUtils';

const lagPeriode = (overrides: Partial<HistoriskVedtaksperiode> = {}): HistoriskVedtaksperiode => ({
    stønadId: 'stønad-1',
    vedtakId: 'vedtak-1',
    oppdragId: 'oppdrag-1',
    opphørskodeRaw: 'AP',
    opphørsgrunn: 'ALDERSPENSJON',
    fraOgMed: '2020-01-01',
    tilOgMed: '2020-12-31',
    sakstype: 'ALDER',
    behandlingstypeRaw: 'S',
    behandlingstype: 'SØKNAD',
    resultatRaw: 'I',
    resultat: 'INNVILGET',
    bosituasjonRaw: 'EN',
    bosituasjon: 'ENSLIG',
    årligYtelsesbeløp: 120_000,
    revurderingsdato: '2020-01-02',
    registrertTidspunkt: '2020-01-02T10:15:30',
    endringskoder: ['ENDR'],
    saksreferanse: {
        kontornummer: '1234',
        saksblokk: 'A',
        saksnummer: '5678',
        behandlendeKontor: 'Nav test',
    },
    sendtTilOs: '2020-01-02T10:00:00',
    mottattFraOs: '2020-01-02T10:05:00',
    godkjentAvOs: 'J',
    ...overrides,
});

describe('sperrede måneder for historisk revurdering', () => {
    const iverksatt: HistoriskInfotrygdRevurderingIOversikt = {
        id: 'behandling-1',
        sakId: 'sak-1',
        status: 'IVERKSATT',
        periode: { fraOgMed: '2026-02-04', tilOgMed: '2026-02-20' },
        vedtak: { id: 'vedtak-1', iverksatt: '2026-06-01T12:00:00Z', type: 'ENDRING' },
    };

    it('sperrer hele vedtaksmåneden og perioder som krysser den, men ikke månedene på hver side', () => {
        const januar = new Date(2026, 0, 1);
        const februar = new Date(2026, 1, 1);
        const mars = new Date(2026, 2, 1);
        const sperredePerioder = hentSperredeVedtaksperioder([
            iverksatt,
            {
                ...iverksatt,
                id: 'åpen',
                status: 'OPPRETTET',
                vedtak: null,
                periode: { fraOgMed: '2026-01-01', tilOgMed: '2026-01-31' },
            },
            {
                ...iverksatt,
                id: 'avsluttet',
                status: 'AVSLUTTET',
                vedtak: null,
                periode: { fraOgMed: '2026-03-01', tilOgMed: '2026-03-31' },
            },
        ]);
        if (!sperredePerioder) throw new Error('Forventet en gyldig oversikt');

        expect(overlapperSperretMåned(januar, januar, sperredePerioder)).toBe(false);
        expect(overlapperSperretMåned(februar, februar, sperredePerioder)).toBe(true);
        expect(overlapperSperretMåned(mars, mars, sperredePerioder)).toBe(false);
        expect(overlapperSperretMåned(januar, mars, sperredePerioder)).toBe(true);
    });

    it('merker bare overlappende måneder på Infotrygd-vedtaket og beholder riktig vedtaks-ID', () => {
        const sperredePerioder = hentSperredeVedtaksperioder([
            { ...iverksatt, periode: { fraOgMed: '2025-12-01', tilOgMed: '2026-02-28' } },
        ]);
        if (!sperredePerioder) throw new Error('Forventet en gyldig oversikt');

        const treff = sperredeMånederForInfotrygdVedtak(
            { fraOgMed: '2026-01-01', tilOgMed: '2026-03-31' },
            sperredePerioder,
        );

        expect(treff).toMatchObject([
            {
                vedtak: { id: 'vedtak-1' },
                måneder: { fraOgMed: new Date(2026, 0, 1), tilOgMed: new Date(2026, 1, 1) },
            },
        ]);
    });

    it('skiller en ugyldig vedtaksperiode fra en oversikt uten sperrer', () => {
        expect(hentSperredeVedtaksperioder([])).toEqual([]);
        expect(
            hentSperredeVedtaksperioder([
                { ...iverksatt, periode: { fraOgMed: '2026-02-30', tilOgMed: '2026-02-28' } },
            ]),
        ).toBeNull();
    });

    it('viser bare gjeldende vedtak per måned når eldre vedtak overlapper', () => {
        const sperredePerioder = hentSperredeVedtaksperioder([
            { ...iverksatt, vedtak: { id: 'nyere', iverksatt: '2026-06-01T12:00:00.000001Z', type: 'OPPHØR' } },
            { ...iverksatt, periode: { fraOgMed: '2026-01-01', tilOgMed: '2026-03-31' } },
        ]);
        if (!sperredePerioder) throw new Error('Forventet en gyldig oversikt');

        expect(sperredeMånederForInfotrygdVedtak(iverksatt.periode, sperredePerioder)).toMatchObject([
            { vedtak: { id: 'nyere' } },
        ]);
        expect(
            sperredeMånederForInfotrygdVedtak({ fraOgMed: '2026-01-01', tilOgMed: '2026-03-31' }, sperredePerioder).map(
                ({ vedtak }) => vedtak.id,
            ),
        ).toEqual(['vedtak-1', 'nyere', 'vedtak-1']);
    });
});

const lagMånedsbeløp = (overrides: Partial<HistoriskMånedsbeløpsperiode> = {}): HistoriskMånedsbeløpsperiode => ({
    linjeId: 'linje-1',
    fraOgMed: '2020-01-01',
    tilOgMed: '2020-01-31',
    sats: 10_000,
    fradrag: 3_000,
    fradragskoder: ['ARBM', 'FTRM'],
    beløp: 7_000,
    ...overrides,
});

describe('historisk alderssak-visning', () => {
    it('leser bare et gyldig formatert fødselsnummer fra navigasjonsstate', () => {
        expect(hentFnrFraNavigasjon({ fnr: '12345678910' })).toBe('12345678910');
        expect(hentFnrFraNavigasjon({ fnr: 'ugyldig' })).toBeNull();
        expect(hentFnrFraNavigasjon({ fnr: 12345678910 })).toBeNull();
        expect(hentFnrFraNavigasjon(null)).toBeNull();
    });

    it('bruker tolkede verdier når de finnes', () => {
        const periode = lagPeriode();

        expect(behandlingstypeForVisning(periode)).toBe('Søknad');
        expect(resultatForVisning(periode)).toBe('Innvilget');
        expect(bosituasjonForVisning(periode)).toBe('Enslig');
        expect(opphørsgrunnForVisning(periode)).toBe('Alderspensjon');
    });

    it('bruker råverdier som fallback', () => {
        const periode = lagPeriode({
            behandlingstype: null,
            behandlingstypeRaw: 'UKJENT_BEHANDLING',
            resultat: null,
            resultatRaw: 'UKJENT_RESULTAT',
            bosituasjon: null,
            bosituasjonRaw: 'UKJENT_BOSITUASJON',
            opphørsgrunn: null,
            opphørskodeRaw: 'UKJENT_OPPHØRSGRUNN',
        });

        expect(behandlingstypeForVisning(periode)).toBe('UKJENT_BEHANDLING');
        expect(resultatForVisning(periode)).toBe('UKJENT_RESULTAT');
        expect(bosituasjonForVisning(periode)).toBe('UKJENT_BOSITUASJON');
        expect(opphørsgrunnForVisning(periode)).toBe('UKJENT_OPPHØRSGRUNN');
    });

    it('viser ikke registrert når nullable kodeverdier mangler', () => {
        const periode = lagPeriode({
            bosituasjon: null,
            bosituasjonRaw: null,
            opphørsgrunn: null,
            opphørskodeRaw: null,
            oppdragId: null,
            revurderingsdato: null,
            endringskoder: [],
            saksreferanse: {
                kontornummer: null,
                saksblokk: null,
                saksnummer: null,
                behandlendeKontor: null,
            },
            sendtTilOs: null,
            mottattFraOs: null,
            godkjentAvOs: null,
        });

        expect(bosituasjonForVisning(periode)).toBe('Ikke registrert');
        expect(opphørsgrunnForVisning(periode)).toBe('Ikke registrert');
        expect(periode.endringskoder).toEqual([]);
    });

    it.each([
        ['ARBE', 'Arbeidsinntekt, ektefelle'],
        ['ARBM', 'Arbeidsinntekt, stønadsmottaker'],
        ['FTRE', 'Ytelser fra folketrygden, ektefelle'],
        ['FTRM', 'Ytelser fra folketrygden, stønadsmottaker'],
        ['PENE', 'Andre norske pensjoner, ektefelle'],
        ['PENM', 'Andre norske pensjoner, stønadsmottaker'],
        ['UTLM', 'Utenlandske pensjoner, stønadsmottaker'],
    ])('oversetter fradragskode %s', (kode, forventetTekst) => {
        expect(fradragskodeForVisning(kode)).toBe(forventetTekst);
    });

    it('viser ukjente fradragskoder uendret', () => {
        expect(fradragskodeForVisning('UKJENT_KODE')).toBe('UKJENT_KODE');
    });

    it('viser flere fradragskoder og beholder ukjente koder', () => {
        const periode = lagMånedsbeløp({
            fradragskoder: ['ARBM', 'PENE', 'UKJENT_KODE'],
        });

        expect(fradragskoderForVisning(periode.fradragskoder)).toEqual([
            'Arbeidsinntekt, stønadsmottaker',
            'Andre norske pensjoner, ektefelle',
            'UKJENT_KODE',
        ]);
    });

    it('håndterer tom liste med fradragskoder', () => {
        const periode = lagMånedsbeløp({ fradragskoder: [] });

        expect(fradragskoderForVisning(periode.fradragskoder)).toEqual([]);
    });

    it('viser godkjenningskoden fra Oppdrag som tekst og beholder ukjente koder', () => {
        expect(godkjentAvOsForVisning('J')).toBe('Ja');
        expect(godkjentAvOsForVisning('N')).toBe('Nei');
        expect(godkjentAvOsForVisning('UKJENT')).toBe('UKJENT');
        expect(godkjentAvOsForVisning(null)).toBe('Ikke registrert');
    });

    it.each([
        ['AN', 'Annullert'],
        ['UA', 'Uaktuell'],
        ['F', 'Førstegangsvedtak'],
        ['O', 'Opphørt'],
        ['E', 'Endring i beregningsgrunnlaget'],
        ['G', 'G-regulering'],
        ['NY', 'Ny'],
        ['OO', 'Overført til ny løsning'],
        ['S', 'Satsendring'],
        ['IN', 'Nytt inntektsgrunnlag'],
    ])('oversetter endringskode %s', (kode, forventetTekst) => {
        expect(endringskodeForVisning(kode)).toBe(forventetTekst);
    });

    it('viser flere endringskoder og beholder ukjente koder', () => {
        expect(endringskoderForVisning(['E', 'UKJENT_KODE'])).toEqual([
            'Endring i beregningsgrunnlaget',
            'UKJENT_KODE',
        ]);
    });

    it('samler feltene i Infotrygd-saksreferansen', () => {
        expect(
            saksreferanseForVisning({
                kontornummer: 'TEST-KONTOR-1',
                saksblokk: 'A',
                saksnummer: '1001',
                behandlendeKontor: 'TEST-KONTOR-2',
            }),
        ).toBe('TEST-KONTOR-1 / A / 1001');
    });

    it('viser ikke registrert for manglende deler av saksreferansen', () => {
        expect(
            saksreferanseForVisning({
                kontornummer: null,
                saksblokk: null,
                saksnummer: null,
                behandlendeKontor: null,
            }),
        ).toBe('Ikke registrert / Ikke registrert / Ikke registrert');
    });
});
