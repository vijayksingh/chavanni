import { expect, it } from "vitest";
import { fileSize } from "./fileSize";

it("gives a small file in KB and a bigger one in MB", () => {
  expect(fileSize(0)).toBe("0.0 KB");
  expect(fileSize(2048)).toBe("2.0 KB");
  expect(fileSize(1024 * 1024)).toBe("1.0 MB");
  expect(fileSize(7_196_672)).toBe("6.9 MB");
});
