import type { LessonSource } from '@pracstack/content-model';
import { doc, json, text, yaml } from '../../helpers';

const VERSIONS = 'AWS services and exam guide DVA-C03 as of December 2026';

const authenticationLesson: LessonSource = {
  skillId: 'awsd-authentication',
  version: 1,
  versions: VERSIONS,
  summary:
    'How an application signs its users in with Amazon Cognito and external identity providers, what the resulting tokens mean, how an API checks them, and how permissions are narrowed to one user’s own data.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'Authentication answers “who is this?”; authorization answers “what may they do?”. For the people who use your application, AWS gives you Amazon Cognito, which has two separate parts that are easy to confuse. A user pool is a user directory: it stores accounts, runs sign-up, sign-in, recovery and multi-factor authentication, and hands back signed tokens. An identity pool does not sign anyone in. It takes proof of a sign-in (a token from a user pool or another provider) and exchanges it for temporary AWS credentials tied to an IAM role, so that code on a phone or in a browser can call AWS services directly.',
    },
    {
      kind: 'list',
      items: [
        'Need accounts, passwords, sign-in pages, tokens for your own API: a user pool.',
        'Need the signed-in (or guest) user to call S3, DynamoDB or another AWS service with the SDK: an identity pool.',
        'Need both: sign in with the user pool, then give the user pool’s ID token to the identity pool.',
      ],
    },
    {
      kind: 'diagram',
      mermaid: `sequenceDiagram
  participant App
  participant UP as User pool
  participant IP as Identity pool
  participant S3 as Amazon S3
  App->>UP: sign in (password, MFA or external provider)
  UP-->>App: ID token, access token, refresh token
  App->>IP: ID token in the logins map
  IP-->>App: temporary AWS credentials for a role
  App->>S3: request signed with those credentials`,
      caption:
        'The app signs in at the user pool and receives three tokens. It passes the ID token to the identity pool, which returns temporary AWS credentials for an IAM role, and the app uses them to call Amazon S3.',
    },
    {
      kind: 'paragraph',
      text: 'A successful sign-in returns three tokens. The ID token is a JSON web token (JWT) that describes the user: a unique `sub`, the email address, group membership, custom attributes. The access token is a JWT that says what the bearer may do, expressed as scopes, and it is the one meant for calling APIs. The refresh token is an opaque string that only the user pool can read; the app presents it to get new ID and access tokens when the old ones expire. ID and access tokens are short-lived (each app client sets them between 5 minutes and 1 day), while a refresh token lasts 30 days unless the app client sets another value between 60 minutes and 10 years. A short access token limits what a stolen token is worth, and the refresh token decides how long a session can go on without a new sign-in.',
    },
    {
      kind: 'paragraph',
      text: 'Federation means that someone else performs the authentication and you trust the result. A user pool can federate with social providers and with any SAML 2.0 or OpenID Connect (OIDC) provider, such as a company directory. The user is redirected to that provider, the user pool receives a signed assertion or token, creates or updates a linked profile, and then issues its own tokens. Your backend therefore verifies one token format, whichever provider a user chose. Cognito can also host the sign-in pages for you: adding a domain to the user pool turns on managed login (the successor of the hosted UI), a set of ready-made pages plus standard OAuth 2.0 endpoints that your app uses through redirects.',
    },
    {
      kind: 'note',
      tone: 'warning',
      text: 'A JWT is only base64url-encoded JSON with a signature. Anyone can read it and anyone can forge the readable part. Never act on a claim before the signature has been verified against the issuer’s public keys.',
    },
  ],
  concepts: [
    {
      term: 'Verifying a token',
      text: 'An API that receives a JWT checks, in order: the signature, using the public key from the user pool’s JWKS document whose `kid` matches the token header; `exp`, so expired tokens are refused; `iss`, which must be the URL of your user pool; `token_use`, which is `id` or `access`; and the app client the token was issued for. That last value is in `aud` for an ID token but in `client_id` for an access token, which has no `aud` claim.',
    },
    {
      term: 'API Gateway authorizers',
      text: 'API Gateway can do the checking before your code runs. A Cognito user pool authorizer (REST APIs) validates user pool tokens. A JWT authorizer validates tokens from any OIDC-compliant issuer by configuration: you give it the issuer URL and the accepted audiences. A Lambda authorizer runs your own function, which returns an IAM policy; use it when the credential is not a standard JWT or the decision needs a lookup. The `TOKEN` type receives one header; the `REQUEST` type receives headers, query strings and context together.',
    },
    {
      term: 'Scopes decide which token a user pool authorizer expects',
      text: 'On a REST API method with a user pool authorizer and no authorization scopes, API Gateway treats the incoming token as an ID token. As soon as scopes are listed on the method, it expects an access token and requires one of those scopes in the token’s `scope` claim. A JWT authorizer on an HTTP API works the same way with route scopes.',
    },
    {
      term: 'Identity pool roles',
      text: 'An identity pool has a role for authenticated identities and, if guest access is on, a separate role for unauthenticated ones. Each role’s trust policy names `cognito-identity.amazonaws.com` as a federated principal and must pin the `aud` condition to the identity pool ID; an `amr` condition then admits `authenticated` or `unauthenticated` identities. When user pool groups carry IAM roles, the identity pool can instead choose the role from the token (`cognito:preferred_role`), giving different groups different AWS permissions.',
    },
    {
      term: 'Policy variables and fine-grained access',
      text: 'Thousands of users share one authenticated role, so the role’s policy must tell them apart. A policy variable is a placeholder that IAM fills in per request. `${cognito-identity.amazonaws.com:sub}` becomes the caller’s identity ID, which lets one policy grant each user a private S3 prefix. In DynamoDB the condition key `dynamodb:LeadingKeys` restricts a request to items whose partition key equals a given value, such as that same identity ID.',
    },
    {
      term: 'Multi-factor authentication',
      text: 'MFA adds something the user has to something the user knows. A user pool can set MFA to off, optional or required, with authenticator apps (TOTP), SMS or email codes as factors. With threat protection, adaptive authentication can demand MFA only for risky sign-ins, which needs the optional setting. For federated users the external provider is responsible for any second factor. In IAM, the condition key `aws:MultiFactorAuthPresent` lets a policy require that temporary credentials were obtained with MFA.',
    },
    {
      term: 'Authorization code and implicit grants',
      text: 'Through managed login an app starts sign-in with a redirect to `/oauth2/authorize`. With `response_type=code` the callback receives a one-time code that the app exchanges for tokens at the token endpoint; this is the recommended flow. With `response_type=token` (the implicit grant) the tokens themselves arrive in the URL fragment, where they are easier to leak. The callback URL must be registered on the app client.',
    },
  ],
  examples: [
    {
      title: 'Reading a decoded ID token',
      goal: 'Decide whether a backend should accept this token as proof of identity for the app client `2k7m9p1r3t5v7x9z1b3d5f7h9j`.',
      code: json(`{
  "sub": "b2f1c6de-8a0e-4c37-a6c0-9d3e5f7a1b2c",
  "iss": "https://cognito-idp.ap-southeast-2.amazonaws.com/ap-southeast-2_Yt6Bn3WqR",
  "aud": "2k7m9p1r3t5v7x9z1b3d5f7h9j",
  "token_use": "id",
  "email": "dana@example.org",
  "cognito:groups": ["editors"],
  "auth_time": 1798790400,
  "exp": 1798794000
}`),
      steps: [
        'First the signature: fetch the JWKS from the `iss` URL plus `/.well-known/jwks.json`, pick the key whose `kid` is in the token header, and verify. Without this step nothing below can be trusted.',
        '`iss` names the expected user pool and `token_use` is `id`, so this is an ID token from the right directory.',
        '`aud` equals the app client ID. If this were an access token, the same value would sit in `client_id`.',
        '`exp` is one hour after `auth_time`; the backend compares it with the current time and refuses the token afterwards.',
        'Only now are `email` and `cognito:groups` usable, for example to show the user’s name or to allow an editors-only action.',
      ],
    },
    {
      title: 'A JWT authorizer with scopes on an HTTP API',
      goal: 'Let API Gateway reject requests without a valid access token that carries the `inventory/write` scope.',
      code: yaml(`StockAuthorizer:
  Type: AWS::ApiGatewayV2::Authorizer
  Properties:
    ApiId: !Ref StockApi
    AuthorizerType: JWT
    IdentitySource:
      - $request.header.Authorization
    JwtConfiguration:
      Issuer: https://cognito-idp.ap-southeast-2.amazonaws.com/ap-southeast-2_Yt6Bn3WqR
      Audience:
        - 2k7m9p1r3t5v7x9z1b3d5f7h9j
        - 6c8e0g2i4k6m8o0q2s4u6w8y0a

AdjustStockRoute:
  Type: AWS::ApiGatewayV2::Route
  Properties:
    ApiId: !Ref StockApi
    RouteKey: POST /stock/adjustments
    AuthorizationType: JWT
    AuthorizerId: !Ref StockAuthorizer
    AuthorizationScopes:
      - inventory/write`),
      steps: [
        '`Issuer` tells API Gateway where to find the signing keys and which `iss` to require.',
        '`Audience` lists every app client that may call the API. A token for a client that is not listed is refused, even though it comes from the same user pool.',
        'Because the route has `AuthorizationScopes`, the token must be an access token whose `scope` claim includes `inventory/write`. An ID token has no scopes and fails.',
        'No function runs for any of this, and the verified claims are passed on to the integration.',
      ],
    },
    {
      title: 'One role, a private folder and private items per user',
      goal: 'Write the policy for an identity pool’s authenticated role so that each user reaches only their own files and rows.',
      code: json(`{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "OwnFolder",
      "Effect": "Allow",
      "Action": ["s3:GetObject", "s3:PutObject"],
      "Resource": "arn:aws:s3:::field-reports/private/\${cognito-identity.amazonaws.com:sub}/*"
    },
    {
      "Sid": "OwnRows",
      "Effect": "Allow",
      "Action": ["dynamodb:GetItem", "dynamodb:Query", "dynamodb:UpdateItem"],
      "Resource": "arn:aws:dynamodb:ap-southeast-2:111122223333:table/Drafts",
      "Condition": {
        "ForAllValues:StringEquals": {
          "dynamodb:LeadingKeys": ["\${cognito-identity.amazonaws.com:sub}"]
        }
      }
    }
  ]
}`),
      steps: [
        'Every signed-in user assumes this same role; the variable is replaced with that user’s identity ID when a request is evaluated.',
        'The identity ID is issued by the identity pool and looks like a Region followed by a UUID. It is not the `sub` claim of the user pool token, so the app must build object keys and partition keys from the identity ID.',
        'The DynamoDB condition compares the partition key values in the request with the identity ID. A `Query` on the user’s own partition passes; a request that names another partition does not.',
        '`Scan` is deliberately absent: it reads across partitions and cannot be limited this way.',
      ],
    },
    {
      title: 'Requiring MFA before a sensitive role can be assumed',
      goal: 'Allow people in the account to assume a production role only when they authenticated with MFA.',
      code: json(`{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": { "AWS": "arn:aws:iam::111122223333:root" },
      "Action": "sts:AssumeRole",
      "Condition": {
        "Bool": { "aws:MultiFactorAuthPresent": "true" }
      }
    }
  ]
}`),
      steps: [
        'This is a trust policy: it decides who may assume the role. The account principal delegates the decision to identity policies in the account, and the condition adds a requirement.',
        'The condition admits only requests that were authenticated with MFA. A related key, `aws:MultiFactorAuthAge`, can additionally limit how long ago that happened.',
        'A caller satisfies it by passing the MFA device’s serial number and a current code to `AssumeRole`, or by using a session that was itself created with MFA.',
        'The key is absent from requests signed with long-term access keys. An allow that tests for `true` is safe, because an absent key never matches. A deny that tests for `false` needs `BoolIfExists`, or such requests slip past it.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Expecting an identity pool to sign users in',
      text: 'An identity pool has no passwords, no sign-up and no sign-in pages. It only exchanges an existing proof of identity for AWS credentials. Equally, a user pool on its own never yields AWS credentials: its tokens are for your API, not for S3 or DynamoDB.',
    },
    {
      title: 'Sending the wrong token',
      text: 'Using an ID token where scopes are enforced gives a 401, because scopes live in the access token. Giving the identity pool an access token fails too: the logins map wants the ID token. The refresh token goes nowhere except back to the user pool.',
    },
    {
      title: 'Trusting a decoded token',
      text: 'Decoding a JWT is not verifying it. Code that reads `email` or `cognito:groups` from an unverified token can be fooled by anyone who edits the payload. Verify the signature, issuer, expiry, token type and client first, or let an API Gateway authorizer do it.',
    },
    {
      title: 'A cached Lambda authorizer policy that is too narrow',
      text: 'When result caching is on, API Gateway reuses the policy your authorizer returned for later requests with the same token, without calling the function. A policy that allows only the ARN of the method that triggered it will deny the user’s next call to a different method. Return a policy that covers everything the caller may invoke.',
      wrong: text(`Resource: event.methodArn`),
      right: text(`Resource: [
  'arn:aws:execute-api:REGION:ACCOUNT:API_ID/STAGE/GET/tickets',
  'arn:aws:execute-api:REGION:ACCOUNT:API_ID/STAGE/POST/tickets'
]`),
    },
    {
      title: 'Giving guests the signed-in role',
      text: 'Unauthenticated identities are anyone on the internet. They need their own role with minimal permissions and a trust policy that admits only `unauthenticated` identities of your identity pool. Reusing the authenticated role, or removing its `amr` condition to make that work, hands every visitor the permissions of a signed-in user.',
    },
  ],
  docs: [
    doc(
      'Amazon Cognito: Understanding user pool JSON web tokens',
      'https://docs.aws.amazon.com/cognito/latest/developerguide/amazon-cognito-user-pools-using-tokens-with-identity-providers.html',
    ),
    doc(
      'Amazon Cognito: Verifying JSON web tokens',
      'https://docs.aws.amazon.com/cognito/latest/developerguide/amazon-cognito-user-pools-using-tokens-verifying-a-jwt.html',
    ),
    doc(
      'Amazon Cognito: IAM roles for identity pools',
      'https://docs.aws.amazon.com/cognito/latest/developerguide/iam-roles.html',
    ),
    doc(
      'Amazon Cognito: User pool sign-in with third-party identity providers',
      'https://docs.aws.amazon.com/cognito/latest/developerguide/cognito-user-pools-identity-federation.html',
    ),
    doc(
      'Amazon Cognito: Adding MFA to a user pool',
      'https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-settings-mfa.html',
    ),
    doc(
      'API Gateway: Control access to HTTP APIs with JWT authorizers',
      'https://docs.aws.amazon.com/apigateway/latest/developerguide/http-api-jwt-authorizer.html',
    ),
    doc(
      'API Gateway: Use Lambda authorizers',
      'https://docs.aws.amazon.com/apigateway/latest/developerguide/apigateway-use-lambda-authorizer.html',
    ),
  ],
};

