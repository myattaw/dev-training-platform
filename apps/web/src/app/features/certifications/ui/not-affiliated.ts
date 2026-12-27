import { ChangeDetectionStrategy, Component } from '@angular/core';

/** The independence and no-guarantee notice shown on every certification page. */
@Component({
  selector: 'app-certification-notice',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p class="notice text-secondary">
      PracStack is independent: it is not affiliated with, sponsored or endorsed by any
      certification provider, and certification names are trademarks of their owners. All lessons
      and questions are original and written from the providers' public exam objectives; none are
      real exam questions. Practice results estimate how well you know the objectives. They are not
      official scores and cannot guarantee that you pass.
    </p>
  `,
  styles: `
    .notice {
      max-width: 90ch;
      margin: var(--space-5) 0 0;
      font-size: var(--font-size-sm);
    }
  `,
})
export class CertificationNotice {}
