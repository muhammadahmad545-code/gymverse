import { inject } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { CanActivateFn, Router } from '@angular/router';
import { filter, map, take } from 'rxjs';
import { Auth } from './auth';
import { Role } from './models';

/** Waits until the stored session has been checked, then decides. */
function whenReady<T>(decide: (auth: Auth, router: Router) => T) {
  const auth = inject(Auth);
  const router = inject(Router);
  if (auth.ready()) return decide(auth, router);
  return toObservable(auth.ready).pipe(
    filter(Boolean),
    take(1),
    map(() => decide(auth, router)),
  );
}

export const signedIn: CanActivateFn = (_route, state) =>
  whenReady((auth, router) => auth.signedIn() || router.createUrlTree(['/auth/login'], { queryParams: { next: state.url } }));

/** Someone already signed in goes straight to where signing in would have taken them. */
export const signedOut: CanActivateFn = (route) =>
  whenReady((auth, router) => !auth.signedIn() || router.parseUrl(auth.landing(route.queryParamMap.get('next'))));

export const roles =
  (...allowed: Role[]): CanActivateFn =>
  (_route, state) =>
    whenReady((auth, router) => {
      if (!auth.signedIn()) return router.createUrlTree(['/auth/login'], { queryParams: { next: state.url } });
      return auth.has(...allowed) || router.createUrlTree(['/dashboard']);
    });
