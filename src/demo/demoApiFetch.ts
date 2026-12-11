import type { OpprettetSøknad } from '~src/api/søknadApi';
import { ApiErrorCode } from '~src/components/apiErrorAlert/apiErrorCode';
import { Sakstype } from '~src/types/Sak';
import {
    demoKontrollsamtale,
    demoPerson,
    demoPersoner,
    demoSak,
    demoSakinfo,
    demoVeileder,
    finnDemoPerson,
} from './demoData';

let innsendtKontrollnotat: { sakId: string; id: string } | undefined;

export const erKontrollnotatSendt = (sakId: string | undefined, id: string) =>
    innsendtKontrollnotat?.sakId === sakId && innsendtKontrollnotat?.id === id;

function felt(objekt: unknown, nøkkel: string): unknown {
    if (typeof objekt === 'object' && objekt !== null && Object.hasOwn(objekt, nøkkel)) {
        return Reflect.get(objekt, nøkkel);
    }
    return undefined;
}

function demoFeil(status: number, code: ApiErrorCode, message: string) {
    return Response.json({ code, message }, { status });
}

// Bytter ut transporten ved bygging av demoen. Ukjente kall går aldri videre til nettverket.
export async function apiFetch(url: string, init: RequestInit): Promise<Response> {
    const sak = demoPersoner.map(demoSak).find(({ sakId }) => url.startsWith(`/api/saker/${sakId}/`));
    if (init.method === 'GET') {
        if (url === '/api/me') {
            return Response.json(demoVeileder);
        }
        if (sak && url === `/api/saker/${sak.sakId}/kontrollsamtaler`) {
            return Response.json([demoKontrollsamtale(sak.sakId)]);
        }
    }
    if (init.method === 'POST' && typeof init.body === 'string') {
        let body: unknown;
        try {
            body = JSON.parse(init.body);
        } catch {
            return demoFeil(400, ApiErrorCode.UKJENT_FEIL, 'Demokallet inneholdt ugyldig JSON.');
        }
        const person = finnDemoPerson(felt(body, 'fnr'));
        switch (url) {
            case '/api/person/søk':
                return person
                    ? Response.json(demoPerson(person))
                    : demoFeil(404, ApiErrorCode.FANT_IKKE_PERSON, 'Bruk et nummer fra listen over øvingspersoner.');
            case '/api/saker/info':
                return person
                    ? Response.json(demoSakinfo)
                    : demoFeil(404, ApiErrorCode.FANT_IKKE_PERSON, 'Ukjent øvingsperson.');
            case '/api/saker/søk/info/fnr':
                return person
                    ? Response.json([demoSak(person)])
                    : demoFeil(
                          404,
                          ApiErrorCode.PERSONEN_HAR_INGEN_SAK,
                          'Bruk et nummer fra listen over øvingspersoner.',
                      );
            case '/api/soknad/alder':
            case '/api/soknad/ufore': {
                const søker = finnDemoPerson(felt(felt(body, 'personopplysninger'), 'fnr'));
                if (!søker) {
                    return demoFeil(404, ApiErrorCode.FANT_IKKE_PERSON, 'Søknaden må gjelde en øvingsperson.');
                }
                const type = url === '/api/soknad/alder' ? Sakstype.Alder : Sakstype.Uføre;
                if (felt(body, 'type') !== type) {
                    return demoFeil(400, ApiErrorCode.UKJENT_FEIL, 'Søknadstypen samsvarer ikke med demokallet.');
                }
                const søknad = {
                    id: crypto.randomUUID(),
                    sakId: demoSak(søker).sakId,
                    opprettet: new Date().toISOString(),
                    innsendtAv: demoVeileder.navIdent,
                    lukket: null,
                } satisfies Omit<OpprettetSøknad['søknad'], 'søknadInnhold'>;
                // Bruk det ferdig validerte skjemaet som API-klienten nettopp serialiserte.
                return Response.json(
                    { saksnummer: søker.saksnummer, søknad: { ...søknad, søknadInnhold: body } },
                    { status: 201 },
                );
            }
        }
        if (sak && url === `/api/saker/${sak.sakId}/kontrollsamtaler/notat`) {
            const id = felt(body, 'id');
            if (typeof id !== 'string' || id.length === 0) {
                return demoFeil(400, ApiErrorCode.UKJENT_FEIL, 'Start et nytt kontrollnotat fra personsøket.');
            }
            innsendtKontrollnotat = { sakId: sak.sakId, id };
            return new Response(null, { status: 204 });
        }
    }
    return demoFeil(404, ApiErrorCode.UKJENT_FEIL, 'Dette kallet finnes ikke i opplæringsdemoen.');
}