const iamAccessLesson: LessonSource = {
  skillId: 'awsd-iam-access',
  version: 1,
  versions: VERSIONS,
  summary:
    'How code obtains AWS credentials without long-lived keys, how requests are signed, which policies a call needs, how to assume a role in code, and how presigned and signed URLs lend access for a limited time.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'Every request to an AWS service API must be signed with credentials. Your code rarely handles this itself: you create an SDK client, and the SDK finds credentials and signs each request. Knowing where it looks, and in which order, explains most “works on my machine” surprises. The search is called the default credential provider chain. The SDK checks a list of sources and stops at the first one that has credentials; it never combines sources.',
    },
    {
      kind: 'list',
      items: [
        'Credentials passed in code when the client is created (highest precedence).',
        'Environment variables such as `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` and `AWS_SESSION_TOKEN`.',
        'The shared `config` and `credentials` files: named profiles, including IAM Identity Center profiles and profiles that assume a role.',
        'The container credential provider: the task role of an Amazon ECS task (or the role of an Amazon EKS workload).',
        'The instance metadata service: the role in an EC2 instance profile.',
      ],
    },
    {
      kind: 'paragraph',
      text: 'The exact list differs slightly between SDKs, but the idea is the same everywhere: explicit beats implicit, and the role attached to the compute is the last resort that should usually win because nothing else is set. On AWS compute you want exactly that. A Lambda function has an execution role, an ECS task has a task role, and an EC2 instance has an instance profile; each delivers temporary credentials that the SDK refreshes on its own. On a laptop, an IAM Identity Center profile (`aws configure sso`, then `aws sso login`) gives short-lived credentials without any stored secret key.',
    },
    {
      kind: 'paragraph',
      text: 'Signing uses Signature Version 4 (SigV4). The SDK builds a canonical form of the request (method, path, query, selected headers, a hash of the body, a timestamp), derives a signing key from the secret access key, the date, the Region and the service name, and attaches the resulting signature. AWS repeats the calculation. A match proves that the sender holds the secret and that the request was not changed on the way, without the secret ever being sent. Because the timestamp is signed, a machine whose clock is wrong produces signatures that AWS refuses.',
    },
    {
      kind: 'note',
      tone: 'tip',
      text: 'When code behaves as if it had the wrong permissions, first find out who it is: `aws sts get-caller-identity` (or the same SDK call) returns the ARN of the principal behind the current credentials.',
    },
  ],
  concepts: [
    {
      term: 'Identity policies and resource policies',
      text: 'An identity-based policy is attached to a user or role and says what that principal may do. A resource-based policy is attached to a resource (a bucket, a queue, a key, a function) and has a `Principal` element saying who may act on it. In one account, an allow in either is normally enough. Across accounts both sides must allow. AWS services that deliver to your resources, such as EventBridge sending to a queue, appear as service principals in resource policies.',
    },
    {
      term: 'Trust policies and passing a role',
      text: 'A role has two kinds of policy. Its trust policy is a resource-based policy that says who may assume it: a service principal such as `lambda.amazonaws.com`, another account, or a federated provider. Its permission policies say what the role can do. Separately, whoever configures a service to use a role needs `iam:PassRole` on that role, so that people cannot hand services a role more powerful than they are allowed to use.',
    },
    {
      term: 'Assuming a role',
      text: '`sts:AssumeRole` returns an access key ID, a secret access key, a session token and an expiry. Nothing else changes: your code must create clients from those values. The caller needs permission to call `sts:AssumeRole` on the role, and the role must trust the caller. A third party that serves many customers should also be given an external ID, checked with the `sts:ExternalId` condition, so that it cannot be tricked into using your role for someone else (the confused deputy problem).',
    },
    {
      term: 'Session duration and role chaining',
      text: 'A request to assume a role may ask for a duration from 15 minutes up to the role’s maximum session duration, which is one hour unless it has been raised (up to 12 hours). Asking for more than the maximum fails. When the caller is already using role credentials, which is called role chaining, the new session is limited to one hour regardless of the role’s setting.',
    },
    {
      term: 'Session policies',
      text: 'An optional policy passed to `AssumeRole` narrows the session: the effective permissions are the intersection of the role’s policies and the session policy. It can never add permissions. A service can use this to issue credentials for one tenant or one job from a single shared role.',
    },
    {
      term: 'S3 presigned URLs',
      text: 'A presigned URL is an S3 request whose SigV4 signature is carried in the query string. It allows one HTTP method on one object until it expires, with the permissions of the principal that signed it. Creating it is a local calculation: S3 is not contacted and permissions are checked only when the URL is used. It is a bearer token, reusable until expiry. It also stops working when the signing credentials expire, so a URL signed with role credentials cannot outlive the role session. Only an IAM user’s long-term key can sign URLs for the maximum of seven days.',
    },
    {
      term: 'CloudFront signed URLs and signed cookies',
      text: 'CloudFront restricts private content with its own signatures. You create a key pair, upload the public key to a trusted key group on the distribution, and sign with the private key in your application; IAM credentials are not involved. A signed URL covers an individual file and works for clients without cookies. Signed cookies cover many files and leave URLs unchanged. A canned policy sets only an expiry for one URL; a custom policy can add a start time, an IP range and wildcard paths.',
    },
  ],
  examples: [
    {
      title: 'Which credentials will this client use?',
      goal: 'Predict the principal for one line of code in three environments.',
      code: text(`client = boto3.client("sqs")      # no credentials in code

Environment A: developer laptop
  AWS_PROFILE=dev-sandbox         # an IAM Identity Center profile, signed in today

Environment B: ECS task
  task role = warehouse-task-role
  no AWS_* credential variables set

Environment C: ECS task
  task role = warehouse-task-role
  AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY set in the container definition`),
      steps: [
        'A: nothing in code and no key variables, so the chain reaches the shared configuration and uses the cached Identity Center credentials for `dev-sandbox`.',
        'B: no code values, no environment keys, no profile; the container provider supplies the task role’s temporary credentials. This is the intended production path.',
        'C: the environment variables are found before the container provider, so the access key is used and the task role is ignored. If that key is old or weaker than the role, calls fail in ways that look like a role problem.',
        'The same source code is right for all three. The fix for C is to delete the variables, not to change the code.',
      ],
    },
    {
      title: 'Cross-account access by assuming a role',
      goal: 'Let a role in account 444455556666 put objects into a bucket owned by account 111122223333, through a role in the bucket’s account.',
      code: json(`{
  "TrustPolicyOfUploadRoleIn111122223333": {
    "Version": "2012-10-17",
    "Statement": [
      {
        "Effect": "Allow",
        "Principal": { "AWS": "arn:aws:iam::444455556666:role/render-worker" },
        "Action": "sts:AssumeRole",
        "Condition": { "StringEquals": { "sts:ExternalId": "render-7Qm2Lx" } }
      }
    ]
  },
  "IdentityPolicyOfRenderWorkerIn444455556666": {
    "Version": "2012-10-17",
    "Statement": [
      {
        "Effect": "Allow",
        "Action": "sts:AssumeRole",
        "Resource": "arn:aws:iam::111122223333:role/upload-role"
      }
    ]
  }
}`),
      steps: [
        'The role being assumed lives where the resource is. Its trust policy names the calling role and, because the caller is an outside party, requires an agreed external ID.',
        'The calling role’s own account must also allow the `AssumeRole` call. Across accounts, one side alone is never enough.',
        'In code, the worker calls `AssumeRole` with the role ARN, a session name and the external ID, then builds its S3 client from the three returned values.',
        'The worker’s original role is itself a role session, so this is role chaining: the new session lasts at most one hour and must be requested again for longer jobs.',
        'What the session can do in the bucket is decided by the permission policies of `upload-role`, not by anything in the worker’s account.',
      ],
    },
    {
      title: 'A presigned upload URL',
      goal: 'Let a browser upload one file straight to a private bucket, without credentials and without sending the bytes through the API.',
      code: text(`# backend (Python), running with a role that allows s3:PutObject on the prefix
upload_url = s3.generate_presigned_url(
    "put_object",
    Params={"Bucket": "claim-attachments", "Key": f"incoming/{claim_id}/photo.jpg"},
    ExpiresIn=180,
)

# browser
fetch(upload_url, { method: "PUT", body: file })`),
      steps: [
        'The backend chooses the bucket, the key and the method. The signature covers all three, so the browser cannot redirect the upload to another key or use the URL to download.',
        'The URL is valid for three minutes. A short expiry matters because anyone who sees the URL can use it.',
        'Generating the URL makes no call to S3. If the role lacked `s3:PutObject`, the backend would notice nothing and the browser would get a 403.',
        'The role’s temporary credentials must still be valid when the URL is used. For a three-minute URL that is never a problem; for a URL meant to last days it is, and the usual answer is to create a fresh short URL when the user asks for the file.',
      ],
    },
    {
      title: 'Choosing between signed URLs and signed cookies',
      goal: 'Pick the CloudFront mechanism for two features of a learning site.',
      code: text(`Feature 1: "Download certificate" button
  one PDF per learner, fetched by a native app's HTTP client

Feature 2: course player
  one playlist and several hundred media segments per lesson
  the player requests segment URLs taken from the playlist`),
      steps: [
        'Feature 1 is one file and a client that may not keep cookies: a signed URL for that PDF, with a short expiry.',
        'Feature 2 is many files whose URLs are written inside the playlist and cannot each be signed: signed cookies, set after sign-in, with a custom policy whose resource is the lesson’s path with a wildcard.',
        'Both are signed by the backend with the private key that matches a public key in the distribution’s trusted key group.',
        'If the origin is an S3 bucket, viewers must not be able to bypass CloudFront, so the bucket itself stays private to the distribution.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Leftover access keys that override the role',
      text: 'Keys in environment variables, or in a `credentials` file baked into an image, sit earlier in the provider chain than the role attached to the compute. The code then runs as a different principal than everyone assumes. Remove the keys and let the chain reach the role.',
    },
    {
      title: 'Calling AssumeRole and then using the old client',
      text: '`AssumeRole` does not switch the identity of existing clients. If the returned credentials are not used to construct a new client, every later call still runs as the original principal, typically against the wrong account.',
      wrong: text(`sts.assume_role(RoleArn=arn, RoleSessionName="sync")
s3 = boto3.client("s3")`),
      right: text(`c = sts.assume_role(RoleArn=arn, RoleSessionName="sync")["Credentials"]
s3 = boto3.client(
    "s3",
    aws_access_key_id=c["AccessKeyId"],
    aws_secret_access_key=c["SecretAccessKey"],
    aws_session_token=c["SessionToken"],
)`),
    },
    {
      title: 'Expecting a presigned URL to outlive its signer',
      text: 'Setting a long expiry on a URL signed with role credentials does not make it last: it fails with an expired-token error once the role session ends. Either keep URLs short and generate them on demand, or accept that only long-term user keys can sign for days, which most security policies forbid.',
    },
    {
      title: 'Treating a presigned URL as tied to one person',
      text: 'The URL contains everything needed to make the request. It can be forwarded, logged by a proxy or found in browser history, and it works for anyone, repeatedly, until it expires. Keep the lifetime short and never log full URLs.',
    },
    {
      title: 'Signing CloudFront URLs with IAM credentials',
      text: 'An S3 presigned URL with the host name changed to the distribution’s domain is not a CloudFront signed URL. CloudFront verifies a signature made with the private key of a key pair registered in a trusted key group, and nothing else.',
    },
  ],
  docs: [
    doc(
      'AWS SDKs and Tools: standardized credential providers',
      'https://docs.aws.amazon.com/sdkref/latest/guide/standardized-credentials.html',
    ),
    doc(
      'AWS STS API Reference: AssumeRole',
      'https://docs.aws.amazon.com/STS/latest/APIReference/API_AssumeRole.html',
    ),
    doc(
      'IAM: Request temporary security credentials',
      'https://docs.aws.amazon.com/IAM/latest/UserGuide/id_credentials_temp_request.html',
    ),
    doc(
      'Amazon S3: Download and upload objects with presigned URLs',
      'https://docs.aws.amazon.com/AmazonS3/latest/userguide/using-presigned-url.html',
    ),
    doc(
      'Amazon CloudFront: Decide to use signed URLs or signed cookies',
      'https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/private-content-choosing-signed-urls-cookies.html',
    ),
    doc(
      'Amazon CloudFront: Specify signers that can create signed URLs and signed cookies',
      'https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/private-content-trusted-signers.html',
    ),
  ],
};

