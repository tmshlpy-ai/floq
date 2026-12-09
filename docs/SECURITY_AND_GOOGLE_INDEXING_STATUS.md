# FLOQ – Security and Google indexing status

Last reviewed: 9 December 2026

## Password protection

### Supabase native leaked-password protection
Supabase documents its built-in leaked-password screening as available on the Pro plan and above:
https://supabase.com/docs/guides/auth/password-security

Therefore the current free Supabase project cannot enable that native dashboard feature without a paid plan. Do not claim that the Supabase dashboard warning has been cleared, and do not upgrade or enable paid services without the owner's explicit approval.

### Free compensating check added to student registration
The student registration flow now checks candidate passwords using the free Have I Been Pwned Pwned Passwords range API:
https://haveibeenpwned.com/API/v3#PwnedPasswords

Privacy properties:
- SHA-1 hashing happens locally in the browser.
- Only the first five hexadecimal characters of the hash are sent to the API.
- The full hash suffix is compared locally against the returned range.
- The raw password and full hash are never sent to the service.
- The `Add-Padding: true` header is used.
- A known exposed password is rejected.
- If the check cannot complete, registration is paused and the user is asked to retry; the flow does not silently bypass the check.

Scope limitation: this compensating check currently covers new student registration. Password change/reset flows must be audited and brought under the same check if they are implemented in the app. This client-side check does not replace Supabase's native server-side protection and does not remove the dashboard warning.

## Google indexing

Existing technical files:
- `app/sitemap.ts` generates `https://tmshlpy-ai.github.io/floq/sitemap.xml`.
- `app/robots.ts` references the sitemap and permits crawling.
- The sitemap lists public landing, registration, archive, resources, AI, and verification pages.

Search visibility check:
- A public search for the exact GitHub Pages hostname did not return the FLOQ site in the search results at the time of review.
- This is not proof that no URL is indexed; only Google Search Console URL Inspection and the Page Indexing report can confirm Google-specific indexing status.
- Search Console has not been connected or authenticated in this development session.

Required owner action:
1. Add `https://tmshlpy-ai.github.io/floq/` as a URL-prefix property in Google Search Console.
2. Complete the verification method offered by Google.
3. Submit `sitemap.xml`.
4. Use URL Inspection for the home page, student registration page, and public past-exams page; request indexing where eligible.
5. Review Page Indexing and Core Web Vitals after Google has crawled the site.

Do not claim that the site is indexed until Search Console reports it.

## Manual verification still required

- NVDA screen-reader walkthrough using real keyboard-only navigation.
- Edge on Windows and Safari on an Apple device.
- Real exam attempt with network interruption, reload, and reconnection.
- Android and iPhone touch, viewport, keyboard, and orientation checks.
- Authentication and role-isolation checks with real separate accounts.

Automated Playwright tests are useful evidence but do not replace these manual checks.
