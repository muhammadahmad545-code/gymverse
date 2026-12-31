import { DestroyRef, Signal, effect, inject, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { Paged } from '../core/models';
import { Loader } from './ui';

type Params = Record<string, string | null>;

/**
 * The search box, filters and page number of a list. They live in the address, so a list can be
 * bookmarked, shared and reached with the Back button. Create it in a field of the page, with the
 * lists it pages through and the page's `q` input if it has a search box.
 */
export class ListUrl {
  private router = inject(Router);
  private timer?: ReturnType<typeof setTimeout>;
  /** What the search box shows. The address follows once the typing pauses. */
  readonly search = signal('');

  constructor(lists: Pick<Loader<Paged<unknown>>, 'data'>[], q?: Signal<string | undefined>) {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
    if (q) {
      effect(() => {
        const text = q() || '';
        // Only when the address really differs, so a space being typed is not taken away.
        untracked(() => text !== this.search().trim() && this.search.set(text));
      });
    }
    // When the last row of the last page is removed, that page is gone: show the one before it.
    for (const list of lists) {
      effect(() => {
        const meta = list.data()?.meta;
        if (meta && meta.page > meta.pages) untracked(() => this.navigate({ page: pageParam(meta.pages) }, true));
      });
    }
  }

  /** `extra` filters change together with the search. */
  typed(text: string, extra: Params = {}): void {
    this.search.set(text);
    clearTimeout(this.timer);
    // Replaces the address, so the Back button does not step through every pause in the typing.
    this.timer = setTimeout(() => this.navigate({ ...extra, q: text.trim() || null, page: null }, true), 300);
  }

  /** Changing a filter goes back to page 1. */
  filter(params: Params): void {
    this.navigate({ ...params, page: null });
  }

  goTo(page: number): void {
    this.navigate({ page: pageParam(page) });
  }

  clear(): void {
    clearTimeout(this.timer);
    this.search.set('');
    this.router.navigate([], { queryParams: {} });
  }

  private navigate(queryParams: Params, replaceUrl = false): void {
    this.router.navigate([], { queryParams, queryParamsHandling: 'merge', replaceUrl });
  }
}

const pageParam = (page: number) => (page > 1 ? String(page) : null);
