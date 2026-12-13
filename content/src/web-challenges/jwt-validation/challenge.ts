import type {
  HeaderAssertion,
  WebChallengeSource,
  WebImplementationGuide,
  WebReferenceTopic,
  WebTask,
} from '@pracstack/content-model';
import {
  challengeDir,
  http,
  implementation,
  json,
  readMutants,
  test,
  type Mutant,
} from '../helpers';
import { DJANGO_TOPICS } from '../references/django';
import { HTTP_TOPICS } from '../references/http';
import { SPRING_TOPICS } from '../references/spring-boot';

/**
 * JWT validation: a partner API accepts HS256 bearer tokens, but the starter
 * only base64-decodes the payload, so unsigned (`alg: none`), forged, expired,
 * not-yet-valid and foreign tokens all work. The learner pins the algorithm,
 * verifies the HMAC-SHA256 signature with a constant-time comparison, checks
 * exp/nbf with a 60-second leeway, iss and aud (string or array), and answers
 * with the RFC 6750 `invalid_token` challenge.
 *
 * Every token below was generated once (Node crypto, HMAC with the sandbox
 * secret in JwtSettings / config/jwt_settings.py) against the fixed sandbox
 * clock 2027-01-01T00:00:00Z = 1798761600; they are literal values. Timing
 * leaks of a non-constant-time comparison cannot be measured by HTTP tests, so
 * they are taught in the hints, not graded.
 */
const dir = challengeDir(import.meta.url);

// Tokens generated once with Node crypto (see the comment above); literal values.
const VALID_ACME =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJodHRwczovL2F1dGgubm9ydGh3aW5kLmV4YW1wbGUiLCJhdWQiOiJwYXJ0bmVyLW9yZGVycy1hcGkiLCJzdWIiOiJwYXJ0bmVyLWFjbWUiLCJuYW1lIjoiQWNtZSBSZXRhaWwiLCJpYXQiOjE3OTg3NjE1NDAsImV4cCI6MTc5ODc2NTIwMH0.I6ioXYQYgva7VvkqSbNmGgoTMfjrvgAHts5EhKB3Q5U';
const ALG_NONE =
  'eyJhbGciOiJub25lIiwidHlwIjoiSldUIn0.eyJpc3MiOiJodHRwczovL2F1dGgubm9ydGh3aW5kLmV4YW1wbGUiLCJhdWQiOiJwYXJ0bmVyLW9yZGVycy1hcGkiLCJzdWIiOiJwYXJ0bmVyLWFjbWUiLCJuYW1lIjoiQWNtZSBSZXRhaWwiLCJpYXQiOjE3OTg3NjE1NDAsImV4cCI6MTc5ODc2NTIwMH0.';
const WRONG_SIGNATURE =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJodHRwczovL2F1dGgubm9ydGh3aW5kLmV4YW1wbGUiLCJhdWQiOiJwYXJ0bmVyLW9yZGVycy1hcGkiLCJzdWIiOiJwYXJ0bmVyLWFjbWUiLCJuYW1lIjoiQWNtZSBSZXRhaWwiLCJpYXQiOjE3OTg3NjE1NDAsImV4cCI6MTc5ODc2NTIwMH0.64NG7TiMS_1dCdzTDBe09iizRfeZ9KRRnlJf9p6nltk';
const EXPIRED =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJodHRwczovL2F1dGgubm9ydGh3aW5kLmV4YW1wbGUiLCJhdWQiOiJwYXJ0bmVyLW9yZGVycy1hcGkiLCJzdWIiOiJwYXJ0bmVyLWFjbWUiLCJuYW1lIjoiQWNtZSBSZXRhaWwiLCJpYXQiOjE3OTg3NTQ0MDAsImV4cCI6MTc5ODc1ODAwMH0.0E620wn9vjC5JlnwHsr7ftcSv0E4H5GSsjHOM9r-0ss';
const WRONG_AUDIENCE =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJodHRwczovL2F1dGgubm9ydGh3aW5kLmV4YW1wbGUiLCJhdWQiOiJiaWxsaW5nLWFwaSIsInN1YiI6InBhcnRuZXItYWNtZSIsIm5hbWUiOiJBY21lIFJldGFpbCIsImlhdCI6MTc5ODc2MTU0MCwiZXhwIjoxNzk4NzY1MjAwfQ.QdALpQi5XTFAqRSGl72_YFuZcNQKqaVz9fPLiefk0M8';
const VALID_GLOBEX =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJodHRwczovL2F1dGgubm9ydGh3aW5kLmV4YW1wbGUiLCJhdWQiOiJwYXJ0bmVyLW9yZGVycy1hcGkiLCJzdWIiOiJwYXJ0bmVyLWdsb2JleCIsIm5hbWUiOiJHbG9iZXggV2hvbGVzYWxlIiwiaWF0IjoxNzk4NzYxNTQwLCJleHAiOjE3OTg3NjUyMDB9.SAfr5vgKUno5zziOIqod0LBY1DfNzXDNqQDINTAA-uM';
const TAMPERED =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJodHRwczovL2F1dGgubm9ydGh3aW5kLmV4YW1wbGUiLCJhdWQiOiJwYXJ0bmVyLW9yZGVycy1hcGkiLCJzdWIiOiJwYXJ0bmVyLWdsb2JleCIsIm5hbWUiOiJHbG9iZXggV2hvbGVzYWxlIiwiaWF0IjoxNzk4NzYxNTQwLCJleHAiOjE3OTg3NjUyMDB9.I6ioXYQYgva7VvkqSbNmGgoTMfjrvgAHts5EhKB3Q5U';
const ALG_LOWERCASE =
  'eyJhbGciOiJoczI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJodHRwczovL2F1dGgubm9ydGh3aW5kLmV4YW1wbGUiLCJhdWQiOiJwYXJ0bmVyLW9yZGVycy1hcGkiLCJzdWIiOiJwYXJ0bmVyLWdsb2JleCIsIm5hbWUiOiJHbG9iZXggV2hvbGVzYWxlIiwiaWF0IjoxNzk4NzYxNTQwLCJleHAiOjE3OTg3NjUyMDB9.rosG_Cm4aR4zuWOoawxkUOm8GJyPJ-p2C3cf17baQZE';
