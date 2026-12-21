import { expect, it } from "vitest";
import { removeGlobals } from "./closeOff";

it("removes what isn't on the list, on the prototypes too", () => {
  const proto = { fetch: () => "online", addEventListener: () => "kept" };
  const scope = Object.assign(Object.create(proto) as Record<string, unknown>, { XMLHttpRequest: class {}, addedLater: 1, JSON });
  removeGlobals(scope);
  expect(scope).toMatchObject({ fetch: undefined, XMLHttpRequest: undefined, addedLater: undefined, JSON });
  expect(proto.fetch).toBeUndefined();
  expect(proto.addEventListener()).toBe("kept");
  expect(Reflect.deleteProperty(scope, "fetch")).toBe(false); // can't be uncovered again
});
