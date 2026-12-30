import { describe, expect, it } from "vitest";
import {
  findDistrict,
  getDistrictsByRegion,
  mauritaniaDistrictDirectoryStatus,
  mauritaniaDistricts,
  searchDistricts,
} from "./mauritania-districts";

describe("Mauritania candidate district directory", () => {
  it("retains the supplied 15 region groupings and 63 candidate districts", () => {
    expect(mauritaniaDistrictDirectoryStatus).toBe("candidate_unverified");
    expect(mauritaniaDistricts).toHaveLength(15);
    const allDistricts = mauritaniaDistricts.flatMap((entry) => entry.districts);
    expect(allDistricts).toHaveLength(63);
    expect(new Set(allDistricts).size).toBe(63);
  });

  it("looks up a district and its region without guessing", () => {
    expect(findDistrict("أطار")).toEqual({ region: "أدرار", district: "أطار" });
    expect(findDistrict("مدينة غير مدرجة")).toBeNull();
    expect(getDistrictsByRegion("أدرار")).toEqual(["أوجفت", "أطار", "شنقيط", "وادان"]);
    expect(getDistrictsByRegion("ولاية غير معروفة")).toEqual([]);
  });

  it("searches only the candidate directory", () => {
    expect(searchDistricts("نواذيبو")).toEqual([
      { region: "داخلت نواذيبو", district: "نواذيبو" },
    ]);
    expect(searchDistricts("")).toEqual([]);
  });
});
