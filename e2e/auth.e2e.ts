import { expect, type Page, test } from '@playwright/test';
import { appContentSecurityPolicy } from '@pracstack/web-security';
import { PANGRAM_SOLUTION, replaceCode, waitForEditor } from './support/workspace';

/*
 * The app in Cognito mode, as deployed on AWS, with a fake Cognito: the test
 * serves config.json in "cognito" mode and answers the OAuth endpoints. Pages
 * get the production CSP generated for that Cognito origin (as the CDK stack
 * does), so the token request is checked against the real policy.
 *
 * The local API behind it ignores tokens (it is the local developer user), so
 * these tests cover the browser side: the redirect, PKCE, the callback, the
 * bearer token on API calls, and what signed-out learners can and can't do.
 */

const DOMAIN = 'https://pracstack-e2e.auth.us-east-2.amazoncognito.com';
const CLIENT = 'e2e-client';

const idToken = (() => {
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
  return `${b64({ alg: 'none' })}.${b64({ email: 'learner@example.com', sub: 'u1' })}.sig`;
})();

interface FakeCognito {
  readonly tokenRequests: URLSearchParams[];
  readonly revokeRequests: URLSearchParams[];
  readonly authorizeRequests: URLSearchParams[];
  readonly apiAuthHeaders: (string | undefined)[];
}

async function cognitoMode(page: Page, providers?: string[]): Promise<FakeCognito> {
  const fake: FakeCognito = {
    tokenRequests: [],
    revokeRequests: [],
    authorizeRequests: [],
    apiAuthHeaders: [],
  };

  await page.route('**/config.json', (route) =>
    route.fulfill({
      json: {
        auth: {
          mode: 'cognito',
          domain: DOMAIN,
          clientId: CLIENT,
          ...(providers ? { providers } : {}),
        },
      },
    }),
  );
  // Documents get the production CSP for this Cognito origin.
  await page.route(
    (url) => !url.href.startsWith(DOMAIN),
    async (route) => {
      if (route.request().resourceType() !== 'document') return route.fallback();
      const response = await route.fetch();
      await route.fulfill({
        response,
        headers: {
          ...response.headers(),
          'content-security-policy': appContentSecurityPolicy({ connectOrigins: [DOMAIN] }),
        },
      });
    },
  );
  await page.route(`${DOMAIN}/oauth2/authorize?*`, (route) => {
    const q = new URL(route.request().url()).searchParams;
    fake.authorizeRequests.push(q);
    expect(q.get('code_challenge_method')).toBe('S256');
    const back = new URL(q.get('redirect_uri') ?? '');
    back.search = new URLSearchParams({ code: 'code-1', state: q.get('state') ?? '' }).toString();
    // Like the real login page, navigate back (a 302 would bypass routing of the next document).
    return route.fulfill({
      contentType: 'text/html',
      body: `<meta http-equiv="refresh" content="0;url=${back.toString()}">`,
    });
  });
  await page.route(`${DOMAIN}/oauth2/token`, (route) => {
    fake.tokenRequests.push(new URLSearchParams(route.request().postData() ?? ''));
    return route.fulfill({
      json: { id_token: idToken, refresh_token: 'r1', expires_in: 3600 },
      headers: { 'access-control-allow-origin': '*' },
    });
  });
  await page.route(`${DOMAIN}/oauth2/revoke`, (route) => {
    fake.revokeRequests.push(new URLSearchParams(route.request().postData() ?? ''));
    return route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' } });
  });
  await page.route(`${DOMAIN}/logout?*`, (route) => {
    const back = new URL(route.request().url()).searchParams.get('logout_uri') ?? '/';
    return route.fulfill({ status: 302, headers: { location: back } });
  });
  page.on('request', (req) => {
    if (new URL(req.url()).pathname.startsWith('/api/'))
      fake.apiAuthHeaders.push(req.headers()['authorization']);
  });
  return fake;
}

