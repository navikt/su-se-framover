import { Periode } from '~src/types/Periode';

export type HistoriskInfotrygdRevurderingStatus =
    | 'OPPRETTET'
    | 'BEREGNET'
    | 'SIMULERT'
    | 'TIL_ATTESTERING'
    | 'ATTESTERT'
    | 'IVERKSATT'
    | 'UNDERKJENT'
    | 'AVSLUTTET';

export type HistoriskInfotrygdSatskategori = 'EN' | 'EU' | 'EO' | 'EV';
export type HistoriskInfotrygdRevurderingsbosituasjon =
    | 'ENSLIG'
    | 'EPS_UNDER_67'
    | 'EPS_OVER_67'
    | 'ENSLIG_MED_BOFELLESSKAP'
    | 'EPS_UNDER_67_UFØR_FLYKTNING';
export type HistoriskInfotrygdØkonomiskRetning = 'INGEN_ENDRING' | 'ETTERBETALING' | 'FEILUTBETALING';
export type HistoriskInfotrygdMånedsresultat = 'YTELSE' | 'OPPHØR';
export type HistoriskInfotrygdOpprinneligResultat = 'YTELSE' | 'INGEN_YTELSE';
export type HistoriskInfotrygdVedtaksbrevvalg = 'IKKE_VALGT' | 'SEND' | 'IKKE_SEND';
export type HistoriskInfotrygdForhåndsvarselstatus = 'IKKE_VALGT' | 'IKKE_SENDT' | 'SENDT';
export type HistoriskInfotrygdFradragTilhører = 'BRUKER' | 'EPS';

export type HistoriskInfotrygdManuellOpphørsgrunn =
    | 'FORMUE'
    | 'UTENLANDSOPPHOLD'
    | 'MANGLENDE_DOKUMENTASJON'
    | 'OPPHOLDSTILLATELSE'
    | 'FLYKTNING'
    | 'BOR_OG_OPPHOLDER_SEG_I_NORGE'
    | 'PERSONLIG_OPPMØTE'
    | 'INNLAGT_PÅ_INSTITUSJON'
    | 'ALDERSPENSJON'
    | 'FAMILIEGJENFORENING';

export type HistoriskInfotrygdOpphørsgrunn =
    | HistoriskInfotrygdManuellOpphørsgrunn
    | 'UFØRHET'
    | 'FOR_HØY_INNTEKT'
    | 'SU_UNDER_MINSTEGRENSE';

export type HistoriskInfotrygdSperregrunnForAttestering =
    | 'MANGLER_BEREGNING'
    | 'BEREGNING_DEKKER_IKKE_HELE_PERIODEN'
    | 'MANGLER_GYLDIG_FORHANDSVARSEL'
    | 'MANGLER_VEDTAKSBREVVALG'
    | 'MANGLER_FRITEKST_TIL_VEDTAKSBREV'
    | 'MANGLER_SIMULERING';

export interface HistoriskInfotrygdForhåndsvarsel {
    status: HistoriskInfotrygdForhåndsvarselstatus;
    fritekst: string | null;
    tidspunkt: string | null;
    erUtdatert: boolean;
}

export interface HistoriskInfotrygdRevurderingRequest {
    fnr: string;
    periode: Periode<string>;
}

export interface HistoriskInfotrygdRevurdering {
    id: string;
    sakId: string;
    periode: Periode<string>;
    status: HistoriskInfotrygdRevurderingStatus;
    saksbehandler: string;
    avslutningsbegrunnelse: string | null;
    vedtaksbrevvalg: HistoriskInfotrygdVedtaksbrevvalg;
    vedtaksbrevFritekst: string | null;
    kreverKontrollAvHistoriskForsørgingstillegg: boolean;
    forhåndsvarsel: HistoriskInfotrygdForhåndsvarsel;
    sperregrunnerForAttestering: HistoriskInfotrygdSperregrunnForAttestering[];
    simulering: HistoriskInfotrygdSimulering | null;
    opprettet: string;
    oppdatert: string;
}

