// Allowed values for a user's partner preferences. They match the options in the
// frontend "Partner Preference" modal. `questionId` is where the signup answer is stored.
const OPTIONS = {
  lookingFor: ["Never Married", "Divorced", "Widowed", "Awaiting Divorced"],
  weddingGoals: ["Within 1 year", "Within 2 years", "Not decided"],
  lookingPartnerAge: ["18-25", "26-30", "31-35", "36-40", "41-45", "46-50", "51-55", "56-60", "61-70"],
  livingInAustralia: ["Yes", "No"],
  horoscopeMatch: ["Yes", "No"],
  castReligionMatterOrNot: ["Doesn't Matter", "Matter"],
};

export const PREFERENCE_QUESTION_IDS = {
  gender: 1,
  lookingFor: 2,
  weddingGoals: 4,
  age: 7,
  lookingPartnerAge: 8,
  livingInAustralia: 9,
  horoscopeMatch: 10,
  castReligionMatterOrNot: 11,
  interest_and_hobbies: 12,
};

export const PREFERENCE_FIELDS = Object.keys(PREFERENCE_QUESTION_IDS);

// DB stores "Man"/"Woman"; the app shows "Male"/"Female".
export const genderForDisplay = (g) => {
  const v = String(g || "").trim().toLowerCase();
  if (v === "man" || v === "male") return "Male";
  if (v === "woman" || v === "female") return "Female";
  return g ?? null;
};

const pick = (list, value) => {
  const v = String(value ?? "").trim().toLowerCase();
  return list.find((o) => o.toLowerCase() === v);
};

// Returns { values, errors }: values = cleaned fields to save (only the ones sent), errors = messages.
export function validatePreferences(body = {}) {
  const values = {};
  const errors = [];

  for (const field of PREFERENCE_FIELDS) {
    if (body[field] === undefined) continue;
    const raw = body[field];

    if (field === "gender") {
      const v = String(raw).trim().toLowerCase();
      if (v === "male" || v === "man") values.gender = "Man";
      else if (v === "female" || v === "woman") values.gender = "Woman";
      else errors.push("gender must be 'Male' or 'Female'");
    } else if (field === "age") {
      const n = Number(raw);
      if (Number.isInteger(n) && n >= 18 && n <= 100) values.age = String(n);
      else errors.push("age must be a whole number between 18 and 100");
    } else if (field === "interest_and_hobbies") {
      if (Array.isArray(raw) && raw.length <= 30 && raw.every((h) => typeof h === "string" && h.trim())) {
        values.interest_and_hobbies = [...new Set(raw.map((h) => h.trim()))];
      } else {
        errors.push("interest_and_hobbies must be a list of up to 30 non-empty strings");
      }
    } else {
      const match = pick(OPTIONS[field], raw);
      if (match) values[field] = match;
      else errors.push(`${field} must be one of: ${OPTIONS[field].join(", ")}`);
    }
  }

  return { values, errors };
}
