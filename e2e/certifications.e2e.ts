import { expect, type Page, type Response, test } from '@playwright/test';

/*
 * Certification paths against the real local API and the generated content,
 * as the local developer. Exams are drawn and graded by the API; these tests
 * check the flow, that nothing in an open exam reveals an answer, and that
 * results are recorded, without depending on answer keys.
 *
 * Every test runs as the same local user and only one exam can be open per
 * certification, so everything that starts an exam is in one test.
 */

const CLF = '/certifications/aws-clf-c02';

const certificationRows = (page: Page) =>
  page.locator('table[aria-labelledby="certs-heading"] tbody tr');

const isAttemptResponse = (r: Response): boolean =>
  /\/api\/(certifications\/[^/]+\/attempts|certification-attempts\/[^/]+)$/.test(
    new URL(r.url()).pathname,
  ) && r.request().method() !== 'PUT';

/** Selects the first option of the question on screen and waits until it is saved. */
async function answerCurrent(page: Page): Promise<void> {
  const saved = page.waitForResponse(
    (r) => r.url().endsWith('/answers') && r.request().method() === 'PUT' && r.ok(),
  );
  await page.locator('app-multiple-choice input').first().check();
  await saved;
}

test.describe('Certifications', () => {
  test('the catalog says which exams are active, retired, available and planned', async ({
    page,
  }) => {
    await page.goto('/');
    await page
      .getByRole('navigation', { name: 'Primary' })
      .getByRole('link', { name: 'Certifications' })
      .click();
    await expect(page).toHaveURL('/certifications');
    await expect(page).toHaveTitle('Certifications · PracStack');
    await expect(certificationRows(page)).toHaveCount(9);

    const clf = certificationRows(page).filter({ hasText: 'CLF-C02' });
    await expect(clf).toContainText('Active');
    await expect(clf).toContainText('Available');
    await expect(clf).toContainText('19 of 19');

    const dva = certificationRows(page).filter({ hasText: 'DVA-C03' });
    await expect(dva).toContainText('Available');
    await expect(dva).toContainText('12 of 12');

    const saa = certificationRows(page).filter({ hasText: 'SAA-C03' });
    await expect(saa).toContainText('Available');
    await expect(saa).toContainText('14 of 14');

    const soa = certificationRows(page).filter({ hasText: 'SOA-C03' });
    await expect(soa).toContainText('Available');
    await expect(soa).toContainText('13 of 13');

    const terraform = certificationRows(page).filter({ hasText: 'Terraform Associate' });
    await expect(terraform).toContainText('Available');
    await expect(terraform).toContainText('37 of 37');

    const az900 = certificationRows(page).filter({ hasText: 'AZ-900' });
    await expect(az900).toContainText('Available');
    await expect(az900).toContainText('11 of 11');

    // A hands-on exam is in progress: nothing counts as covered without a lab.
    const cka = certificationRows(page).filter({ hasText: 'CKA' }).first();
    await expect(cka).toContainText('Active');
    await expect(cka).toContainText('In progress');
    await expect(cka).toContainText('0 of 27');

    // A retired exam is listed as retired and not offered.
    const az204 = certificationRows(page).filter({ hasText: 'AZ-204' });
    await expect(az204).toContainText('Retired');
    await expect(az204).toContainText('Not offered');

    await page.getByRole('button', { name: 'Microsoft' }).click();
    await expect(certificationRows(page)).toHaveCount(2);
    await expect(page.getByText(/not affiliated with/)).toBeVisible();
  });

  test('a certification shows the official syllabus with coverage and links to its lessons', async ({
    page,
  }) => {
    await page.goto(CLF);
    await expect(page).toHaveTitle('AWS Certified Cloud Practitioner (CLF-C02) · PracStack');
    await expect(
      page.getByRole('heading', { level: 1, name: 'AWS Certified Cloud Practitioner' }),
    ).toBeVisible();
    await expect(page.locator('.facts')).toContainText('65 (50 scored, 15 unscored)');
    await expect(page.locator('.facts')).toContainText('700 on a scale of 100 to 1000');
    await expect(page.locator('.coverage-summary')).toContainText(
      '19 of 19 official objectives are fully covered',
    );
    // The four domains with their official weights and the mock exam's share.
    const domains = page.locator('.domain-heading');
    await expect(domains).toHaveCount(4);
    await expect(domains.nth(0)).toContainText('Cloud Concepts');
    await expect(domains.nth(0)).toContainText('24% of the exam');
    await expect(domains.nth(0)).toContainText('16 questions per mock exam');
    await expect(domains.nth(3)).toContainText('12% of the exam');

    // An objective links to its skill, which has a lesson.
    const first = page.locator('.domain tbody tr').first();
    await expect(first).toContainText('Task Statement 1.1');
    await expect(first).toContainText('Covered');
    await first.getByRole('link', { name: 'Benefits of the AWS Cloud' }).click();
    await expect(page).toHaveURL('/skills/aws-foundations/awsf-cloud-benefits');
    await page.getByRole('link', { name: /Read lesson/ }).click();
    await expect(page.getByRole('heading', { level: 2, name: 'Key concepts' })).toBeVisible();
  });

  test('an associate certification shows every objective covered and its own blueprint', async ({
    page,
  }) => {
    await page.goto('/certifications/aws-dva-c03');
    await expect(
      page.getByRole('heading', { level: 1, name: 'AWS Certified Developer - Associate' }),
    ).toBeVisible();
    await expect(page.locator('.coverage-summary')).toContainText(
      '12 of 12 official objectives are fully covered',
    );
    const domains = page.locator('.domain-heading');
    await expect(domains).toHaveCount(4);
    await expect(domains.nth(0)).toContainText('30% of the exam');
    await expect(domains.nth(0)).toContainText('20 questions per mock exam');
    // The newest task statement, on AI security, has its own skills and lessons.
    const ai = page.locator('.domain tbody tr').filter({ hasText: 'Task Statement 2.3' });
    await expect(ai).toContainText('Covered');
    await expect(
      ai.getByRole('link', { name: 'Controlling AI inputs, outputs and agents' }),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Start mock exam' })).toBeVisible();
  });

  test('a foundational Azure certification states that its mock exam size is our own choice', async ({
    page,
  }) => {
    await page.goto('/certifications/azure-az-900');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Microsoft Certified: Azure Fundamentals',
    );
    await expect(page.locator('.coverage-summary')).toContainText(
      '11 of 11 official objectives are fully covered',
    );
    // Microsoft publishes weight ranges, not exact weights.
    await expect(page.locator('.domain-heading').first()).toContainText('25–30% of the exam');
    await expect(
      page.getByText(/Microsoft does not publish the number of questions/),
    ).toBeVisible();
  });

  test('an exam without published weights or question count says so and still offers a mock exam', async ({
    page,
  }) => {
    await page.goto('/certifications/hashicorp-terraform-associate');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'HashiCorp Certified: Terraform Associate',
    );
    await expect(page.locator('.coverage-summary')).toContainText(
      '37 of 37 official objectives are fully covered',
    );
    await expect(
      page.getByText(/HashiCorp does not publish the number of questions/),
    ).toBeVisible();
    await expect(page.getByRole('link', { name: 'Modules' }).first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Start mock exam' })).toBeVisible();
  });

  test('the operations exam is listed under its current name and maps every task', async ({
    page,
  }) => {
    await page.goto('/certifications/aws-soa-c03');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'AWS Certified CloudOps Engineer - Associate',
    );
    await expect(page.locator('.coverage-summary')).toContainText(
      '13 of 13 official objectives are fully covered',
    );
    await expect(page.locator('.domain-heading').first()).toContainText('22% of the exam');
    await expect(page.getByText(/SysOps Administrator/).first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Start mock exam' })).toBeVisible();
  });

  test('a hands-on exam shows its lessons and practice, says a cluster is needed, and offers no practice exam', async ({
    page,
  }) => {
    await page.goto('/certifications/k8s-ckad');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Certified Kubernetes Application Developer',
    );
    await expect(page.locator('app-alert').first()).toContainText('performance-based');
    await expect(page.locator('app-alert').first()).toContainText('a cluster of your own');
    await expect(page.locator('.coverage-summary')).toContainText(
      '0 of 24 official objectives are fully covered',
    );
    await expect(page.locator('.coverage-summary')).toContainText(
      '24 objectives are tested hands-on in the real exam; 0 of them have a lab here',
    );
    await expect(page.getByRole('link', { name: 'Network policies' }).first()).toBeVisible();
    await expect(page.getByRole('button', { name: /Start/ })).toHaveCount(0);
  });

  test('a retired exam offers no practice exams', async ({ page }) => {
    await page.goto('/certifications/azure-az-204');
    await expect(page.locator('app-alert').first()).toContainText('This exam has been retired');
    await expect(page.locator('app-alert').first()).toContainText('July 31, 2026');
    await expect(page.getByRole('button', { name: /Start/ })).toHaveCount(0);
  });

  test('practice exams: a domain quiz and a full mock exam, saved, resumed, graded and reviewed', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.goto(CLF);

    // ---- Domain quiz: untimed, ten questions from one domain ----
    await page.getByLabel('Domain for the quiz').selectOption({ label: 'Security and Compliance' });
    const created = page.waitForResponse(isAttemptResponse);
    await page.getByRole('button', { name: 'Start domain quiz' }).click();
    // Nothing in an open exam may grade or explain a question.
    const quiz = await (await created).text();
    expect(quiz).not.toContain('"explanation"');
    expect(quiz).not.toContain('"correct"');
    expect(quiz).not.toContain('"hints"');
    expect(quiz).not.toContain('"grading"');

    await expect(page).toHaveURL(/\/certifications\/aws-clf-c02\/exams\/[0-9a-f-]{36}$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'AWS Certified Cloud Practitioner: Domain quiz',
    );
    await expect(page.locator('.question-heading')).toHaveText('Question 1 of 10');
    await expect(page.locator('.exam-actions')).toContainText('Untimed');
    await expect(page.locator('.nav-item')).toHaveCount(10);

    await answerCurrent(page);
    await page.getByLabel('Mark for review').check();
    await expect(page.locator('.exam-title')).toContainText('1 of 10 answered');
    await expect(page.locator('.exam-title')).toContainText('1 marked for review');
    await expect(page.locator('.exam-title')).toContainText('All answers saved');

    // Keyboard: the navigator moves to a question and focus follows.
    await page.getByRole('button', { name: 'Question 3, not answered' }).press('Enter');
    await expect(page.locator('.question-heading')).toHaveText('Question 3 of 10');
    await expect(page.locator('.question-heading')).toBeFocused();
    await answerCurrent(page);

    // Answers are on the server: a reload resumes with them.
    await page.reload();
    await expect(page.locator('.exam-title')).toContainText('2 of 10 answered');
    await expect(
      page.getByRole('button', { name: 'Question 1, answered, marked for review' }),
    ).toBeVisible();
    await expect(page.locator('app-multiple-choice input').first()).toBeChecked();

    // While it is open, another exam cannot be started.
    await page.goto(CLF);
    await expect(page.getByText('You have a practice exam in progress')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Start mock exam' })).toHaveCount(0);
    await page.getByRole('link', { name: 'Resume', exact: true }).first().click();

    // Submit: the dialog says what is unanswered; then the result and the review.
    await page.getByRole('button', { name: 'Submit', exact: true }).first().click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('8 questions are not answered and will count as incorrect');
    await dialog.getByRole('button', { name: 'Submit and see results' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Domain quiz results');
    await expect(page.locator('.score-main')).toContainText('of 10 correct');
    await expect(page.locator('.score-facts')).toContainText('Unanswered8');
    await expect(page.locator('.review-item')).toHaveCount(10);
    await expect(page.locator('.review-item .explanation').first()).toBeVisible();
    await expect(
      page.locator('[aria-labelledby="objectives-heading"] tbody tr').first(),
    ).toContainText('Task Statement 2.');
    await page.getByRole('button', { name: 'Unanswered', exact: true }).click();
    await expect(page.locator('.review-item')).toHaveCount(8);

    // ---- Full mock exam: 65 questions, 90 minutes, weighted like the blueprint ----
    await page.goto(CLF);
    await expect(page.locator('[aria-labelledby="history-heading"] tbody tr')).toHaveCount(1);
    const mockCreated = page.waitForResponse(isAttemptResponse);
    await page.getByRole('button', { name: 'Start mock exam' }).click();
    const mockResponse = await mockCreated;
    const mock = (await mockResponse.json()) as {
      attempt: {
        deadline: string;
        startedAt: string;
        questions: { domainId: string; question: { familyId: string } }[];
      };
    };
    const text = JSON.stringify(mock);
    expect(text).not.toContain('"explanation"');
    expect(text).not.toContain('"correct"');
    const questions = mock.attempt.questions;
    expect(questions).toHaveLength(65);
    const perDomain = (id: string) => questions.filter((q) => q.domainId === id).length;
    expect([
      perDomain('clf-cloud-concepts'),
      perDomain('clf-security-compliance'),
      perDomain('clf-technology-services'),
      perDomain('clf-billing-support'),
    ]).toEqual([16, 19, 22, 8]);
    // One question per concept: no two variants of a family in one exam.
    expect(new Set(questions.map((q) => q.question.familyId)).size).toBe(65);
    expect(Date.parse(mock.attempt.deadline) - Date.parse(mock.attempt.startedAt)).toBe(
      90 * 60_000,
    );

    await expect(page.locator('.question-heading')).toHaveText('Question 1 of 65');
    await expect(page.getByRole('timer')).toHaveText(/^1:(29|30):\d\d$/);
    await expect(page.locator('.nav-item')).toHaveCount(65);
    await answerCurrent(page);
    await page.getByRole('button', { name: 'Next', exact: true }).click();
    await expect(page.locator('.question-heading')).toHaveText('Question 2 of 65');

    await page.getByRole('button', { name: 'Submit', exact: true }).first().click();
    await page.getByRole('dialog').getByRole('button', { name: 'Submit and see results' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Mock exam results');
    await expect(page.locator('.score-main')).toContainText('of 65 correct');
    await expect(page.locator('.score-facts')).toContainText('Practice benchmark');
    await expect(page.getByText(/not the official passing score/)).toBeVisible();
    await expect(page.locator('[aria-labelledby="domains-heading"] tbody tr')).toHaveCount(4);

    // History and progress are recorded; the weak-areas quiz is now offered.
    await page.goto(CLF);
    await expect(page.locator('[aria-labelledby="history-heading"] tbody tr')).toHaveCount(2);
    await expect(page.getByRole('button', { name: 'Start weak-areas quiz' })).toBeEnabled();
    await page.goto('/certifications');
    await expect(certificationRows(page).filter({ hasText: 'CLF-C02' })).toContainText('1 taken');
  });
});