export interface HistoriskInfotrygdRevurderingIOversikt {
    id: string;
    sakId: string;
    periode: Periode<string>;
    status: HistoriskInfotrygdRevurderingStatus;
    vedtak: HistoriskInfotrygdVedtakIOversikt | null;
}

export interface HistoriskInfotrygdVedtakIOversikt {
    id: string;
    iverksatt: string;
    type: 'ENDRING' | 'OPPHØR';
}

export interface HistoriskInfotrygdVedtaksoppsummering extends HistoriskInfotrygdVedtakIOversikt {
    revurderingId: string;
    sakId: string;
    periode: Periode<string>;
    saksbehandler: { navIdent: string };
    attestering: { navIdent: string; tidspunkt: string };
    måneder: HistoriskInfotrygdVedtaksoppsummeringForMåned[];
}

export interface HistoriskInfotrygdVedtaksoppsummeringForMåned {
    måned: string;
    resultat: HistoriskInfotrygdMånedsresultat;
    bosituasjon: string | null;
    sats: number | null;
    fradrag: HistoriskInfotrygdFradragForMåned[] | null;
    vedtattStønad: number | null;
    opphørsgrunn: string | null;
}

export interface HistoriskInfotrygdSimulering {
    simuleringsperiode: Periode<string>;
    simulert: string;
    beregnedeMånedsbeløp: HistoriskInfotrygdBeregnetMånedsbeløp[];
    resultat: {
        gjelderId: string;
        gjelderNavn: string;
        datoBeregnet: string;
        faggruppe: string;
        beløp: number;
        perioder: HistoriskSimuleringsperiode[];
    };
    infomelding: string | null;
}

export type HistoriskInfotrygdBeregnetMånedsbeløp = Pick<
    HistoriskInfotrygdBeregningForMåned,
    'måned' | 'gammeltBeløp' | 'nyttBeløp' | 'differanse'
>;

export interface HistoriskSimuleringsperiode extends Periode<string> {
    utbetalinger: HistoriskSimulertUtbetaling[];
}

export interface HistoriskSimulertUtbetaling {
    fagområde: string;
    stoppnivåId: string;
    behandlendeEnhet: string;
    oppdragsId: string;
    fagsystemId: string;
    kid: string | null;
    utbetalesTilId: string;
    utbetalesTilNavn: string;
    bilagstype: string;
    forfall: string;
    feilkonto: boolean;
    detaljer: HistoriskSimuleringsdetalj[];
}

export interface HistoriskSimuleringsdetalj {
    faktiskFraOgMed: string;
    faktiskTilOgMed: string;
    konto: string;
    behandlingskode: string;
    beløp: number;
    trekkVedtakId: string;
    stønadId: string | null;
    korrigering: string | null;
    tilbakeføring: boolean;
    linjeId: string;
    sats: number;
    typeSats: string;
    antallSats: number;
    saksbehandlerId: string;
    uføregrad: number;
    kravhaverId: string | null;
    delytelseId: string | null;
    bostedsenhet: string;
    skyldnerId: string | null;
    klassekode: string;
    klassekodeBeskrivelse: string;
    klasseType: string;
    klasseTypeBeskrivelse: string;
    refunderesOrgNr: string | null;
}

export interface HistoriskInfotrygdUtenlandskInntekt {
    beløpIUtenlandskValuta: number;
    valuta: string;
    kurs: number;
}

export interface HistoriskInfotrygdFradragForMåned {
    type: string;
    beskrivelse: string | null;
    månedsbeløp: number;
    utenlandskInntekt: HistoriskInfotrygdUtenlandskInntekt | null;
    tilhører: HistoriskInfotrygdFradragTilhører;
}

export interface HistoriskInfotrygdManueltOpphør {
    opphørsgrunn: HistoriskInfotrygdManuellOpphørsgrunn;
}