const ALG_HS512 =
  'eyJhbGciOiJIUzUxMiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJodHRwczovL2F1dGgubm9ydGh3aW5kLmV4YW1wbGUiLCJhdWQiOiJwYXJ0bmVyLW9yZGVycy1hcGkiLCJzdWIiOiJwYXJ0bmVyLWdsb2JleCIsIm5hbWUiOiJHbG9iZXggV2hvbGVzYWxlIiwiaWF0IjoxNzk4NzYxNTQwLCJleHAiOjE3OTg3NjUyMDB9.4wMx9_3n1zGoz2GRCorSlghv2ca0YKFM5Q2sp9XyL4-sNpfdxY6hENdqBdtjnvfBHuJmvJWIxbWDCjsa97-IqQ';
const ALG_RS256_HMAC =
  'eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJodHRwczovL2F1dGgubm9ydGh3aW5kLmV4YW1wbGUiLCJhdWQiOiJwYXJ0bmVyLW9yZGVycy1hcGkiLCJzdWIiOiJwYXJ0bmVyLWdsb2JleCIsIm5hbWUiOiJHbG9iZXggV2hvbGVzYWxlIiwiaWF0IjoxNzk4NzYxNTQwLCJleHAiOjE3OTg3NjUyMDB9.O15Nn67ujLgCzh7SndFz7nFoflNRd5TPMrIwKTaLCAI';
const ALG_NONE_HIDDEN =
  'eyJhbGciOiJub25lIn0.eyJpc3MiOiJodHRwczovL2F1dGgubm9ydGh3aW5kLmV4YW1wbGUiLCJhdWQiOiJwYXJ0bmVyLW9yZGVycy1hcGkiLCJzdWIiOiJwYXJ0bmVyLWdsb2JleCIsIm5hbWUiOiJHbG9iZXggV2hvbGVzYWxlIiwiaWF0IjoxNzk4NzYxNTQwLCJleHAiOjE3OTg3NjUyMDB9.';
const ALG_NONE_UPPER =
  'eyJhbGciOiJOT05FIiwidHlwIjoiSldUIn0.eyJpc3MiOiJodHRwczovL2F1dGgubm9ydGh3aW5kLmV4YW1wbGUiLCJhdWQiOiJwYXJ0bmVyLW9yZGVycy1hcGkiLCJzdWIiOiJwYXJ0bmVyLWdsb2JleCIsIm5hbWUiOiJHbG9iZXggV2hvbGVzYWxlIiwiaWF0IjoxNzk4NzYxNTQwLCJleHAiOjE3OTg3NjUyMDB9.';
const ALG_MISSING =
  'eyJ0eXAiOiJKV1QifQ.eyJpc3MiOiJodHRwczovL2F1dGgubm9ydGh3aW5kLmV4YW1wbGUiLCJhdWQiOiJwYXJ0bmVyLW9yZGVycy1hcGkiLCJzdWIiOiJwYXJ0bmVyLWdsb2JleCIsIm5hbWUiOiJHbG9iZXggV2hvbGVzYWxlIiwiaWF0IjoxNzk4NzYxNTQwLCJleHAiOjE3OTg3NjUyMDB9.3pAFjcg1poG2QPGRg41p_grktr-lUnXRfkWIuZ17aA4';
