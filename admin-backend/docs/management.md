# Account, faculty and platform management

Apply migration `024_management.sql` with `npm run db:migrate` before deploying the API.

## Access and rollout

- Principals manage students/faculty in their own organisation.
- The platform Super Admin selects an organisation to manage its accounts/assignments.
- Faculty assignments start empty. Use **Manage School → Assignments** to assign each teacher's classes and subjects after rollout.
- Teachers see only assigned classes in attendance and assigned subjects in teaching tools. Principals retain school-wide access.
- Teachers can provision students only into their assigned classes.
- Attendance rosters/counts and writes are school-scoped; a supplied student ID must belong to the selected school and class.
- Deactivation, email changes and password resets invalidate access-token versions and revoke refresh tokens. Reactivation requires a fresh login. PDF streaming checks account/session validity too.

## API (`/api/v1/management`, bearer authentication)

- `GET /options?schoolId=`: curriculum and active faculty selectors.
- `GET /accounts?schoolId=&classId=&role=&search=&page=`: paginated student/faculty directory, 50 per page.
- `PATCH /accounts/:id`: name, email, active status, student class/section.
- `POST /accounts/:id/reset-password`: `{ "password": "..." }`, revokes existing sessions.
- `GET /assignments?schoolId=`; `POST /assignments` with teacherId/classId/subjectId and optional schoolId.
- `DELETE /assignments/:id`: remove a teaching assignment.
- `GET/PATCH /settings` (platform only): `organisationSignupEnabled` controls public principal/school registration; Super Admin organisation provisioning is unaffected.
- `GET /events?page=&outcome=` (platform only): immutable event history, 50 per page, newest first.

`schoolId` is required for platform administrators and inferred for principals. Accounts cannot change role or school through the account-edit endpoint.

## Security events

Logs API mutations (including authentication) and failed API requests. Stores the authenticated actor when available, route, target account/assignment ID, outcome, HTTP status and timestamp. Login failures are anonymous. Passwords, tokens, query strings and request bodies are never stored in this event table. Events begin at deployment; there is no historical backfill. This is an event/audit viewer, not automated anomaly detection.
