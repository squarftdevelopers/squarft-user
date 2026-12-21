import { describe, expect, it } from "@jest/globals";
import { formatBudget } from "../components/BudgetRangePicker";

describe("budget range labels", () => {
    it("keeps values through 80 lakhs in lakhs", () => {
        expect(formatBudget(8_000_000)).toBe("₹80L");
    });

    it("formats one crore and higher values in crores", () => {
        expect(formatBudget(10_000_000)).toBe("₹1Cr");
        expect(formatBudget(12_500_000)).toBe("₹1.25Cr");
        expect(formatBudget(30_000_000)).toBe("₹3Cr");
    });
});
