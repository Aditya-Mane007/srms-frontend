import { describe, expect, it } from "vitest"
import { ago } from "./ago"

describe("ago", () => {
  const now = new Date(2026, 10, 29, 18, 30)
  const at = (h: number, m: number, day = 29) => new Date(2026, 10, day, h, m)
  it("counts minutes, hours, days, then shows the date", () => {
    expect(ago(at(18, 30), now)).toBe("Just now")
    expect(ago(at(18, 25), now)).toBe("5 min ago")
    expect(ago(at(17, 20), now)).toBe("1 hour ago")
    expect(ago(at(9, 0), now)).toBe("9 hours ago")
    expect(ago(at(23, 0, 28), now)).toBe("Yesterday")
    expect(ago(at(10, 0, 25), now)).toBe("4 days ago")
    expect(ago(at(10, 0, 12), now)).toBe("12 Nov 2026")
  })
})
