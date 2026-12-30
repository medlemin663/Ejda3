export const mauritaniaDistrictDirectoryStatus = "candidate_unverified" as const;

export const mauritaniaDistricts = [
  { region: "نواكشوط الشمالية", districts: ["دار النعيم", "تيارت", "توجنين"] },
  { region: "نواكشوط الغربية", districts: ["لكصر", "السبخة", "تفرغ زينة"] },
  { region: "نواكشوط الجنوبية", districts: ["عرفات", "الميناء", "الرياض"] },
  {
    region: "الحوض الشرقي",
    districts: ["عدل بكرو", "آمرج", "باسكنو", "جكني", "انبيكت لحواش", "النعمة", "ولاتة", "تمبدغة"],
  },
  { region: "الحوض الغربي", districts: ["العيون", "كوبني", "تامشكط", "الطينطان", "الطويل"] },
  { region: "العصابة", districts: ["باركيول", "بومديد", "كرو", "كنكوصة", "كيفة"] },
  { region: "كوركول", districts: ["كيهيدي", "لكصيبة", "مقامة", "امبود", "مونكل"] },
  { region: "البراكنة", districts: ["ألاك", "بابابي", "بوكي", "مال", "مقطع لحجار", "امباني"] },
  {
    region: "الترارزة",
    districts: ["بوتلميت", "كرمسين", "المذرذرة", "واد الناقة", "الركيز", "روصو", "تكان"],
  },
  { region: "أدرار", districts: ["أوجفت", "أطار", "شنقيط", "وادان"] },
  { region: "داخلت نواذيبو", districts: ["الشامي", "نواذيبو"] },
  { region: "تكانت", districts: ["المجرية", "تيشيت", "تجكجة"] },
  { region: "كيدي ماغا", districts: ["غابو", "ولد ينج", "سيلبابي", "ومبو"] },
  { region: "تيرس زمور", districts: ["بير أم اكرين", "أفديرك", "الزويرات"] },
  { region: "إنشيري", districts: ["أكجوجت", "بنشاب"] },
] as const;

export type MauritaniaRegionName = (typeof mauritaniaDistricts)[number]["region"];
export type MauritaniaDistrictName =
  (typeof mauritaniaDistricts)[number]["districts"][number];

export function getDistrictsByRegion(region: string): readonly string[] {
  return mauritaniaDistricts.find((entry) => entry.region === region)?.districts ?? [];
}

export function findDistrict(name: string) {
  const normalized = name.trim().normalize("NFC");
  if (!normalized) return null;

  for (const entry of mauritaniaDistricts) {
    const district = entry.districts.find((candidate) => candidate.normalize("NFC") === normalized);
    if (district) return { region: entry.region, district };
  }

  return null;
}

export function searchDistricts(query: string) {
  const normalized = query.trim().normalize("NFC").toLocaleLowerCase();
  if (!normalized) return [];

  return mauritaniaDistricts.flatMap((entry) =>
    entry.districts
      .filter((district) => district.normalize("NFC").toLocaleLowerCase().includes(normalized))
      .map((district) => ({ region: entry.region, district })),
  );
}
