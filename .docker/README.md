# Lokal tokenutsteder (mock-oauth2-server)

Filene her brukes av `mock-oauth2-server` i [docker-compose.yml](../docker-compose.yml). Lokalt spiller den
rollen Entra ID har i dev og prod: den er eneste utsteder av tokens for både su-se-framover og su-se-bakover.

| Fil | Hva den gjør |
|---|---|
| [mock-oauth2-config.json](mock-oauth2-config.json) | Reglene som bestemmer hvilke claims mocken legger i tokenet (`sub`, `NAVident`, `aud`, `groups` osv.). |
| [mock-oauth2-login.html](mock-oauth2-login.html) | Innloggingssiden der du velger ident. Brukes via `loginPagePath`. |

Kortversjonen:

- Ved vanlig bruk treffer du først den nederste regelen (innlogging), deretter den midterste (OBO).
  Den øverste er for bakovers dev-verktøy.
- Mocken bruker den første regelen som passer. Dev- og OBO-kallene har også `grant_type`, så den generelle
  `grant_type`-regelen må stå sist.
- Identen du velger blir både `sub` og `NAVident`. OBO-regelen setter bare `aud` og `groups`; resten kopieres fra
  innloggingstokenet, slik at identen følger med til su-se-bakover.

Reglene er nummerert i den rekkefølgen de står i filen: regel 1 er `nav_ident`, regel 2 er `on_behalf_of` og
regel 3 er `grant_type`.

## Lokal tokenflyt: følg én ident

Eksempelet følger identen `Z770032` gjennom innlogging, OBO-veksling og dev-rutene i su-se-bakover.

```mermaid
sequenceDiagram
    actor N as Nettleser og innloggingsside
    participant W as Wonderwall
    participant B as framover BFF
    participant M as mock-oauth2-server
    participant S as su-se-bakover

    Note over N,M: 1. Du logger inn (regel 3)
    N->>M: Velger Z770032 på innloggingssiden (username = Z770032)
    M-->>W: Kode
    W->>M: Token-kall: grant_type = authorization_code
    Note right of M: Regel 3: grant_type = *<br/>sub = NAVident = Z770032<br/>aud = supstonad, alle fem grupper<br/>Brukes også ved fornyelse
    M-->>W: Innloggingstoken (sub = NAVident = Z770032, aud = supstonad)
    W->>B: Bearer innloggingstoken
    Note over B: Validerer signatur, issuer, utløp og aud = supstonad

    Note over B,S: 2. Du åpner en sak (regel 2)
    B->>M: OBO-kall: grant_type = jwt-bearer, requested_token_use = on_behalf_of,<br/>assertion = innloggingstokenet, scope = bakovers API
    Note right of M: Regel 2: requested_token_use = on_behalf_of<br/>aud = su-se-bakover, alle fem grupper<br/>sub, NAVident og name kopieres fra assertion
    M-->>B: OBO-token (sub = NAVident = Z770032, aud = su-se-bakover)
    Note over B: Cacher OBO-tokenet per sub og scope
    B->>S: Bearer OBO-token
    Note over S: Verifiserer signatur, issuer, aud og grupper.<br/>Leser NAVident = Z770032

    Note over M,S: 3. Dev-rute lager testdata (regel 1)
    S->>M: Token-kall fra LocalTestDataRoutes: grant_type = client_credentials, nav_ident = Z770032
    Note right of M: Regel 1: nav_ident = *<br/>sub = NAVident = ${nav_ident}<br/>aud = su-se-bakover
    M-->>S: Dev-token (sub = NAVident = Z770032), brukes mot bakovers egne ruter
```

## Første treff vinner

Mocken sjekker reglene ovenfra og ned og bruker den første som passer. Hver kolonne er en type token-kall.

| Regel i filen | Dev-rute<br/>`grant_type`, `nav_ident` | OBO fra BFF<br/>`grant_type`, `requested_token_use`, `assertion`, `scope` | Innlogging og fornyelse<br/>`grant_type`, `code` eller `refresh_token` |
|---|---|---|---|
| 1 `nav_ident = *` | **Treff, brukes** | Ingen treff | Ingen treff |
| 2 `requested_token_use = on_behalf_of` | Ingen treff | **Treff, brukes** | Ingen treff |
| 3 `grant_type = *` | Treff, men regel 1 vant | Treff, men regel 2 vant | **Treff, brukes** |

- **Hvorfor rekkefølgen betyr noe:** Dev- og OBO-kallene har også `grant_type`. Hvis regel 3 sto først, ville de
  fått `aud = supstonad`, og su-se-bakover ville avvist tokenene.
- **Begrensning lokalt:** `aud` velges ut fra `requested_token_use`, ikke `scope`. En feil i BFF-ens scope
  oppdages derfor ikke lokalt.

## Ord som er lette å blande

| Ord | Betydning |
|---|---|
| `${subject}` og `${nav_ident}` | `${subject}` er navnet du valgte på innloggingssiden. `${nav_ident}` er parameteren dev-ruten sender i token-kallet. |
| `nav_ident` og `NAVident` | `nav_ident` er en innparameter i token-kallet. `NAVident` er claimet su-se-bakover leser i det ferdige tokenet. |
| `sub` | Hvem tokenet gjelder. BFF-en cacher OBO-tokens per `sub` og scope, så `sub` må følge identen. Ellers kan neste bruker få forrige brukers token. |
| `iss` og `aud` | `iss` er hvem som utstedte tokenet: `http://localhost:4321/default` (issuerId `default`). `aud` er hvem tokenet er ment for: `supstonad` eller `su-se-bakover`. |
| `groups` | Fem gruppe-ID-er: attestant, saksbehandler, veileder, drift og statistikk. Alle identer får alle fem, så knappene på innloggingssiden velger bare ident, ikke rolle. |
| Øvrige innstillinger | `interactiveLogin: true` viser innloggingssiden. `loginPagePath` peker på SU-siden inne i containeren. `tokenExpiry: 3600` gir tokens som varer én time. |

Se også [Mock oauth2 server](../README.md#mock-oauth2-server) i README og
[autentisering lokalt](https://github.com/navikt/su-se-bakover/blob/master/docs/autentisering-lokalt.md) i su-se-bakover.
