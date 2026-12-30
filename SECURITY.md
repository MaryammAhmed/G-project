# Security

## What protects the app
| Risk | Protection | Where |
|---|---|---|
| Guessing passwords or codes | Limits per account and per address, kept in the database; five wrong guesses destroy a code | `security.py`, `main.py` |
| Stolen database | Passwords and codes are stored only as bcrypt hashes; rate-limit keys are hashed too | `security.py` |
| Forged sign-in tokens | HS256 only, expiry required, 12 hours, ended by a password reset; online the server refuses a key under 32 characters | `security.py` |
| One company seeing another's data | No route takes a company id; it always comes from the signed-in user | `orgs.py` |
| A script smuggled into a page | A new random nonce per page view; scripts without it do not run | `proxy.ts` |
| Other websites calling the API or framing the site | Only `FRONTEND_ORIGINS` is allowed; framing is refused | `main.py`, `next.config.ts` |
| Harmful cells in the Excel report | Formula characters are neutralised | `orgs.py` |
| Personal data left in browser or proxy storage | API answers are marked `no-store` | `main.py` |

## Checks to run before every release
```
cd Backend && python -m pytest tests
cd Frontend/cyberguard-frontend && npm audit && npx playwright test tests-e2e/security.spec.ts
pip-audit -r Backend/requirements.txt
```
The tests try forged tokens, call every private route without signing in, guess codes, cross company
borders, and put scripts into pages. New flaws are published every week, so repeat the two audits monthly.

## Known limits
- The sign-in token is kept in browser `localStorage`. The script policy is what guards it. An `HttpOnly`
  cookie is stronger, but needs the website and the API on one domain: do it when there is a custom domain.
- Signing out removes the token from that browser only. A copied token works until it expires (12 hours).
- Emailed codes stop most password theft but not a fake page that asks for the code. Passkeys would.
- Results are reported by the browser, so a technical player can fake their own progress.
- There is no audit log of manager and admin actions yet.
- No outside specialist has tested the app. Do that before selling it to a company.

## Reporting a problem
Tell the project owner privately. Do not open a public issue.
