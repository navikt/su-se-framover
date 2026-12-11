import type { SakInfo } from '~src/api/sakApi';
import { type Kontrollsamtale, KontrollsamtaleStatus } from '~src/types/Kontrollsamtale';
import { type LoggedInUser, Rolle } from '~src/types/LoggedInUser';
import { Adressebeskyttelse, type Person, SivilstandTyper } from '~src/types/Person';
import { type AlleredeGjeldendeSakForBruker, Sakstype } from '~src/types/Sak';

export const demoVeileder: LoggedInUser = {
    navn: 'Demo Veileder',
    navIdent: 'DEMO',
    roller: [Rolle.Veileder],
    isProd: false,
};

// Alle numrene har en ugyldig fødselsdato og er ikke gyldige fødselsnumre.
export const demoPersoner = [
    { fnr: '00000000001', fornavn: 'Demo Alder', alder: 71, type: Sakstype.Alder, saksnummer: 91001 },
    { fnr: '00000000002', fornavn: 'Demo Uføre', alder: 48, type: Sakstype.Uføre, saksnummer: 91002 },
];

type DemoPerson = (typeof demoPersoner)[number];
export const finnDemoPerson = (fnr: unknown) =>
    typeof fnr === 'string' ? demoPersoner.find((person) => person.fnr === fnr.replace(/\s/g, '')) : undefined;

export function demoPerson(person: DemoPerson): Person {
    const år = new Date().getFullYear() - person.alder;
    return {
        fnr: person.fnr,
        aktorId: `demo-${person.saksnummer}`,
        navn: { fornavn: person.fornavn, mellomnavn: null, etternavn: 'Øvingsperson' },
        fødsel: { dato: `${år}-01-01`, år, alder: person.alder },
        telefonnummer: { landskode: '', nummer: '' },
        adresse: [
            {
                adresselinje: 'Demoveien 1',
                postnummer: null,
                poststed: 'Øvingsbyen',
                bruksenhet: null,
                kommunenummer: null,
                kommunenavn: null,
                adressetype: 'BOSTEDSADRESSE',
                adresseformat: 'Vegadresse',
            },
        ],
        adressebeskyttelse: Adressebeskyttelse.Ugradert,
        skjermet: false,
        sivilstand: { type: SivilstandTyper.UGIFT, relatertVedSivilstand: null },
        kontaktinfo: null,
        vergemål: false,
        dødsdato: null,
        dødsbo: null,
    };
}

export function demoSak(person: DemoPerson): SakInfo {
    return {
        sakId: `demo-${person.saksnummer}`,
        type: person.type,
        fnr: person.fnr,
        saksnummer: String(person.saksnummer),
    };
}

const ingenÅpenSøknad = { harÅpenSøknad: false, iverksattInnvilgetStønadsperiode: null };
export const demoSakinfo: AlleredeGjeldendeSakForBruker = {
    alder: ingenÅpenSøknad,
    uføre: ingenÅpenSøknad,
};

export function demoKontrollsamtale(sakId: string): Kontrollsamtale {
    const nå = new Date().toISOString();
    return {
        id: `kontroll-${sakId}`,
        opprettet: nå,
        innkallingsdato: nå.slice(0, 10),
        status: KontrollsamtaleStatus.INNKALT,
        frist: nå.slice(0, 10),
        dokumentId: null,
        journalpostIdKontrollnotat: null,
        kanOppdatereInnkallingsmåned: false,
        lovligeStatusovergangerForSaksbehandler: [KontrollsamtaleStatus.GJENNOMFØRT],
    };
}
