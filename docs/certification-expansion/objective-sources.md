# Official exam sources

The authoritative pages each certification path is built from, and when they were last read.
Every certification definition (`content/src/certifications/<id>.ts`) records the same facts in
its `source` block; the content build rejects a guide or certification URL that is not on the
provider's official site.

**Rule:** before work starts on a certification, and before every release that claims coverage of
one, read its official exam guide again. Never work from memory, blog posts or third-party study
plans. If the official page cannot be reached, mark the outline UNVERIFIED and claim nothing about
being current.

Last full check of every exam below: **27 December 2026**.

## Status at a glance

| Exam | Status on the check date | Guide version / date | Next thing to watch |
| --- | --- | --- | --- |
| AWS Certified Cloud Practitioner, **CLF-C02** | Active; no replacement announced | Guide revision 1.3, 29 Oct 2026 | Italian and German versions retire after 31 Dec 2026. AWS says guide updates are published about a month before they reach the exam |
| AWS Certified Developer - Associate, **DVA-C03** | Active since 1 Dec 2026 | Guide shows no version or date | New exam: expect early revisions |
| AWS Certified Developer - Associate, DVA-C02 | **Ended 30 Nov 2026** | n/a | Not built; superseded by DVA-C03 |
| AWS Certified Solutions Architect - Associate, **SAA-C03** | Active; no replacement announced | Guide version 1.1, 29 Oct 2026 | Italian version retires after 31 Dec 2026 |
| Microsoft Azure Fundamentals, **AZ-900** | Active; no retirement announced | Skills measured as of 20 Jul 2026 | Microsoft revises outlines several times a year |
| Microsoft Azure Developer Associate, **AZ-204** | **Retired 31 Jul 2026** | Skills measured as of 14 Jan 2026 (last outline) | No replacement named on the official pages. Listed as retired; no path offered |

## Sources

### AWS Certified Cloud Practitioner (CLF-C02)

- Exam guide: https://docs.aws.amazon.com/aws-certification/latest/cloud-practitioner-02/cloud-practitioner-02.html
  (domain pages `cloud-practitioner-02-domain1` to `-domain4`, `clf-02-in-scope-services`,
  `clf-02-out-of-scope-services`, `clf-02-revisions`)
- Certification page: https://aws.amazon.com/certification/certified-cloud-practitioner/
- Read: 27 Dec 2026. Guide revisions listed: 1.0 (24 Jun 2026), 1.1 (28 Aug 2026), 1.2 (24 Sep
  2026), 1.3 (29 Oct 2026). The page does not say which is current; 1.3 is the latest listed.
- Format: 65 questions (50 scored, 15 unscored), multiple choice and multiple response, 90
  minutes, passing score 700 on a scale of 100 to 1,000, compensatory scoring, unanswered counts
  as incorrect. USD 100. Valid three years.
- Domains: Cloud Concepts 24%, Security and Compliance 30%, Cloud Technology and Services 34%,
  Billing, Pricing, and Support 12%. 19 task statements (4 + 4 + 8 + 3).
- Not read: the "Technologies and Concepts" page linked from the guide.

Facts checked against official product pages while writing the content (27 Dec 2026), because
they differ from older study material:

| Fact | Official page |
| --- | --- |
| AWS Support plans are Basic, Business Support+, Enterprise Support and Unified Operations; Developer, Business and Enterprise On-Ramp end on 1 Jan 2027 | aws.amazon.com/premiumsupport/plans, docs.aws.amazon.com/awssupport/latest/user/aws-support-plans.html and support-plans-eos.html |
| AWS Lambda's maximum function timeout is 1,800 seconds (30 minutes) | docs.aws.amazon.com/lambda/latest/dg/configuration-timeout.html and gettingstarted-limits.html (read twice, by two separate checks) |
| AWS Application Migration Service is now "AWS Transform MGN"; AWS Migration Hub and AWS Application Discovery Service are closed to new customers and retire on 31 Mar 2027 | AWS documentation for each service |
| The Well-Architected Framework was revised on 16 Nov 2026 (still six pillars; some design principles renamed) | docs.aws.amazon.com/wellarchitected |
| Current names: AWS Quick (BI feature "AWS Quick Sight"), Amazon WorkSpaces Applications (was AppStream 2.0), Amazon Connect Customer, Amazon SageMaker AI, AWS Security Hub CSPM (the standards checks within Security Hub) | AWS documentation for each service |
| Standard Reserved Instances can be sold in the Reserved Instance Marketplace and not exchanged; Convertible the reverse | docs.aws.amazon.com/AWSEC2/latest/UserGuide/reserved-instances-types.html |
| Spot Instances get a two-minute interruption notice | docs.aws.amazon.com/AWSEC2/latest/UserGuide/spot-instance-termination-notices.html |

The exam guide still uses several older names (Amazon Quick, Amazon AppStream 2.0, Amazon
Connect, AWS Application Migration Service). Lessons and answer options give the current name
and the name the guide uses, so a learner recognizes both.

