---
name: Orval codegen collision fix
description: Query-param types collide between Orval's generated/api.ts and generated/types/ barrel; workaround via empty stub.
---

Orval generates *Params types (for query parameters) in BOTH generated/api.ts (as Zod schemas) AND generated/types/ (as TypeScript interfaces). When lib/api-zod/src/index.ts re-exports both with `export *`, TypeScript throws TS2308 "already exported member" collision.

**Fix:**
1. Remove `schemas: { path: "generated/types", type: "typescript" }` from the Orval zod config in orval.config.ts
2. After Orval runs, create an empty stub: `mkdir -p ../../lib/api-zod/src/generated/types && echo 'export {};' > ../../lib/api-zod/src/generated/types/index.ts`
3. Add this to the codegen script in lib/api-spec/package.json

**Why:** Orval still generates `export type * from './generated/types'` in the barrel even without the schemas option, so we need the stub directory to exist (but empty) to avoid "cannot find module" errors.

**How to apply:** Any time codegen fails with TS2308 on *Params types, apply this fix. The stub approach is the most reliable — don't try export type * or sed workarounds, they don't work with this TS version.
