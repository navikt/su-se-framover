# Klage og tilbakekreving

> Kildestatus: `verified` mot frontendkode. Faglige overgangsregler er ikke
> `cross-repo`-verifisert med mindre det står eksplisitt.

## Klage

Frontend har egne typer, ruter og sider for å opprette klage, vurdere formkrav,
gjøre klagevurdering, velge brevtekst, sende til attestering, ferdigstille,
oversende, iverksette avvist klage, underkjenne og avslutte.

`src/types/Klage.ts` inneholder egne statuser og steg. De skal behandles som en
egen flyt, ikke som statuser i søknadsbehandling.

Ved attestering autolagres brevteksten via klagens eget endepunkt,
`POST /saker/{sakId}/klager/{klageId}/brev/fritekst`, ikke via den generelle
friteksttjenesten. Backend lagrer teksten på klagen og bruker den i både
avvisningsbrev og oversendelsesbrev (`cross-repo`, se
https://github.com/navikt/su-se-bakover/pull/3203). Forhåndsvisning venter til
teksten i skjemaet er lagret. Det samme gjelder «Bekreft», både ved iverksetting
og underkjenning. Attestanten kan fortsatt endre beslutningsvalget mens brevet lagres.
Brevteksten autolagres uten egen bekreftelse.

## Tilbakekreving

Frontend har egne typer og sider for opprettelse, vurdering, forhåndsvarsel,
brevtekst, attestering, iverksetting, underkjenning, avbrytelse,
kravgrunnlagsoppdatering og notat.

Tilbakekreving har egen statusmodell og attestering. UI-et skal bruke statusen
fra backend og håndtere at en operasjon avvises selv om den var synlig.

## Tilgang og presentasjon

Rollebasert visning kan forbedre arbeidsflyten, men backend må håndheve tilgang
til klagen, tilbakekrevingen og operasjonen. Feiltekst skal skille manglende
tilgang fra en faglig ugyldig overgang når backendkontrakten gir grunnlag for
det.

## Kilder

- `src/types/Klage.ts`
- `src/types/ManuellTilbakekrevingsbehandling.ts`
- `src/api/klageApi.ts`
- `src/api/tilbakekrevingApi.ts`
- `src/pages/klage/`
- `src/pages/saksbehandling/tilbakekreving/`
- `src/pages/saksbehandling/attestering/`
