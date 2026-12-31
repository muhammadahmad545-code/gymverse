import { FilterSheet } from '../../shared/filter-sheet';
import { Reveal } from '../../shared/motion';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Api } from '../../core/api';
import { DIETS, GOALS, LEVELS } from '../../core/labels';
import { DietPlan, ExercisePlan, Paged } from '../../core/models';
import { PlanCard } from '../../shared/cards';
import { ListUrl } from '../../shared/list-url';
import { Loader, UI } from '../../shared/ui';

type Kind = 'exercise' | 'diet';

const TEXT: Record<Kind, { title: string; text: string; noun: string; other: string; otherLink: string }> = {
  exercise: {
    title: 'Exercise plans',
    text: 'Weekly workouts from our trainers, laid out day by day with sets, reps and rest. Save the ones you like to your account.',
    noun: 'workout plan',
    other: 'Looking for meals instead? See diet plans',
    otherLink: '/diet-plans',
  },
  diet: {
    title: 'Diet plans',
    text: 'A full day of meals with calories and macros, written by our trainers. Filter by goal or diet type and save what suits you.',
    noun: 'diet plan',
    other: 'Looking for workouts instead? See exercise plans',
    otherLink: '/exercise-plans',
  },
};

@Component({
  selector: 'app-plan-list-page',
  imports: [FilterSheet, Reveal, FormsModule, RouterLink, PlanCard, ...UI],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-head [shot]="kind() === 'diet' ? 'food' : 'ropes'" at="60% 45%" [title]="copy().title" [text]="copy().text">
      <a [routerLink]="copy().otherLink" class="btn-light">{{ copy().other }} <app-icon name="arrow-right" [size]="16" /></a>
    </app-page-head>

    <div class="page py-10">
      <div class="filter-bar card-pad space-y-4">
        <div class="relative min-w-0 flex-1">
          <label for="plan-search" class="sr-only">Search plans</label>
          <app-icon name="search" [size]="16" class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-500" />
          <input id="plan-search" type="search" class="input pl-9" placeholder="Search by title or summary" [ngModel]="url.search()" (ngModelChange)="url.typed($event)" maxlength="80" />
        </div>
        <app-filter-sheet [active]="(level() ? 1 : 0) + (diet() ? 1 : 0) + (goal() ? 1 : 0)">
          <div class="grid gap-3 sm:grid-cols-2">
            <div>
              <label for="plan-level" class="sr-only">Level</label>
              <select id="plan-level" class="input" [ngModel]="level() || ''" (ngModelChange)="url.filter({ level: $event || null })">
                <option value="">All levels</option>
                @for (l of levels; track l) {
                  <option [value]="l">{{ l | label }}</option>
                }
              </select>
            </div>
            @if (kind() === 'diet') {
              <div>
                <label for="plan-diet" class="sr-only">Diet type</label>
                <select id="plan-diet" class="input" [ngModel]="diet() || ''" (ngModelChange)="url.filter({ diet: $event || null })">
                  <option value="">Any diet</option>
                  @for (d of diets; track d) {
                    <option [value]="d">{{ d | label }}</option>
                  }
                </select>
              </div>
            }
          </div>
          <div class="flex flex-wrap gap-2" role="group" aria-label="Goal">
            <button type="button" class="chip" [class.active]="!goal()" [attr.aria-pressed]="!goal()" (click)="url.filter({ goal: null })">All goals</button>
            @for (g of goals; track g) {
              <button type="button" class="chip" [class.active]="goal() === g" [attr.aria-pressed]="goal() === g" (click)="url.filter({ goal: g })">{{ g | label }}</button>
            }
          </div>
        </app-filter-sheet>
      </div>


      <div class="mt-8">
        @if (list.data(); as res) {
          <p class="mb-4 text-sm text-ink-500" aria-live="polite">{{ res.meta.total }} {{ copy().noun }}{{ res.meta.total === 1 ? '' : 's' }}</p>
        }
        @if (list.loading() && !list.data()) {
          <app-skeleton-grid />
        } @else if (list.error()) {
          <app-error [message]="list.error()!" (retry)="list.load()" />
        } @else if (list.data(); as res) {
          <h2 class="sr-only">Plans</h2>
          <div class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3" [class.opacity-60]="list.loading()">
            @for (p of res.items; track p._id; let i = $index) {
              <app-plan-card [plan]="p" [kind]="kind()" [appReveal]="(i % 3) * 90" />
            }
          </div>
          @if (!res.items.length) {
            <div class="card">
              <app-empty [icon]="kind() === 'diet' ? 'apple' : 'dumbbell'" [title]="'No ' + copy().noun + (filtered() ? 's match' : 's yet')" [text]="filtered() ? 'Try another goal or level, or clear your search.' : 'Our trainers have not published one yet. Please check back soon.'">
                @if (filtered()) {
                  <button type="button" class="btn-outline btn-sm" (click)="url.clear()">Clear filters</button>
                }
              </app-empty>
            </div>
          }
          <app-pager [meta]="res.meta" (go)="url.goTo($event)" />
        }
      </div>
    </div>
  `,
})
export class PlanListPage {
  private api = inject(Api);

  /** From the route's data. */
  readonly kind = input<Kind>('exercise');
  readonly q = input<string>();
  readonly goal = input<string>();
  readonly level = input<string>();
  readonly diet = input<string>();
  readonly page = input<string>();

  readonly goals = GOALS;
  readonly levels = LEVELS;
  readonly diets = DIETS;
  readonly copy = computed(() => TEXT[this.kind()]);

  readonly query = computed(() => ({
    q: this.q(),
    goal: this.goal(),
    level: this.level(),
    diet: this.kind() === 'diet' ? this.diet() : null,
    page: this.page(),
    limit: 12,
  }));
  readonly list = new Loader<Paged<ExercisePlan | DietPlan>>(() =>
    this.api.page<ExercisePlan | DietPlan>(this.kind() === 'diet' ? '/diet-plans' : '/exercise-plans', this.query()),
  );
  readonly url = new ListUrl([this.list], this.q);
  readonly filtered = computed(() => !!(this.q() || this.goal() || this.level() || (this.kind() === 'diet' && this.diet())));

  constructor() {
    effect(() => {
      this.kind();
      this.query();
      untracked(() => this.list.load(true));
    });
  }
}