const EXP_IN_LEEWAY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJodHRwczovL2F1dGgubm9ydGh3aW5kLmV4YW1wbGUiLCJhdWQiOiJwYXJ0bmVyLW9yZGVycy1hcGkiLCJzdWIiOiJwYXJ0bmVyLWdsb2JleCIsIm5hbWUiOiJHbG9iZXggV2hvbGVzYWxlIiwiaWF0IjoxNzk4NzU3OTcwLCJleHAiOjE3OTg3NjE1NzB9.KjIMCZ_kmbxLF79BX5M-M3yKfVfnRDNMsWuZB8uWAQU';
const EXP_PAST_LEEWAY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJodHRwczovL2F1dGgubm9ydGh3aW5kLmV4YW1wbGUiLCJhdWQiOiJwYXJ0bmVyLW9yZGVycy1hcGkiLCJzdWIiOiJwYXJ0bmVyLWdsb2JleCIsIm5hbWUiOiJHbG9iZXggV2hvbGVzYWxlIiwiaWF0IjoxNzk4NzU3ODgwLCJleHAiOjE3OTg3NjE0ODB9.tg0labHPAEEd4wY5W-eJDRe3_C-CbWteCIvwRBrWSI4';
const NBF_IN_LEEWAY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJodHRwczovL2F1dGgubm9ydGh3aW5kLmV4YW1wbGUiLCJhdWQiOiJwYXJ0bmVyLW9yZGVycy1hcGkiLCJzdWIiOiJwYXJ0bmVyLWdsb2JleCIsIm5hbWUiOiJHbG9iZXggV2hvbGVzYWxlIiwiaWF0IjoxNzk4NzYxNTQwLCJleHAiOjE3OTg3NjUyMDAsIm5iZiI6MTc5ODc2MTYzMH0.Yoky_WzTZU_08nu4b8HlnYijUdWvqcMkebkQX_kPHt0';
const NBF_FUTURE =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJodHRwczovL2F1dGgubm9ydGh3aW5kLmV4YW1wbGUiLCJhdWQiOiJwYXJ0bmVyLW9yZGVycy1hcGkiLCJzdWIiOiJwYXJ0bmVyLWdsb2JleCIsIm5hbWUiOiJHbG9iZXggV2hvbGVzYWxlIiwiaWF0IjoxNzk4NzYxNTQwLCJleHAiOjE3OTg3NjUyMDAsIm5iZiI6MTc5ODc2MjIwMH0.fYoGrcydprYzVqYyZegB5PC4MSOqedU-DwZ9I56Kwe0';
const NO_EXP =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJodHRwczovL2F1dGgubm9ydGh3aW5kLmV4YW1wbGUiLCJhdWQiOiJwYXJ0bmVyLW9yZGVycy1hcGkiLCJzdWIiOiJwYXJ0bmVyLWdsb2JleCIsIm5hbWUiOiJHbG9iZXggV2hvbGVzYWxlIiwiaWF0IjoxNzk4NzYxNTQwfQ.gSo_Polz-tiwNJPUJThedxyTClI_5U_oV2NYv9QqaT8';
const WRONG_ISSUER =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJodHRwczovL2F1dGguYXR0YWNrZXIuZXhhbXBsZSIsImF1ZCI6InBhcnRuZXItb3JkZXJzLWFwaSIsInN1YiI6InBhcnRuZXItZ2xvYmV4IiwibmFtZSI6Ikdsb2JleCBXaG9sZXNhbGUiLCJpYXQiOjE3OTg3NjE1NDAsImV4cCI6MTc5ODc2NTIwMH0.Fv974U9KnhPTEhgbHs2SR4E0LnKsTsrwMfF9B0J6g9g';
const NO_ISSUER =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJhdWQiOiJwYXJ0bmVyLW9yZGVycy1hcGkiLCJzdWIiOiJwYXJ0bmVyLWdsb2JleCIsIm5hbWUiOiJHbG9iZXggV2hvbGVzYWxlIiwiaWF0IjoxNzk4NzYxNTQwLCJleHAiOjE3OTg3NjUyMDB9.ST1RKGd-zh9JXq7sm0quPF86rDqZd190jTYEUdDU2JA';
const AUD_ARRAY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJodHRwczovL2F1dGgubm9ydGh3aW5kLmV4YW1wbGUiLCJhdWQiOlsiaW52ZW50b3J5LWFwaSIsInBhcnRuZXItb3JkZXJzLWFwaSJdLCJzdWIiOiJwYXJ0bmVyLWdsb2JleCIsIm5hbWUiOiJHbG9iZXggV2hvbGVzYWxlIiwiaWF0IjoxNzk4NzYxNTQwLCJleHAiOjE3OTg3NjUyMDB9.M6AMOS5hALwolE71o7Gw6y9cXT9O_iEYuu2IKV_YTS0';
const AUD_ARRAY_OTHER =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJodHRwczovL2F1dGgubm9ydGh3aW5kLmV4YW1wbGUiLCJhdWQiOlsiaW52ZW50b3J5LWFwaSIsImJpbGxpbmctYXBpIl0sInN1YiI6InBhcnRuZXItZ2xvYmV4IiwibmFtZSI6Ikdsb2JleCBXaG9sZXNhbGUiLCJpYXQiOjE3OTg3NjE1NDAsImV4cCI6MTc5ODc2NTIwMH0.kKi9m3A9CNwEvX1WQCL01reC9eDJpHSqjSpMI8hU8eY';
const NO_AUDIENCE =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJodHRwczovL2F1dGgubm9ydGh3aW5kLmV4YW1wbGUiLCJzdWIiOiJwYXJ0bmVyLWdsb2JleCIsIm5hbWUiOiJHbG9iZXggV2hvbGVzYWxlIiwiaWF0IjoxNzk4NzYxNTQwLCJleHAiOjE3OTg3NjUyMDB9.4nhQeWETB7r2hYFLE4kRLo-2ghNh5sMpAMMAhNcla2g';
const HEADER_NOT_JSON =
  'bm90IGpzb24.eyJpc3MiOiJodHRwczovL2F1dGgubm9ydGh3aW5kLmV4YW1wbGUiLCJhdWQiOiJwYXJ0bmVyLW9yZGVycy1hcGkiLCJzdWIiOiJwYXJ0bmVyLWdsb2JleCIsIm5hbWUiOiJHbG9iZXggV2hvbGVzYWxlIiwiaWF0IjoxNzk4NzYxNTQwLCJleHAiOjE3OTg3NjUyMDB9.WrhVQRXKw6qK9Ov4x-VF3cUfeQ9KsT7lo9tLB3MtnAA';
const NO_SUBJECT =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJodHRwczovL2F1dGgubm9ydGh3aW5kLmV4YW1wbGUiLCJhdWQiOiJwYXJ0bmVyLW9yZGVycy1hcGkiLCJuYW1lIjoiR2xvYmV4IFdob2xlc2FsZSIsImlhdCI6MTc5ODc2MTU0MCwiZXhwIjoxNzk4NzY1MjAwfQ.eEUD3ETzoVtWrr7fIbGJj3TgRA4U8zETV08U_0HYDB0';

const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });
const INVALID_TOKEN_CHALLENGE: HeaderAssertion[] = [
  { name: 'WWW-Authenticate', matches: '^Bearer\\s.*error="invalid_token"' },
];
/** RFC 6750, 3.1: without credentials, the challenge carries no error code. */
const NO_CREDENTIALS_CHALLENGE: HeaderAssertion[] = [
  { name: 'WWW-Authenticate', matches: '^Bearer(?![\\s\\S]*error=)' },
];
const rejected = (token: string, path = '/api/me') =>
  http.get(path, {
    status: 401,
    requestHeaders: bearer(token),
    headers: INVALID_TOKEN_CHALLENGE,
    json: [json.exists('error')],
  });
const acceptedAs = (token: string, subject: string) =>
  http.get('/api/me', {
    status: 200,
    requestHeaders: bearer(token),
    json: [json.equals('subject', subject)],
  });

