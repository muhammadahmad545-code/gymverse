import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { Auth } from './auth';
import { Toasts } from './toast';

/** Adds the sign-in token to API calls, and signs out when the API says the session is over. */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(Auth);
  const toasts = inject(Toasts);
  const isApi = req.url.startsWith(environment.apiUrl);
  // Signing in does not depend on an earlier session, and a wrong password there does not end one.
  const signingIn = /\/auth\/(login|register|demo)$/.test(req.url);
  const token = isApi && !signingIn ? auth.token : null;
  const request = token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;
  return next(request).pipe(
    tap({
      error: (err) => {
        // A suspended account is turned away on every request, so sign it out rather than leave it half signed in.
        const suspended = err?.status === 403 && /suspended/i.test(err?.error?.message || '');
        // At start-up `Auth.restore` asks who is signed in and deals with a refusal itself.
        const restoring = req.method === 'GET' && req.url.endsWith('/auth/me');
        // Only the first of several failing requests signs out; a newer sign-in is left alone.
        if (token && auth.token === token && (suspended || (err?.status === 401 && !restoring))) {
          auth.clear();
          toasts.show(suspended ? 'Your account is suspended. Please contact the gym.' : 'Your session ended. Please sign in again.');
          auth.askToSignIn();
        }
      },
    }),
  );
};
