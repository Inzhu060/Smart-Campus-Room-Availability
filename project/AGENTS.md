# AGENTS.md

## Project

Smart Campus Room Availability Checker. A responsive, single-page application that checks room availability using fictional booking data. No booking creation or persistence.
The app contains five fictional rooms in src/lib/sampleData.ts; the checker evaluates one selected room at a time.

## Structure

- `src/lib/availability.ts`: pure booking validation logic and time helpers.
- `src/lib/filterRooms.ts`: pure room filtering by capacity and equipment requirements.
- `src/lib/sampleData.ts`: fictional rooms and bookings.
- `src/lib/availability.test.ts`: Vitest regression tests.
- `src/lib/filterRooms.test.ts`: Vitest tests for room filtering.
- `src/lib/roomSelection.test.ts`: integration tests for room selection and availability.
- `src/components/`: reusable UI components (RoomCard, RequirementFilters, RoomEmptyState, ResultBanner, BookingPill) and component tests.
- `src/App.tsx`: React UI and feedback.

## Acceptance Criteria

- **AC1:** 0 <= start < end <= 1440 and start > currentTime.
- **AC2:** Maximum duration is 120 minutes.
- **AC3:** Blocked rooms must be rejected.
- **AC4:** Reject real overlaps, allow touching endpoints.
- **AC5:** Do not mutate rooms or booking data.
- **AC6:** Preserve responsive UI and clear feedback.

## Engineering Rules

- Prefer small, focused changes and pure functions.
- Use zero, one, or two design patterns only when justified by real complexity.
- Do not introduce unnecessary Strategy, Adapter, Factory, or Singleton patterns.
- Keep UI behavior and sample data unchanged unless correcting a verified defect.
- Do not add backend, login, database, booking persistence, or external deployments.
- Never store or commit secrets, API keys, or credentials in this repository.
- Never weaken or delete existing tests to make code pass.
- The `equipment` field on `Room` and the equipment arrays in `src/lib/sampleData.ts` belong to the room-filtering feature; do not remove them.
- Show the diff and wait for human approval before applying changes outside the requested scope.

## Verification

- Run `npx vitest run`, `npm run typecheck`, and `npm run build`. All three must pass before a change is proposed for acceptance.
- Verify desktop and narrow/mobile UI.
- Report changed files, rationale, actual test output, and remaining limitations.
