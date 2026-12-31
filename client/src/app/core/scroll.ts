import { ViewportScroller } from '@angular/common';
import { inject } from '@angular/core';
import { Router, Scroll } from '@angular/router';
import { filter } from 'rxjs';

/**
 * Where the window stands after a navigation. A new page, or the next page of a list, starts at the
 * top; Back returns to where the person was. A filter, search or tab only changes the address of the
 * page they are on, so it stays put (the router's own setting would jump to the top each time).
 */
export function manageScroll(): void {
  const viewport = inject(ViewportScroller);
  const router = inject(Router);
  viewport.setHistoryScrollRestoration('manual');
  let last = { path: '', filters: '' };
  router.events.pipe(filter((e): e is Scroll => e instanceof Scroll)).subscribe((e) => {
    const url = 'urlAfterRedirects' in e.routerEvent ? e.routerEvent.urlAfterRedirects : e.routerEvent.url;
    const { queryParams } = router.parseUrl(url);
    delete queryParams['page'];
    const now = { path: url.split(/[?#]/)[0], filters: JSON.stringify(queryParams) };
    const filtered = now.path === last.path && now.filters !== last.filters;
    last = now;
    if (e.position) viewport.scrollToPosition(e.position);
    else if (!e.anchor && !filtered) viewport.scrollToPosition([0, 0]);
  });
}
