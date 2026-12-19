import { expect, it } from "vitest"
import { signatureProblem } from "./signature"

it("takes PNG or JPG up to 2 MB", () => {
  expect(signatureProblem({ name: "sign.PNG", size: 2 * 1024 * 1024 })).toBeNull()
  expect(signatureProblem({ name: "sign.jpeg", size: 10 })).toBeNull()
  expect(signatureProblem({ name: "sign.pdf", size: 10 })).toMatch(/PNG or JPG/)
  expect(signatureProblem({ name: "sign.jpg", size: 2 * 1024 * 1024 + 1 })).toMatch(/2 MB/)
})
