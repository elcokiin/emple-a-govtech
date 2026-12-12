# Vendored anti-slop

- Upstream: <https://github.com/dmmulroy/anti-slop>
- Revision: `63dbb09f73438e550a6991dc6d778f979ffbf183`
- Upstream date: 2026-11-20
- Copied: 2026-12-12

The `src/` directory of the upstream repository was copied to this directory without changes. It is
loaded by `oxlint.config.ts` as two JavaScript plugins: `index.ts` (generic rules) and
`effect/index.ts` (Effect rules).

Enabled rules are chosen in `oxlint.config.ts` and are based on
[dmmulroy/overseer](https://github.com/dmmulroy/overseer):

- shared: every generic anti-slop rule overseer enables and the same TypeScript strictness rules;
- `no-record-type` replaced by its current successor `no-unsafe-dictionary-type`;
- local additions: the opt-in Effect rule group, the React hook ban and the React/import rules;
- local omissions: the `overseer/*` plugin rules and `vite-plus/prefer-vite-plus-imports`.

To update, copy the new `src/` over this directory, update this file, then run `bun run lint` and
review every new diagnostic. Do not edit upstream files in place; put local rules in
`tools/oxlint/` outside this directory.
