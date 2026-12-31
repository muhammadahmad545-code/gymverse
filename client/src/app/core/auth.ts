import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, catchError, of, tap, retry, throwError, timer } from 'rxjs';
import { Api } from './api';
import { Role, Session, User } from './models';

const TOKEN_KEY = 'gymverse.token';
// The three shared demo logins (same list as the server). They cannot change their password.
export const DEMO_EMAILS = ['member@gymverse.demo', 'trainer@gymverse.demo', 'admin@gymverse.demo'];

/** A `next` address is followed only if it is a path on this site. */
function safeNext(next: string | null | undefined): string | null {
  return next && next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/\\') ? next : null;
}

/** Who is signed in. The token lives in localStorage; the user is refreshed from the API on start. */
@Injectable({ providedIn: 'root' })
export class Auth {
  private api = inject(Api);
  private router = inject(Router);

  readonly user = signal<User | null>(null);
  readonly ready = signal(false);
  readonly signedIn = computed(() => !!this.user());
  readonly role = computed<Role | null>(() => this.user()?.role ?? null);
  readonly isDemo = computed(() => DEMO_EMAILS.includes(this.user()?.email ?? ''));

  /** The token, only in browsers that refuse to store it: the session then lasts for this tab. */
  private held: string | null = null;

  constructor() {
    // Someone signed out, or in as another person, in another tab of this browser: follow them.
    addEventListener('storage', (e) => {
      if (e.key !== TOKEN_KEY && e.key !== null) return;
      const before = this.user();
      if (!this.token) {
        this.user.set(null);
        if (before) this.router.navigateByUrl('/');
        return;
      }
      this.refresh().subscribe({
        next: (now) => before && before.id !== now.id && this.router.navigateByUrl(this.home()),
        error: () => undefined,
      });
    });
  }

  get token(): string | null {
    try {
      return localStorage.getItem(TOKEN_KEY) ?? this.held;
    } catch {
      return this.held;
    }
  }

  /** Called once at start-up: loads the user if a token is stored. */
  restore(): Observable<unknown> {
    if (!this.token) {
      this.ready.set(true);
      return of(null);
    }
    return this.refresh().pipe(
      // A slow or briefly unreachable server should not sign anyone out: try again a couple of times.
      retry({ count: 2, delay: (err) => (err?.status === 401 || err?.status === 403 ? throwError(() => err) : timer(1500)) }),
      catchError((err) => {
        // Only a real "not signed in" answer forgets the token; otherwise it is kept for the next visit.
        if (err?.status === 401 || err?.status === 403) this.clear();
        return of(null);
      }),
      tap(() => this.ready.set(true)),
    );
  }

  refresh(): Observable<User> {
    const asked = this.token;
    // An answer that arrives after signing out, or in as someone else, is about the old session.
    return this.api.get<User>('/auth/me').pipe(tap((u) => this.token === asked && this.user.set(u)));
  }

  /** Refreshes in the background, for when an action changed something the header or dashboard shows. */
  sync(): void {
    this.refresh().subscribe({ error: () => undefined });
  }

  login(email: string, password: string): Observable<Session> {
    return this.api.post<Session>('/auth/login', { email, password }).pipe(tap((s) => this.start(s)));
  }

  demo(role: Role): Observable<Session> {
    return this.api.post<Session>('/auth/demo', { role }).pipe(tap((s) => this.start(s)));
  }

  register(body: Record<string, unknown>): Observable<Session> {
    return this.api.post<Session>('/auth/register', body).pipe(tap((s) => this.start(s)));
  }

  /** Stores a new session (login, sign-up, password change or reset). */
  start(session: Session): void {
    this.keep(session.token);
    this.user.set(session.user);
    // /auth/me adds the trainer application status, which the session does not include.
    this.sync();
  }

  update(user: User): void {
    this.user.update((old) => ({ ...user, trainerStatus: user.trainerStatus ?? old?.trainerStatus ?? null }));
  }

  /**
   * The stored token goes at once, so closing the page straight after still signs out. An editor with
   * unsaved work may ask before leaving; someone who stays there keeps the session.
   */
  async logout(): Promise<void> {
    const token = this.token;
    this.forget();
    this.held = token;
    const stayed = (await this.router.navigateByUrl('/').catch(() => null)) === false;
    if (stayed && token) this.keep(token);
    else this.clear();
  }

  /** Ends the session on this device. */
  clear(): void {
    this.forget();
    this.user.set(null);
  }

  private keep(token: string): void {
    try {
      localStorage.setItem(TOKEN_KEY, token);
      this.held = null;
    } catch {
      this.held = token;
    }
  }

  private forget(): void {
    this.held = null;
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch {
      /* storage is blocked, so nothing was stored */
    }
  }

  has(...roles: Role[]): boolean {
    const role = this.role();
    return !!role && roles.includes(role);
  }

  /** Sends a visitor to sign in, and back to this page afterwards. */
  askToSignIn(): void {
    this.router.navigate(['/auth/login'], { queryParams: { next: this.router.url } });
  }

  /** Where to go after signing in: the page that asked for it, or else the person's own area. */
  landing(next: string | null | undefined): string {
    return safeNext(next) || this.home();
  }

  /** Where each role lands after signing in. */
  home(): string {
    return this.role() === 'admin' ? '/admin' : this.role() === 'trainer' ? '/studio' : '/dashboard';
  }
}