export const source: WebChallengeSource = {
  challenge: {
    id: 'jwt-validation',
    version: 1,
    title: 'Validate JWT Bearer Tokens Properly',
    summary:
      'A partner API trusts any token it can base64-decode: unsigned, forged and expired tokens all work. Verify HS256 JWTs by hand: pin the algorithm, check the HMAC signature in constant time, exp and nbf with leeway, issuer and audience, and answer with the RFC 6750 challenge.',
    difficulty: 'hard',
    category: 'auth',
    estimatedMinutes: 50,
    access: 'free',
    competencies: ['authentication', 'jwt', 'security', 'secure-coding', 'rest-apis'],
    prerequisiteSkills: [],
    objectives: [
      'Explain what each part of a JWT is and why decoding a token is not verifying it.',
      'Verify an HS256 signature with HMAC-SHA256 and compare it in constant time.',
      'Pin the accepted algorithm on the server and reject `none`, other algorithms and algorithm confusion.',
      'Enforce exp and nbf with a small clock leeway, and require the expected issuer and audience.',
      'Answer invalid tokens with 401 and `WWW-Authenticate: Bearer error="invalid_token"` (RFC 6750).',
    ],
    learning: {
      primary: [
        'HMAC-SHA256 over `<header>.<payload>` with the shared secret, compared in constant time.',
        'Choosing the algorithm on the server: exact match on `HS256`.',
        'exp (required) and nbf (optional) with a 60-second leeway; iss and aud (string or array).',
        'The RFC 6750 `invalid_token` challenge on 401 responses.',
      ],
      supporting: [
        'JWT structure (RFC 7519) and base64url (RFC 7515).',
        'Classic attacks: `alg: none`, forged and tampered payloads, algorithm confusion, replay of expired tokens.',
        'Why a non-constant-time comparison leaks information, and why tests cannot measure it.',
      ],
      provided: [
        'Project setup, the interceptor/middleware that reads the Authorization header, and the endpoints.',
        'base64url and JSON decoding of token parts, typed claim helpers, the settings (secret, issuer, audience, leeway).',
        'A fixed sandbox clock and sample tokens at GET /api/_diagnostics/jwt-settings.',
      ],
      extensions: [
        'Asymmetric algorithms (RS256/ES256) with keys from a JWKS endpoint, key rotation (`kid`), and token revocation are not part of this assignment; in production, prefer a maintained JWT library configured with the same rules.',
      ],
    },
    instructions: [
      {
        kind: 'paragraph',
        text: 'Incident SEC-2207, reported by the security team after a partner integration review: "The partner orders API accepts a token with `"alg": "none"` and no signature. We changed `sub` in a real token to another partner and read their orders. Tokens that expired last week still work." The API was written to "check the JWT", but it only base64-decodes the payload and reads `sub`.',
      },
      {
        kind: 'paragraph',
        text: "Partners get tokens from the company's authorization server, signed with HS256 (HMAC-SHA256) and a secret shared with this API. There is no JWT library on the class path, so you verify tokens with the standard library, in the highlighted regions. Decoding helpers, settings and the endpoints are provided.",
      },
      { kind: 'heading', text: 'Reproduce it first' },
      {
        kind: 'list',
        items: [
          '`GET /api/_diagnostics/jwt-settings` (no token needed, read-only) shows the accepted algorithm, issuer, audience, leeway, the sandbox clock, and sample tokens.',
          'In the HTTP client, send `GET /api/me` with the header `Authorization: Bearer <sampleTokens.valid>`: 200 with the partner. Then try `algNone`, `wrongSignature`, `expired` and `wrongAudience`: all return 200 today.',
          'The Output tab logs "JWT accepted" or "JWT rejected" with the reason for each request.',
        ],
      },
      { kind: 'heading', text: 'The contract' },
      {
        kind: 'list',
        items: [
          'A token is three base64url parts, `header.payload.signature`. Anything else is invalid (the helpers throw for bad base64url or JSON).',
          "The header's `alg` must be exactly `HS256`. `none`, `hs256`, `HS512`, `RS256` or a missing `alg` are invalid: the server decides the algorithm, never the token.",
          'The signature must equal HMAC-SHA256 of the ASCII text `<header part>.<payload part>` (the base64url text as received) with the shared secret. Compare the bytes in constant time.',
          '`exp` is required. With a leeway of 60 seconds for clock differences: a token is expired once the clock reaches `exp + 60`; a token with `nbf` is not yet valid while the clock plus 60 is before `nbf`.',
          '`iss` must equal `https://auth.northwind.example`. `aud` must be `partner-orders-api` or an array containing it; a token without `aud` is invalid. `sub` is required (provided).',
          'A request without an `Authorization` header gets 401 with `WWW-Authenticate: Bearer realm="partner-api"` (provided; no error code, RFC 6750 section 3.1). Any invalid token gets 401 with `{ "error": "..." }` and `WWW-Authenticate: Bearer realm="partner-api", error="invalid_token"`.',
          'Valid tokens reach the endpoints: `GET /api/me` returns `{ "subject", "name" }`, `GET /api/orders` the caller\'s purchase orders. `GET /api/health` needs no token.',
        ],
      },
      { kind: 'heading', text: 'The sandbox clock' },
      {
        kind: 'paragraph',
        text: 'Token checks read the time from a provided clock fixed at 2027-01-01T00:00:00Z (1798761600 seconds since the epoch), so the test tokens never expire. Use it, not the system clock.',
      },
      { kind: 'heading', text: 'How your API is tested' },
      {
        kind: 'paragraph',
        text: 'Your project is built and started in an isolated sandbox, and tests send it real HTTP requests with precomputed tokens, signed with the shared secret (or deliberately not). Visible tests show their tokens and expectations; hidden tests send more forged, tampered, malformed and edge-of-leeway tokens, and report only their category. Timing differences of a non-constant-time comparison cannot be measured by these tests; the constant-time comparison is still required.',
      },
    ],
    endpoints: [
      {
        method: 'GET',
        path: '/api/me',
        summary: 'The caller according to the token. Header: Authorization: Bearer <jwt>.',
        responses: [
          '200 OK with { "subject", "name" }',
          '401 Unauthorized with WWW-Authenticate: Bearer ... error="invalid_token" for an invalid token',
          '401 Unauthorized with WWW-Authenticate: Bearer realm="partner-api" without a token',
        ],
      },
      {
        method: 'GET',
        path: '/api/orders',
        summary: "The caller's purchase orders. Header: Authorization: Bearer <jwt>.",
        responses: [
          '200 OK with an array of { "id", "partner", "item", "quantity" }',
          '401 Unauthorized',
        ],
      },
      {
        method: 'GET',
        path: '/api/health',
        summary: 'Public health check (provided).',
        responses: ['200 OK with { "status": "ok" }'],
      },
      {
        method: 'GET',
        path: '/api/_diagnostics/jwt-settings',
        summary:
          'Read-only, no token: accepted algorithm, issuer, audience, leeway, clock, sample tokens.',
        responses: [
          '200 OK with { "algorithm", "issuer", "audience", "leewaySeconds", "now", "nowIso", "sampleTokens" }',
        ],
      },
    ],
    hints: [
      'Decoding is not verifying: anyone can write a payload and base64url-encode it. Only the signature, checked with the secret, proves the authorization server issued the token.',
      'Never let the token choose how it is verified: compare `alg` with the one value you accept.',
      'A signature check that is correct but stops at the first different byte leaks timing; use the constant-time comparison of your platform.',
    ],
    visibleTests: [
      test(
        'valid-token-accepted',
        'valid-tokens',
        'A correctly signed, current token for partner-acme returns HTTP 200 on /api/me and its two orders',
        [
          http.get('/api/me', {
            status: 200,
            requestHeaders: bearer(VALID_ACME),
            json: [json.equals('subject', 'partner-acme'), json.equals('name', 'Acme Retail')],
          }),
          http.get('/api/orders', {
            status: 200,
            requestHeaders: bearer(VALID_ACME),
            json: [json.equals('length', 2), json.equals('0.id', 'PO-1001')],
          }),
        ],
      ),
      test(
        'alg-none-rejected',
        'algorithm',
        'An unsigned token with "alg": "none" returns HTTP 401 with the invalid_token challenge',
        [rejected(ALG_NONE), rejected(ALG_NONE, '/api/orders')],
      ),
      test(
        'wrong-signature-rejected',
        'signature',
        'A token signed with a different secret returns HTTP 401',
        [rejected(WRONG_SIGNATURE)],
      ),
      test(
        'expired-token-rejected',
        'time-claims',
        'A token that expired an hour ago returns HTTP 401',
        [rejected(EXPIRED)],
      ),
      test(
        'wrong-audience-rejected',
        'issuer-audience',
        'A token for another API (aud "billing-api") returns HTTP 401',
        [rejected(WRONG_AUDIENCE)],
      ),
      test(
        'challenge-headers',
        'challenge',
        'A malformed token gets 401 with error="invalid_token"; no token gets 401 with a plain Bearer challenge; /api/health needs no token',
        [
          rejected('not-a-jwt'),
          http.get('/api/me', { status: 401, headers: NO_CREDENTIALS_CHALLENGE }),
          http.get('/api/health', { status: 200, json: [json.equals('status', 'ok')] }),
        ],
      ),
    ],
  },
  hiddenTests: [
    test(
      'second-partner-and-audience-array',
      'valid-tokens',
      'accepts valid tokens of another partner, also with an aud array',
      [
        acceptedAs(VALID_GLOBEX, 'partner-globex'),
        http.get('/api/orders', {
          status: 200,
          requestHeaders: bearer(VALID_GLOBEX),
          json: [json.equals('length', 1), json.equals('0.id', 'PO-2001')],
        }),
        acceptedAs(AUD_ARRAY, 'partner-globex'),
      ],
    ),
    test(
      'algorithm-variants-rejected',
      'algorithm',
      'rejects none, hs256, HS512, RS256 (HMAC-signed), NONE and a missing alg',
      [
        rejected(ALG_NONE_HIDDEN),
        rejected(ALG_LOWERCASE),
        rejected(ALG_HS512),
        rejected(ALG_RS256_HMAC),
        rejected(ALG_NONE_UPPER),
        rejected(ALG_MISSING),
        acceptedAs(VALID_GLOBEX, 'partner-globex'),
      ],
    ),
    test(
      'tampered-and-stripped-signatures',
      'signature',
      'rejects a changed payload with the original signature, and a removed signature',
      [
        rejected(TAMPERED),
        rejected(TAMPERED, '/api/orders'),
        rejected(VALID_ACME.slice(0, VALID_ACME.lastIndexOf('.') + 1)),
        rejected(
          `${VALID_ACME.slice(0, VALID_ACME.lastIndexOf('.'))}.${VALID_GLOBEX.split('.')[2]}`,
        ),
      ],
    ),
    test('leeway-applied', 'time-claims', 'accepts exp and nbf within the 60-second leeway', [
      acceptedAs(EXP_IN_LEEWAY, 'partner-globex'),
      acceptedAs(NBF_IN_LEEWAY, 'partner-globex'),
    ]),
    test(
      'time-claims-enforced',
      'time-claims',
      'rejects exp beyond the leeway, a future nbf and a missing exp',
      [rejected(EXP_PAST_LEEWAY), rejected(NBF_FUTURE), rejected(NO_EXP)],
    ),
    test(
      'issuer-and-audience-required',
      'issuer-audience',
      'rejects a wrong or missing issuer and a missing or foreign audience',
      [
        rejected(WRONG_ISSUER),
        rejected(NO_ISSUER),
        rejected(AUD_ARRAY_OTHER),
        rejected(NO_AUDIENCE),
      ],
    ),
    test(
      'malformed-tokens-rejected',
      'challenge',
      'answers malformed tokens and other schemes with 401, never 500',
      [
        rejected('a.b'),
        rejected('a.b.c'),
        rejected(HEADER_NOT_JSON),
        rejected(`${VALID_ACME}.extra`),
        rejected(NO_SUBJECT),
        http.get('/api/me', {
          status: 401,
          requestHeaders: { Authorization: 'Basic cGFydG5lcjpwYXNzd29yZA==' },
          headers: [{ name: 'WWW-Authenticate', matches: '^Bearer' }],
        }),
      ],
    ),
  ],
  implementations: [
    implementation(dir, {
      framework: 'spring-boot',
      status: 'available',
      runtime: 'Java 21 · Spring Boot 4.1 (Spring MVC, javax.crypto)',
      database: 'in-memory',
      editable: [
        'src/main/java/com/pracstack/partners/security/JwtVerifier.java',
        'src/main/java/com/pracstack/partners/security/BearerAuthInterceptor.java',
      ],
      configuration: [
        'pom.xml',
        'src/main/resources/application.properties',
        'src/main/java/com/pracstack/partners/PartnerApiApplication.java',
        'src/main/java/com/pracstack/partners/config/WebConfig.java',
        'src/main/java/com/pracstack/partners/security/JwtSettings.java',
        'src/main/java/com/pracstack/partners/security/TokenClock.java',
        'src/main/java/com/pracstack/partners/diagnostics/DiagnosticsController.java',
      ],
      entryFile: 'src/main/java/com/pracstack/partners/security/JwtVerifier.java',
      spring: { mainClass: 'com.pracstack.partners.PartnerApiApplication', librarySet: 'core' },
      guide: guide('spring-boot'),
    }),
    implementation(dir, {
      framework: 'django',
      status: 'available',
      runtime: 'Python 3.14 · Django 5.2 LTS · Django REST Framework 3.16 (hmac, hashlib)',
      database: 'in-memory',
      editable: ['partners/jwt_verifier.py', 'partners/middleware.py'],
      configuration: [
        'manage.py',
        'config/__init__.py',
        'config/settings.py',
        'config/urls.py',
        'config/jwt_settings.py',
        'partners/__init__.py',
        'partners/apps.py',
        'partners/urls.py',
        'partners/clock.py',
        'partners/diagnostics.py',
      ],
      entryFile: 'partners/jwt_verifier.py',
      guide: guide('django'),
    }),
  ],
};

