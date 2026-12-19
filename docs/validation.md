# Validation report

Executed in the code-generation environment:

- `python -m pytest -q`: **12 passed** (memory-based transaction and API tests; no actual DynamoDB).
- `python -m compileall -q backend scripts`: passed.
- `bash -n` on shell scripts: passed.
- Local loopback smoke: `/health`, `/catalog/shelters?limit=1`, `/weather` all returned successful API envelopes.
- TypeScript/TSX syntax transpilation using global TypeScript: passed. This is not dependency-resolved type checking or a production build.
- `npm install` timed out; no npm lockfiles or build/synth results. No AWS deployment or credential access.
- DUSIB parser validated with fabricated nested-table HTML only. No live HTML fetch in runtime.

Computed benchmark on a synthetic two-group scenario:

- Greedy: 2 persons planned.
- Search: 4 persons planned.
- Solver status: EXHAUSTED_RETAINED_SET.
- No actual rescue outcome or route measurement is claimed.