const encryptionLesson: LessonSource = {
  skillId: 'awsd-encryption',
  version: 1,
  versions: VERSIONS,
  summary:
    'How data is encrypted at rest and in transit on AWS, when to encrypt in your own code instead of in the service, how AWS KMS keys and data keys work together, and how to grant exactly the key permissions a principal needs.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'Data needs protection in two places. In transit, while it crosses a network, it is protected by TLS: the HTTPS endpoints of AWS services, and certificates on your own load balancers and APIs. At rest, while it sits on storage, it is protected by encrypting the stored bytes with a key. The two are independent, and a requirement to “encrypt the data” almost always means both.',
    },
    {
      kind: 'paragraph',
      text: 'For data at rest you also choose where the encryption happens. With server-side encryption the service receives your data (over TLS), encrypts it before writing and decrypts it when an authorized caller reads. It is invisible to your code, and anyone the service authorizes sees plaintext. With client-side encryption your application encrypts before sending and decrypts after receiving, so the service only ever stores ciphertext. That is more work (libraries such as the AWS Encryption SDK, the Amazon S3 Encryption Client and the AWS Database Encryption SDK do most of it), and it is the answer when the storage service, or people with read access to it, must not see the content.',
    },
    {
      kind: 'paragraph',
      text: 'The keys come from AWS Key Management Service (AWS KMS). A KMS key never leaves KMS; you send KMS a request and it performs the operation. There are three kinds:',
    },
    {
      kind: 'list',
      items: [
        'AWS owned keys: owned and used by a service across many accounts. You cannot see, manage or audit them, and they cost nothing. Many services use one by default.',
        'AWS managed keys: created in your account by a service, with aliases like `aws/rds`. You can see them and their use in CloudTrail, but you cannot change their policy, and they work only within your account.',
        'Customer managed keys: created by you. You write the key policy, decide on rotation, can disable or delete the key, and can share it with other accounts. They carry a monthly charge.',
      ],
    },
    {
      kind: 'paragraph',
      text: 'KMS itself encrypts only small payloads: `Encrypt` accepts at most 4,096 bytes with a symmetric key. Everything larger uses envelope encryption. You ask KMS for a data key with `GenerateDataKey` and receive it twice: once in plaintext, once encrypted under the KMS key. You encrypt the data locally with the plaintext data key, throw that key away, and store the encrypted data key next to the ciphertext. To read, you send the encrypted data key to `Decrypt`, get the plaintext data key back, and decrypt locally. The bulk data never travels to KMS, and access to the data is controlled by who may call `Decrypt` on the KMS key. AWS services do exactly this on your behalf for server-side encryption.',
    },
    {
      kind: 'diagram',
      mermaid: `flowchart LR
  A["Application or service"] -- "GenerateDataKey" --> K["AWS KMS key"]
  K -- "plaintext data key + encrypted data key" --> A
  A -- "encrypt locally, discard plaintext key" --> C["Ciphertext + encrypted data key in storage"]
  C -- "encrypted data key" --> D["Decrypt in KMS"]
  D -- "plaintext data key" --> R["Reader decrypts locally"]`,
      caption:
        'Envelope encryption: KMS returns a data key in plaintext and encrypted form; the data is encrypted locally and stored with the encrypted data key; a reader asks KMS to decrypt the data key and then decrypts the data locally.',
    },
  ],
  concepts: [
    {
      term: 'Key policies and grants',
      text: 'Every KMS key has a key policy, a resource-based policy that is the root of all access to the key. IAM policies work for a key only when the key policy allows the account to delegate. A grant is a lighter tool: it gives one principal specific operations on one key without editing the key policy and can be retired or revoked when the work is done, which suits temporary and programmatic delegation. AWS services create grants for themselves, for example to use a key for an attached volume.',
    },
    {
      term: 'kms:ViaService and encryption context',
      text: 'Two refinements appear in key policies. The condition key `kms:ViaService` allows use of the key only when the request comes through a named service, such as S3 in one Region, so a role can read encrypted objects without being able to decrypt arbitrary ciphertexts by calling KMS directly. An encryption context is a set of non-secret key-value pairs supplied to `Encrypt` or `GenerateDataKey`; KMS binds it to the ciphertext, requires exactly the same pairs for `Decrypt`, records it in CloudTrail, and lets policies test it.',
    },
    {
      term: 'S3 server-side encryption options',
      text: 'Every new S3 object is encrypted. SSE-S3 (keys managed by S3) is applied automatically when nothing else is specified. SSE-KMS uses a KMS key, which adds key permissions and an audit trail: writers need `kms:GenerateDataKey` and readers `kms:Decrypt`. DSSE-KMS applies two layers of KMS-based encryption for standards that demand it. SSE-C uses a key that the caller sends with every request and that S3 does not store; since April 2026 it is blocked on new general purpose buckets until the bucket’s encryption configuration enables it.',
    },
    {
      term: 'S3 Bucket Keys',
      text: 'With plain SSE-KMS, S3 calls KMS for each object written or read, which costs money and can hit KMS request limits at high volume. An S3 Bucket Key makes S3 fetch a short-lived bucket-level key from KMS and derive object keys from it, greatly reducing KMS requests while the objects remain SSE-KMS. Bucket Keys are not available with DSSE-KMS.',
    },
    {
      term: 'Enforcing TLS',
      text: 'AWS endpoints accept HTTPS, but some also accept HTTP. To make TLS mandatory for a resource, add a deny statement to its resource policy with the condition `aws:SecureTransport` equal to `false`. The key is `true` when the request arrived over TLS. The same pattern works for S3 buckets, SQS queues and SNS topics.',
    },
    {
      term: 'Encryption settings of other services',
      text: 'DynamoDB encrypts every table at rest and cannot be told not to; you choose an AWS owned (default), AWS managed or customer managed key and may switch later. New SQS queues are encrypted with SQS-managed keys (SSE-SQS) by default and can use a KMS key instead (SSE-KMS), in which case producers need `kms:GenerateDataKey` and `kms:Decrypt` and consumers need `kms:Decrypt`. An EBS volume is encrypted or not from the moment it is created; an unencrypted volume is converted by copying its snapshot with encryption and creating a new volume, and the per-Region “encryption by default” setting affects only new volumes.',
    },
    {
      term: 'Key rotation',
      text: 'Automatic rotation of a customer managed key adds new key material to the same key, once a year unless you choose another period. The key ID, alias and policy are unchanged, new encryptions use the new material, and KMS keeps the old material to decrypt older ciphertexts. Nothing has to be re-encrypted, and applications do not change.',
    },
  ],
  examples: [
    {
      title: 'Envelope encryption in application code',
      goal: 'Encrypt a large archive before storing it, and read it back, using a customer managed key.',
      code: text(`# write
key = kms.generate_data_key(
    KeyId="alias/archive-key",
    KeySpec="AES_256",
    EncryptionContext={"dataset": "tax-2026"},
)
ciphertext = aes_gcm_encrypt(key["Plaintext"], archive_bytes)
store(ciphertext=ciphertext, wrapped_key=key["CiphertextBlob"])
del key                                    # the plaintext data key is not kept

# read
wrapped_key, ciphertext = load()
data_key = kms.decrypt(
    CiphertextBlob=wrapped_key,
    EncryptionContext={"dataset": "tax-2026"},
)["Plaintext"]
archive_bytes = aes_gcm_decrypt(data_key, ciphertext)`),
      steps: [
        'The archive is far above the 4,096-byte limit of `Encrypt`, so the code asks for a data key and encrypts locally.',
        '`generate_data_key` returns the data key in both forms. Only the encrypted form (`CiphertextBlob`) is stored; the plaintext form exists just long enough to encrypt.',
        'The writer needs `kms:GenerateDataKey` on the key; the reader needs `kms:Decrypt`. The two can be different roles.',
        'The encryption context names what the key is for. `Decrypt` fails unless the same pairs are supplied, so a wrapped key copied to another dataset is useless.',
        'In real projects the AWS Encryption SDK implements this pattern, including the storage format, so you do not write the cryptography yourself.',
      ],
    },
    {
      title: 'A key policy statement for one consumer role',
      goal: 'Let a reporting role read SSE-KMS objects in one Region, and do nothing else with the key.',
      code: json(`{
  "Sid": "ReportsReadThroughS3",
  "Effect": "Allow",
  "Principal": { "AWS": "arn:aws:iam::111122223333:role/quarterly-reports" },
  "Action": "kms:Decrypt",
  "Resource": "*",
  "Condition": {
    "StringEquals": { "kms:ViaService": "s3.eu-north-1.amazonaws.com" },
    "StringLike": {
      "kms:EncryptionContext:aws:s3:arn": "arn:aws:s3:::finance-lake/*"
    }
  }
}`),
      steps: [
        'In a key policy, `Resource` is always `*`: the policy is attached to the key it describes.',
        'Only `kms:Decrypt` is granted, because the role reads. A role that also uploads would need `kms:GenerateDataKey`.',
        '`kms:ViaService` means the permission works when S3 calls KMS for this role, and not when the role calls KMS itself.',
        'S3 passes the object’s ARN as encryption context, so the second condition limits decryption to objects of one bucket. (With an S3 Bucket Key the context is the bucket ARN, so such a condition must match the bucket instead.)',
        'The role still needs `s3:GetObject`. Reading an SSE-KMS object always takes both permissions.',
      ],
    },
    {
      title: 'Choosing an S3 encryption option',
      goal: 'Match four requirements to SSE-S3, SSE-KMS, DSSE-KMS, SSE-C or client-side encryption.',
      code: text(`1. Thumbnails: must be encrypted at rest, no other requirement.
2. Contracts: security must control and audit which roles can decrypt.
3. Defense records: a standard demands two layers of encryption at rest.
4. Research data: the storage provider must never be able to read it.`),
      steps: [
        '1: SSE-S3. It is already applied to every new object, costs nothing and needs no code or permissions.',
        '2: SSE-KMS with a customer managed key. The key policy decides who can decrypt and CloudTrail records each use. Turn on an S3 Bucket Key if request volume is high.',
        '3: DSSE-KMS, which exists for exactly this requirement.',
        '4: client-side encryption. Every server-side option, including SSE-C, gives S3 the plaintext for a moment; only encrypting before upload keeps it out of the service entirely.',
        'SSE-C would fit a team that insists on supplying its own key per request yet accepts server-side processing; remember that new buckets block it until it is enabled.',
      ],
    },
    {
      title: 'An encrypted queue in a template',
      goal: 'Create an SQS queue encrypted with a customer managed key, limit KMS traffic, and require TLS.',
      code: yaml(`RefundsQueue:
  Type: AWS::SQS::Queue
  Properties:
    QueueName: refunds
    KmsMasterKeyId: alias/refunds-queue-key
    KmsDataKeyReusePeriodSeconds: 600

RefundsQueuePolicy:
  Type: AWS::SQS::QueuePolicy
  Properties:
    Queues:
      - !Ref RefundsQueue
    PolicyDocument:
      Version: '2012-10-17'
      Statement:
        - Sid: DenyWithoutTls
          Effect: Deny
          Principal: '*'
          Action: sqs:*
          Resource: !GetAtt RefundsQueue.Arn
          Condition:
            Bool:
              aws:SecureTransport: 'false'`),
      steps: [
        '`KmsMasterKeyId` switches the queue from the default SQS-managed keys to SSE-KMS with the named key.',
        'The data key reuse period lets SQS reuse a data key for ten minutes before asking KMS again. A longer period means fewer KMS requests and lower cost; a shorter one limits how much one data key protects.',
        'Producers of this queue need `kms:GenerateDataKey` and `kms:Decrypt` on the key, consumers `kms:Decrypt`.',
        'If an AWS service such as SNS or EventBridge sends to the queue, the key policy must allow that service principal too. This is why such queues need a customer managed key: the policy of `aws/sqs` cannot be edited.',
        'The queue policy’s deny covers encryption in transit: any request made without TLS is refused.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Sending large data to kms:Encrypt',
      text: '`Encrypt` is for small values and fails for anything over 4,096 bytes. Splitting the data into chunks multiplies KMS calls and cost. Generate a data key and encrypt locally instead.',
    },
    {
      title: 'Forgetting the key when granting access to encrypted data',
      text: 'An allow for `s3:PutObject` or `sqs:SendMessage` is not enough when the resource uses a KMS key. The error mentions a `kms:` action because the service calls KMS with the caller’s permissions. Add the matching key permissions, and check that the key policy admits them.',
    },
    {
      title: 'Expecting to share data encrypted with an AWS managed key',
      text: 'Keys such as `aws/ebs` or `aws/secretsmanager` cannot be used by other accounts, and their policies cannot be edited. Anything that must be read from another account, or by an AWS service acting as a service principal, has to be encrypted with a customer managed key.',
    },
    {
      title: 'A deny on the encryption header that blocks default encryption',
      text: 'A bucket policy that denies uploads unless the request header asks for `aws:kms` also denies uploads that send no header and rely on the bucket default, because the condition is evaluated on the request as sent. Either require clients to send the header, or drop the deny and let the default apply.',
    },
    {
      title: 'Thinking encryption at rest hides data from authorized readers',
      text: 'Server-side encryption is transparent. A role allowed to read a table or bucket (and, where relevant, to use the key) receives plaintext. To keep one field from people who can read the item, encrypt that field in the application with a key they cannot use.',
    },
  ],
  docs: [
    doc(
      'AWS KMS: AWS KMS keys',
      'https://docs.aws.amazon.com/kms/latest/developerguide/concepts.html',
    ),
    doc(
      'AWS KMS API Reference: Encrypt',
      'https://docs.aws.amazon.com/kms/latest/APIReference/API_Encrypt.html',
    ),
    doc(
      'AWS KMS: Rotate AWS KMS keys',
      'https://docs.aws.amazon.com/kms/latest/developerguide/rotate-keys.html',
    ),
    doc(
      'Amazon S3: Default encryption FAQ',
      'https://docs.aws.amazon.com/AmazonS3/latest/userguide/default-encryption-faq.html',
    ),
    doc(
      'Amazon S3: Using server-side encryption with customer-provided keys (SSE-C)',
      'https://docs.aws.amazon.com/AmazonS3/latest/userguide/ServerSideEncryptionCustomerKeys.html',
    ),
    doc(
      'Amazon S3: Reducing the cost of SSE-KMS with S3 Bucket Keys',
      'https://docs.aws.amazon.com/AmazonS3/latest/userguide/bucket-key.html',
    ),
    doc(
      'Amazon SQS: Key management',
      'https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-key-management.html',
    ),
    doc(
      'Amazon EBS: Enable encryption by default',
      'https://docs.aws.amazon.com/ebs/latest/userguide/encryption-by-default.html',
    ),
  ],
};

