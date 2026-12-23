# Glossary

Domain terms, one line each, so code, docs and agents use the same words. Add your prototype's terms; keep the skeleton's when they still apply.

| Term | Meaning | In code |
|---|---|---|
| Tenant | One company using the app; all its data is isolated from other tenants. | `Tenant`, `TenantScoped` |
| User | A person in one tenant, signing in with email and password. | `User` |
| Role | What a user may do: `owner` (everything, including owners), `admin` (members and data, not owners), `member` (own work). | `UserRole` |
| Member | A user seen from team management. | `modules/members` |
| Invitation | A pending member: email, name and role, accepted through a one-time link. | `Invitation` |
| Item | The example domain record. Replace it with your own. | `modules/items` |
