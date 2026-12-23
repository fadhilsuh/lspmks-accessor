# Glossary

Domain terms, one line each, so code, docs and agents use the same words. Add your prototype's terms; keep the skeleton's when they still apply.

| Term | Meaning | In code |
|---|---|---|
| Tenant | One company using the app; all its data is isolated from other tenants. | `Tenant`, `TenantScoped` |
| User | A person in one tenant, signing in with email and password. | `User` |
| Role | What a user may do: `owner` (everything, including owners), `admin` (members and data, not owners), `certification` (candidates, assessors, matching), `marketing` (leads, inbox, campaigns). | `UserRole` |
| Member | A user seen from team management. | `modules/members` |
| Invitation | A pending member: email, name and role, accepted through a one-time link. | `Invitation` |
| Candidate | A professional considering certification; screened from their profile and CV text. | `Candidate` |
| CV file | An uploaded PDF, DOCX or TXT whose extracted text is stored for screening or comparison. | `CvFile` |
| CV comparison | Fit analysis of one assessor's CV against one candidate's CV: scheme, competencies, experience and gaps. | `CvComparisonOut` |
| Prompt setting | Tenant override of an AI instruction set, with a shipped default and a record of who changed it. | `PromptSetting` |
| Screening | The deterministic eligibility result and score of a candidate. | `candidates/rules.py` |
| Assessor | A certification assessor with expertise and a candidate capacity. | `Assessor` |
| Match | A scored recommendation of one assessor for one candidate (six dimensions, 100 points). | `AssessorMatch` |
| Assignment | The human decision to give a candidate an assessor; uses one capacity slot. | `assigned_assessor_id` |
| Lead | A marketing opportunity for an eligible candidate; at most one per candidate. | `Lead` |
| Action | One exact message awaiting approval; approving delivers it once. | `messaging.Action` |
| Campaign | Personalised actions for a filtered set of leads, sent after approval. | `Campaign` |