Known unverified statements, each written from long-stable knowledge and not re-read on an
official page (candidates for the next review): the capability lists of each AWS CAF
perspective (two questions depend on them: `awsf-migration-caf-perspectives-spend-and-risk`,
`awsf-migration-caf-framework-security-capabilities`), AWS Budgets actions, the AWS Price List
API, the private marketplace feature, that same-Availability-Zone traffic is free (confirmed
only from a search summary), and that MySQL to Aurora MySQL needs no schema conversion.

### AWS Certified Developer - Associate (DVA-C03)

- Exam guide: https://docs.aws.amazon.com/aws-certification/latest/developer-associate-03/developer-associate-03.html
  (domain pages 1 to 4 and `dva-03-comparison`)
- Certification page: https://aws.amazon.com/certification/certified-developer-associate/
- Read: 27 Dec 2026. Registration for DVA-C03 opened 27 Oct 2026; the last day for DVA-C02 was
  30 Nov 2026; DVA-C03 is in use from 1 Dec 2026.
- Format: 65 questions (50 scored, 15 unscored), 130 minutes, passing score 720 of 1,000. USD 150.
- Domains: Development with AWS Services 30%, Security 26%, Testing and Deployment 22%,
  Troubleshooting and Optimization 22% (DVA-C02 was 32/26/24/18). 12 task statements, including
  the new Task 2.3 on the security risks of integrating AI services.
- Not read: `dva-03-technologies-concepts`, `dva-03-service-mentions`, the in-scope and
  out-of-scope service lists. Read them before writing content.

### AWS Certified Solutions Architect - Associate (SAA-C03)

- Exam guide: https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-associate-03/solutions-architect-associate-03.html
  (domain pages 1 to 4 and `saa-03-revisions`)
- Certification page: https://aws.amazon.com/certification/certified-solutions-architect-associate/
- Read: 27 Dec 2026. Guide version 1.0 (28 Aug 2026), 1.1 (29 Oct 2026). No SAA-C04 announced.
- Format: 65 questions (50 scored, 15 unscored), 130 minutes, passing score 720 of 1,000. USD 150.
- Domains: Design Secure Architectures 30%, Design Resilient Architectures 26%, Design
  High-Performing Architectures 24%, Design Cost-Optimized Architectures 20%. 14 task statements.
- Not read: the technologies, service-mention and in-scope/out-of-scope pages.

### Microsoft Azure Fundamentals (AZ-900)

- Study guide: https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/az-900
- Certification page: https://learn.microsoft.com/en-us/credentials/certifications/azure-fundamentals/
- Read: 27 Dec 2026. Skills measured as of 20 Jul 2026 (minor changes from the previous outline).
- Format: 45 minutes; passing score 700 or greater. Microsoft does not publish the number of
  questions or the question types.
- Skill areas: Describe cloud concepts 25–30%, Describe Azure architecture and services 35–40%,
  Describe Azure management and governance 30–35%. 11 skill groups.

### Microsoft Azure Developer Associate (AZ-204): retired

- Study guide: https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/az-204
- Certification page: https://learn.microsoft.com/en-us/credentials/certifications/azure-developer/
- Read: 27 Dec 2026. The study guide says the exam was retired on 31 Jul 2026; the certification
  page says the certification and its renewal assessment are retired. Neither names a replacement
  (both link to a Microsoft Tech Community post that was not read).
- Decision: listed in the catalog as retired and not offered, with the last outline for
  reference. No path will be built for a retired exam. If Microsoft names a successor, treat it
  as a new certification and start from its own study guide.

## Not yet checked (do this before any work starts)

These are in the roadmap but their current codes, names, versions and outlines have **not** been
verified. Do not assume historical codes.

| Certification | What to verify first |
| --- | --- |
| AWS operations associate (historically "SysOps Administrator") | Current name and exam code |
| Microsoft AZ-104, AZ-400 | Whether each is still active (AZ-204's retirement shows the associate lineup is changing) |
| CKA, CKAD | Current Kubernetes version of the exam and the curriculum on the CNCF curriculum repository |
| RHCSA (EX200) | The RHEL version the exam is delivered on, and the current objectives |
| HashiCorp Terraform Associate | Current exam version number and the Terraform version it targets |
| CompTIA Security+, Network+ | Current exam codes |

## Change log

| Date | Change |
| --- | --- |
| 2026-12-27 | First check. CLF-C02, DVA-C03, SAA-C03 and AZ-900 confirmed active; AZ-204 found retired (31 Jul 2026) and listed as not offered. CLF-C02 content written against guide revision 1.3. |

## Keeping this current

- `source.checkedAt` in each definition is the date of the last read; the certification page in
  the app shows it to learners.
- When a guide changes: update the definition's objectives, bump its `version`, update this file
  and its change log, and run `npm run certifications:report`. Attempts record the certification
  version they were drawn from, so earlier results stay attributable to the outline they used.
- When an exam retires: set `examStatus: 'retired'`, `availability: 'not-offered'` and
  `source.retiresAt`. The build fails if a retired exam is offered.
- A scheduled freshness check (fetch each guide, compare with a stored fingerprint, open an issue
  on change) is not built yet. It must only flag changes for review, never rewrite content.
