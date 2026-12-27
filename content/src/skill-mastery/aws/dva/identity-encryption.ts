import type { QuestionSource } from '@pracstack/content-model';
import { json, plain, yaml } from '../../helpers';
import { configBlankFamily, scenarioFamily, selectFamily } from './builders';

/*
 * DVA-C03 Domain 2 (Security), task statements 2.1 and 2.2: application
 * authentication and federation, programmatic access and presigned URLs,
 * encryption and keys, and certificates, secrets and sensitive data.
 * Scenario reasoning over artifacts; nothing runs against AWS, so every key is
 * reviewed by hand. Limits and defaults were checked against the AWS
 * documentation in December 2026.
 */

// ---------------------------------------------------------------------------
// awsd-authentication (2.1.1, 2.1.2)
// ---------------------------------------------------------------------------

const authentication: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awsd-authentication-pool-choice',
    1,
    'One Cognito component is a user directory that issues tokens; the other exchanges a token for temporary AWS credentials. Which job does the scenario describe?',
    [
      {
        key: 'sign-up-directory',
        question:
          'A team is building a web application that needs user sign-up, sign-in with a password, and password reset, and it wants signed JSON web tokens back after sign-in. Which Amazon Cognito component provides this?',
        correct:
          'A user pool, which is a user directory that authenticates users and issues tokens',
        wrong: [
          'An identity pool, which is a user directory that stores passwords and profiles',
          'An IAM group, which holds one IAM user for every person who signs up',
          'An IAM role, which each visitor assumes by typing a password',
        ],
        why: 'A user pool is the directory: it stores users, runs sign-up, sign-in and recovery flows, and returns ID, access and refresh tokens. An identity pool does not store passwords; it exchanges a token for temporary AWS credentials. IAM users, groups and roles are for workloads and the people who operate the account, not for the customers of an application.',
      },
      {
        key: 'aws-credentials',
        difficulty: 2,
        question:
          'Users of a mobile app already sign in through a Cognito user pool. The app must now upload photos straight to Amazon S3 with the AWS SDK, so each signed-in user needs temporary AWS credentials. What should the developer add?',
        correct:
          'An identity pool that exchanges the user pool token for credentials of an IAM role',
        wrong: [
          'A second user pool whose app client has a client secret for calling Amazon S3',
          'An IAM user for the app, with its access key shipped inside the mobile package',
          'A refresh token with a longer lifetime, sent to S3 in the Authorization header',
        ],
        why: 'User pool tokens prove who the user is, but AWS services such as S3 accept only requests signed with AWS credentials. An identity pool takes the user pool token and returns temporary credentials for an IAM role. A second user pool still only issues tokens, an access key inside a mobile package can be extracted by anyone, and S3 does not accept Cognito refresh tokens.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsd-authentication-pools-together',
    3,
    'Follow the exchange: the user pool issues tokens, and the identity pool needs proof of the sign-in under the name of the provider that issued it.',
    [
      {
        key: 'logins-map',
        question:
          'A single-page app signs users in with a user pool and then asks an identity pool for AWS credentials with the call below. Which value belongs in the `Logins` entry?',
        code: plain(`// after a successful sign-in
const credentials = fromCognitoIdentityPool({
  identityPoolId: 'us-east-1:1f2e3d4c-aaaa-bbbb-cccc-1234567890ab',
  logins: {
    'cognito-idp.us-east-1.amazonaws.com/us-east-1_Zk3Lm9QpA': /* ? */,
  },
});`),
        correct: 'The ID token that the user pool returned for the signed-in user',
        wrong: [
          'The refresh token that the user pool returned for the signed-in user',
          'The app client ID of the user pool, so the identity pool can look the user up',
          'The user’s password, so the identity pool can repeat the sign-in',
        ],
        why: 'The logins map pairs a provider name (the user pool, written as `cognito-idp.REGION.amazonaws.com/POOL_ID`) with the ID token from that provider. The identity pool verifies the token and returns credentials for the authenticated role. A refresh token is opaque and only the user pool can read it, an app client ID proves nothing about a user, and the password never leaves the sign-in step.',
      },
    ],
  ),

  ...selectFamily(
    'awsd-authentication-token-purpose',
    2,
    'Each of the three tokens has one job: describe the user, authorize calls, or obtain new tokens. Match each statement to the job.',
    [
      {
        key: 'three-tokens',
        question:
          'After a successful sign-in a Cognito user pool returns an ID token, an access token and a refresh token. Which statements about them are correct?',
        right: [
          'The ID token carries claims about the user, such as the email address',
          'The refresh token is exchanged for new ID and access tokens when they expire',
        ],
        wrong: [
          'The access token contains the user’s password in encrypted form',
          'The refresh token is a JWT that an API verifies on every request',
          'The ID token is sent back to the user pool to extend the session',
        ],
        why: 'The ID token describes the authenticated user (name, email, group membership). The access token carries scopes and authorizes API calls. The refresh token is opaque to the application and is only presented to the user pool to get fresh ID and access tokens. No token contains the password, and APIs never receive or verify the refresh token.',
      },
      {
        key: 'lifetimes',
        difficulty: 3,
        question:
          'A user pool app client is configured as shown. A user signs in at 09:00 and keeps the app open. Which statements are correct?',
        code: json(`{
  "ClientName": "field-app",
  "AccessTokenValidity": 15,
  "IdTokenValidity": 15,
  "RefreshTokenValidity": 30,
  "TokenValidityUnits": {
    "AccessToken": "minutes",
    "IdToken": "minutes",
    "RefreshToken": "days"
  }
}`),
        right: [
          'An API that verifies tokens rejects the 09:00 access token at 09:20 as expired',
          'The app can obtain new access tokens without a new sign-in for up to 30 days',
        ],
        wrong: [
          'The user must type the password again every 15 minutes',
          'The ID token issued at 09:00 stays valid for 30 days',
          'The refresh token expires at 09:15 together with the access token',
        ],
        why: 'Access and ID tokens here live 15 minutes, so a verifier rejects them after that. The refresh token lives 30 days, and the app uses it silently to get new short-lived tokens, so the user does not sign in again during that period. Short access tokens limit the damage of a leaked token; the refresh token decides how long the session can continue.',
      },
    ],
  ),

  ...selectFamily(
    'awsd-authentication-token-verify',
    3,
    'A JWT is only trustworthy after its signature is checked with the issuer’s public key. Then the claims say who issued it, for whom, and until when.',
    [
      {
        key: 'verify-steps',
        question:
          'A backend service receives a Cognito user pool JWT in the `Authorization` header and must verify it in its own code. Which checks are part of a correct verification?',
        right: [
          'Verify the signature with the public key from the user pool’s JWKS whose `kid` matches the token header',
          'Check that `iss` is the expected user pool, that `token_use` is the expected type, and that `exp` has not passed',
        ],
        wrong: [
          'Decode the payload and trust it, because only Cognito can produce base64url-encoded JSON',
          'Send the user’s password to the user pool with each request to confirm the token',
          'Check that the `aud` claim of the token equals the ID of the user pool',
        ],
        why: 'Anyone can base64url-encode JSON, so the payload means nothing until the signature is verified against the pool’s published public keys. After that the service checks the issuer, the token type and the expiry, and the app client it was issued for. The backend never sees the password, and `aud` holds an app client ID, not the user pool ID.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsd-authentication-token-claims',
    4,
    'Compare the claims in the payload with the claim the code reads. ID tokens and access tokens name the app client in different claims.',
    [
      {
        key: 'access-token-aud',
        question:
          'A service verifies user pool tokens with the code below. ID tokens pass, but every access token is rejected with `wrong audience`, although the signature is valid. The decoded payload of a rejected token is shown. What is the cause?',
        code: plain(`// verification code
if (claims.aud !== APP_CLIENT_ID) throw new Error('wrong audience');

// decoded payload of a rejected token
{
  "sub": "7c1e9a52-3b6f-4c1d-9a51-0f4f2f6f1b22",
  "iss": "https://cognito-idp.eu-west-1.amazonaws.com/eu-west-1_Hq8Rt2VxN",
  "client_id": "5ab2c3d4e5f6g7h8i9j0k1l2m3",
  "token_use": "access",
  "scope": "orders/read",
  "exp": 1798806000
}`),
        correct:
          'Access tokens carry the app client in `client_id` and have no `aud` claim, so the comparison fails',
        wrong: [
          'Access tokens are encrypted, so their claims cannot be compared until they are decrypted',
          'The `scope` claim replaces the audience, so the code should compare `scope` with the client ID',
          'The token was issued by an identity pool, which signs tokens for a different audience',
        ],
        why: 'A user pool ID token names the app client in `aud`; an access token names it in `client_id` and has no `aud`. The code must read the claim that matches `token_use`. Access tokens are signed, not encrypted, `scope` lists permissions and is unrelated to the audience, and the `iss` value shows that a user pool issued the token.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsd-authentication-authorizer-choice',
    3,
    'Start from what the caller sends. A standard JWT can be checked by configuration alone; anything else needs code that decides.',
    [
      {
        key: 'rest-cognito',
        difficulty: 2,
        question:
          'A REST API in Amazon API Gateway must accept only callers who signed in to the company’s Cognito user pool. The team wants no authorization code of its own. Which option fits?',
        correct:
          'A Cognito user pool authorizer on the methods, with the token in a request header',
        wrong: [
          'An API key for each user, required through a usage plan on the stage',
          'A resource policy on the API that lists the user pool ID as the principal',
          'A Lambda function behind each method that asks the user for a password',
        ],
        why: 'A `COGNITO_USER_POOLS` authorizer makes API Gateway validate the user pool token before the request reaches the backend, with no code. API keys identify a client application for metering and are not authentication of a user. A resource policy controls which AWS principals or networks may call, and it cannot name a user pool as a principal.',
      },
      {
        key: 'third-party-jwt',
        question:
          'An HTTP API in API Gateway must accept access tokens issued by a commercial OpenID Connect provider that is not Cognito. The tokens are standard signed JWTs. Which option needs the least code?',
        correct:
          'A JWT authorizer configured with the provider’s issuer URL and the expected audience',
        wrong: [
          'A Lambda authorizer that downloads the signing keys and verifies each token in code',
          'IAM authorization on the routes, with clients signing requests using the JWT as the secret key',
          'A user pool authorizer pointed at the provider’s token endpoint instead of a user pool',
        ],
        why: 'A JWT authorizer validates the signature against the keys published by the issuer and checks issuer, audience and expiry, all by configuration. A Lambda authorizer could do the same but is code to write and run. IAM authorization expects Signature Version 4 with AWS credentials, and a user pool authorizer only works with a Cognito user pool.',
      },
      {
        key: 'custom-scheme',
        question:
          'Devices in the field call a REST API with an opaque device token in a custom header and a site code in the query string. Both must be looked up in a database to decide whether the call is allowed. Which API Gateway option fits?',
        correct:
          'A Lambda authorizer of the `REQUEST` type that reads both values and returns a policy',
        wrong: [
          'A Cognito user pool authorizer with the device token header as its token source',
          'A JWT authorizer with the site code configured as the audience',
          'A request validator with a model that describes the header and the query string',
        ],
        why: 'An opaque token is not a JWT, so nothing can verify it by configuration; a Lambda authorizer runs the lookup and returns an IAM policy that allows or denies the call. The `REQUEST` type receives headers and query strings together. A request validator only checks that parameters are present and well formed, not that they are genuine.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsd-authentication-authorizer-config',
    4,
    'Read what the configuration demands of the token, then compare it with the token the client actually sent.',
    [
      {
        key: 'scopes-id-token',
        question:
          'A REST API method is defined as shown. The web client sends the ID token of a signed-in user in the `Authorization` header and receives `401 Unauthorized`. The same token worked before `AuthorizationScopes` was added. What should change?',
        code: yaml(`ListShipments:
  Type: AWS::ApiGateway::Method
  Properties:
    HttpMethod: GET
    ResourceId: !Ref ShipmentsResource
    RestApiId: !Ref Api
    AuthorizationType: COGNITO_USER_POOLS
    AuthorizerId: !Ref PoolAuthorizer
    AuthorizationScopes:
      - shipments/read`),
        correct: 'The client must send an access token that contains the `shipments/read` scope',
        wrong: [
          'The client must send the refresh token, because scopes are stored only in that token',
          'The authorizer must be changed to the `AWS_IAM` type, which is the type that reads scopes',
          'The user must be added to a user pool group that is named `shipments/read`',
        ],
        why: 'Without scopes on the method, a user pool authorizer treats the token as an ID token. Once scopes are set, API Gateway expects an access token and compares its `scope` claim with the method’s scopes; an ID token has no scopes and is rejected. Refresh tokens are never sent to an API, and group names are not scopes.',
      },
      {
        key: 'jwt-audience',
        question:
          'An HTTP API uses the authorizer below. The web app works. A new mobile app that signs in through a second app client of the same user pool gets `401` on every route. What is the fix?',
        code: yaml(`ApiAuthorizer:
  Type: AWS::ApiGatewayV2::Authorizer
  Properties:
    ApiId: !Ref HttpApi
    AuthorizerType: JWT
    IdentitySource:
      - $request.header.Authorization
    JwtConfiguration:
      Issuer: https://cognito-idp.us-east-2.amazonaws.com/us-east-2_Pw4Nd7KsE
      Audience:
        - 3n4b5v6c7x8z9a1s2d3f4g5h6j   # web app client`),
        correct: 'Add the app client ID of the mobile app to the `Audience` list of the authorizer',
        wrong: [
          'Create a second user pool for the mobile app and change `Issuer` to its URL',
          'Change `IdentitySource` so that the mobile app sends its client ID in a header',
          'Add the mobile app’s callback URL to the CORS configuration of the HTTP API',
        ],
        why: 'A JWT authorizer accepts a token only if its `aud` (or `client_id`) matches one of the configured audiences. Tokens for the second app client come from the same issuer but name a different client, so they fail until that client ID is listed. A second pool would change the issuer and break the web app, and CORS does not affect token validation.',
      },
      {
        key: 'cached-policy',
        difficulty: 5,
        question:
          'A REST API uses a `TOKEN` Lambda authorizer with result caching turned on. The authorizer returns the policy below. A user’s first call, `GET /orders`, succeeds; seconds later the same user’s `POST /orders` returns `403`, although the authorizer would allow it. What is the cause?',
        code: plain(`// authorizer handler (excerpt)
return {
  principalId: user.id,
  policyDocument: {
    Version: '2012-10-17',
    Statement: [{
      Action: 'execute-api:Invoke',
      Effect: 'Allow',
      Resource: event.methodArn,   // arn:aws:execute-api:...:a1b2c3/prod/GET/orders
    }],
  },
};`),
        correct:
          'The cached policy allows only the first method ARN and is reused for the second call without running the function',
        wrong: [
          'A cached policy can only allow `GET` methods, so every write must use a second authorizer',
          'The token expired between the two calls, and the cache returned the expired result as a `403`',
          'The authorizer omitted a `context` object, which API Gateway requires for `POST` methods',
        ],
        why: 'With caching, API Gateway stores the returned policy under the token and applies it to later requests without invoking the function. A policy built from `event.methodArn` covers one method, so the next method is denied by the cached policy. The policy must cover every method the caller may use (or caching must be off). A `context` object is optional.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsd-authentication-federation',
    3,
    'Federation means someone else authenticates the user and your side trusts the result. Ask who checks the password, and which tokens the application ends up handling.',
    [
      {
        key: 'corporate-saml',
        difficulty: 2,
        question:
          'Employees must sign in to an internal web app with their existing corporate accounts, which live in an identity provider that supports SAML 2.0. The app already uses a Cognito user pool. What should the developer do?',
        correct: 'Add the corporate provider to the user pool as a SAML identity provider',
        wrong: [
          'Import every employee into the user pool and email each one a new password',
          'Create an IAM user for each employee and sign in with access keys',
          'Store the corporate passwords in Secrets Manager and compare them in a Lambda function',
        ],
        why: 'With a SAML identity provider attached, the user pool redirects employees to the corporate sign-in page, receives a signed assertion and issues its own tokens. The company keeps managing accounts and passwords in one place. Copying users creates a second set of passwords, IAM users are not application accounts, and an application should never hold corporate passwords.',
      },
      {
        key: 'attribute-mapping',
        difficulty: 4,
        question:
          'A user pool federates with a corporate SAML provider using the configuration below. Sign-in works, but the API rejects federated users because the `custom:department` claim is missing from their ID tokens. The SAML assertion does contain a `department` attribute. What is missing?',
        code: json(`{
  "ProviderName": "CorpDirectory",
  "ProviderType": "SAML",
  "ProviderDetails": { "MetadataURL": "https://idp.example.com/metadata.xml" },
  "AttributeMapping": {
    "email": "http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress"
  }
}`),
        correct:
          'An attribute mapping from the SAML `department` attribute to the `custom:department` user pool attribute',
        wrong: [
          'A second SAML provider that is dedicated to the `department` attribute of the assertion',
          'A longer ID token lifetime, so that the token has room for the additional custom claims',
          'An identity pool, because only identity pools can read the attributes of a SAML assertion',
        ],
        why: 'The user pool copies only the mapped attributes from the assertion into the user profile, and the ID token is built from that profile. Here only `email` is mapped, so `department` is dropped. Adding the mapping fills `custom:department` at each sign-in. Token lifetime has nothing to do with which claims exist, and user pools read SAML assertions themselves.',
      },
    ],
  ),

  ...selectFamily(
    'awsd-authentication-federated-users',
    4,
    'Think about which side owns each responsibility once sign-in is delegated: the external provider proves identity, and the user pool turns that proof into its own tokens.',
    [
      {
        key: 'federated-behavior',
        question:
          'A user pool with MFA set to required federates with a corporate OpenID Connect provider. An employee signs in through that provider for the first time. Which statements are correct?',
        right: [
          'The user pool creates a profile for the employee and issues its own tokens to the app',
          'Any second factor for this sign-in is the corporate provider’s job, not the user pool’s',
        ],
        wrong: [
          'The user pool stores a copy of the employee’s corporate password for later sign-ins',
          'The app must validate the provider’s ID token itself before the user pool accepts it',
          'The user pool sends the employee an SMS code after the provider confirms the sign-in',
        ],
        why: 'For a federated user the pool trusts the provider’s response, creates or updates a linked profile and issues user pool tokens, so the backend handles one token format. Cognito delegates the whole authentication to the provider, including any additional factor; pool MFA applies to local users. The pool never sees the corporate password, and it validates the provider’s token itself.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsd-authentication-policy-variables',
    3,
    'A policy variable is replaced at request time with a value from the caller’s session. Work out which value, then read the resource or condition again.',
    [
      {
        key: 's3-prefix',
        question:
          'The policy below is attached to the authenticated role of an identity pool. What can a signed-in user do with the bucket?',
        code: json(`{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": ["s3:GetObject", "s3:PutObject"],
      "Resource": "arn:aws:s3:::trip-photos/\${cognito-identity.amazonaws.com:sub}/*"
    }
  ]
}`),
        correct:
          'Read and write only objects under the prefix that equals the user’s own identity ID',
        wrong: [
          'Read and write every object, because all users share the same authenticated role',
          'Read every object in the bucket, but write only under the user’s own prefix',
          'Nothing, because variables are not allowed in the `Resource` element of a policy',
        ],
        why: 'All authenticated users share one role, but `${cognito-identity.amazonaws.com:sub}` is replaced with each caller’s identity ID when the request is evaluated. The allowed resource is therefore a different prefix per user, and both actions are limited to it. Policy variables are valid in `Resource` and in conditions.',
      },
      {
        key: 'wrong-sub',
        difficulty: 5,
        question:
          'A web app signs users in with a user pool, gets AWS credentials from an identity pool, and uploads with the code below. The authenticated role allows `s3:PutObject` on `arn:aws:s3:::member-files/${cognito-identity.amazonaws.com:sub}/*`. Every upload fails with `AccessDenied`. Why?',
        code: plain(`const claims = decodeJwt(idToken);            // user pool ID token
const key = claims.sub + '/' + file.name;     // e.g. 4f9a2c1e-.../report.pdf
await s3.send(new PutObjectCommand({ Bucket: 'member-files', Key: key, Body: file }));`),
        correct:
          'The variable resolves to the identity pool’s identity ID, which is a different value from the user pool `sub` claim',
        wrong: [
          'Policy variables are resolved only for unauthenticated identities, so signed-in users match no resource',
          'The ID token must be sent to S3 in a request header so that S3 can read the `sub` claim itself',
          'The variable resolves to the user’s email address, which the code should use as the prefix',
        ],
        why: 'The identity pool gives each user its own identity ID (a Region followed by a UUID) and puts that in the `sub` of the token it presents to STS. It is not the `sub` from the user pool token. The key prefix must be the identity ID that the credentials provider reports. S3 never sees the user pool token.',
      },
    ],
  ),

  ...selectFamily(
    'awsd-authentication-leading-keys',
    4,
    'The condition compares the partition key values a request touches with a value from the caller’s session. A request that cannot name its partition keys cannot satisfy it.',
    [
      {
        key: 'own-items',
        question:
          'The statement below is the only DynamoDB permission of an identity pool’s authenticated role. The table’s partition key is `ownerId`. Which requests by a user whose identity ID is `us-east-1:aaaa-1111` succeed?',
        code: json(`{
  "Effect": "Allow",
  "Action": ["dynamodb:GetItem", "dynamodb:Query", "dynamodb:PutItem"],
  "Resource": "arn:aws:dynamodb:us-east-1:123456789012:table/Notes",
  "Condition": {
    "ForAllValues:StringEquals": {
      "dynamodb:LeadingKeys": ["\${cognito-identity.amazonaws.com:sub}"]
    }
  }
}`),
        right: [
          'A `Query` with the key condition `ownerId = us-east-1:aaaa-1111`',
          'A `PutItem` of an item whose `ownerId` is `us-east-1:aaaa-1111`',
        ],
        wrong: [
          'A `Scan` of the table with a filter expression on `ownerId`',
          'A `GetItem` for an item whose `ownerId` is `us-east-1:bbbb-2222`',
          'A `Query` on `ownerId = us-east-1:bbbb-2222` with a limit of 1',
        ],
        why: '`dynamodb:LeadingKeys` holds the partition key values of the request, and the condition requires them to equal the caller’s identity ID. Requests on the caller’s own partition pass. Requests naming another user’s partition fail the condition, and `Scan` is not in the action list at all (a filter is applied only after items are read).',
      },
    ],
  ),

  ...scenarioFamily(
    'awsd-authentication-identity-pool-roles',
    4,
    'An identity pool picks a role for each identity, and that role’s trust policy must accept the identity. Check both: how the role is chosen and whom it trusts.',
    [
      {
        key: 'group-role',
        question:
          'In a user pool, members of the `moderators` group need AWS permissions that ordinary users must not have. The group has an IAM role assigned. The identity pool currently gives every signed-in user the same authenticated role. What should the developer configure?',
        correct:
          'Set the identity pool to choose the role from the token, so the group’s role is used for its members',
        wrong: [
          'Add the moderators’ permissions to the shared authenticated role and hide the buttons in the app',
          'Create a second identity pool for moderators and ask them to sign in to the app twice',
          'Give moderators a longer refresh token lifetime so that their sessions carry more permissions',
        ],
        why: 'When a user pool group has a role, the ID token lists it in `cognito:roles` and `cognito:preferred_role`. An identity pool set to choose the role from the token then issues credentials for that role to group members and the default role to everyone else. Putting the permissions on the shared role gives them to every user, whatever the user interface shows.',
      },
      {
        key: 'trust-amr',
        difficulty: 5,
        question:
          'An identity pool allows guest access. To save time, a developer set the role with the trust policy below as both the authenticated and the unauthenticated role. Signed-in users work; guests get `Not authorized to perform sts:AssumeRoleWithWebIdentity`. What is the right fix?',
        code: json(`{
  "Effect": "Allow",
  "Principal": { "Federated": "cognito-identity.amazonaws.com" },
  "Action": "sts:AssumeRoleWithWebIdentity",
  "Condition": {
    "StringEquals": {
      "cognito-identity.amazonaws.com:aud": "us-west-2:6c5b4a39-1111-2222-3333-abcdefabcdef"
    },
    "ForAnyValue:StringLike": {
      "cognito-identity.amazonaws.com:amr": "authenticated"
    }
  }
}`),
        correct:
          'Create a separate guest role with fewer permissions whose trust policy requires `amr` to be `unauthenticated`',
        wrong: [
          'Remove the `aud` condition, so that the role accepts tokens from any identity pool in any account',
          'Remove the `amr` condition, so that guests and signed-in users share the same role and permissions',
          'Change `Principal` to `cognito-idp.amazonaws.com`, which is the principal that guest identities use',
        ],
        why: 'The `amr` condition admits only tokens for signed-in identities, so a guest token cannot assume this role. Guests need their own role that trusts `unauthenticated` identities and grants much less. Dropping the `amr` condition would hand guests the signed-in permissions, and the `aud` condition is what ties the role to this one identity pool.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsd-authentication-mfa',
    1,
    'Count the kinds of proof: something the user knows, and something the user has.',
    [
      {
        key: 'second-factor',
        question:
          'Which description of multi-factor authentication (MFA) for an application’s users is accurate?',
        correct:
          'After the password, the user must prove possession of something, such as a code from an authenticator app',
        wrong: [
          'The user must type the same password twice, on two different pages of the sign-in flow',
          'The application checks the password against two user directories instead of one',
          'The user receives two access tokens and must send both of them with every request',
        ],
        why: 'MFA adds a second kind of proof to the password: something the user has, such as a time-based code from an authenticator app or a code sent by SMS or email. A stolen password alone is then not enough. Repeating the password, checking two directories or issuing two tokens adds no second factor.',
      },
      {
        key: 'risk-based',
        difficulty: 3,
        question:
          'A team wants its user pool to ask local users for a second factor only when a sign-in attempt looks risky, for example from a new device in another country, and not on every sign-in. Which configuration fits?',
        correct:
          'MFA set to optional, with threat protection’s adaptive authentication requiring it for risky attempts',
        wrong: [
          'MFA set to required, with a Lambda trigger that skips the challenge for known devices',
          'MFA turned off, with a shorter access token lifetime for users who travel',
          'MFA set to required, with the refresh token lifetime reduced to one hour',
        ],
        why: 'Adaptive authentication evaluates each sign-in and can demand MFA when the risk is elevated; it needs MFA to be optional in the pool so that low-risk sign-ins pass without a challenge. With MFA required, every sign-in is challenged. Token lifetimes control how long a session lasts, not how strongly the user was authenticated.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsd-authentication-mfa-protected-api',
    4,
    'The MFA condition key exists only in requests made with temporary credentials. Ask what the key’s value is, or whether it is present at all, for the credentials in the scenario.',
    [
      {
        key: 'assume-with-mfa',
        question:
          'A release script run by a developer calls `aws sts assume-role --role-arn arn:aws:iam::123456789012:role/prod-release --role-session-name rel` and gets `AccessDenied`. The role’s trust policy is below, and the developer’s identity policy allows `sts:AssumeRole` on the role. What must the script add?',
        code: json(`{
  "Effect": "Allow",
  "Principal": { "AWS": "arn:aws:iam::123456789012:root" },
  "Action": "sts:AssumeRole",
  "Condition": { "Bool": { "aws:MultiFactorAuthPresent": "true" } }
}`),
        correct: 'The `--serial-number` of the developer’s MFA device and a current `--token-code`',
        wrong: [
          'An `--external-id` value that matches the account ID named in the trust policy',
          'A `--duration-seconds` value of 900, which is short enough to count as multi-factor',
          'A `--policy` argument containing a session policy that allows `sts:AssumeRole`',
        ],
        why: 'The trust policy admits only requests authenticated with MFA. `AssumeRole` accepts the MFA device identifier and its current code as parameters, and STS then treats the request as MFA-authenticated. An external ID is a different condition for third-party access, and neither a short duration nor a session policy says anything about how the caller authenticated.',
      },
      {
        key: 'deny-false',
        difficulty: 5,
        question:
          'To require MFA for deletions, a team attached the statement below to its engineers’ permissions. An engineer then deletes an object from the AWS CLI using a long-term access key, without MFA, and the call succeeds. Why did the statement not block it?',
        code: json(`{
  "Effect": "Deny",
  "Action": "s3:DeleteObject",
  "Resource": "arn:aws:s3:::audit-evidence/*",
  "Condition": { "Bool": { "aws:MultiFactorAuthPresent": "false" } }
}`),
        correct:
          'Requests signed with long-term keys do not contain the key at all, so `Bool` finds nothing to match; `BoolIfExists` is needed',
        wrong: [
          'A `Deny` statement applies only to roles, so a request signed by a user’s access key is never evaluated against it',
          'The CLI adds an MFA code to each request automatically, so the key was present and its value was `true`',
          'Conditions in a `Deny` statement are ignored, so the statement needs `NotAction` in place of a condition',
        ],
        why: '`aws:MultiFactorAuthPresent` is present only when temporary credentials are used. With a long-term access key the key is absent, a plain `Bool` test does not match, and the deny does not apply. `BoolIfExists` treats a missing key as a match, which closes the gap. Explicit denies apply to users and roles alike, and their conditions are evaluated normally.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsd-authentication-managed-login',
    2,
    'Cognito can host the sign-in pages itself. Look for the option that needs no user interface of your own and still returns standard tokens.',
    [
      {
        key: 'hosted-pages',
        question:
          'A small team needs sign-up, sign-in, password reset and “Sign in with Google” for a web app, and does not want to build or maintain those pages. Which user pool feature provides them?',
        correct:
          'Managed login (formerly the hosted UI) on a user pool domain, used through redirects',
        wrong: [
          'A Lambda authorizer that renders the sign-in form for unauthenticated requests',
          'An identity pool with guest access, which shows a sign-in page to new visitors',
          'A pre token generation trigger that returns HTML for the sign-in page',
        ],
        why: 'Adding a domain to a user pool gives it hosted sign-in pages and standard OAuth 2.0 endpoints: the app redirects the browser there and gets tokens back at its callback URL, including for social and corporate providers. Authorizers and triggers run code but do not serve a user interface, and identity pools have no pages at all.',
      },
    ],
  ),

  ...selectFamily(
    'awsd-authentication-oauth-grants',
    3,
    'The `response_type` in the authorize request decides what comes back to the browser: tokens themselves, or a short-lived code to exchange.',
    [
      {
        key: 'implicit-vs-code',
        question:
          'A single-page app sends users to the URL below. Which statements about this sign-in are correct?',
        code: plain(`https://auth.example.com/oauth2/authorize
  ?response_type=token
  &client_id=7q8w9e0r1t2y3u4i5o6p7a8s9d
  &redirect_uri=https://app.example.com/callback
  &scope=openid+email`),
        right: [
          'The ID and access tokens come back to the browser in the fragment of the redirect URL',
          'With `response_type=code` the app would receive a code to exchange at the token endpoint',
        ],
        wrong: [
          'The redirect may go to any URL, because the tokens are signed by the user pool',
          'The user’s password is included in the redirect so that the app can store it',
          'The request fails unless an identity pool is attached to the user pool',
        ],
        why: '`response_type=token` is the implicit grant: tokens are appended to the callback URL, where they can end up in browser history. The authorization code grant returns a one-time code that the app exchanges at the token endpoint, which is the safer flow. The callback must be one registered on the app client, and identity pools play no part in sign-in.',
      },
    ],
  ),
];

// ---------------------------------------------------------------------------
// awsd-iam-access (2.1.3 to 2.1.7)
// ---------------------------------------------------------------------------

const iamAccess: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awsd-iam-access-credential-chain',
    1,
    'The SDK looks for credentials in a fixed order and stops at the first source that has any. Walk the order for the environment in the scenario.',
    [
      {
        key: 'chain-concept',
        question:
          'Application code creates an AWS SDK client without passing any credentials. What does the SDK’s default credential provider chain do?',
        correct:
          'It checks a series of sources in a fixed order and uses the first credentials it finds',
        wrong: [
          'It asks every source for credentials and merges the permissions of all of them',
          'It creates a new IAM user for the application and stores the key on disk',
          'It sends the request unsigned and lets the service look up the caller by IP address',
        ],
        why: 'The chain is an ordered search: values given in code, then environment variables, then the shared configuration and credentials files, then the container and instance role providers (the exact list varies a little by SDK). The search stops at the first hit; sources are never merged. The SDK never creates identities, and AWS does not identify callers by address.',
      },
      {
        key: 'env-over-role',
        difficulty: 3,
        question:
          'A service on an EC2 instance uses the default credential chain. The instance profile’s role allows `s3:GetObject` on the bucket, yet calls fail with `InvalidAccessKeyId`. The service’s environment is shown. What is the cause?',
        code: plain(`# /etc/systemd/system/report-worker.service (excerpt)
[Service]
Environment=AWS_REGION=eu-central-1
Environment=AWS_ACCESS_KEY_ID=AKIAIOSFODNN7EXAMPLE
Environment=AWS_SECRET_ACCESS_KEY=wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY
ExecStart=/opt/report-worker/bin/start`),
        correct:
          'The chain finds the access key in the environment variables first and never asks for the instance role',
        wrong: [
          'The instance role is only used for calls in `us-east-1`, and this service runs in another Region',
          'Environment variables and the instance role are combined, and the combination has no S3 access',
          'The instance metadata service is disabled whenever a systemd unit sets environment variables',
        ],
        why: 'Environment variables come before the instance metadata provider in the chain, so the stale access key of a deleted user wins and the role is never consulted. Removing the two variables lets the search reach the instance profile. Credential sources are not merged, and the Region setting does not change which provider is used.',
      },
    ],
  ),

  ...selectFamily(
    'awsd-iam-access-programmatic-setup',
    2,
    'Look for sources that hand out temporary credentials on their own, with no secret for anyone to copy or rotate.',
    [
      {
        key: 'keyless-sources',
        question:
          'A team wants its code to call AWS services without any long-lived access key. Which options give the code temporary credentials that the SDK finds automatically?',
        right: [
          'An instance profile that attaches an IAM role to an EC2 instance',
          'A task role named in the task definition of an ECS service',
        ],
        wrong: [
          'An IAM user’s access key stored in a Lambda environment variable',
          'The key pair that is selected when an EC2 instance is launched',
          'An access key committed to a private Git repository with the code',
        ],
        why: 'A role attached to compute (an instance profile for EC2, a task role for ECS, an execution role for Lambda) delivers short-lived credentials that the SDK fetches and refreshes by itself. An IAM user’s access key is long-lived wherever it is stored, and an EC2 key pair is an SSH key for logging in to the instance, unrelated to AWS API calls.',
      },
      {
        key: 'developer-laptop',
        question:
          'A developer needs the AWS CLI and SDKs on a laptop to work against a development account. The company uses IAM Identity Center. Which statements describe a setup without long-lived keys?',
        right: [
          'A named profile configured with `aws configure sso` holds the sign-in settings, not a secret key',
          'After `aws sso login`, the SDK reads short-lived credentials for that profile from a local cache',
        ],
        wrong: [
          'The developer’s console password is saved in `~/.aws/credentials` for the SDK to replay',
          'An access key of the account’s root user is exported in the shell profile',
          'The laptop needs an instance profile before the default chain can find credentials',
        ],
        why: 'An Identity Center profile stores only where to sign in and which account and permission set to use. Signing in through the browser caches short-lived credentials that the CLI and SDKs pick up through the profile and renew on the next sign-in. Passwords and root keys are never placed in configuration files, and instance profiles exist only on EC2.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsd-iam-access-caller-identity',
    2,
    'The ARN names the kind of principal after the account ID: a user, or a session of an assumed role.',
    [
      {
        key: 'assumed-role-arn',
        question:
          'A developer runs `aws sts get-caller-identity` inside a container to see which credentials the application uses, and gets the output below. Which credentials are in use?',
        code: json(`{
  "UserId": "AROAEXAMPLEID123456789:8f3c2b1a9d7e4f60",
  "Account": "123456789012",
  "Arn": "arn:aws:sts::123456789012:assumed-role/catalog-task-role/8f3c2b1a9d7e4f60"
}`),
        correct: 'Temporary credentials of a session of the IAM role `catalog-task-role`',
        wrong: [
          'A long-term access key of an IAM user named `catalog-task-role`',
          'The root user of account 123456789012, shown under an alias',
          'No credentials: the output is what an anonymous caller receives',
        ],
        why: 'An ARN of the form `arn:aws:sts::ACCOUNT:assumed-role/ROLE/SESSION` identifies a role session, here the ECS task role with the session name the platform chose. An IAM user would appear as `arn:aws:iam::ACCOUNT:user/NAME` and the root user as `:root`. The call itself must be signed, so an anonymous caller gets an error, not an identity.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsd-iam-access-sigv4',
    3,
    'Every AWS API request carries a signature computed from the request and a secret key. Ask what was signed, when, and with what.',
    [
      {
        key: 'what-signing-does',
        difficulty: 2,
        question:
          'What does Signature Version 4 signing, which the AWS SDKs perform on every request, achieve?',
        correct:
          'It proves who sent the request and that it was not altered, without sending the secret key',
        wrong: [
          'It encrypts the request body so that only the target service can read the contents',
          'It sends the secret access key in a header so that the service can compare it',
          'It replaces TLS, so signed requests can travel safely over plain HTTP connections',
        ],
        why: 'The SDK derives a signing key from the secret access key and computes a signature over the request (method, path, headers, payload hash, date). AWS repeats the calculation; a match proves the sender holds the secret and the request is unchanged. The secret itself never travels. Signing does not encrypt anything, which is why requests still use TLS.',
      },
      {
        key: 'clock-skew',
        question:
          'A batch job in a long-running virtual machine starts failing on every S3 call with the error below. Nothing was deployed, and the same credentials work from another machine. What is the most likely cause?',
        code: plain(`An error occurred (RequestTimeTooSkewed) when calling the ListObjectsV2 operation:
The difference between the request time and the current time is too large.`),
        correct:
          'The machine’s clock has drifted, so the signed timestamp is outside the window AWS accepts',
        wrong: [
          'The role’s permissions were removed, and S3 reports that as a time error',
          'The bucket’s lifecycle rule expired the objects before the job could list them',
          'The job ran longer than the role’s maximum session duration allows',
        ],
        why: 'A signature includes the request time, and AWS rejects requests whose timestamp is too far from its own clock, which limits replay of captured requests. A drifting clock on one machine produces exactly this error while the same credentials work elsewhere. Missing permissions give `AccessDenied` and expired credentials give `ExpiredToken`.',
      },
    ],
  ),

  ...selectFamily(
    'awsd-iam-access-signed-http',
    4,
    'An endpoint protected by IAM expects two things of a caller: a valid signature, and permission for the action. Check which the code provides.',
    [
      {
        key: 'iam-auth-api',
        question:
          'A Lambda function calls an internal REST API whose methods use `AWS_IAM` authorization. The code below receives `403` with `Missing Authentication Token`. Which changes make the call work?',
        code: plain(`# handler excerpt (Python)
import urllib.request

def call_pricing():
    url = "https://k7m2x9q4a1.execute-api.us-east-1.amazonaws.com/prod/prices"
    with urllib.request.urlopen(url) as response:
        return response.read()`),
        right: [
          'Sign the HTTP request with Signature Version 4 for the `execute-api` service, using the function’s role credentials',
          'Allow `execute-api:Invoke` on the method’s ARN in the policy of the function’s execution role',
        ],
        wrong: [
          'Add the execution role’s ARN as a plain `Authorization` header value',
          'Put the function in a VPC, because requests from a VPC are signed by the network',
          'Add an API key header, which API Gateway accepts in place of a signature',
        ],
        why: 'An SDK client signs requests for AWS service APIs, but a plain HTTP client sends nothing, so API Gateway sees an unauthenticated call. The code must sign the request itself with the role’s temporary credentials (SDKs ship a signer for this), and the role needs `execute-api:Invoke` for the method. A role ARN is not a credential, and networks and API keys do not sign requests.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsd-iam-access-policy-types',
    2,
    'An identity policy is attached to the caller and needs no `Principal`. A resource policy is attached to the thing being called and must say whom it trusts.',
    [
      {
        key: 'principal-element',
        question: 'A developer finds the policy below in a template. Which kind of policy is it?',
        code: json(`{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": { "AWS": "arn:aws:iam::123456789012:role/invoice-writer" },
      "Action": "sqs:SendMessage",
      "Resource": "arn:aws:sqs:us-east-1:123456789012:invoice-events"
    }
  ]
}`),
        correct: 'A resource-based policy, attached to the queue, that names who may send to it',
        wrong: [
          'An identity-based policy, attached to the role, that lists what the role may do',
          'A permissions boundary, attached to the role, that caps what the role may do',
          'A trust policy, attached to the role, that names who may assume the role',
        ],
        why: 'The `Principal` element is the mark of a resource-based policy: it sits on the resource (here an SQS queue) and names the callers it admits. Identity policies and permissions boundaries are attached to the caller, so they have no `Principal`. A trust policy is also resource-based, but its action is `sts:AssumeRole` and it belongs to a role.',
      },
      {
        key: 'service-principal',
        difficulty: 4,
        question:
          'An Amazon EventBridge rule targets the SQS queue `audit-events` in the same account. The rule matches events, but no messages arrive and the rule’s `FailedInvocations` metric rises. The queue has no queue policy. What is the fix?',
        correct:
          'A queue policy that allows `events.amazonaws.com` to send, limited to the rule’s ARN with `aws:SourceArn`',
        wrong: [
          'An identity policy on the developer’s own role that allows `sqs:SendMessage` on the queue',
          'A trust policy on the queue that lets EventBridge assume the queue as a role',
          'A longer visibility timeout on the queue, so that EventBridge has time to deliver',
        ],
        why: 'When an AWS service delivers to a queue it acts as a service principal, and the queue’s resource policy must allow it; the `aws:SourceArn` condition restricts that to one rule so other accounts’ rules cannot use the permission. The developer’s permissions are not involved in delivery, queues have no trust policies, and visibility timeouts affect consumers only.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsd-iam-access-trust-policy',
    3,
    'Two separate questions decide whether a service can use a role: may the service assume it, and may the person deploying hand it over?',
    [
      {
        key: 'service-trust',
        question:
          'A developer reuses an existing role as the execution role of a new Lambda function, and the deployment fails with `The role defined for the function cannot be assumed by Lambda`. The role’s trust policy is below. What should change?',
        code: json(`{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": { "Service": "ec2.amazonaws.com" },
      "Action": "sts:AssumeRole"
    }
  ]
}`),
        correct:
          'The trust policy must also name `lambda.amazonaws.com` as a trusted service principal',
        wrong: [
          'The role’s permission policy must allow `lambda:InvokeFunction` on the new function',
          'The function must be given the EC2 instance profile that already contains this role',
          'The developer must add their own user ARN as a principal in the role’s trust policy',
        ],
        why: 'A trust policy decides who may assume the role. This one trusts only the EC2 service, so Lambda cannot obtain credentials for it. Adding the Lambda service principal fixes that. Permission policies say what the role can do once assumed, instance profiles are an EC2 mechanism, and the developer is not the one assuming an execution role.',
      },
      {
        key: 'pass-role',
        difficulty: 4,
        question:
          'A deployment role can create Lambda functions. Creating one that uses the execution role `ledger-fn-role` fails with the error below. Which permission is missing?',
        code: plain(`User: arn:aws:sts::123456789012:assumed-role/deployer/ci-run-4812 is not authorized to perform:
iam:PassRole on resource: arn:aws:iam::123456789012:role/ledger-fn-role`),
        correct: '`iam:PassRole` on `ledger-fn-role` in the deployment role’s identity policy',
        wrong: [
          '`sts:AssumeRole` on `ledger-fn-role` in the deployment role’s identity policy',
          '`iam:PassRole` on the deployment role in the policy of `ledger-fn-role`',
          '`lambda:InvokeFunction` on the new function in the deployment role’s policy',
        ],
        why: 'Handing a role to a service requires `iam:PassRole` on that role. Without the check, anyone able to create a function could attach a powerful role and run code with it. The deployer does not assume the execution role itself, so `sts:AssumeRole` is irrelevant, and the permission belongs to the principal doing the passing.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsd-iam-access-assume-role-code',
    3,
    '`AssumeRole` only returns credentials. Check which credentials each later client is actually built with.',
    [
      {
        key: 'unused-credentials',
        question:
          'The code below should read a table that lives in a partner account, through a role in that account. It runs without an error from `assume_role`, but the read fails with `ResourceNotFoundException` for the table. Why?',
        code: plain(`import boto3

sts = boto3.client("sts")
sts.assume_role(
    RoleArn="arn:aws:iam::210987654321:role/partner-table-reader",
    RoleSessionName="nightly-sync",
)

table = boto3.resource("dynamodb").Table("PartnerOrders")
item = table.get_item(Key={"orderId": "A-1009"})`),
        correct:
          'The returned temporary credentials are never used, so the read goes to the caller’s own account',
        wrong: [
          'The session name must equal the table name before the role can read that table',
          'Assumed-role credentials take a few minutes to become active in the partner account',
          'A role can be assumed only by the AWS CLI, so the SDK call returns empty credentials',
        ],
        why: '`assume_role` does not switch anything; it returns an access key ID, a secret access key and a session token. The code must build the DynamoDB client from those values (or use a profile that assumes the role). Here the default credentials are used, the request goes to the caller’s account, and no table of that name exists there.',
      },
      {
        key: 'external-id',
        difficulty: 4,
        question:
          'A monitoring vendor’s service, running in the vendor’s account, assumes a role in each customer’s account. A customer’s role has the trust policy below. The vendor uses the same account for all customers. What should the customer add so that another customer of the vendor cannot make the vendor’s service act on this role?',
        code: json(`{
  "Effect": "Allow",
  "Principal": { "AWS": "arn:aws:iam::999988887777:root" },
  "Action": "sts:AssumeRole"
}`),
        correct: 'A condition on `sts:ExternalId` with a value that is unique to this customer',
        wrong: [
          'A condition on `aws:MultiFactorAuthPresent` so that the vendor’s service must use MFA',
          'A condition on `aws:SecureTransport` so that the role is assumed only over TLS',
          'A second statement that denies `sts:AssumeRole` to the customer’s own account',
        ],
        why: 'This is the confused deputy problem: the vendor’s service could be tricked into assuming this role on behalf of the wrong customer. An external ID that the vendor passes for this customer, and that the trust policy requires, ties the role to that one relationship. A service cannot perform MFA, and TLS is always used for STS calls anyway.',
      },
    ],
  ),

  ...selectFamily(
    'awsd-iam-access-cross-account',
    4,
    'Access across accounts needs a yes from both accounts: one policy on the side that calls, one on the side that is called.',
    [
      {
        key: 'two-sides',
        question:
          'An application role `app-runner` in account 111122223333 must read from a table in account 123456789012 by assuming the role `table-reader` in that account. Which settings are required?',
        right: [
          'The trust policy of `table-reader` names `app-runner` (or its account) as a principal for `sts:AssumeRole`',
          'An identity policy on `app-runner` allows `sts:AssumeRole` on the ARN of `table-reader`',
        ],
        wrong: [
          'The permission policy of `table-reader` lists `app-runner` in a `Principal` element',
          'An IAM user is created in account 123456789012 and its access key is given to the application',
          'The two accounts are joined by VPC peering so that role sessions can cross',
        ],
        why: 'The account that owns the role must trust the caller (trust policy), and the caller’s own account must let it make the `AssumeRole` call (identity policy). Both are needed across accounts. Permission policies have no `Principal`, sharing a user’s access key reintroduces a long-lived secret, and IAM does not depend on network connectivity between VPCs.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsd-iam-access-session-duration',
    5,
    'Two limits apply to a role session: the maximum the role allows, and a shorter cap when the caller is itself a role session.',
    [
      {
        key: 'role-chaining',
        question:
          'A Lambda function assumes the role `export-writer` with the call below so that a long export can run on one set of credentials. The role’s maximum session duration is 4 hours. The call fails with a validation error about `DurationSeconds`. Why?',
        code: plain(`sts.assume_role(
    RoleArn="arn:aws:iam::123456789012:role/export-writer",
    RoleSessionName="export-2026-11",
    DurationSeconds=7200,
)`),
        correct:
          'The function calls with role credentials, and a role assumed from another role session is limited to one hour',
        wrong: [
          'The value must be at least the role’s maximum session duration, so anything under 4 hours is rejected',
          'Lambda functions can only request sessions as long as their own configured timeout',
          'The session name contains digits, which makes STS reject the duration parameter',
        ],
        why: 'Using one role’s credentials to assume another role is role chaining, and a chained session cannot exceed one hour whatever the target role’s maximum is. The function must request 3600 seconds or less and re-assume the role when the credentials near expiry. A request below the role’s maximum is otherwise valid.',
      },
      {
        key: 'max-session',
        difficulty: 4,
        question:
          'A CI workflow exchanges its OIDC token for credentials of a migration role through `AssumeRoleWithWebIdentity`, asking for a duration of 10800 seconds, and gets `The requested DurationSeconds exceeds the MaxSessionDuration set for this role`. The migration needs about three hours. What is the fix?',
        correct:
          'Raise the role’s maximum session duration to at least three hours, then request it',
        wrong: [
          'Pass a session policy that grants the session three hours of additional time',
          'Request 43200 seconds, because STS rounds every request up to twelve hours',
          'Request the role three times in a row to add the three sessions together',
        ],
        why: 'A role has a maximum session duration (one hour unless it was raised, up to twelve hours), and the requested duration may not exceed it. Raising the setting on the role lets the workflow ask for three hours. Session policies only narrow permissions, a request above the maximum fails instead of being rounded, and sessions do not add up.',
      },
    ],
  ),

  ...selectFamily(
    'awsd-iam-access-session-policy',
    5,
    'A session policy passed to `AssumeRole` can only narrow. The session’s permissions are what the role’s policies and the session policy both allow.',
    [
      {
        key: 'tenant-scope',
        question:
          'A multi-tenant service assumes its role `tenant-data` with the session policy below for each request of tenant `t-204`. The role’s own policy allows `s3:GetObject` and `s3:PutObject` on every object in `tenant-docs`, and nothing else. Which statements about the session are correct?',
        code: json(`{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": ["s3:GetObject", "sqs:SendMessage"],
      "Resource": [
        "arn:aws:s3:::tenant-docs/t-204/*",
        "arn:aws:sqs:us-east-1:123456789012:tenant-jobs"
      ]
    }
  ]
}`),
        right: [
          'It can read `tenant-docs/t-204/contract.pdf`',
          'It cannot write `tenant-docs/t-204/notes.txt`, although the role allows the write',
        ],
        wrong: [
          'It can send to `tenant-jobs`, because the session policy allows it',
          'It can read `tenant-docs/t-377/contract.pdf`, because the role allows it',
          'It can do anything the role can, because session policies are advisory',
        ],
        why: 'The session gets the intersection of the role’s policies and the session policy. Reading under `t-204/` is in both. Writing is allowed by the role but not by the session policy, sending to the queue is in the session policy but not in the role, and another tenant’s prefix is outside the session policy. This scopes each request to one tenant without a role per tenant.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsd-iam-access-presigned-basics',
    2,
    'A presigned URL carries a signature made with someone’s credentials. Whoever holds the URL can perform that one operation until it expires.',
    [
      {
        key: 'what-it-grants',
        difficulty: 1,
        question: 'What does an Amazon S3 presigned URL give to the person who receives it?',
        correct:
          'Time-limited permission to perform one operation on one object, with the signer’s permissions',
        wrong: [
          'Permanent read access to the whole bucket, with the bucket owner’s permissions',
          'Temporary AWS credentials that can be used to sign any other S3 request',
          'A public copy of the object that stays available after the URL has expired',
        ],
        why: 'The URL embeds a signature for one method on one bucket and key, valid until its expiry, and S3 authorizes the request as the principal who signed it. The holder needs no AWS credentials and gets none: the URL cannot be changed to another object or operation without breaking the signature, and nothing is made public.',
      },
      {
        key: 'private-download',
        question:
          'Customers of a billing application must be able to download their own invoice PDF for ten minutes after clicking a button. The bucket must stay private and customers have no AWS credentials. What should the backend do?',
        correct:
          'Generate a presigned `GET` URL for that object with a ten-minute expiry and return it',
        wrong: [
          'Make the object public for ten minutes and schedule a job to make it private again',
          'Return the backend role’s temporary credentials so that the browser can call S3',
          'Add the customer’s IP address to the bucket policy and remove it after ten minutes',
        ],
        why: 'The backend, which already knows which invoice belongs to the customer, signs a URL for exactly that object and a short period. The bucket stays private and no credentials leave the server. A public object can be fetched by anyone who finds the address, handing out role credentials exposes everything the role can do, and editing a bucket policy per click does not scale.',
      },
      {
        key: 'direct-upload',
        difficulty: 3,
        question:
          'Users upload videos of several hundred megabytes from a browser. Uploads currently pass through an API Gateway and Lambda backend and fail because of payload size limits. The bucket must stay private. Which change fits?',
        correct:
          'The backend returns a presigned `PUT` URL, and the browser uploads straight to S3 with it',
        wrong: [
          'The backend returns a presigned `GET` URL, and the browser sends the file to it with `POST`',
          'The browser embeds an IAM user’s access key and calls `PutObject` with the SDK',
          'The Lambda function’s memory is raised so that it can hold the whole request body',
        ],
        why: 'A presigned URL is signed for one HTTP method. A `PUT` URL lets the browser send the bytes directly to S3, so the file never passes through the API, and the backend still decides the key and the expiry. A `GET` URL cannot be used to upload, an embedded access key is visible to every user, and more memory does not lift a request size limit.',
      },
    ],
  ),

  ...selectFamily(
    'awsd-iam-access-presigned-facts',
    3,
    'Treat the URL like a bearer token: think about who can use it, how often, and exactly what the signature covers.',
    [
      {
        key: 'bearer-url',
        question:
          'A backend emails a presigned `GET` URL for a report to a customer. Which statements about that URL are correct?',
        right: [
          'Anyone who obtains the URL can download the report until the URL expires',
          'The URL can be used any number of times before it expires',
        ],
        wrong: [
          'The URL stops working after the first successful download',
          'The URL also allows listing the other objects under the same prefix',
          'The URL works only if the bucket’s Block Public Access settings are turned off',
        ],
        why: 'A presigned URL is a bearer token: possession is enough, and it is valid repeatedly until it expires, so short expiry times and careful delivery matter. It covers one object and one operation only. The request is authenticated by the signature, so it is not public access and Block Public Access does not affect it.',
      },
      {
        key: 'put-details',
        difficulty: 4,
        question:
          'A backend creates an upload URL with the code below and sends it to a mobile app. Which statements are correct?',
        code: plain(`url = s3.generate_presigned_url(
    "put_object",
    Params={
        "Bucket": "avatar-uploads",
        "Key": "users/u-5521/avatar.png",
        "ContentType": "image/png",
    },
    ExpiresIn=300,
)`),
        right: [
          'The app must send `Content-Type: image/png`, or S3 rejects the request because the signature does not match',
          'If `users/u-5521/avatar.png` already exists, a successful upload replaces it',
        ],
        wrong: [
          'The app may change the key in the URL to upload a different file name',
          'The same URL can also be used to download the avatar for five minutes',
          'The app needs its own AWS credentials to add a second signature',
        ],
        why: 'Parameters included when the URL is created become part of what is signed, so the upload must send the same content type. The key is signed too and cannot be changed. A `PUT` URL is for that method only, and an upload to an existing key overwrites the object (or adds a version if versioning is on). The signature in the URL is the only authentication needed.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsd-iam-access-presigned-expiry',
    4,
    'A presigned URL cannot outlive the credentials that signed it, and signing itself never contacts S3.',
    [
      {
        key: 'role-credentials',
        question:
          'A Lambda function creates download links with the code below and stores them in a daily email. Recipients who click in the evening get `ExpiredToken`, although the 24 hours have not passed. Why?',
        code: plain(`url = s3.generate_presigned_url(
    "get_object",
    Params={"Bucket": "daily-digests", "Key": key},
    ExpiresIn=86400,   # 24 hours
)`),
        correct:
          'The URL is signed with the function’s temporary role credentials and dies when they expire',
        wrong: [
          'S3 caps every presigned URL at one hour, whatever value is passed as `ExpiresIn`',
          'The email client rewrites the link, which invalidates the signature after a few hours',
          'The object moved to another storage class, which invalidates every earlier presigned URL',
        ],
        why: 'A presigned URL is valid until its own expiry or until the signing credentials expire, whichever comes first. Role credentials on Lambda last hours at most, so a 24-hour URL signed with them fails early with `ExpiredToken`. S3 itself allows longer URLs, a rewritten link would fail with a signature error, and storage class changes do not affect signatures.',
      },
      {
        key: 'signer-permission',
        question:
          'A backend whose role allows only `s3:PutObject` on a bucket generates a presigned `GET` URL without any error. The customer who uses the URL gets `403 AccessDenied`. Why did generating the URL succeed?',
        correct:
          'Signing is a local calculation that never contacts S3; permissions are checked when the URL is used',
        wrong: [
          'S3 approved the URL when it was generated and withdrew the approval when the role changed',
          'Generating a URL needs only `s3:PutObject`, while using it needs the customer’s own role',
          'The SDK returned a cached URL that another role with read access had generated earlier',
        ],
        why: 'The SDK builds a presigned URL from the credentials and the request details on the machine where it runs; S3 is not called and nothing is verified. Only when someone uses the URL does S3 evaluate whether the signer may perform that operation. The signing role needs `s3:GetObject` on the object for a download URL to work.',
      },
      {
        key: 'five-day-link',
        difficulty: 5,
        question:
          'An application running on ECS must email links that let a recipient download a file at any time during the next five days. The bucket must stay private, and the security team forbids IAM users and long-lived access keys. Which design meets the requirements?',
        correct:
          'Email a link to the application, which checks the request and redirects to a presigned URL created at that moment',
        wrong: [
          'Create the presigned URL in the task with `ExpiresIn` set to five days and email that URL',
          'Raise the task role’s maximum session duration to twelve hours and sign a five-day URL',
          'Sign the URL with the task execution role, whose credentials are valid for seven days',
        ],
        why: 'URLs signed with role credentials expire with those credentials, long before five days, and no role session lasts that long; only an IAM user’s long-term key can sign a URL for up to seven days, which is forbidden here. Emailing a link to the application and creating a short-lived presigned URL on each click meets both constraints and keeps each URL’s exposure small.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsd-iam-access-cloudfront-signed',
    3,
    'CloudFront has two ways to carry a signature: in each URL, or in cookies that cover many URLs. Its signatures come from a key pair, not from IAM.',
    [
      {
        key: 'single-download',
        difficulty: 2,
        question:
          'A desktop updater, which is a small HTTP client without cookie support, must download one private installer file through a CloudFront distribution. Which mechanism fits?',
        correct: 'A CloudFront signed URL for the installer file, created by the backend',
        wrong: [
          'CloudFront signed cookies that the backend sets for the whole distribution',
          'An S3 bucket policy that makes the installer public for registered users',
          'An API key that the updater sends in a header to CloudFront',
        ],
        why: 'A signed URL restricts access to an individual file and needs nothing from the client except the URL, so it suits clients that cannot handle cookies. Signed cookies are for browsers that fetch many restricted files. A bucket policy cannot recognize an application’s registered users, and CloudFront does not authenticate viewers with API keys.',
      },
      {
        key: 'many-files',
        question:
          'A video site serves paid courses through CloudFront in HLS format: each lesson is a playlist plus hundreds of segment files. Signed-in subscribers should reach every file of their courses, and the player’s existing URLs must not change. Which mechanism fits?',
        correct:
          'CloudFront signed cookies, set after sign-in, whose policy covers the course paths',
        wrong: [
          'A CloudFront signed URL for the playlist file only, with the segment files left unrestricted',
          'An S3 presigned URL for each segment, generated by the player while it plays',
          'A separate CloudFront distribution for each subscriber, deleted when the subscription ends',
        ],
        why: 'Signed cookies let one authorization cover many files without touching the URLs, which is exactly the HLS case. Signing only the playlist leaves the segments open to anyone, and a player cannot create presigned URLs because it has no AWS credentials. A distribution per subscriber is not a workable design.',
      },
      {
        key: 'key-group',
        difficulty: 4,
        question:
          'A CloudFront behavior restricts viewer access with a trusted key group. The backend creates links with the code below, and every link returns `403` from CloudFront. What is wrong?',
        code: plain(`# backend (Python): link for https://media.example.com/reports/q3.pdf
url = s3.generate_presigned_url(
    "get_object",
    Params={"Bucket": "media-origin", "Key": "reports/q3.pdf"},
    ExpiresIn=600,
).replace("media-origin.s3.amazonaws.com", "media.example.com")`),
        correct:
          'CloudFront expects a signature made with the private key of a key pair in its key group, not an S3 signature',
        wrong: [
          'CloudFront accepts S3 presigned URLs only when their expiry is longer than one hour',
          'The role that signs the URL must be listed as a principal in the trusted key group',
          'The link must use the S3 bucket’s domain name, because CloudFront cannot serve private files',
        ],
        why: 'CloudFront signed URLs are a separate mechanism: the application signs a policy with the private key of its own key pair, and CloudFront verifies it with the public key stored in a trusted key group. IAM credentials and S3 signatures play no part, so a presigned S3 URL with the host swapped is meaningless to CloudFront. Key groups hold public keys, not IAM principals.',
      },
    ],
  ),
];

// ---------------------------------------------------------------------------
// awsd-encryption (2.2.1, 2.2.3, 2.2.4)
// ---------------------------------------------------------------------------

const encryption: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awsd-encryption-key-types',
    2,
    'Sort KMS keys by who can see and control them: the service alone, the service inside your account, or you.',
    [
      {
        key: 'aws-managed-alias',
        difficulty: 1,
        question:
          'In the AWS KMS console a developer sees a key whose alias is `aws/s3`. Which type of KMS key is it?',
        correct: 'An AWS managed key, created in the account by a service and managed by AWS',
        wrong: [
          'A customer managed key, created by an administrator who chose that alias',
          'An AWS owned key, held in a service account and visible in every customer account',
          'A data key, generated for one object and stored next to it in the bucket',
        ],
        why: 'Aliases of the form `aws/SERVICE` are reserved for AWS managed keys: they live in the account and can be seen there, but their policy and lifecycle cannot be changed. Customer managed keys get aliases the customer chooses, AWS owned keys are not visible in customer accounts at all, and data keys are not KMS keys and have no alias.',
      },
      {
        key: 'need-control',
        question:
          'A compliance rule says the team must decide exactly which roles may use the key that protects its data, see every use of the key in AWS CloudTrail, and be able to disable the key. Which type of KMS key meets the rule?',
        correct: 'A customer managed key, whose key policy and state the team controls',
        wrong: [
          'An AWS owned key, because the service that owns it handles access for the team',
          'An AWS managed key, because its key policy can be edited by the account’s administrators',
          'An SSE-S3 key, because Amazon S3 rotates it and reports each use to the team',
        ],
        why: 'Only a customer managed key lets the account write the key policy, grant or revoke use, disable or schedule deletion, and audit each use in its own CloudTrail. AWS owned keys cannot be viewed or audited by the customer, and the policy of an AWS managed key is fixed. Keys used for SSE-S3 are managed entirely by S3.',
      },
      {
        key: 'cross-account-share',
        difficulty: 4,
        question:
          'A team must share an encrypted EBS snapshot with a partner’s AWS account. The snapshot is encrypted with the AWS managed key `aws/ebs`, and the partner cannot create volumes from it. What has to change?',
        correct:
          'Copy the snapshot with a customer managed key, and allow the partner account in that key’s policy',
        wrong: [
          'Add the partner account to the key policy of `aws/ebs`, then share the snapshot again',
          'Send the partner the plaintext data key of the snapshot through a secure channel',
          'Ask the partner to create a key with the alias `aws/ebs` in the same Region',
        ],
        why: 'An AWS managed key can be used only by principals of its own account, and its policy cannot be edited, so nothing encrypted under it can be shared across accounts. Re-encrypting a copy under a customer managed key, whose policy can admit the partner, solves it. Data keys are never exported in plaintext, and an alias in another account names a different key.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsd-encryption-rest-transit',
    1,
    'Ask where the data is at the moment it is protected: moving over a network, or sitting on storage.',
    [
      {
        key: 'transit-definition',
        question:
          'An application sends files to Amazon S3 over HTTPS, and S3 encrypts them before writing them to disk. Which part is encryption in transit?',
        correct: 'The TLS connection that protects the files while they travel to S3',
        wrong: [
          'The server-side encryption that S3 applies before writing to disk',
          'The bucket policy that decides which roles may upload files',
          'The checksum that S3 computes to detect a damaged upload',
        ],
        why: 'Encryption in transit protects data on the network, which is what TLS (HTTPS) does. Server-side encryption protects the stored bytes and is encryption at rest. A bucket policy is access control and a checksum detects corruption; neither hides the content from someone who can read the traffic or the disk.',
      },
    ],
  ),

  ...selectFamily(
    'awsd-encryption-both-layers',
    2,
    'One measure must cover the network path and another the stored copy. Discard the options that control access or record activity without hiding the data.',
    [
      {
        key: 'api-and-table',
        question:
          'A patient portal receives requests through an Application Load Balancer and stores records in DynamoDB. An auditor asks which controls encrypt the data in transit and at rest. Which should the developer name?',
        right: [
          'An HTTPS listener on the load balancer, with a TLS certificate for the portal’s domain',
          'DynamoDB encryption at rest, which is always on, with the KMS key chosen for the table',
        ],
        wrong: [
          'A security group that allows inbound traffic only on port 443',
          'Base64 encoding of each attribute before it is written to the table',
          'VPC Flow Logs for the subnets that the load balancer uses',
        ],
        why: 'TLS on the listener encrypts requests on the network, and DynamoDB encrypts every table at rest with a KMS key (AWS owned by default, or AWS managed or customer managed). A security group filters ports but encrypts nothing, Base64 is an encoding that anyone can reverse, and flow logs only record connection metadata.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsd-encryption-kms-operations',
    3,
    'KMS encrypts only small payloads itself. For anything larger it hands out a key for the application to encrypt with.',
    [
      {
        key: 'small-value',
        difficulty: 2,
        question:
          'Before saving a 48-byte partner API token in a database column, a service must encrypt it under a KMS key so that only roles allowed to use the key can read it. Which KMS operation does this in one call?',
        correct: '`Encrypt`, which returns the ciphertext of a small plaintext directly',
        wrong: [
          '`GenerateRandom`, which returns random bytes to append to the token',
          '`CreateKey`, which creates a new KMS key for every token that is stored',
          '`DescribeKey`, which returns the key’s material for local encryption',
        ],
        why: '`Encrypt` takes a small plaintext and returns ciphertext produced inside KMS; `Decrypt` reverses it for callers the key policy allows. A token of a few dozen bytes fits easily. Random bytes do not encrypt anything, a key per value is unnecessary and costly, and KMS never returns the material of a KMS key.',
      },
      {
        key: 'direct-limit',
        question:
          'A service encrypts uploaded documents with the call below. Small text files work, but a 3 MB PDF fails with a `ValidationException` about the length of `Plaintext`. What should the developer do?',
        code: plain(`ciphertext = kms.encrypt(
    KeyId="alias/claims-documents",
    Plaintext=document_bytes,
)["CiphertextBlob"]`),
        correct:
          'Call `GenerateDataKey`, encrypt the document locally with the data key, and store the encrypted data key with it',
        wrong: [
          'Split the document into parts and call `Encrypt` once for each part, joining the results in order',
          'Request a quota increase for the maximum `Plaintext` size of the `Encrypt` operation on this key',
          'Compress the document first, because the limit applies to the size after compression',
        ],
        why: '`Encrypt` accepts at most 4,096 bytes with a symmetric key; it is meant for small values and for data keys. Larger data uses envelope encryption: KMS returns a data key, the application encrypts locally and keeps the encrypted data key beside the ciphertext. Chunking means thousands of KMS calls, and the size limit is fixed, not a quota.',
      },
    ],
  ),

  ...selectFamily(
    'awsd-encryption-envelope-steps',
    3,
    'In envelope encryption the data key does the work on the data, and the KMS key only protects the data key. Track where the plaintext data key exists, and for how long.',
    [
      {
        key: 'client-side-file',
        question:
          'A service encrypts large export files in its own code before storing them, using envelope encryption with a KMS key. Which steps belong to a correct implementation?',
        right: [
          'Encrypt the file locally with the plaintext data key from `GenerateDataKey`, then discard that plaintext key',
          'Store the encrypted copy of the data key together with the encrypted file',
        ],
        wrong: [
          'Send the whole file to KMS so that the KMS key encrypts it directly',
          'Store the plaintext data key in the file’s metadata so that readers can decrypt',
          'Download the KMS key’s material once and keep it in the service’s memory',
        ],
        why: '`GenerateDataKey` returns the same data key twice: in plaintext for immediate use and encrypted under the KMS key for storage. The service encrypts locally, forgets the plaintext key and keeps the encrypted one next to the data; a reader later asks KMS to decrypt it. Files are too large for KMS to encrypt, a stored plaintext key defeats the scheme, and KMS key material cannot be downloaded.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsd-encryption-data-key-variants',
    5,
    'Two operations create a data key. They differ in whether the caller ever holds the plaintext key.',
    [
      {
        key: 'without-plaintext',
        question:
          'An intake service creates a record for each incoming file and must attach a fresh data key to it. A separate, isolated worker encrypts the file later. Security requires that the intake service can never hold a usable plaintext key. Which design meets this?',
        correct:
          'Intake calls `GenerateDataKeyWithoutPlaintext` and stores the result; the worker calls `Decrypt` when it encrypts',
        wrong: [
          'Intake calls `GenerateDataKey`, stores the encrypted key and promises to discard the plaintext key in code',
          'Intake calls `Encrypt` on an empty payload and stores the ciphertext as the data key for the worker',
          'Intake calls `GenerateDataKey` and passes the plaintext key to the worker in the record',
        ],
        why: '`GenerateDataKeyWithoutPlaintext` returns only the encrypted data key, so the intake service never has key material it could misuse or leak; the worker, which alone has `kms:Decrypt`, turns it into a plaintext key when needed. `GenerateDataKey` always returns the plaintext too, which the requirement forbids even if the code discards it, and passing a plaintext key in a record exposes it to every reader.',
      },
      {
        key: 'reader-permission',
        difficulty: 4,
        question:
          'A reporting job must read files that another service encrypted with envelope encryption. Each stored file has the layout below. Which KMS permission does the job’s role need on the KMS key?',
        code: json(`{
  "algorithm": "AES-256-GCM",
  "encryptedDataKey": "AQIDAHh3...base64...",
  "iv": "pM2c9x0Q7r1LbV8n",
  "ciphertext": "9f3a...base64..."
}`),
        correct: '`kms:Decrypt`, to turn the encrypted data key back into a plaintext data key',
        wrong: [
          '`kms:GenerateDataKey`, to obtain the same data key again from the KMS key',
          '`kms:Encrypt`, to re-encrypt the ciphertext into a readable form',
          '`kms:GetPublicKey`, to download the key that decrypts the file',
        ],
        why: 'Reading reverses the envelope: the job sends the encrypted data key to KMS, receives the plaintext data key if the key policy and its own policy allow `kms:Decrypt`, and decrypts the file locally. `GenerateDataKey` always makes a new, different key, and writers need it, not readers. A symmetric KMS key has no public key to download.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsd-encryption-key-policy',
    4,
    'Read the condition on the key permission: it says through which path, or with which extra data, the key may be used.',
    [
      {
        key: 'via-service',
        question:
          'A role downloads SSE-KMS objects from Amazon S3 without problems. When a developer uses the same role to run `aws kms decrypt` on a ciphertext made with the same key, the call is denied. The key policy statement for the role is below. Why?',
        code: json(`{
  "Sid": "UseThroughS3Only",
  "Effect": "Allow",
  "Principal": { "AWS": "arn:aws:iam::123456789012:role/statement-reader" },
  "Action": ["kms:Decrypt", "kms:GenerateDataKey"],
  "Resource": "*",
  "Condition": {
    "StringEquals": { "kms:ViaService": "s3.us-east-1.amazonaws.com" }
  }
}`),
        correct:
          'The condition allows the key only for requests that S3 makes on the role’s behalf, not for direct KMS calls',
        wrong: [
          'The condition allows the key only from inside a VPC that has an S3 gateway endpoint',
          'The statement lacks `kms:Encrypt`, which every `Decrypt` call on the same key requires',
          'A key policy cannot grant permissions to a role, so the role was using a grant from S3',
        ],
        why: '`kms:ViaService` limits use of the key to requests that arrive through the named service. S3 calling KMS for this role satisfies it; the role calling KMS directly does not, so the same permission is denied. This keeps a key usable for its purpose without letting principals decrypt arbitrary ciphertexts. Key policies can name roles directly.',
      },
      {
        key: 'encryption-context',
        difficulty: 5,
        question:
          'A service encrypts each tenant’s settings with the first call below. A later read uses the second call and fails with `InvalidCiphertextException`, although the role may use the key and the ciphertext is intact. What is the cause?',
        code: plain(`# write
blob = kms.encrypt(
    KeyId="alias/tenant-settings",
    Plaintext=settings_bytes,
    EncryptionContext={"tenantId": "t-8841"},
)["CiphertextBlob"]

# read
plaintext = kms.decrypt(CiphertextBlob=blob)["Plaintext"]`),
        correct:
          'The same encryption context must be supplied to `Decrypt`; it is bound to the ciphertext when encrypting',
        wrong: [
          'The `Decrypt` call omits `KeyId`, and KMS cannot find the key for a symmetric ciphertext without it',
          'An encryption context makes the ciphertext single-use, so it can be decrypted only by the role that wrote it',
          'The encryption context is itself secret, so it must first be decrypted with a second KMS key',
        ],
        why: 'An encryption context is non-secret key-value data that KMS binds cryptographically to the ciphertext; decryption succeeds only with exactly the same pairs. It also appears in CloudTrail and can be required in policy conditions, which ties a ciphertext to its purpose (here, a tenant). For symmetric keys KMS reads the key ID from the ciphertext, so `KeyId` is optional.',
      },
      {
        key: 'grant',
        question:
          'A workflow starts short-lived worker roles that each need to use one customer managed key for the length of a job. The team does not want to edit the key policy for every job, and access must be removable as soon as the job ends. Which KMS feature fits?',
        correct:
          'A grant on the key for the worker’s role, created for the job and retired afterward',
        wrong: [
          'An alias per job that points at the key, deleted when the job has finished',
          'Automatic key rotation, which removes the access of earlier users of the key',
          'A copy of the key policy attached to each worker role as an identity policy',
        ],
        why: 'A grant gives one principal a set of operations on one key without changing the key policy, and it can be retired or revoked at any time, which suits temporary, programmatic delegation. An alias is only a name and conveys no permission, rotation changes key material and not who may use the key, and a key policy cannot be attached to a role.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsd-encryption-s3-options',
    3,
    'The S3 options differ in who holds the key and how many layers are applied. Match the requirement to that difference.',
    [
      {
        key: 'default-encryption',
        difficulty: 2,
        question:
          'A developer creates a new S3 bucket, changes no encryption setting, and uploads an object without any encryption header. How is the object stored?',
        correct: 'Encrypted with SSE-S3, which Amazon S3 applies to new objects automatically',
        wrong: [
          'Unencrypted, until a default encryption configuration is added to the bucket',
          'Encrypted with SSE-C, using a key that S3 generates and returns in the response',
          'Encrypted with a customer managed KMS key that S3 creates in the account',
        ],
        why: 'S3 encrypts every new object at rest; when nothing else is specified it uses SSE-S3 with keys that S3 manages, at no charge. A bucket’s default encryption configuration only changes which option is applied, for example to SSE-KMS. SSE-C needs a key supplied by the caller on each request, and S3 never creates customer managed keys.',
      },
      {
        key: 'dual-layer',
        question:
          'A regulated workload must store objects in S3 with two independent layers of server-side encryption, using KMS keys the team controls. Which option should the upload request specify?',
        correct: 'DSSE-KMS, dual-layer server-side encryption with AWS KMS keys',
        wrong: [
          'SSE-KMS with an S3 Bucket Key, which counts as the second layer',
          'SSE-S3 on the bucket combined with SSE-C on each object',
          'SSE-KMS twice, by listing two key IDs in the same request',
        ],
        why: 'DSSE-KMS applies two layers of encryption to each object with KMS keys, for standards that demand multilayer encryption. A Bucket Key is a cost optimization for SSE-KMS and adds no layer (it is not supported with DSSE-KMS). An object has exactly one server-side encryption type, and a request cannot name two keys.',
      },
      {
        key: 'sse-c-blocked',
        difficulty: 4,
        question:
          'A team keeps its encryption keys in its own key system and wants S3 to encrypt objects with a key sent on each request (SSE-C). On a bucket created last week, the request below fails with `403 AccessDenied`, although the role has `s3:PutObject`. What is the cause?',
        code: plain(`PUT /scans/2026-12-04.tiff HTTP/1.1
Host: lab-scans-2026.s3.us-west-2.amazonaws.com
x-amz-server-side-encryption-customer-algorithm: AES256
x-amz-server-side-encryption-customer-key: <base64 key>
x-amz-server-side-encryption-customer-key-MD5: <base64 digest>`),
        correct:
          'New buckets block SSE-C by default; it must be enabled in the bucket’s encryption configuration first',
        wrong: [
          'SSE-C keys must be stored in AWS KMS before S3 will accept them in a request',
          'SSE-C requires plain HTTP, because TLS would encrypt the object a second time',
          'The role also needs `kms:GenerateDataKey` on the key that is sent with the request',
        ],
        why: 'Since April 2026, new general purpose buckets reject writes that specify SSE-C unless the bucket’s default encryption configuration unblocks it (`BlockedEncryptionTypes` set to `NONE` through `PutBucketEncryption`). With SSE-C the caller supplies the key on every request over HTTPS and S3 does not keep it, so KMS and its permissions are not involved.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsd-encryption-s3-enforce',
    5,
    'A condition on a request header is evaluated against what the request actually contains, before any bucket default is applied.',
    [
      {
        key: 'deny-missing-header',
        question:
          'A bucket’s default encryption is SSE-KMS with a customer managed key. To be safe, the team also added the statement below. Now an application that uploads without any encryption header gets `AccessDenied`, although its role has `s3:PutObject` and may use the key. Why?',
        code: json(`{
  "Sid": "RequireKmsHeader",
  "Effect": "Deny",
  "Principal": "*",
  "Action": "s3:PutObject",
  "Resource": "arn:aws:s3:::ledger-archive/*",
  "Condition": {
    "StringNotEquals": { "s3:x-amz-server-side-encryption": "aws:kms" }
  }
}`),
        correct:
          'The request has no encryption header, so the condition is true and the deny applies before the default is used',
        wrong: [
          'Default encryption and a bucket policy cannot be combined, so S3 rejects every upload to the bucket',
          'The deny applies because the bucket default uses a customer managed key and not the `aws/s3` key',
          'The condition matches only requests over HTTP, and the application is not using TLS for uploads',
        ],
        why: 'The condition key reflects the header in the request. With no header the value is not `aws:kms`, so `StringNotEquals` matches and the explicit deny wins, even though default encryption would have applied SSE-KMS afterward. Either the application sends the header, or the statement is removed and the bucket default is relied on.',
      },
      {
        key: 'upload-needs-key',
        difficulty: 3,
        question:
          'An uploader role has `s3:PutObject` on a bucket whose default encryption is SSE-KMS with the customer managed key `alias/intake`. Uploads fail with `AccessDenied`, and the message names a `kms` action. Which permission is missing?',
        correct:
          '`kms:GenerateDataKey` on the key, which S3 calls on the uploader’s behalf for each object',
        wrong: [
          '`kms:CreateKey`, so that S3 can create a separate key for each uploaded object',
          '`s3:PutEncryptionConfiguration`, so that the uploader can confirm the bucket default',
          '`kms:ScheduleKeyDeletion`, so that S3 can remove the data key after the upload',
        ],
        why: 'To write an SSE-KMS object, S3 asks KMS for a data key using the caller’s permissions, so the uploader needs `kms:GenerateDataKey` on the key (readers need `kms:Decrypt`). Uploading does not create KMS keys or change bucket configuration, and data keys are not deleted through KMS.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsd-encryption-bucket-keys',
    4,
    'Every SSE-KMS object normally costs a KMS request when it is written and when it is read. Look for the option that reduces those requests without changing who controls the key.',
    [
      {
        key: 'kms-request-volume',
        question:
          'A pipeline writes and reads millions of small objects per hour in a bucket that uses SSE-KMS with a customer managed key. KMS request charges are high and the pipeline is sometimes throttled by KMS. The key and its policy must stay as they are. What should the developer enable?',
        correct:
          'An S3 Bucket Key, so that S3 uses a bucket-level key instead of calling KMS per object',
        wrong: [
          'DSSE-KMS, so that each KMS request protects two layers of the object at once',
          'SSE-C, so that the pipeline’s own key replaces the KMS key for these objects',
          'Automatic key rotation, so that KMS spreads the requests over several key versions',
        ],
        why: 'With a Bucket Key, S3 obtains a short-lived bucket-level key from KMS and derives object data keys from it, which cuts the request traffic to KMS sharply while the objects remain SSE-KMS under the same customer managed key. DSSE-KMS adds work, SSE-C abandons the KMS key the requirement keeps, and rotation does not change request volume.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsd-encryption-tls-enforce',
    3,
    'The condition key is true when the request arrived over TLS. Combine its value with the effect of the statement.',
    [
      {
        key: 'secure-transport',
        question: 'What does the bucket policy statement below do?',
        code: json(`{
  "Sid": "TlsOnly",
  "Effect": "Deny",
  "Principal": "*",
  "Action": "s3:*",
  "Resource": [
    "arn:aws:s3:::payroll-exports",
    "arn:aws:s3:::payroll-exports/*"
  ],
  "Condition": { "Bool": { "aws:SecureTransport": "false" } }
}`),
        correct: 'It rejects every request to the bucket that is not made over HTTPS',
        wrong: [
          'It rejects every request that comes from outside the account’s VPCs',
          'It rejects uploads of objects that are not encrypted with SSE-KMS',
          'It allows anonymous requests as long as they are made over HTTPS',
        ],
        why: '`aws:SecureTransport` is `false` for requests sent over plain HTTP, so the deny blocks them for every principal and action; requests over TLS are unaffected and still need their own allow. The statement says nothing about networks or about encryption at rest, and a deny never grants access to anyone.',
      },
    ],
  ),

  ...configBlankFamily(
    'awsd-encryption-tls-condition-key',
    3,
    'It is a global condition key (prefix `aws:`) whose value tells whether the request used TLS.',
    [
      {
        key: 'queue-policy',
        prompt:
          'Complete the SQS queue policy statement so that it denies every request that is not sent over TLS.',
        template: json(`{
  "Sid": "DenyPlainHttp",
  "Effect": "Deny",
  "Principal": "*",
  "Action": "sqs:*",
  "Resource": "arn:aws:sqs:eu-west-1:123456789012:settlement-jobs",
  "Condition": { "Bool": { "{{blank:key}}": "false" } }
}`),
        blanks: { key: ['aws:SecureTransport'] },
        why: '`aws:SecureTransport` is a global condition key that is `true` when a request arrives over TLS and `false` otherwise. A deny on the value `false` enforces encryption in transit for the resource, whichever principal calls. The same statement shape works in S3 bucket policies and SNS topic policies.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsd-encryption-client-vs-server',
    4,
    'Ask who sees the plaintext. With server-side encryption the service does; with client-side encryption only the code that holds the key does.',
    [
      {
        key: 'field-level',
        question:
          'A DynamoDB table (encrypted at rest with the default AWS owned key) stores customer profiles. Support engineers have a role with `dynamodb:GetItem` on the table, but they must not be able to read the `taxId` attribute. The application must still read it. What should the developer do?',
        correct:
          'Encrypt `taxId` in the application before writing, with a KMS key that the support role may not use',
        wrong: [
          'Switch the table to a customer managed key, which hides attributes from roles that only have `GetItem`',
          'Enable point-in-time recovery, which stores sensitive attributes in a separate encrypted copy',
          'Add a TLS-only condition to the support role, so that the attribute is encrypted when it is read',
        ],
        why: 'Encryption at rest is transparent: DynamoDB decrypts items for any caller its permissions admit, so it cannot hide one attribute from a role with read access. Client-side encryption of the attribute (for example with the AWS Database Encryption SDK) leaves only ciphertext in the item, readable solely by code allowed to use the key. TLS protects the network path, not the value.',
      },
    ],
  ),

  ...selectFamily(
    'awsd-encryption-client-server-facts',
    3,
    'Follow the plaintext: where does it exist, and which party runs the encryption code?',
    [
      {
        key: 'tradeoffs',
        question:
          'A team compares client-side and server-side encryption for files stored in Amazon S3. Which statements are correct?',
        right: [
          'With server-side encryption, S3 receives the plaintext over TLS and encrypts it before storing it',
          'With client-side encryption, the application encrypts before upload and must decrypt after download',
        ],
        wrong: [
          'With server-side encryption, TLS is unnecessary because the object ends up encrypted',
          'With client-side encryption, AWS KMS keys cannot be used to protect the data keys',
          'With client-side encryption, S3 must be given the key so that it can serve the object',
        ],
        why: 'Server-side encryption is done by the service after it receives the data, so the network path still needs TLS and anyone authorized gets plaintext back. Client-side encryption keeps plaintext inside the application, which then owns the encrypt and decrypt path; libraries such as the AWS Encryption SDK use KMS keys to protect the data keys. S3 just stores the ciphertext.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsd-encryption-service-config',
    2,
    'Some services encrypt everything from the start and only let you pick the key; others need encryption chosen when the resource is created.',
    [
      {
        key: 'dynamodb-always',
        question:
          'A ticket says: “Turn on encryption at rest for the new DynamoDB table.” What is the accurate response?',
        correct:
          'Tables are always encrypted at rest; the only choice is which KMS key type to use',
        wrong: [
          'Encryption must be enabled when the table is created and can never be changed later',
          'Encryption is available only for tables that use on-demand capacity mode',
          'Encryption is off by default and is enabled by attaching a key policy to the table',
        ],
        why: 'DynamoDB encrypts every table at rest and this cannot be turned off. The setting that exists is the key: an AWS owned key by default, or an AWS managed or customer managed key, and it can be switched later. Capacity mode is unrelated, and key policies belong to KMS keys, not to tables.',
      },
    ],
  ),

  ...selectFamily(
    'awsd-encryption-ebs-existing',
    4,
    'EBS fixes a volume’s encryption state when the volume is created. Look for the path that makes a new, encrypted volume from the old data, and note what an account-wide default can and cannot reach.',
    [
      {
        key: 'unencrypted-volume',
        question:
          'An EC2 instance has an unencrypted EBS data volume that must become encrypted. Which statements are correct?',
        right: [
          'Snapshot the volume, copy the snapshot with encryption enabled, and create the new volume from the copy',
          'Turning on EBS encryption by default in the Region affects only volumes and snapshot copies created afterward',
        ],
        wrong: [
          'Modify the existing volume and set its encrypted attribute to true while it is attached',
          'Attach a KMS key policy to the volume, which encrypts its blocks in the background',
          'Stop the instance, because volumes of a stopped instance are encrypted automatically',
        ],
        why: 'A volume’s encryption cannot be switched in place. The data is carried over through a snapshot: an encrypted copy of the snapshot yields an encrypted volume that replaces the old one. Encryption by default is a per-Region setting that applies to new volumes and snapshot copies only and leaves existing volumes as they are.',
      },
    ],
  ),

  ...selectFamily(
    'awsd-encryption-queue-keys',
    3,
    'A queue encrypted with a KMS key involves KMS on both sides. Work out which KMS operations sending needs, and whose key policy can be changed.',
    [
      {
        key: 'producer-permissions',
        question:
          'A producer role has `sqs:SendMessage` on a queue that uses SSE-KMS with a customer managed key. Sending fails with a KMS access error. Which KMS permissions on the key does the producer need?',
        right: ['`kms:GenerateDataKey`', '`kms:Decrypt`'],
        wrong: [
          '`kms:CreateGrant`',
          '`kms:DescribeKey`',
          '`kms:ReEncryptFrom`',
          '`kms:CreateAlias`',
        ],
        why: 'When a producer sends to an SSE-KMS queue, SQS obtains a data key with `kms:GenerateDataKey` and also calls `kms:Decrypt` to check the new data key before using it, both with the producer’s permissions. Consumers need `kms:Decrypt`. Grants, key metadata, re-encryption and aliases are not part of sending a message.',
      },
      {
        key: 'sns-to-encrypted-queue',
        difficulty: 4,
        question:
          'An SNS topic has a subscription for an SQS queue. After the queue was switched to SSE-KMS with the AWS managed key `aws/sqs`, messages published to the topic no longer arrive. Which changes restore delivery while keeping the queue encrypted with a KMS key?',
        right: [
          'Encrypt the queue with a customer managed key, because the policy of `aws/sqs` cannot be edited',
          'Allow `sns.amazonaws.com` to use `kms:GenerateDataKey` and `kms:Decrypt` in that key’s policy',
        ],
        wrong: [
          'Add `sns.amazonaws.com` to the key policy of the AWS managed key `aws/sqs`',
          'Give the subscription a longer delivery retry policy so that KMS has time to respond',
          'Turn on raw message delivery, which lets SNS skip encryption for this queue',
        ],
        why: 'SNS delivers as a service principal, and to write to an encrypted queue it must be allowed to use the queue’s KMS key. The policy of an AWS managed key cannot be changed, so the queue needs a customer managed key whose policy grants the SNS service the two operations a producer uses. Retries and raw delivery do not affect the missing key permission.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsd-encryption-rotation',
    3,
    'Rotation changes the material that new encryptions use. Think about what must still open the old ciphertexts.',
    [
      {
        key: 'automatic-rotation',
        question:
          'A team enables automatic rotation on a customer managed KMS key that already protects years of stored data. What happens to data that was encrypted before a rotation?',
        correct:
          'It stays readable: KMS keeps the earlier key material and uses it to decrypt under the same key ID',
        wrong: [
          'It must be re-encrypted by the team before the rotation, or it can no longer be decrypted',
          'It is re-encrypted by KMS in the background with the new key material during the rotation',
          'It stays readable only through a new key ARN that applications must be updated to use',
        ],
        why: 'Automatic rotation adds new key material to the same KMS key. The key ID, ARN, alias and policy stay the same, new encryptions use the new material, and KMS keeps every earlier version to decrypt older ciphertexts transparently. KMS does not hold or re-encrypt the data itself, and applications change nothing.',
      },
    ],
  ),
];

// ---------------------------------------------------------------------------
// awsd-secrets-sensitive-data (2.2.2, 2.2.5, 2.2.6, 2.2.7)
// ---------------------------------------------------------------------------

const secretsSensitiveData: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awsd-secrets-sensitive-data-acm-basics',
    2,
    'Ask who has to trust the certificate: any browser on the internet, or only systems the company controls.',
    [
      {
        key: 'what-acm-does',
        difficulty: 1,
        question:
          'Which AWS service issues TLS certificates for use on services such as Application Load Balancers, Amazon CloudFront and API Gateway, and renews the certificates it issues?',
        correct: 'AWS Certificate Manager (ACM)',
        wrong: ['AWS Key Management Service (AWS KMS)', 'AWS Secrets Manager', 'Amazon Macie'],
        why: 'ACM provisions public and private TLS certificates, deploys them to integrated services and handles renewal of the certificates it issues. KMS manages encryption keys, not certificates. Secrets Manager stores and rotates secrets such as passwords, and Macie discovers sensitive data in Amazon S3.',
      },
      {
        key: 'internal-names',
        question:
          'Microservices in a VPC call each other at names such as `billing.corp.internal` and must authenticate each other with TLS certificates. The names are not public domains, and only the company’s own systems need to trust the certificates. What should issue them?',
        correct:
          'AWS Private CA, as private certificates that the company’s systems are set up to trust',
        wrong: [
          'ACM, as public certificates validated through DNS records for `corp.internal`',
          'AWS KMS, as asymmetric keys that are exported to each microservice',
          'Amazon Cognito, as ID tokens that each microservice presents as a certificate',
        ],
        why: 'A public certificate authority can only certify domains whose ownership can be validated publicly, which is impossible for an internal name. AWS Private CA lets the company run its own certificate authority (ACM can request and deploy certificates from it), and internal clients trust its root. KMS keys and Cognito tokens are not X.509 certificates.',
      },
      {
        key: 'cloudfront-region',
        difficulty: 3,
        question:
          'A team’s resources are all in `eu-west-1`. The stack below fails when CloudFront rejects the certificate, although the certificate is issued and valid. What is the cause?',
        code: yaml(`SiteDistribution:
  Type: AWS::CloudFront::Distribution
  Properties:
    DistributionConfig:
      Aliases:
        - shop.example.com
      ViewerCertificate:
        AcmCertificateArn: arn:aws:acm:eu-west-1:123456789012:certificate/0f3d9a1c-5b7e-4c2a-9d11-6e8f0a2b4c6d
        SslSupportMethod: sni-only`),
        correct: 'A certificate for CloudFront must be requested or imported in `us-east-1`',
        wrong: [
          'A certificate for CloudFront must be a private certificate from AWS Private CA',
          'A certificate can be attached to CloudFront only after it has been renewed once',
          'A certificate for CloudFront must be stored in Secrets Manager, not in ACM',
        ],
        why: 'ACM certificates are regional, and CloudFront, a global service, reads them only from the US East (N. Virginia) Region. The certificate must be requested there even when everything else lives elsewhere; a load balancer in `eu-west-1` would use a certificate from `eu-west-1`. CloudFront viewers need a publicly trusted certificate, not a private one.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsd-secrets-sensitive-data-acm-renewal',
    3,
    'ACM renews only what it issued itself, and only while the certificate is still being used and can be validated again.',
    [
      {
        key: 'imported-expired',
        question:
          'A certificate bought from a commercial certificate authority was imported into ACM and attached to a load balancer. It expired and visitors saw browser warnings, although the team’s ACM-issued certificates renew on their own. Why was it not renewed?',
        correct:
          'ACM does not renew imported certificates; a new one must be obtained and reimported',
        wrong: [
          'ACM renews imported certificates only when the load balancer is restarted',
          'ACM renews certificates only in `us-east-1`, and this one was elsewhere',
          'ACM had renewed it, but load balancers keep the old certificate for 30 days',
        ],
        why: 'Managed renewal applies to certificates that ACM issued. For an imported certificate the owner must watch the expiry date, get a replacement from the original issuer and reimport it (reimporting into the same ARN keeps the associations). Renewal is not tied to a Region, and integrated services pick up a renewed certificate without a restart.',
      },
      {
        key: 'not-in-use',
        difficulty: 4,
        question:
          'A developer checks an ACM public certificate that is due to expire soon and sees the output below. The DNS validation record is still in place. Why is the certificate not eligible for automatic renewal?',
        code: json(`{
  "DomainName": "api.example.com",
  "Type": "AMAZON_ISSUED",
  "Status": "ISSUED",
  "InUseBy": [],
  "RenewalEligibility": "INELIGIBLE",
  "DomainValidationOptions": [
    { "DomainName": "api.example.com", "ValidationMethod": "DNS", "ValidationStatus": "SUCCESS" }
  ]
}`),
        correct:
          'It is not associated with any AWS service (and was not exported), so ACM does not renew it',
        wrong: [
          'It was validated through DNS, and only email-validated certificates renew automatically',
          'It is a public certificate, and only private certificates renew automatically',
          'It was issued by Amazon, and only imported certificates renew automatically',
        ],
        why: '`InUseBy` is empty: ACM renews an issued certificate automatically only while it is associated with an integrated service such as a load balancer (or has been exported). DNS validation is exactly what allows hands-off renewal, because ACM can re-validate as long as the record exists. Imported certificates are the ones that never renew.',
      },
    ],
  ),

  ...selectFamily(
    'awsd-secrets-sensitive-data-acm-usage',
    3,
    'A standard ACM certificate is deployed by ACM into integrated services; its private key does not come out. Sort the options by whether ACM does the deploying.',
    [
      {
        key: 'where-it-fits',
        question:
          'A team has an ACM public certificate for `app.example.com` that was requested without the export option. Where can this certificate be used?',
        right: [
          'On the HTTPS listener of an Application Load Balancer',
          'On a custom domain name of an API Gateway API',
        ],
        wrong: [
          'On an nginx server on EC2, after downloading the private key from ACM',
          'As the signing key for the JSON web tokens of the application',
          'As the SSH key pair for logging in to the EC2 instances',
        ],
        why: 'ACM installs its certificates on integrated services such as Elastic Load Balancing, CloudFront and API Gateway, and keeps the private key itself. A certificate requested without the export option cannot be copied onto a server. TLS certificates are also not token-signing keys or SSH keys, which are separate key pairs with their own purpose.',
      },
      {
        key: 'own-server',
        difficulty: 4,
        question:
          'A legacy application terminates TLS in its own web server on EC2 and cannot be put behind a load balancer. Browsers on the internet must trust the certificate. Which statements are correct?',
        right: [
          'An ACM public certificate requested with export enabled can be exported and installed on the server',
          'A certificate bought elsewhere can be installed on the server directly, and the team must renew it itself',
        ],
        wrong: [
          'An ACM public certificate requested years ago without export can be exported now',
          'A certificate from AWS Private CA is trusted by browsers on the internet by default',
          'A self-signed certificate is trusted by browsers once it is uploaded to ACM',
        ],
        why: 'Only public certificates created as exportable let the private key leave ACM; ordinary ACM public certificates, including all older ones, cannot be exported. A certificate from any public authority can be installed by hand, with renewal as the team’s job. Private CA and self-signed certificates are not chained to a root that browsers trust.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsd-secrets-sensitive-data-dev-certs',
    2,
    'A certificate is trusted because of who signed it. Ask who signed this one, and who would accept that.',
    [
      {
        key: 'local-https',
        question:
          'A developer needs HTTPS on `https://localhost:8443` to test secure cookies on a laptop. No one else will ever connect. What is the appropriate certificate?',
        correct: 'A self-signed certificate generated locally, accepted only on that laptop',
        wrong: [
          'An ACM public certificate requested for the domain name `localhost`',
          'The production certificate and private key, copied from the load balancer',
          'A KMS key whose key ID is entered as the certificate in the web server',
        ],
        why: 'For local development a certificate that the developer generates and signs is enough: the browser warns because no trusted authority signed it, and the developer accepts that on the one machine. No public authority issues certificates for `localhost`, production private keys must never be copied to laptops (and cannot be exported from ACM), and a KMS key is not a certificate.',
      },
      {
        key: 'openssl-command',
        difficulty: 3,
        question: 'A developer runs the command below. What does it produce?',
        code: plain(`openssl req -x509 -newkey rsa:2048 -nodes \\
  -keyout dev.key -out dev.crt -days 30 \\
  -subj "/CN=dev.local"`),
        correct:
          'A new private key without a passphrase and a self-signed certificate for `dev.local` valid for 30 days',
        wrong: [
          'A certificate signing request for `dev.local` that a public certificate authority must sign within 30 days',
          'A private key protected by a passphrase and a certificate that ACM renews every 30 days',
          'An SSH key pair for the host `dev.local` whose public half expires after 30 days',
        ],
        why: '`-x509` makes `openssl req` output a self-signed certificate instead of a signing request, `-newkey rsa:2048` creates the key, `-nodes` leaves the key file unencrypted, and `-days 30` sets the validity. It is fine for a development machine, but the key file is unprotected and nothing outside that machine trusts the certificate.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsd-secrets-sensitive-data-ssh-keys',
    1,
    'A key pair has a half that proves identity and a half that only checks the proof. Only one of them may leave the owner’s machine.',
    [
      {
        key: 'keygen-files',
        question:
          'A developer runs the command below to create a key for a development server. Which file may be shared with the server’s administrator?',
        code: plain(`ssh-keygen -t ed25519 -f ~/.ssh/dev_box -C "dev laptop"
# creates ~/.ssh/dev_box and ~/.ssh/dev_box.pub`),
        correct:
          '`dev_box.pub`, the public key, which the server stores to recognize the developer',
        wrong: [
          '`dev_box`, the private key, which the server stores to recognize the developer',
          'Both files, because the server needs the pair to complete the handshake',
          'Neither file, because SSH keys work only on the machine that created them',
        ],
        why: 'The `.pub` file is the public key: it goes into the server’s `authorized_keys` (or is imported as an EC2 key pair) and can be shared freely. The file without an extension is the private key; it stays on the laptop, ideally protected by a passphrase, because anyone who holds it can log in as the developer.',
      },
      {
        key: 'lost-private-key',
        difficulty: 3,
        question:
          'A developer created an EC2 key pair in the console for a test instance and has since lost the downloaded `.pem` file. Can the private key be downloaded again from AWS?',
        correct: 'No: AWS keeps only the public key, so a new key pair is needed for access',
        wrong: [
          'Yes: the private key can be downloaded again from the key pair’s page at any time',
          'Yes: the private key is kept in Secrets Manager under the key pair’s name',
          'No: but AWS Support can decrypt the stored private key for the account owner',
        ],
        why: 'When EC2 creates a key pair, the private key is shown or downloaded once and AWS stores only the public half. A lost private key cannot be recovered; the developer creates or imports a new key pair and adds its public key to the instance, or uses another access path. Nobody at AWS holds a copy.',
      },
    ],
  ),

  ...selectFamily(
    'awsd-secrets-sensitive-data-store-choice',
    2,
    'Both services store encrypted values behind IAM. They differ in what they do beyond storing: one of them changes the secret for you.',
    [
      {
        key: 'parameter-store-facts',
        question:
          'A team stores feature settings and a few third-party API keys in Systems Manager Parameter Store. Which statements are correct?',
        right: [
          'A `SecureString` parameter is stored encrypted with a KMS key',
          'Parameter Store does not rotate values itself; Secrets Manager offers built-in rotation',
        ],
        wrong: [
          'A `String` parameter is encrypted and can be read only with `kms:Decrypt`',
          'Parameter Store rotates every `SecureString` value once a month',
          'Parameters can be read without IAM permissions from inside the same VPC',
        ],
        why: 'Parameter Store holds plain `String` values and `SecureString` values encrypted with KMS, all read through IAM permissions. It has no rotation engine, which is the main reason to choose Secrets Manager for credentials that must change on a schedule. Being in a VPC never replaces IAM authorization.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsd-secrets-sensitive-data-cross-account',
    5,
    'Reading a secret takes two permissions: one on the secret and one on the key that encrypts it. Across accounts, each needs a policy that can name the other account.',
    [
      {
        key: 'aws-managed-key',
        question:
          'A role in account 111122223333 must read a secret that lives in account 123456789012. The secret’s resource policy is below, and the role’s identity policy allows `secretsmanager:GetSecretValue` on the secret. The call fails with an access error from KMS. The secret is encrypted with `aws/secretsmanager`. What is the fix?',
        code: json(`{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": { "AWS": "arn:aws:iam::111122223333:role/partner-sync" },
      "Action": "secretsmanager:GetSecretValue",
      "Resource": "*"
    }
  ]
}`),
        correct:
          'Encrypt the secret with a customer managed key and allow the role `kms:Decrypt` in that key’s policy',
        wrong: [
          'Allow `kms:Decrypt` on `aws/secretsmanager` in the identity policy of the role in account 111122223333',
          'Add `kms:Decrypt` to the `Action` list of the secret’s resource policy shown above',
          'Replicate the secret to another Region, where the AWS managed key is shared between accounts',
        ],
        why: 'The secret’s resource policy admits the role, but decrypting the value also requires the KMS key. An AWS managed key can be used only inside its own account and its policy cannot be edited, so no change on the caller’s side helps. The secret must use a customer managed key whose key policy allows the external role to decrypt.',
      },
    ],
  ),

  ...selectFamily(
    'awsd-secrets-sensitive-data-versions',
    3,
    'A secret keeps several versions, told apart by staging labels. Rotation moves the labels; it does not overwrite values in place.',
    [
      {
        key: 'staging-labels',
        question:
          'A secret in Secrets Manager has completed several successful rotations. Which statements about its versions are correct?',
        right: [
          '`GetSecretValue` without a version argument returns the version labeled `AWSCURRENT`',
          'The value that was current before the latest rotation carries the label `AWSPREVIOUS`',
        ],
        wrong: [
          '`GetSecretValue` without a version argument returns the version labeled `AWSPENDING`',
          'A rotation overwrites the single stored value, so the earlier value is gone at once',
          'Applications must pass the newest version ID, which changes with each rotation',
        ],
        why: 'Applications ask for the secret by name and receive `AWSCURRENT`. During a rotation the new value is created as `AWSPENDING`; when rotation finishes, that version becomes `AWSCURRENT` and the old one becomes `AWSPREVIOUS`. Because the labels move, code never needs to track version IDs.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsd-secrets-sensitive-data-rotation',
    4,
    'A rotation function works in four steps: create the new value, set it in the service, test it, finish. Find the step that failed and what state it leaves behind.',
    [
      {
        key: 'set-step-fails',
        question:
          'A rotation Lambda function for a database password logs the lines below, and rotation is reported as failed. The applications still connect normally. What is the state of the secret, and what is the likely fix?',
        code: plain(`[INFO] step=createSecret  token=6b1f...  put new version with stage AWSPENDING
[INFO] step=setSecret     token=6b1f...  connecting to orders-db.cluster-c9x2.us-east-1.rds.amazonaws.com:5432
[ERROR] step=setSecret    token=6b1f...  connection timed out after 30s`),
        correct:
          'A pending version exists but `AWSCURRENT` is unchanged; the function needs a network path to the database',
        wrong: [
          'The new password is `AWSCURRENT` but the database kept the old one; the applications must be restarted',
          'The secret was deleted when the step failed; it must be restored from the `AWSPREVIOUS` version',
          'The database has the new password but the secret has not; the function needs `kms:Decrypt`',
        ],
        why: '`createSecret` stored a new value under `AWSPENDING`. `setSecret`, which changes the password in the database, could not connect, so neither the database nor `AWSCURRENT` changed and applications are unaffected. A timeout points at networking: the function must run in subnets with a route and security group rule to the database, and be able to reach Secrets Manager.',
      },
      {
        key: 'stale-in-memory',
        difficulty: 5,
        question:
          'Containers read a database password from Secrets Manager once at startup and keep it in memory for weeks. Since a 30-day rotation that changes the password of the same database user was enabled, the containers fail to authenticate after each rotation until they are restarted. Rotation must stay on. What is the best fix?',
        correct:
          'Cache the secret with a refresh interval, and on an authentication failure fetch it again and reconnect',
        wrong: [
          'Request the version labeled `AWSPREVIOUS`, which keeps working for the life of the container',
          'Copy the password into an environment variable at deployment so that it stops changing',
          'Call `GetSecretValue` before every single query so that the password is always current',
        ],
        why: 'A value read once is stale after the first rotation. A client-side cache that refreshes periodically, plus a retry that re-reads the secret when the database rejects the login, lets long-running processes follow rotation without restarts. The previous password of the same user stops working, an environment variable is just as stale, and fetching per query adds latency, cost and throttling.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsd-secrets-sensitive-data-retrieval',
    3,
    'Compare what the call asked for with what came back: was decryption requested, and may the caller use the key?',
    [
      {
        key: 'securestring-ciphertext',
        question:
          'A function reads a `SecureString` parameter with the call below and then fails to log in to the database: the value it received is a long unreadable string, not the password. What is wrong?',
        code: plain(
          `value = ssm.get_parameter(Name="/payments/prod/db-password")["Parameter"]["Value"]`,
        ),
        correct: 'The call must pass `WithDecryption=True`, or the encrypted value is returned',
        wrong: [
          'The call must use `get_secret_value`, because parameters cannot hold passwords',
          'The parameter name must end in `/plaintext` to return the decrypted value',
          'The value is Base64 and must be decoded twice before it becomes readable',
        ],
        why: '`GetParameter` returns a `SecureString` in its encrypted form unless decryption is requested with `WithDecryption`; the caller then also needs permission to use the KMS key. Parameter Store can hold secrets as `SecureString`, and there is no naming convention that triggers decryption.',
      },
    ],
  ),

  ...selectFamily(
    'awsd-secrets-sensitive-data-read-permissions',
    3,
    'Least privilege for reading one secret means the read action on that secret, plus use of the key that encrypts it, and nothing wider.',
    [
      {
        key: 'one-secret',
        question:
          'A Lambda function must read one secret, `prod/ledger/db`, which is encrypted with a customer managed KMS key in the same account. Which permissions should its execution role get for least privilege?',
        right: [
          '`secretsmanager:GetSecretValue` on the ARN of that secret',
          '`kms:Decrypt` on the customer managed key',
        ],
        wrong: [
          '`secretsmanager:*` on all secrets in the account',
          '`kms:Encrypt` on the customer managed key',
          '`secretsmanager:PutSecretValue` on the ARN of that secret',
        ],
        why: 'Reading a secret needs the read action on that one secret and, because the value is encrypted with a customer managed key, permission to decrypt with that key. A wildcard exposes every secret in the account, and writing or encrypting is not part of reading a value.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsd-secrets-sensitive-data-env-vars',
    3,
    'List everyone and everything that can see the value where it is placed: the template, the repository, the console, the deployment history.',
    [
      {
        key: 'password-in-template',
        question:
          'A SAM template in the team’s Git repository contains the fragment below. What is the main problem, and the better approach?',
        code: yaml(`LedgerFunction:
  Type: AWS::Serverless::Function
  Properties:
    Handler: app.handler
    Runtime: python3.13
    Environment:
      Variables:
        DB_HOST: ledger-db.internal.example.com
        DB_PASSWORD: "Vx9!tR2#qLm8"`),
        correct:
          'The password is readable in the repository and the function configuration; store it in Secrets Manager and pass only its name',
        wrong: [
          'The password is too short for a Lambda environment variable; store a longer one in the same place',
          'Environment variables are public on the internet; move the password into the handler’s source code',
          'The password slows down cold starts; move it into a Lambda layer shared by all the functions',
        ],
        why: 'A literal secret in a template is visible to everyone with access to the repository, the deployed template and the function’s configuration, and it cannot be rotated without a deployment. The function should receive only the secret’s name or ARN and read the value at run time with its execution role. Source code and layers are no more private than the template.',
      },
    ],
  ),

  ...selectFamily(
    'awsd-secrets-sensitive-data-logging',
    4,
    'Separate two things: not writing sensitive values at all, and hiding the ones that slip through. Encryption at rest does neither for someone allowed to read the log.',
    [
      {
        key: 'event-dump',
        question:
          'A checkout function logs its whole input with the line below. The log group now contains card numbers and `Authorization` headers. Which measures address the problem?',
        code: plain(`def handler(event, context):
    print(json.dumps(event))   # for debugging
    ...`),
        right: [
          'Log only an explicit list of non-sensitive fields instead of the whole event',
          'Add a CloudWatch Logs data protection policy that masks card numbers as a safety net',
        ],
        wrong: [
          'Encrypt the log group with a KMS key, which masks the values for everyone who reads it',
          'Base64-encode the event before printing it, which makes the values unreadable',
          'Shorten the retention period to one day, which keeps the values out of the log group',
        ],
        why: 'The first line of defense is not logging sensitive data: write selected fields, never whole requests. A data protection policy then masks patterns such as card numbers that slip through. Encrypting the log group protects the stored bytes, but authorized readers still see the values; Base64 is trivially reversed, and short retention still exposes the data while it is retained.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsd-secrets-sensitive-data-macie',
    2,
    'Start from where the data is stored. The discovery service in the options inspects one specific storage service.',
    [
      {
        key: 'find-in-s3',
        question:
          'A company has hundreds of S3 buckets filled by many teams. The security team asks the developers which buckets contain personal data such as names with passport numbers. Which service finds this out?',
        correct: 'Amazon Macie, which inspects S3 objects and reports sensitive data findings',
        wrong: [
          'AWS Certificate Manager, which inspects the certificates of each bucket',
          'AWS Secrets Manager, which scans buckets for stored personal data',
          'Amazon Cognito, which lists the users whose data is in each bucket',
        ],
        why: 'Macie is the data discovery service for Amazon S3: it uses managed data identifiers (and custom ones the team defines) to detect personal, financial and credential data in objects and produces findings per bucket and object. ACM handles certificates, Secrets Manager stores secrets it is given, and Cognito manages application users.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsd-secrets-sensitive-data-log-masking',
    3,
    'A data protection policy acts on log events as they are ingested, and one IAM permission decides who may see the original values.',
    [
      {
        key: 'read-policy',
        question:
          'A log group has the data protection policy below. An engineer without any special permission runs a CloudWatch Logs Insights query over new events that contain customer email addresses. What does the engineer see?',
        code: json(`{
  "Name": "mask-contact-data",
  "Version": "2021-06-01",
  "Statement": [
    {
      "Sid": "audit",
      "DataIdentifier": ["arn:aws:dataprotection::aws:data-identifier/EmailAddress"],
      "Operation": { "Audit": { "FindingsDestination": {} } }
    },
    {
      "Sid": "redact",
      "DataIdentifier": ["arn:aws:dataprotection::aws:data-identifier/EmailAddress"],
      "Operation": { "Deidentify": { "MaskConfig": {} } }
    }
  ]
}`),
        correct: 'The events, with each email address replaced by masking characters',
        wrong: [
          'The events in full, because masking applies only to exported log data',
          'No events, because events containing an email address are deleted on arrival',
          'An access error, because the policy blocks queries on this log group',
        ],
        why: 'The `Deidentify` statement masks every match of the listed data identifiers wherever the events are read: the console, Logs Insights, metric filters and subscription filters. The events themselves are kept and remain queryable. Only principals with the `logs:Unmask` permission can ask to see the original values.',
      },
      {
        key: 'older-events',
        difficulty: 4,
        question:
          'A team adds a data protection policy that masks email addresses to an existing log group. The next day, engineers still see email addresses in clear text in events from last week, while today’s events are masked. Why?',
        correct:
          'Masking is applied when events are ingested, so events from before the policy stay unmasked',
        wrong: [
          'Masking needs a day to spread to older events, and they will be masked soon',
          'Masking covers only the most recent log stream of a log group',
          'Masking is switched off for events older than the retention period',
        ],
        why: 'Sensitive data is detected and masked at ingestion. Events that were already in the log group when the policy was created are not processed again, so they remain readable. For those, the team must limit access to the old data or let retention expire it; the policy protects what arrives from now on.',
      },
      {
        key: 'unmask-role',
        difficulty: 5,
        question:
          'All engineers query an application log group. Requirements: customer email addresses must be hidden from them; a small fraud team must be able to see the original values in the same logs; and the subscription filter that archives the logs must not receive the addresses in clear text. Which design meets all three?',
        correct:
          'One log group with a data protection policy, and `logs:Unmask` granted only to the fraud team’s role',
        wrong: [
          'Two log groups written by the application, one with addresses for the fraud team and one without for everyone else',
          'One log group encrypted with a KMS key, with `kms:Decrypt` on that key denied to every engineer outside the fraud team',
          'One log group scanned by Amazon Macie every night, with its findings shared only with the fraud team’s role',
        ],
        why: 'A data protection policy masks matches at every egress point, including subscription filters, so the archive receives masked data, while principals with `logs:Unmask` can view the originals. Writing two copies doubles the sensitive data and its paths, denying key use stops other engineers from reading the logs at all, and Macie examines S3 objects, not log groups.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsd-secrets-sensitive-data-comprehend',
    2,
    'Free text needs a service that understands language. Then look at what the response contains: locations of entities, or rewritten text.',
    [
      {
        key: 'detect-in-text',
        question:
          'A support application receives free-text messages from customers. Before storing a message, the code must find out whether it contains personal data such as names, addresses or card numbers. Which service call fits?',
        correct:
          'Amazon Comprehend `DetectPiiEntities`, which returns the PII entities found in the text',
        wrong: [
          'Amazon Macie `CreateClassificationJob`, which scans the message as it is typed',
          'AWS KMS `Encrypt`, which reports the sensitive words that it encrypted',
          'AWS Secrets Manager `GetSecretValue`, which returns the secrets in the text',
        ],
        why: 'Amazon Comprehend analyzes natural-language text and can detect PII entities in a document synchronously, which suits a check inside application code. Macie works on objects already stored in S3 through jobs, not on text in a request. KMS encrypts bytes without understanding them, and Secrets Manager only returns secrets it stores.',
      },
      {
        key: 'offsets-not-redaction',
        difficulty: 4,
        question:
          'A service calls `DetectPiiEntities` on each chat message and receives responses like the one below. It must store the message with the personal data removed, in real time. What must the code do?',
        code: json(`{
  "Entities": [
    { "Type": "NAME", "Score": 0.99, "BeginOffset": 9, "EndOffset": 21 },
    { "Type": "PHONE", "Score": 0.98, "BeginOffset": 44, "EndOffset": 56 }
  ]
}`),
        correct:
          'Replace the characters between each `BeginOffset` and `EndOffset` in its own copy of the text',
        wrong: [
          'Read the redacted message from a `RedactedText` field that the same response also contains',
          'Call `DetectPiiEntities` a second time with the offsets to receive the masked text back',
          'Send the offsets to AWS KMS, which removes those characters from the stored message',
        ],
        why: 'The synchronous call returns only where each entity is, its type and a confidence score; it does not rewrite the text. The application applies the offsets to its own string (and can ignore low scores). Comprehend produces redacted copies only through asynchronous jobs over documents in S3, which does not fit a real-time path.',
      },
    ],
  ),

  ...selectFamily(
    'awsd-secrets-sensitive-data-limit-access',
    4,
    'Look for controls that still hold if someone is later given a broad read permission by mistake: an explicit deny, and a key that most roles may not use.',
    [
      {
        key: 'phi-prefix',
        question:
          'Lab results with health information are stored under `results/` in an S3 bucket that many roles can read. Only the role `clinical-api` may read those objects, even if another role is later given `s3:GetObject` on the whole bucket by mistake. Which measures enforce this?',
        right: [
          'A bucket policy that denies `s3:GetObject` on `results/*` unless `aws:PrincipalArn` is the `clinical-api` role',
          'SSE-KMS for those objects with a dedicated customer managed key that only `clinical-api` may use to decrypt',
        ],
        wrong: [
          'An Amazon Macie job on the bucket, which blocks downloads of objects that contain health data',
          'S3 Versioning on the bucket, which hides the current version from the other roles',
          'A prefix name that is hard to guess, which keeps the other roles from finding the objects',
        ],
        why: 'An explicit deny in the bucket policy overrides any allow given elsewhere, and a dedicated KMS key adds a second requirement that broad S3 permissions do not satisfy: without `kms:Decrypt` the object cannot be read. Macie reports what it finds but does not block access, versioning is about object history, and an obscure name is not access control.',
      },
    ],
  ),
];

/** Question families by skill id. */
export const identityEncryptionQuestions: Readonly<Record<string, readonly QuestionSource[]>> = {
  'awsd-authentication': authentication,
  'awsd-iam-access': iamAccess,
  'awsd-encryption': encryption,
  'awsd-secrets-sensitive-data': secretsSensitiveData,
};