const secretsSensitiveDataLesson: LessonSource = {
  skillId: 'awsd-secrets-sensitive-data',
  version: 1,
  versions: VERSIONS,
  summary:
    'How to obtain and renew TLS certificates, create certificates and SSH keys for development, keep secrets out of code, configuration and logs, and find, mask and restrict personal and health data with AWS services.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'This lesson covers three kinds of sensitive material a developer handles: certificates and keys that prove identity, secrets such as passwords and API keys, and personal data about people. Each has a managed AWS service, and each has the same core rule: the sensitive value should live in one controlled place, be fetched by code that is allowed to, and never be copied into source, templates or logs.',
    },
    {
      kind: 'paragraph',
      text: 'A TLS certificate binds a public key to a name and is signed by a certificate authority (CA). A client trusts the certificate if it trusts the CA. AWS Certificate Manager (ACM) issues public certificates, which browsers trust, after you prove control of the domain through a DNS record or email. It installs them on integrated services (Elastic Load Balancing, Amazon CloudFront, Amazon API Gateway and others) and keeps the private key itself. ACM certificates are regional: a load balancer uses a certificate from its own Region, while CloudFront only reads certificates from US East (N. Virginia), `us-east-1`. AWS Private CA is for names that are not public: you run your own CA, issue private certificates (directly or through ACM), and configure your systems to trust its root.',
    },
    {
      kind: 'paragraph',
      text: 'Secrets belong in AWS Secrets Manager or in Systems Manager Parameter Store. Both encrypt values with KMS and release them only to callers with the right IAM permissions. Secrets Manager adds rotation, versioning with staging labels, resource policies for cross-account access and generated passwords. Parameter Store is a simpler hierarchy of configuration values, where a `SecureString` parameter holds an encrypted value; it has no rotation of its own. In both cases the application receives the name of the secret and reads the value at run time.',
    },
    {
      kind: 'paragraph',
      text: 'Personal data needs three abilities, which the exam guide summarizes as identify, mask and limit access. Identify: Amazon Macie finds sensitive data in Amazon S3 objects, and Amazon Comprehend detects personally identifiable information (PII) in text that your code passes to it (Amazon Comprehend Medical does the same for protected health information, PHI, in clinical text). Mask: CloudWatch Logs data protection policies hide matching values in log events. Limit access: IAM policies, resource policies and dedicated KMS keys decide who can read the data at all.',
    },
    {
      kind: 'note',
      tone: 'warning',
      text: 'The cheapest protection is not collecting or writing the value. Do not log whole requests, events or headers; log the fields you chose. Masking and scanning are safety nets for what slips through.',
    },
  ],
  concepts: [
    {
      term: 'Managed renewal in ACM',
      text: 'ACM renews certificates it issued, automatically, when they were validated through DNS (the validation record must stay in place) and are in use by an integrated service or have been exported. Email-validated certificates need someone to act on a message. Imported certificates are never renewed by ACM: you obtain a new certificate from the issuer and reimport it, and you should monitor the expiry date.',
    },
    {
      term: 'Exportable certificates',
      text: 'An ordinary ACM public certificate cannot leave ACM, so it cannot be installed on a web server you run yourself. Certificates from AWS Private CA can be exported, and a public certificate can be exported only if it was requested with the export option (a newer feature; certificates requested without it cannot be converted). Otherwise a self-managed server uses a certificate from another public CA, renewed by you.',
    },
    {
      term: 'Certificates and SSH keys for development',
      text: 'A self-signed certificate is signed by its own key instead of a CA. `openssl` creates one in a single command, and it is fine for local HTTPS because only your machine needs to accept it; it must never reach production. An SSH key pair from `ssh-keygen` (ED25519 is the usual choice) has a private file that stays with you and a `.pub` file that you hand out. An EC2 key pair is the same thing: AWS stores the public key and gives you the private key exactly once.',
    },
    {
      term: 'Versions and staging labels',
      text: 'A secret holds versions distinguished by labels. `AWSCURRENT` is what `GetSecretValue` returns when you ask by name. During rotation the new value is stored as `AWSPENDING`; when rotation succeeds it becomes `AWSCURRENT`, and the former current version becomes `AWSPREVIOUS`. Because code asks for the label and not for a version ID, it follows rotations without change.',
    },
    {
      term: 'Rotation',
      text: 'Secrets Manager rotates on a schedule you set (as often as every four hours). For secrets managed by an AWS service, such as an Amazon RDS master password, managed rotation needs no code. Otherwise a rotation Lambda function runs four steps: `createSecret` (generate and store the pending value), `setSecret` (change the credential in the database or service), `testSecret` (try the new credential) and `finishSecret` (move the labels). The function needs network access to both the database and Secrets Manager.',
    },
    {
      term: 'Caching secrets',
      text: 'Fetching a secret on every request adds latency and cost and can be throttled; fetching it once at startup means a rotated secret is never noticed. The middle path is a client-side cache with a refresh interval: the Secrets Manager caching libraries, or the AWS Parameters and Secrets Lambda Extension, which serves both Secrets Manager and Parameter Store values from a local cache. On an authentication failure, fetch again and retry.',
    },
    {
      term: 'CloudWatch Logs data protection',
      text: 'A data protection policy on a log group (or the whole account) lists managed data identifiers, such as email addresses or card numbers, to audit and to mask. Masking happens as events are ingested, so earlier events stay as they were. Masked values appear masked everywhere the log is read, including Logs Insights and subscription filters; only principals with the `logs:Unmask` permission can view the originals.',
    },
    {
      term: 'Macie and Comprehend',
      text: 'Macie works on data that is already in S3: it inventories buckets and inspects objects with managed data identifiers and your own custom ones, then reports findings. It does not block access or change objects. Comprehend works on text you send: `DetectPiiEntities` returns the type, confidence score and character offsets of each entity, and your code decides what to do with them. Redacted copies of whole documents come from asynchronous Comprehend jobs.',
    },
  ],
  examples: [
    {
      title: 'A public certificate that renews itself',
      goal: 'Request a certificate for a load balancer in `eu-central-1` so that nobody has to think about renewal.',
      code: yaml(`PortalCertificate:
  Type: AWS::CertificateManager::Certificate
  Properties:
    DomainName: portal.example.net
    SubjectAlternativeNames:
      - www.portal.example.net
    ValidationMethod: DNS
    DomainValidationOptions:
      - DomainName: portal.example.net
        HostedZoneId: !Ref PortalHostedZone

PortalListener:
  Type: AWS::ElasticLoadBalancingV2::Listener
  Properties:
    LoadBalancerArn: !Ref PortalLoadBalancer
    Port: 443
    Protocol: HTTPS
    Certificates:
      - CertificateArn: !Ref PortalCertificate
    DefaultActions:
      - Type: forward
        TargetGroupArn: !Ref PortalTargets`),
      steps: [
        '`ValidationMethod: DNS` proves control of the domain with a CNAME record. Naming the hosted zone lets CloudFormation create that record.',
        'The record stays in the zone, so ACM can validate again at renewal time without anyone’s help.',
        'Attaching the certificate to the HTTPS listener puts it in use, which is the other condition for automatic renewal. A certificate that no service uses is not renewed.',
        'The stack is deployed in the load balancer’s Region. A certificate for a CloudFront distribution would have to be requested in `us-east-1` instead.',
        'The private key never appears anywhere: ACM holds it and the load balancer uses it.',
      ],
    },
    {
      title: 'Keys and a certificate for a development machine',
      goal: 'Create an SSH key for a sandbox host and a certificate for local HTTPS.',
      code: text(`# SSH key pair: private key stays here, public key is handed out
ssh-keygen -t ed25519 -f ~/.ssh/sandbox -C "sandbox access"
aws ec2 import-key-pair --key-name sandbox --public-key-material fileb://~/.ssh/sandbox.pub

# self-signed certificate for local HTTPS, valid one week
openssl req -x509 -newkey rsa:2048 -nodes \\
  -keyout local.key -out local.crt -days 7 \\
  -subj "/CN=localhost"`),
      steps: [
        '`ssh-keygen` writes two files. Enter a passphrase when asked, so that the private file is useless to someone who copies it.',
        'Only the `.pub` file is imported into EC2. Instances launched with this key pair accept logins from the holder of the private key.',
        'In the `openssl` command, `-x509` asks for a certificate signed by its own key, `-nodes` leaves the key file without a passphrase, and `-days` sets a short validity.',
        'Browsers warn about `local.crt` because no trusted CA signed it. That is acceptable on your own machine and a reason never to use it for anything others connect to.',
        'Neither private file belongs in a repository. Add them to `.gitignore`, and treat any key that was ever committed as compromised.',
      ],
    },
    {
      title: 'Passing a secret by reference',
      goal: 'Give a function a database password without placing the value in the template, the configuration or the logs.',
      code: yaml(`RosterFunction:
  Type: AWS::Serverless::Function
  Properties:
    Handler: roster.handler
    Runtime: python3.13
    Environment:
      Variables:
        DB_SECRET_ID: staging/roster/db        # a name, not a value
    Policies:
      - Version: '2012-10-17'
        Statement:
          - Effect: Allow
            Action: secretsmanager:GetSecretValue
            Resource: !Ref RosterDbSecret
          - Effect: Allow
            Action: kms:Decrypt
            Resource: !GetAtt RosterSecretsKey.Arn`),
      steps: [
        'The environment variable holds the secret’s name. Anyone who can view the function’s configuration learns where the secret is, not what it is.',
        'The execution role may read this one secret and decrypt with the one key that protects it. A wildcard here would expose every secret in the account.',
        'In the handler, the value is read through a cache (a caching library or the Lambda extension), not once per invocation and not once per container lifetime.',
        'The code never prints the secret, the connection string or the whole event. If the database rejects the login after a rotation, it fetches the secret again and reconnects.',
        'For another account to read this secret, the secret needs a resource policy naming that account’s role and must be encrypted with a customer managed key, because `aws/secretsmanager` cannot be used across accounts.',
      ],
    },
    {
      title: 'Masking personal data in a log group',
      goal: 'Hide IP addresses and card numbers in new log events from everyone except an incident response role.',
      code: json(`{
  "Name": "orders-log-protection",
  "Version": "2021-06-01",
  "Statement": [
    {
      "Sid": "audit",
      "DataIdentifier": [
        "arn:aws:dataprotection::aws:data-identifier/IpAddress",
        "arn:aws:dataprotection::aws:data-identifier/CreditCardNumber"
      ],
      "Operation": {
        "Audit": {
          "FindingsDestination": {
            "S3": { "Bucket": "log-protection-findings" }
          }
        }
      }
    },
    {
      "Sid": "redact",
      "DataIdentifier": [
        "arn:aws:dataprotection::aws:data-identifier/IpAddress",
        "arn:aws:dataprotection::aws:data-identifier/CreditCardNumber"
      ],
      "Operation": { "Deidentify": { "MaskConfig": {} } }
    }
  ]
}`),
      steps: [
        'A policy has an audit statement and a de-identify statement that list the same managed data identifiers.',
        'The audit statement can send findings to a destination, here an S3 bucket, so the team learns which code is writing sensitive values and can fix it.',
        'The de-identify statement masks every match in events ingested from now on. Events already stored are untouched.',
        'Engineers reading the log group, querying it, or receiving it through a subscription filter see masked values. The incident response role is granted `logs:Unmask` and can request the originals.',
        'This does not replace careful logging: a value in an unusual format may not match an identifier.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Secrets as literal environment variables',
      text: 'A password typed into a template’s environment section is stored in the repository, in the deployed template and in the function configuration, and is visible to everyone who can read any of them. It also cannot be rotated without redeploying. Pass a reference and fetch the value at run time.',
      wrong: yaml(`Environment:
  Variables:
    PAYMENT_API_KEY: "sk_live_examplevalue"`),
      right: yaml(`Environment:
  Variables:
    PAYMENT_API_KEY_SECRET_ID: prod/payments/api-key`),
    },
    {
      title: 'Requesting the CloudFront certificate in the wrong Region',
      text: 'A certificate requested next to the rest of the stack, outside `us-east-1`, cannot be attached to a CloudFront distribution. Request (or import) it in `us-east-1`; certificates for regional services stay in the service’s Region.',
    },
    {
      title: 'Assuming every certificate in ACM renews itself',
      text: 'Imported certificates never renew, email-validated ones wait for a person, and an issued certificate that no service uses is not eligible. Outages from expired certificates almost always trace back to one of these three.',
    },
    {
      title: 'Reading a SecureString without asking for decryption',
      text: '`GetParameter` returns the encrypted form of a `SecureString` unless the request sets `WithDecryption` to true, and the caller must be allowed to use the KMS key. A “password” that looks like a long random blob is usually this.',
    },
    {
      title: 'Treating encryption or scanning as masking',
      text: 'Encrypting a log group with a KMS key protects the stored bytes, but everyone allowed to read the log still sees the values. Macie reports sensitive data in S3 but does not hide it or stop downloads. To hide values from readers, mask them (a data protection policy) or do not write them.',
    },
  ],
  docs: [
    doc(
      'AWS Certificate Manager: Managed certificate renewal',
      'https://docs.aws.amazon.com/acm/latest/userguide/managed-renewal.html',
    ),
    doc(
      'AWS Certificate Manager: Services integrated with ACM',
      'https://docs.aws.amazon.com/acm/latest/userguide/acm-services.html',
    ),
    doc(
      'AWS Certificate Manager: Public certificates',
      'https://docs.aws.amazon.com/acm/latest/userguide/acm-public-certificates.html',
    ),
    doc(
      'Amazon EC2: Create a key pair for your instance',
      'https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/create-key-pairs.html',
    ),
    doc(
      'AWS Secrets Manager: Rotation by Lambda function',
      'https://docs.aws.amazon.com/secretsmanager/latest/userguide/rotate-secrets_lambda-functions.html',
    ),
    doc(
      'AWS Secrets Manager: Access secrets from a different account',
      'https://docs.aws.amazon.com/secretsmanager/latest/userguide/auth-and-access_examples_cross.html',
    ),
    doc(
      'Amazon CloudWatch Logs: Help protect sensitive log data with masking',
      'https://docs.aws.amazon.com/AmazonCloudWatch/latest/logs/mask-sensitive-log-data.html',
    ),
    doc(
      'Amazon Macie: What is Amazon Macie?',
      'https://docs.aws.amazon.com/macie/latest/user/what-is-macie.html',
    ),
    doc(
      'Amazon Comprehend: Detecting PII entities',
      'https://docs.aws.amazon.com/comprehend/latest/dg/how-pii.html',
    ),
  ],
};

export const identityEncryptionLessons: readonly LessonSource[] = [
  authenticationLesson,
  iamAccessLesson,
  encryptionLesson,
  secretsSensitiveDataLesson,
];
