import { Slide } from '../../shared/fx';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Api, errorMessage, fieldErrors } from '../../core/api';
import { tap } from 'rxjs';
import { Message } from '../../core/models';
import { Toasts } from '../../core/toast';
import { Icon } from '../../shared/icon';
import { AgoPipe, Avatar, Empty, ErrorBox, LabelPipe, Loader, Pager, Spinner } from '../../shared/ui';
import { ListUrl } from '../../shared/list-url';
import { AdminCounts, AdminHead, badgeClass } from './admin-shared';
import { Dialog } from '../../shared/dialog';

const FILTERS = [
  { value: '', text: 'Open' },
  { value: 'new', text: 'New' },
  { value: 'read', text: 'Read' },
  { value: 'replied', text: 'Replied' },
  { value: 'archived', text: 'Archived' },
];

@Component({
  selector: 'app-admin-messages',
  imports: [Slide, FormsModule, DatePipe, RouterLink, Icon, AgoPipe, Avatar, Empty, ErrorBox, LabelPipe, Pager, Spinner, AdminHead],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-admin-head title="Gym inbox" text="Messages from the contact form and from members. Your reply is emailed to the sender." />

    <nav appSlide class="tabs mb-5" aria-label="Message status">
      @for (f of filters; track f.value) {
        <a class="tab" [class.active]="(status() || '') === f.value" [routerLink]="[]" [queryParams]="{ status: f.value || null, page: null }" [attr.aria-current]="(status() || '') === f.value ? 'page' : null">
          {{ f.text }}
          @if (f.value === 'new' && unread()) {
            <span class="badge-brand ml-1">{{ unread() }}</span>
          }
        </a>
      }
    </nav>

    <div class="grid gap-6 *:min-w-0 lg:grid-cols-5">
      <section class="lg:col-span-2" aria-label="Messages">
        @if (inbox.error()) {
          <app-error [message]="inbox.error()!" (retry)="inbox.load(true)" />
        } @else if (!inbox.data()) {
          <div class="card divide-y divide-ink-100" aria-busy="true" aria-label="Loading">
            @for (i of [1, 2, 3, 4]; track i) {
              <div class="space-y-2 p-4"><div class="skeleton h-3 w-1/3"></div><div class="skeleton h-3 w-3/4"></div></div>
            }
          </div>
        } @else if (inbox.data()!.items.length) {
          <ul class="card divide-y divide-ink-100 overflow-hidden" [class.opacity-60]="inbox.loading()">
            @for (m of inbox.data()!.items; track m._id) {
              <li>
                <button
                  type="button"
                  class="flex w-full items-start gap-3 px-4 py-3.5 text-left transition hover:bg-ink-50"
                  [class.bg-brand-50]="openId() === m._id"
                  [attr.aria-current]="openId() === m._id ? 'true' : null"
                  (click)="open(m)"
                >
                  <app-avatar [name]="m.name" [size]="36" />
                  <span class="min-w-0 flex-1">
                    <span class="flex items-baseline justify-between gap-2">
                      <span class="truncate text-sm" [class.font-semibold]="m.status === 'new'" [class.text-ink-900]="m.status === 'new'">{{ m.name }}</span>
                      <span class="shrink-0 text-[11px] text-ink-500">{{ m.createdAt | ago }}</span>
                    </span>
                    <span class="block truncate text-sm" [class.font-semibold]="m.status === 'new'" [class.text-ink-800]="m.status === 'new'" [class.text-ink-600]="m.status !== 'new'">{{ m.subject }}</span>
                    <span class="mt-1 flex items-center gap-2">
                      <span [class]="badge(m.status)">{{ m.status | label }}</span>
                      @if (m.replies.length) {
                        <span class="text-[11px] text-ink-500">{{ m.replies.length }} {{ m.replies.length === 1 ? 'reply' : 'replies' }}</span>
                      }
                    </span>
                  </span>
                </button>
              </li>
            }
          </ul>
          <app-pager [meta]="inbox.data()!.meta" (go)="url.goTo($event)" />
        } @else {
          <div class="card">
            <app-empty icon="inbox" [title]="emptyTitle()" text="Messages sent from the contact page land here." />
          </div>
        }
      </section>

      <section class="lg:col-span-3" aria-label="Conversation" id="message-thread">
        @if (!openId()) {
          <div class="card hidden h-full min-h-[16rem] items-center justify-center p-8 text-center text-sm text-ink-500 lg:flex">
            <div>
              <app-icon name="message" [size]="28" class="mx-auto mb-2 text-ink-300" />
              Choose a message to read it and reply.
            </div>
          </div>
        } @else if (detail.error()) {
          <app-error [message]="detail.error()!" (retry)="detail.load()" />
        } @else if (detail.data(); as m) {
          <article class="card overflow-hidden">
            <header class="border-b border-ink-100 p-5">
              <div class="flex flex-wrap items-start justify-between gap-3">
                <div class="min-w-0">
                  <h2 class="text-lg font-semibold">{{ m.subject }}</h2>
                  <p class="mt-1 text-sm text-ink-600">
                    {{ m.name }} &lt;<a [href]="'mailto:' + m.email" class="text-brand-700 hover:underline">{{ m.email }}</a>&gt;
                  </p>
                  <p class="text-xs text-ink-500">{{ m.createdAt | date: 'd MMM y, h:mm a' }}{{ m.from ? ', has an account' : ', sent without an account' }}</p>
                </div>
                <span [class]="badge(m.status)">{{ m.status | label }}</span>
              </div>
              <div class="mt-4 flex flex-wrap gap-2">
                @if (m.status === 'archived') {
                  <button type="button" class="btn-outline btn-sm" [disabled]="busy()" (click)="setStatus(m, 'read')"><app-icon name="inbox" [size]="14" /> Move back to inbox</button>
                } @else {
                  <button type="button" class="btn-outline btn-sm" [disabled]="busy()" (click)="setStatus(m, 'archived')"><app-icon name="bookmark" [size]="14" /> Archive</button>
                }
                @if (m.status === 'read') {
                  <button type="button" class="btn-ghost btn-sm" [disabled]="busy()" (click)="setStatus(m, 'new')">Mark as new</button>
                }
                <button type="button" class="btn-danger btn-sm ml-auto" [disabled]="busy()" (click)="remove(m)"><app-icon name="trash" [size]="14" /> Delete</button>
              </div>
            </header>

            <ol class="space-y-4 p-5">
              <li class="rounded-2xl bg-ink-50 p-4">
                <p class="text-xs font-semibold text-ink-500">{{ m.name }} wrote</p>
                <p class="mt-1.5 whitespace-pre-line text-sm leading-6 text-ink-800">{{ m.body }}</p>
              </li>
              @for (r of m.replies; track r._id) {
                <li class="rounded-2xl p-4" [class]="r.by === m.from && m.from ? 'bg-ink-50' : 'ml-6 border border-brand-100 bg-brand-50/60'">
                  <p class="text-xs font-semibold text-ink-500">{{ r.byName }}, {{ r.at | ago }}</p>
                  <p class="mt-1.5 whitespace-pre-line text-sm leading-6 text-ink-800">{{ r.body }}</p>
                </li>
              }
            </ol>

            <form class="border-t border-ink-100 p-5" (ngSubmit)="reply(m)">
              <label for="reply-body" class="label">Reply to {{ m.name }}</label>
              <textarea id="reply-body" name="reply" rows="5" maxlength="3000" class="input" [attr.aria-invalid]="replyError() ? true : null" [(ngModel)]="replyText" placeholder="Write your answer. It is sent to the sender by email."></textarea>
              @if (replyError()) {
                <p class="field-error">{{ replyError() }}</p>
              } @else {
                <p class="hint">{{ replyText().length }}/3000. Sent by email to {{ m.email }}.</p>
              }
              <button type="submit" class="btn-primary mt-3" [disabled]="sending()">
                @if (sending()) {
                  <app-spinner [size]="16" /> Sending
                } @else {
                  <app-icon name="send" [size]="16" /> Send reply
                }
              </button>
            </form>
          </article>
        } @else {
          <div class="card-pad space-y-3" aria-busy="true" aria-label="Loading the message">
            <div class="skeleton h-5 w-1/2"></div>
            <div class="skeleton h-3 w-1/3"></div>
            <div class="skeleton h-24 w-full"></div>
          </div>
        }
      </section>
    </div>
  `,
})
export class AdminMessagesPage {
  private dialog = inject(Dialog);
  private api = inject(Api);
  private toasts = inject(Toasts);
  private counts = inject(AdminCounts);

  readonly status = input<string>();
  readonly page = input<string>();
  readonly filters = FILTERS;
  readonly badge = badgeClass;

  readonly inbox = new Loader(() => this.api.page<Message>('/messages/inbox', { status: this.status(), page: this.page(), limit: 20 }));
  readonly openId = signal<string | null>(null);
  readonly url = new ListUrl([this.inbox]);
  /** Opening a new message marks it as read on the server, so the list and the numbers follow. */
  readonly detail = new Loader(() => this.api.get<Message>(`/messages/${this.openId()}`).pipe(tap((m) => this.opened(m))));
  readonly unread = computed(() => this.inbox.data()?.meta.unread ?? 0);
  readonly emptyTitle = computed(() => {
    const s = this.status();
    return s === 'archived' ? 'Nothing archived' : s ? `No ${s} messages` : 'Your inbox is empty';
  });

  readonly replyText = signal('');
  readonly replyError = signal('');
  readonly sending = signal(false);
  readonly busy = signal(false);

  constructor() {
    effect(() => {
      this.status();
      this.page();
      untracked(() => this.inbox.load(true));
    });
  }

  open(m: Message): void {
    if (this.openId() !== m._id) {
      this.replyText.set('');
      this.replyError.set('');
    }
    this.openId.set(m._id);
    this.detail.load();
    if (window.matchMedia('(max-width: 1023px)').matches) {
      setTimeout(() => document.getElementById('message-thread')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    }
  }

  reply(m: Message): void {
    const body = this.replyText().trim();
    if (body.length < 2) {
      this.replyError.set('Write 2 to 3000 characters.');
      return;
    }
    this.replyError.set('');
    this.sending.set(true);
    this.api.post<Message>(`/messages/${m._id}/reply`, { body }).subscribe({
      next: (updated) => {
        this.sending.set(false);
        if (this.openId() === updated._id) {
          this.replyText.set('');
          this.detail.data.set(updated);
        }
        this.refresh();
        this.toasts.success(`Reply sent to ${m.email}.`);
      },
      error: (err) => {
        this.sending.set(false);
        const fields = fieldErrors(err);
        if (fields['body']) this.replyError.set(fields['body']);
        else this.toasts.error(errorMessage(err, 'Your reply could not be sent.'));
      },
    });
  }

  setStatus(m: Message, status: Message['status']): void {
    this.busy.set(true);
    this.api.put<Message>(`/messages/${m._id}/status`, { status }).subscribe({
      next: (updated) => {
        this.busy.set(false);
        if (this.openId() === updated._id) this.detail.data.set(updated);
        this.refresh();
        this.toasts.success(status === 'archived' ? 'Message archived.' : status === 'new' ? 'Marked as new.' : 'Moved back to the inbox.');
      },
      error: (err) => {
        this.busy.set(false);
        this.toasts.error(errorMessage(err, 'This change could not be saved.'));
      },
    });
  }

  async remove(m: Message): Promise<void> {
    if (!await this.dialog.ask(`Delete the message "${m.subject}" from ${m.name}, with all its replies? This cannot be undone.`)) return;
    this.busy.set(true);
    this.api.delete(`/messages/${m._id}`).subscribe({
      next: () => {
        this.busy.set(false);
        this.openId.set(null);
        this.detail.data.set(null);
        this.refresh();
        this.toasts.success('Message deleted.');
      },
      error: (err) => {
        this.busy.set(false);
        this.toasts.error(errorMessage(err, 'This message could not be deleted.'));
      },
    });
  }

  private opened(m: Message): void {
    const page = this.inbox.data();
    const wasNew = page?.items.some((x) => x._id === m._id && x.status === 'new');
    if (!page || !wasNew) return;
    this.inbox.data.set({ items: page.items.map((x) => (x._id === m._id ? m : x)), meta: { ...page.meta, unread: Math.max(0, (page.meta.unread ?? 0) - 1) } });
    this.counts.refresh();
  }

  /** The list and the number in the side menu, after something changed. */
  private refresh(): void {
    this.inbox.load(true);
    this.counts.refresh();
  }
}
