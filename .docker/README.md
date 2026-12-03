# Lokal tokenutsteder (mock-oauth2-server)

Filene her brukes av `mock-oauth2-server` i [docker-compose.yml](../docker-compose.yml). Lokalt spiller den
rollen Entra ID har i dev og prod: den er eneste utsteder av tokens for både su-se-framover og su-se-bakover.

| Fil | Hva den gjør |
|---|---|
| [mock-oauth2-config.json](mock-oauth2-config.json) | Reglene som bestemmer hvilke claims mocken legger i tokenet (`sub`, `NAVident`, `aud`, `groups` osv.). |
| [mock-oauth2-login.html](mock-oauth2-login.html) | Innloggingssiden der du velger ident. Brukes via `loginPagePath`. |

## Tegning: følg en ident gjennom systemet

[mock-oauth2-flyt.pdf](mock-oauth2-flyt.pdf) viser hvordan reglene i `mock-oauth2-config.json` brukes, og hvordan
komponentene snakker sammen:

1. **Lokal tokenflyt.** Én ident fulgt gjennom innlogging (regel 3), OBO-veksling i BFF-en (regel 2) og
   dev-rutene i su-se-bakover (regel 1).
2. **Første treff vinner.** Hvilken regel hvert token-kall treffer, og hvorfor rekkefølgen i filen betyr noe.
3. **Ord som er lette å blande.** `${subject}` og `${nav_ident}`, `nav_ident` og `NAVident`, `sub`, `iss` og `aud`.

Kortversjonen:

- Ved vanlig bruk treffer du først den nederste regelen (innlogging), deretter den midterste (OBO).
  Den øverste er for bakovers dev-verktøy.
- Mocken bruker den første regelen som passer. Dev- og OBO-kallene har også `grant_type`, så den generelle
  `grant_type`-regelen må stå sist.
- Identen du velger blir både `sub` og `NAVident`. OBO-regelen setter bare `aud` og `groups`; resten kopieres fra
  innloggingstokenet, slik at identen følger med til su-se-bakover.

Se også [Mock oauth2 server](../README.md#mock-oauth2-server) i README og
[autentisering lokalt](https://github.com/navikt/su-se-bakover/blob/master/docs/autentisering-lokalt.md) i su-se-bakover.