test.describe('sign-in with Cognito (fake identity provider)', () => {
  test('signed-out learners can browse and run code in the browser, but nothing calls the API', async ({
    page,
  }) => {
    const fake = await cognitoMode(page);
    await page.goto('/');
    await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
    // Header: Sign in and Create account side by side, not a lone button in the corner.
    const header = page.getByRole('banner');
    const signIn = await header.getByRole('button', { name: 'Sign in' }).boundingBox();
    const create = await header.getByRole('button', { name: 'Create account' }).boundingBox();
    expect(signIn && create && create.x - (signIn.x + signIn.width)).toBeLessThan(24);
    await expect(page.getByText('Local mode')).toHaveCount(0);

    await page.goto('/skills/typescript');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('alert')).toHaveCount(0);

    await page.goto('/challenges/pangram/workspace');
    await waitForEditor(page);
    await expect(page.getByRole('button', { name: 'Sign in to submit' })).toBeVisible();
    await replaceCode(page, PANGRAM_SOLUTION);
    await page.getByRole('button', { name: 'Run tests' }).click();
    await expect(page.getByText('All 10 visible tests passed')).toBeVisible({ timeout: 30_000 });

    expect(fake.apiAuthHeaders).toEqual([]);
  });

  test('practice requires sign-in: PKCE round trip, then API calls carry the token', async ({
    page,
  }) => {
    const fake = await cognitoMode(page);
    await page.goto('/skills/typescript');
    await page.goto('/skills/typescript/ts-primitive-types/practice');
    // Signed out: PracStack's sign-in page first, then email sign-in through Cognito.
    await expect(page).toHaveURL(/\/account\/sign-in\?returnTo=/);
    await page.getByRole('button', { name: 'Sign in with email' }).click();

    // Back from the (fake) Cognito login, on the page that was asked for.
    await expect(page).toHaveURL(/\/skills\/typescript\/ts-primitive-types\/practice$/);
    await expect(page.locator('[data-testid="learner-tier"]')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible();

    expect(fake.tokenRequests).toHaveLength(1);
    const exchange = fake.tokenRequests[0];
    expect(exchange?.get('grant_type')).toBe('authorization_code');
    expect(exchange?.get('code')).toBe('code-1');
    expect(exchange?.get('client_id')).toBe(CLIENT);
    expect(exchange?.get('code_verifier')?.length).toBeGreaterThanOrEqual(43);
    expect(fake.apiAuthHeaders.length).toBeGreaterThan(0);
    expect(fake.apiAuthHeaders.every((h) => h === `Bearer ${idToken}`)).toBe(true);

    // The code is single-use from the app's side: revisiting the callback fails safely.
    await page.goto('/auth/callback?code=code-1&state=replayed');
    await expect(page.getByText('This sign-in link is invalid or has expired')).toBeVisible();
    expect(fake.tokenRequests).toHaveLength(1);
  });

  test('certifications need an account: signed-out visitors get the sign-in page', async ({
    page,
  }) => {
    const fake = await cognitoMode(page);
    await page.goto('/certifications/aws-clf-c02');
    await expect(page).toHaveURL(/\/account\/sign-in\?returnTo=/);
    expect(fake.apiAuthHeaders).toEqual([]);
    await page.goto('/certifications');
    await expect(page).toHaveURL(/\/account\/sign-in\?returnTo=/);
    await page.getByRole('button', { name: 'Sign in with email' }).click();
    await expect(page).toHaveURL(/\/certifications$/);
    await expect(page.getByRole('table', { name: /Certifications/ })).toBeVisible();
    // The syllabus is not available as a public file either.
    const file = await page.request.get('/content/certifications.json');
    expect(await file.text()).not.toContain('CLF-C02');
  });

  test('lessons a certification uses need an account; other lessons stay public', async ({
    page,
  }) => {
    const fake = await cognitoMode(page);
    await page.goto('/skills/typescript/ts-primitive-types/lesson');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Lesson:');
    expect(fake.apiAuthHeaders).toEqual([]);

    const lesson = '/skills/aws-foundations/awsf-cloud-benefits/lesson';
    await page.goto(lesson);
    await expect(page).toHaveURL(/\/account\/sign-in\?returnTo=/);
    expect(fake.apiAuthHeaders).toEqual([]);
    await page.getByRole('button', { name: 'Sign in with email' }).click();
    await expect(page).toHaveURL(lesson);
    await expect(page.getByRole('navigation', { name: 'In this lesson' })).toBeVisible();
    expect(fake.apiAuthHeaders).toContain(`Bearer ${idToken}`);
  });

  test('signing out clears the session and revokes the refresh token', async ({ page }) => {
    const fake = await cognitoMode(page);
    await page.goto('/challenges/pangram/workspace');
    await page.getByRole('banner').getByRole('button', { name: 'Sign in' }).click();
    await page.getByRole('button', { name: 'Sign in with email' }).click();
    await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible();
    await expect(page).toHaveURL(/\/challenges\/pangram\/workspace$/);

    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
    expect(await page.evaluate(() => sessionStorage.getItem('pracstack:auth:tokens'))).toBeNull();
    // Sent under the production CSP (connect-src allows the Cognito origin).
    await expect.poll(() => fake.revokeRequests.length).toBe(1);
    expect(fake.revokeRequests[0]?.get('token')).toBe('r1');
    expect(fake.revokeRequests[0]?.get('client_id')).toBe(CLIENT);
  });

  test('Continue with Google goes to Google through Cognito and signs in', async ({ page }) => {
    const fake = await cognitoMode(page, ['Google']);
    await page.goto('/account/sign-in');
    await page.getByRole('button', { name: 'Continue with Google' }).click();

    await expect(page.getByRole('banner').getByRole('button', { name: 'Sign out' })).toBeVisible();
    await expect(page).toHaveURL(/\/account$/);
    expect(fake.authorizeRequests).toHaveLength(1);
    expect(fake.authorizeRequests[0]?.get('identity_provider')).toBe('Google');
    expect(fake.tokenRequests[0]?.get('grant_type')).toBe('authorization_code');
  });

  test('the sign-in page offers no social button unless configured', async ({ page }) => {
    await cognitoMode(page);
    await page.goto('/account/sign-in');
    await expect(page.getByRole('heading', { name: 'Sign in to PracStack' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sign in with email' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Continue with Google' })).toHaveCount(0);
    // Apple and GitHub are planned: visible, but disabled until configured.
    for (const name of ['Apple', 'GitHub']) {
      const button = page.getByRole('button', { name: new RegExp(`^Continue with ${name}`) });
      await expect(button).toBeDisabled();
      await expect(button).toHaveAccessibleDescription('Coming soon');
    }
  });
});
