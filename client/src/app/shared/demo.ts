import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Auth } from '../core/auth';
import { Gym } from '../core/gym';

/** A thin bar above every page that says the gym is not real. Gone when the server has DEMO_LOGIN=off. */
@Component({
  selector: 'app-demo-bar',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'contents' },
  template: `
    @if (gym.demoLogin()) {
      <aside class="demo-bar" aria-label="About this demo">
        <p class="page py-2 text-center text-sm">
          This is a demo. The gym, its people, reviews and prices are made up.
          @if (!auth.signedIn()) {
            <a routerLink="/auth/login" class="whitespace-nowrap font-bold underline underline-offset-4">Try it without an account</a>
          }
        </p>
      </aside>
    }
  `,
})
export class DemoBar {
  readonly gym = inject(Gym);
  readonly auth = inject(Auth);
}

/** A small label beside made-up things, such as the address. Shows nothing on a real gym's site. */
@Component({
  selector: 'app-demo-note',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (gym.demoLogin()) {
      <span class="demo-note">{{ text() }}</span>
    }
  `,
})
export class DemoNote {
  readonly gym = inject(Gym);
  readonly text = input.required<string>();
}
