# FLOQ device and release acceptance checklist

This checklist distinguishes automated browser coverage from checks that require the owner's real devices or assistive technology. Do not mark a manual check complete based on a Chromium CI run.

## Screen reader: NVDA
- Use a Windows device with NVDA installed and the current Firefox or Chrome browser.
- Start at the homepage and navigate using H, Tab, Shift+Tab, Enter, Space, and form-field navigation.
- Confirm every interactive control has a meaningful Arabic name and visible focus.
- Sign in as a student, open an exam, answer each supported question type, submit, and inspect the result announcements.
- Confirm timer updates and submission/error messages are announced without excessive repeated speech.
- Repeat key teacher and admin tasks; verify dialogs, tables, status changes, and validation messages are announced.
- Record NVDA version, browser/version, device, date, and any failure before sign-off.

## Microsoft Edge and Apple Safari
- Edge: test current stable Edge on Windows, including login persistence, teacher exam creation, student exam completion, responsive layouts, downloads, and PWA install prompt.
- Safari: test current Safari on a real macOS or iOS device. Check login/session behavior, file upload, date/time controls, exam timer, PWA Add to Home Screen, and service-worker cache behavior.
- Playwright Chromium tests are not proof of Edge or Safari compatibility.

## Real offline exam recovery
- Use a dedicated test student and a non-production test exam.
- Start the exam while online and answer at least one question of each enabled type.
- Disable Wi-Fi/mobile data during the attempt, reload only if the test protocol calls for it, and observe the offline indicator.
- Restore connectivity and verify answers synchronize exactly once, the timer/deadline is respected, and submission is not duplicated.
- Repeat with browser closure/reopen. Never use a real graded student attempt for destructive testing.

## Load testing and 500 concurrent students
- Do not launch a 500-user test against the live Free-tier Supabase project without an agreed, quota-safe test window and isolated test data.
- Begin with staged tests (10, 25, 50, 100 virtual users) on a staging environment, monitor database/API latency and error rates, then evaluate whether the free-tier quotas support the target.
- A successful 500-user simulation must report request rate, p50/p95/p99 latency, error rate, DB CPU/connections, and storage/network usage. No capacity guarantee should be stated before this evidence exists.

## Release sign-off fields
- NVDA: Pending real-device run.
- Edge: Pending real-device run.
- Safari: Pending real-device run.
- Offline exam recovery: Pending manual end-to-end run.
- 500-concurrent load: Pending staged quota-safe load test.