export interface HistoriskInfotrygdBeregningsgrunnlagForMåned {
    måned: string;
    bosituasjon: HistoriskInfotrygdRevurderingsbosituasjon;
    fradrag: HistoriskInfotrygdFradragForMåned[];
    manueltOpphør: HistoriskInfotrygdManueltOpphør | null;
}

export type HistoriskInfotrygdMånedsutkast = Omit<HistoriskInfotrygdBeregningsgrunnlagForMåned, 'bosituasjon'> & {
    bosituasjon: HistoriskInfotrygdRevurderingsbosituasjon | null;
};

export interface HistoriskInfotrygdBeregningForMåned extends HistoriskInfotrygdBeregningsgrunnlagForMåned {
    satskategori: HistoriskInfotrygdSatskategori | null;
    sats: number;
    epsFribeløp: number;
    epsFradrag: number;
    sumFradrag: number;
    gammeltBeløp: number;
    nyttBeløp: number;
    differanse: number;
    nyttResultat: HistoriskInfotrygdMånedsresultat;
    opphørsgrunn: HistoriskInfotrygdOpphørsgrunn | null;
}

export interface HistoriskInfotrygdLagretBeregning {
    økonomiskRetning: HistoriskInfotrygdØkonomiskRetning;
    måneder: HistoriskInfotrygdBeregningForMåned[];
}

export type HistoriskInfotrygdYtelseskilde =
    | {
          type: 'INFOTRYGD';
          projeksjonId: string;
          fradragskoder: string[];
      }
    | {
          type: 'HISTORISK_REVURDERINGSVEDTAK_I_SUAPP';
          vedtakId: string;
          fradrag: HistoriskInfotrygdFradragForMåned[];
      };

type HistoriskInfotrygdKildeUtenYtelse =
    | { type: 'INFOTRYGD'; projeksjonId: string }
    | { type: 'HISTORISK_REVURDERINGSVEDTAK_I_SUAPP'; vedtakId: string };

export interface HistoriskInfotrygdVedtaksgrunnlagMedYtelse {
    måned: string;
    resultat: 'YTELSE';
    stønadsstart: string | null;
    kilde: HistoriskInfotrygdYtelseskilde;
    sats: number;
    samletFradrag: number;
    ytelsesbeløp: number;
    foreslåttBosituasjon: HistoriskInfotrygdRevurderingsbosituasjon | null;
    foreslåttSatskategori: HistoriskInfotrygdSatskategori | null;
    kreverKontrollAvHistoriskForsørgingstillegg: boolean;
}

export type HistoriskInfotrygdMånedsgrunnlagForMåned =
    | HistoriskInfotrygdVedtaksgrunnlagMedYtelse
    | {
          måned: string;
          resultat: 'INGEN_YTELSE';
          kilde: HistoriskInfotrygdKildeUtenYtelse;
      };

export interface HistoriskInfotrygdMånedsgrunnlag {
    revurderingId: string;
    // Grunnlag før denne revurderingen: fra Infotrygd eller et tidligere historisk revurderingsvedtak, angitt av kilde.
    vedtaksgrunnlagSomRevurderes: HistoriskInfotrygdMånedsgrunnlagForMåned[];
    // Lagret beregning på denne revurderingen, ikke de gamle vedtakene eller ulagrede skjemaendringer.
    lagretBeregningINåværendeRevurdering: HistoriskInfotrygdLagretBeregning | null;
}

export interface BeregnHistoriskInfotrygdRevurderingRequest {
    revurderingId: string;
    måneder: HistoriskInfotrygdBeregningsgrunnlagForMåned[];
}

export interface BeregnHistoriskInfotrygdRevurderingResponse extends HistoriskInfotrygdLagretBeregning {
    behandling: HistoriskInfotrygdRevurdering;
}

export interface HistoriskInfotrygdAvsluttRequest {
    begrunnelse: string;
}

export interface OppdaterHistoriskInfotrygdVedtaksbrevRequest {
    valg: Exclude<HistoriskInfotrygdVedtaksbrevvalg, 'IKKE_VALGT'>;
    fritekst: string | null;
}
