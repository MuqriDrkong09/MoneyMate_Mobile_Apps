# MoneyMate Supabase email templates

Copy each template into **Supabase Dashboard → Authentication → Email Templates**.

Brand colors: navy `#0B1F3A`, teal `#0D9488`.

| Dashboard template | File | Subject |
|--------------------|------|---------|
| Reset password | `reset-password.html` | `Your MoneyMate reset code` |
| Confirm sign up | `confirm-signup.html` | `Confirm your MoneyMate account` |
| Magic link | `magic-link.html` | `Your MoneyMate sign-in code` |
| Invite user | `invite-user.html` | `You're invited to MoneyMate` |
| Change email address | `change-email.html` | `Confirm your new email` |
| Reauthentication | `reauthentication.html` | `{{ .Token }} is your MoneyMate code` |

## Current app behavior (no custom SMTP required)

MoneyMate uses Supabase’s **default reset email link**.  
The user taps the link → the app opens reset-password → they set a new password.

Custom SMTP + `reset-password.html` (6-digit `{{ .Token }}`) is optional for a future OTP-based flow.

### Redirect URLs (required for the link flow)

In **Authentication → URL Configuration**, keep:

- `exp://**` (Expo Go)
- `moneymate://**` (dev/production builds)
