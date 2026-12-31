import { FilterSheet } from '../../shared/filter-sheet';
import { Reveal } from '../../shared/motion';
import { ChangeDetectionStrategy, Component, OnInit, computed, effect, inject, input, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Api } from '../../core/api';
import { Paged, Trainer } from '../../core/models';
import { TrainerCard } from '../../shared/cards';
import { ListUrl } from '../../shared/list-url';
import { Loader, UI } from '../../shared/ui';

const SORTS = [
  { value: 'rating', label: 'Top rated' },
  { value: 'experience', label: 'Most experienced' },
  { value: 'newest', label: 'Newest' },
  { value: 'price-asc', label: 'Lowest hourly rate' },
];

@Component({
  selector: 'app-trainer-list-page',
  imports: [FilterSheet, Reveal, FormsModule, RouterLink, TrainerCard, ...UI],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-head shot="coach" at="50% 25%" title="Our trainers" text="Every trainer here was reviewed and approved by the gym. Read their profile, see their programs and send them a message.">
      <a routerLink="/become-a-trainer" class="btn-light">Become a trainer</a>
    </app-page-head>

    <div class="page py-10">
      <div class="filter-bar card-pad space-y-4">
        <div class="relative min-w-0 flex-1">
          <label for="trainer-search" class="sr-only">Search trainers</label>
          <app-icon name="search" [size]="16" class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-500" />
          <input id="trainer-search" type="search" class="input pl-9" placeholder="Search by name, city or headline" [ngModel]="url.search()" (ngModelChange)="url.typed($event)" maxlength="80" />
        </div>
        <app-filter-sheet [active]="specialty() ? 1 : 0">
          <div class="grid gap-3 sm:max-w-xs">
            <div>
              <label for="trainer-sort" class="sr-only">Sort by</label>
              <select id="trainer-sort" class="input" [ngModel]="sort() || 'rating'" (ngModelChange)="url.filter({ sort: $event === 'rating' ? null : $event })">
                @for (s of sorts; track s.value) {
                  <option [value]="s.value">{{ s.label }}</option>
                }
              </select>
            </div>
          </div>
          <div class="flex flex-wrap gap-2" role="group" aria-label="Specialty">
            <button type="button" class="chip" [class.active]="!specialty()" [attr.aria-pressed]="!specialty()" (click)="url.filter({ specialty: null })">All</button>
            @for (s of specialties.data() || []; track s) {
              <button type="button" class="chip" [class.active]="specialty() === s" [attr.aria-pressed]="specialty() === s" (click)="url.filter({ specialty: s })">{{ s | label }}</button>
            }
          </div>
        </app-filter-sheet>
      </div>


      <div class="mt-8">
        @if (list.data(); as res) {
          <p class="mb-4 text-sm text-ink-500" aria-live="polite">{{ res.meta.total }} {{ res.meta.total === 1 ? 'trainer' : 'trainers' }}</p>
        }
        @if (list.loading() && !list.data()) {
          <app-skeleton-grid [count]="8" />
        } @else if (list.error()) {
          <app-error [message]="list.error()!" (retry)="list.load()" />
        } @else if (list.data(); as res) {
          <h2 class="sr-only">Trainers</h2>
          <div class="grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-4" [class.opacity-60]="list.loading()">
            @for (t of res.items; track t._id; let i = $index) {
              <app-trainer-card [trainer]="t" [appReveal]="(i % 3) * 90" />
            }
          </div>
          @if (!res.items.length) {
            <div class="card">
              <app-empty icon="users" [title]="filtered() ? 'No trainers match' : 'No trainers yet'" [text]="filtered() ? 'Try another specialty or clear your search.' : 'Trainer profiles appear here once the gym approves them.'">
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
export class TrainerListPage implements OnInit {
  private api = inject(Api);

  readonly q = input<string>();
  readonly specialty = input<string>();
  readonly sort = input<string>();
  readonly page = input<string>();

  readonly sorts = SORTS;

  readonly specialties = new Loader(() => this.api.get<string[]>('/trainers/specialties'));
  readonly query = computed(() => ({ q: this.q(), specialty: this.specialty(), sort: this.sort(), page: this.page(), limit: 12 }));
  readonly list = new Loader<Paged<Trainer>>(() => this.api.page<Trainer>('/trainers', this.query()));
  readonly url = new ListUrl([this.list], this.q);
  readonly filtered = computed(() => !!(this.q() || this.specialty()));

  constructor() {
    effect(() => {
      this.query();
      untracked(() => this.list.load(true));
    });
  }

  ngOnInit(): void {
    this.specialties.load();
  }
}