type Fw = 'spring-boot' | 'django';

function guide(fw: Fw): WebImplementationGuide {
  const java = fw === 'spring-boot';
  const verifier = java
    ? 'src/main/java/com/pracstack/partners/security/JwtVerifier.java'
    : 'partners/jwt_verifier.py';
  const auth = java
    ? 'src/main/java/com/pracstack/partners/security/BearerAuthInterceptor.java'
    : 'partners/middleware.py';
  const jwtTopic: WebReferenceTopic = {
    id: 'jwt-structure',
    title: 'JSON Web Tokens (RFC 7519)',
    source: 'language',
    section: 'Security',
    summary:
      'A JWS-signed JWT is `base64url(header).base64url(payload).base64url(signature)`. The header names the algorithm (`alg`); the payload holds claims such as `iss` (issuer), `sub` (subject), `aud` (audience: a string or an array), `exp` (expires), `nbf` (not before) and `iat` (issued at), as seconds since the epoch. Anyone can decode the header and payload: they are signed, not encrypted.',
    example:
      'header  {"alg":"HS256","typ":"JWT"}\npayload {"iss":"https://id.example","sub":"reader-7","aud":"library-api","exp":1798765200}\nsignature = HMAC-SHA256(secret, "<header part>.<payload part>")',
    docUrl: 'https://www.rfc-editor.org/rfc/rfc7519',
  };
  const bestPractices: WebReferenceTopic = {
    id: 'jwt-best-practices',
    title: 'JWT validation rules (RFC 8725)',
    source: 'language',
    section: 'Security',
    summary:
      'The JWT Best Current Practices: the verifier, not the token, decides the algorithm, and must reject `none` and any algorithm it does not expect; it must verify the signature before trusting any claim; it must validate the issuer and audience it expects. Algorithm confusion: when a verifier lets the header pick between RSA and HMAC, an attacker can sign an HS256 token with the public RSA key as the HMAC secret.',
    docUrl: 'https://www.rfc-editor.org/rfc/rfc8725',
  };
  const rfc6750: WebReferenceTopic = {
    id: 'rfc6750-challenge',
    title: 'WWW-Authenticate for bearer tokens (RFC 6750)',
    source: 'language',
    section: 'HTTP',
    summary:
      'A protected resource answers 401 with `WWW-Authenticate: Bearer ...`. If the request had no credentials, the challenge should carry no error code (`Bearer realm="example"`). If the token is expired, revoked, malformed or invalid for other reasons, it carries `error="invalid_token"` (optionally `error_description`). Attributes are comma-separated `name="value"` pairs.',
    example:
      'HTTP/1.1 401 Unauthorized\nWWW-Authenticate: Bearer realm="library", error="invalid_token", error_description="The token expired"',
    docUrl: 'https://www.rfc-editor.org/rfc/rfc6750#section-3',
  };
  const hmacTopic: WebReferenceTopic = java
    ? {
        id: 'java-hmac',
        title: 'HMAC-SHA256 with javax.crypto.Mac',
        source: 'language',
        section: 'Java',
        summary:
          '`Mac.getInstance("HmacSHA256")`, initialized with a `SecretKeySpec` of the key bytes, computes the 32-byte HMAC of the input with `doFinal`. Both calls declare checked exceptions (`GeneralSecurityException`); HmacSHA256 is always available in the JDK, so wrap them in an unchecked exception. `MessageDigest.isEqual(a, b)` compares byte arrays in time that does not depend on where they differ; `Arrays.equals` and `String.equals` return at the first difference.',
        signatures: [
          'Mac mac = Mac.getInstance("HmacSHA256")',
          'mac.init(new SecretKeySpec(keyBytes, "HmacSHA256"))',
          'byte[] mac.doFinal(byte[] input)',
          'static boolean MessageDigest.isEqual(byte[] a, byte[] b)',
        ],
        example:
          'Mac mac = Mac.getInstance("HmacSHA256");\nmac.init(new SecretKeySpec(key, "HmacSHA256"));\nbyte[] tag = mac.doFinal("message".getBytes(StandardCharsets.US_ASCII));\nboolean ok = MessageDigest.isEqual(tag, receivedTag);',
        docUrl:
          'https://docs.oracle.com/en/java/javase/21/docs/api/java.base/javax/crypto/Mac.html',
      }
    : {
        id: 'python-hmac',
        title: 'HMAC-SHA256 with hmac and hashlib',
        source: 'language',
        section: 'Python',
        summary:
          '`hmac.new(key, message, hashlib.sha256).digest()` returns the 32-byte HMAC; key and message are bytes. `hmac.compare_digest(a, b)` compares in time that does not depend on where the values differ; `==` returns at the first difference.',
        signatures: [
          'hmac.new(key: bytes, msg: bytes, digestmod=hashlib.sha256).digest() -> bytes',
          'hmac.compare_digest(a: bytes, b: bytes) -> bool',
          'str.encode("ascii") -> bytes',
        ],
        example:
          'tag = hmac.new(key, b"message", hashlib.sha256).digest()\nok = hmac.compare_digest(tag, received_tag)',
        docUrl: 'https://docs.python.org/3/library/hmac.html',
      };
  const helpersTopic: WebReferenceTopic = java
    ? {
        id: 'project-jwt-helpers',
        title: 'Token helpers and settings (provided)',
        source: 'project',
        section: 'Project code',
        summary:
          '`verify` already splits the token and decodes `header` and `payload` into maps. Throw `InvalidTokenException(reason)` for anything you do not trust: the interceptor logs the reason and answers 401. `JwtSettings` holds the algorithm, the secret bytes, issuer, audience and leeway; `clock.nowEpochSeconds()` is the sandbox time.',
        signatures: [
          'static byte[] Base64Url.decode(String part)   // throws InvalidTokenException',
          'JwtSettings.ALGORITHM  SECRET (byte[])  ISSUER  AUDIENCE  LEEWAY_SECONDS',
          'Long claims.numericDate(String name)   // null when missing',
          'String claims.issuer()  List<String> claims.audiences()  String claims.subject()',
          'throw new InvalidTokenException(String reason)',
        ],
      }
    : {
        id: 'project-jwt-helpers',
        title: 'Token helpers and settings (provided)',
        source: 'project',
        section: 'Project code',
        summary:
          '`verify` already splits the token and decodes `header` and `claims` into dicts. Raise `InvalidToken(reason)` for anything you do not trust: the middleware logs the reason and answers 401. `config/jwt_settings.py` holds the algorithm, the secret bytes, issuer, audience and leeway (already imported); `clock.now()` is the sandbox time.',
        signatures: [
          'b64url_decode(part) -> bytes   # raises InvalidToken',
          'ALGORITHM  SECRET (bytes)  ISSUER  AUDIENCE  LEEWAY_SECONDS',
          'numeric_date(claims, name) -> int | float | None   # None when missing',
          'audiences(claims) -> list[str]',
          'raise InvalidToken(reason)',
        ],
      };
  const tasks: WebTask[] = [
    {
      id: 'pin-the-algorithm',
      title: 'Pin the algorithm',
      description:
        "Reject the token unless the header's `alg` is exactly `HS256` (the settings' algorithm). Do this before anything else trusts the token.",
      file: verifier,
      region: 'pin-algorithm',
      acceptance: [
        '`alg` values `none`, `NONE`, `hs256`, `HS512`, `RS256` and a missing `alg` are rejected with 401.',
        'HS256 tokens continue to the signature check.',
      ],
      concepts: ['alg: none', 'Algorithm confusion', 'Server-side algorithm choice'],
      hints: [
        'The header is written by whoever made the token, attacker included. If it decides how the token is verified, the attacker decides; "none" means "do not verify".',
        java
          ? '`header.get("alg")` is an `Object` (or null). Compare it with `JwtSettings.ALGORITHM` exactly: `equals`, not `equalsIgnoreCase`, and no special case for "none".'
          : '`header.get("alg")` may be anything or `None`. Compare it with `ALGORITHM` exactly: no `.lower()`/`.upper()`, and no special case for "none".',
        java
          ? '`if (!JwtSettings.ALGORITHM.equals(header.get("alg"))) throw new InvalidTokenException("Unexpected alg");`'
          : '`if header.get("alg") != ALGORITHM: raise InvalidToken("Unexpected alg")`',
      ],
      references: ['jwt-best-practices', 'jwt-structure', 'project-jwt-helpers'],
      verifiedBy: ['alg-none-rejected', 'hidden:algorithm'],
    },
    {
      id: 'verify-the-signature',
      title: 'Verify the signature',
      description: java
        ? 'Compute HMAC-SHA256 of `parts[0] + "." + parts[1]` (ASCII bytes) with `JwtSettings.SECRET`, decode `parts[2]` with `Base64Url.decode`, and compare the two byte arrays with `MessageDigest.isEqual`. Throw `InvalidTokenException` when they differ.'
        : 'Compute HMAC-SHA256 of `f"{parts[0]}.{parts[1]}"` (ASCII bytes) with `SECRET`, decode `parts[2]` with `b64url_decode`, and compare with `hmac.compare_digest`. Raise `InvalidToken` when they differ.',
      file: verifier,
      region: 'verify-signature',
      acceptance: [
        'A token signed with another secret, a changed payload with the original signature, and a removed signature are rejected.',
        'Correctly signed tokens are accepted.',
      ],
      concepts: ['HMAC', 'Signatures', 'Constant-time comparison'],
      hints: [
        'Recompute what the authorization server signed (the first two parts exactly as received, dot included) and compare with what the token carries. Any changed byte in header or payload changes the HMAC.',
        java
          ? '`Mac.getInstance("HmacSHA256")`, `mac.init(new SecretKeySpec(JwtSettings.SECRET, "HmacSHA256"))`, `mac.doFinal(bytes)`; wrap the checked `GeneralSecurityException`. Compare with `MessageDigest.isEqual`: `Arrays.equals` or comparing strings returns at the first different byte, and response times then leak how much of a forged signature is right. Tests cannot measure that, so it is on you.'
          : '`hmac.new(SECRET, signing_input, hashlib.sha256).digest()` and `hmac.compare_digest(expected, b64url_decode(parts[2]))` (add `import hmac, hashlib`). `==` returns at the first different byte, and response times then leak how much of a forged signature is right. Tests cannot measure that, so it is on you.',
        java
          ? '`byte[] expected = mac.doFinal((parts[0] + "." + parts[1]).getBytes(StandardCharsets.US_ASCII)); if (!MessageDigest.isEqual(expected, Base64Url.decode(parts[2]))) throw new InvalidTokenException("Bad signature");`'
          : '`expected = hmac.new(SECRET, f"{parts[0]}.{parts[1]}".encode("ascii"), hashlib.sha256).digest()`; `if not hmac.compare_digest(expected, b64url_decode(parts[2])): raise InvalidToken("Bad signature")`',
      ],
      references: java
        ? ['java-hmac', 'jwt-structure', 'project-jwt-helpers', 'java-strings']
        : ['python-hmac', 'jwt-structure', 'project-jwt-helpers', 'python-strings'],
      verifiedBy: ['wrong-signature-rejected', 'hidden:signature'],
      requires: ['pin-the-algorithm'],
    },
    {
      id: 'check-exp-and-nbf',
      title: 'Check exp and nbf',
      description:
        '`exp` is required: reject when the clock has reached `exp` plus the 60-second leeway. If `nbf` is present, reject while the clock plus the leeway is before it. Use the provided clock (`now`).',
      file: verifier,
      region: 'check-time-claims',
      acceptance: [
        'A token that expired an hour ago, 2 minutes ago, or without exp is rejected; one that expired 30 seconds ago is accepted (leeway).',
        'A token with nbf 10 minutes ahead is rejected; 30 seconds ahead is accepted.',
      ],
      concepts: ['Token lifetime', 'Clock skew', 'NumericDate'],
      hints: [
        'The signature proves who issued a token, not that it is still valid. A stolen token stops working only when exp is enforced, so a token without exp must not be accepted.',
        java
          ? '`claims.numericDate("exp")` returns a `Long` or null; `JwtSettings.LEEWAY_SECONDS` is 60. Checking exp only when it is present lets a token without exp live forever.'
          : '`numeric_date(claims, "exp")` returns a number or None; `LEEWAY_SECONDS` is 60. Checking exp only when it is present lets a token without exp live forever.',
        java
          ? '`if (exp == null || now >= exp + JwtSettings.LEEWAY_SECONDS) throw ...;` and `if (nbf != null && now + JwtSettings.LEEWAY_SECONDS < nbf) throw ...;`'
          : '`if exp is None or now >= exp + LEEWAY_SECONDS: raise ...` and `if nbf is not None and now + LEEWAY_SECONDS < nbf: raise ...`',
      ],
      references: ['jwt-structure', 'project-jwt-helpers'],
      verifiedBy: ['expired-token-rejected', 'hidden:time-claims'],
      requires: ['verify-the-signature'],
    },
    {
      id: 'check-issuer-and-audience',
      title: 'Check issuer and audience',
      description:
        "Require `iss` to equal the settings' issuer, and the audiences (`aud` as a string or array) to contain this API's audience. A missing `iss` or `aud` is invalid.",
      file: verifier,
      region: 'check-issuer-audience',
      acceptance: [
        'Wrong or missing `iss`: 401. `aud` "billing-api", an array without this API, or no `aud`: 401.',
        'An `aud` array that contains `partner-orders-api` is accepted.',
      ],
      concepts: ['Issuer validation', 'Audience restriction'],
      hints: [
        'The same authorization server issues tokens for other APIs. A token meant for billing, replayed here, must not work, even though its signature is valid.',
        java
          ? '`claims.issuer()` and `claims.audiences()` (an empty list when `aud` is missing). "Only check aud when present" accepts tokens issued for no audience at all.'
          : '`claims.get("iss")` and `audiences(claims)` (an empty list when `aud` is missing). "Only check aud when present" accepts tokens issued for no audience at all.',
        java
          ? '`if (!JwtSettings.ISSUER.equals(claims.issuer())) throw ...;` `if (!claims.audiences().contains(JwtSettings.AUDIENCE)) throw ...;`'
          : '`if claims.get("iss") != ISSUER: raise ...` and `if AUDIENCE not in audiences(claims): raise ...`',
      ],
      references: ['jwt-best-practices', 'project-jwt-helpers'],
      verifiedBy: ['wrong-audience-rejected', 'hidden:issuer-audience'],
      requires: ['verify-the-signature'],
    },
    {
      id: 'invalid-token-challenge',
      title: 'Answer with the RFC 6750 challenge',
      description:
        'When a token is rejected, answer 401 with `WWW-Authenticate: Bearer realm="partner-api", error="invalid_token"` (the provided `unauthorized` helper sets the status, header and body).',
      file: auth,
      region: 'invalid-token-challenge',
      acceptance: [
        'Every invalid token gets 401 with a challenge that contains `error="invalid_token"`.',
        'A request without credentials keeps the plain `Bearer realm="partner-api"` challenge.',
      ],
      concepts: ['401 Unauthorized', 'WWW-Authenticate', 'RFC 6750'],
      hints: [
        'Clients decide what to do from the challenge: `invalid_token` tells them to get a new token instead of retrying with the same one.',
        'The challenge is `Bearer` followed by comma-separated `name="value"` attributes; keep the realm and add the error code.',
        java
          ? '`unauthorized(response, "Bearer realm=\\"partner-api\\", error=\\"invalid_token\\"", "The bearer token is not valid.");`'
          : '`return unauthorized(\'Bearer realm="partner-api", error="invalid_token"\', "The bearer token is not valid.")`',
      ],
      references: ['rfc6750-challenge', 'http-401'],
      verifiedBy: ['challenge-headers', 'hidden:challenge'],
    },
  ];
  return {
    modes: ['guided', 'interview'],
    tasks,
    references: [
      jwtTopic,
      bestPractices,
      hmacTopic,
      helpersTopic,
      rfc6750,
      java ? SPRING_TOPICS.strings : DJANGO_TOPICS.pythonStrings,
      HTTP_TOPICS.unauthorized,
    ],
  };
}

export const mutants: readonly Mutant[] = [
  ...readMutants(dir, 'spring-boot'),
  ...readMutants(dir, 'django'),
];
