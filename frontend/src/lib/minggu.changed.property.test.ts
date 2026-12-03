import { describe, it } from "vitest";
import fc from "fast-check";
import { isChanged } from "./minggu";

// Feature: polish-v2, Property 14: The "diubah" marker is shown iff the active dish differs from baseline
describe("Feature: polish-v2, Property 14", () => {
  it("isChanged is true iff the ids differ", () => {
    // **Validates: Requirements 9.5, 9.6**
    const id = fc.stringMatching(/^[a-z][a-z0-9_]{0,12}$/);
    fc.assert(
      fc.property(id, id, (active, baseline) => {
        return isChanged(active, baseline) === (active !== baseline);
      }),
      { numRuns: 100 },
    );
    fc.assert(
      fc.property(id, (x) => isChanged(x, x) === false),
      { numRuns: 100 },
    );
  });
});
