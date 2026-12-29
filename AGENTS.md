# AGENTS.md

## Language

- Everything in the repository is in English.
- Always talk to the owner in Spanish.
- No emoji, no filler.

## Code

- No comments in code we write. Names and structure document it. Only mandatory ones: license headers, tool directives.
- Template and third-party code is not reformatted or stripped.
- pnpm only.

## Tests

- Test first: write the failing test, then the code.
- Integration tests run against a real Postgres.
- Every commit passes all checks.

## Git

- `main` and `develop` are protected. Never commit to them.
- Branch from `develop`.
- Only the owner merges into `develop` and `main`, unless explicitly allowed.
- Commits: one short Conventional Commit line. No body, no trailers.

## Repository

- Public. Never commit secrets, `.env` files or 3D model files.
- The only Markdown files are `README.md` and `AGENTS.md`.
