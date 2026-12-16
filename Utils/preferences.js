// Allowed values for a user's partner preferences. They are exactly the options the signup
// questionnaire offers (frontend MultistepForm), so saved answers and edits always agree.
// `questionId` is where the signup answer is stored.
const OPTIONS = {
  lookingFor: ["Man", "Woman", "Non-binary"], // the gender the user is looking for
  weddingGoals: ["Serious to get married soon", "Should understand each other first", "Not sure, just browsing"],
  livingInAustralia: ["Yes", "No", "Doesn't matter"],
  horoscopeMatch: ["It's a must", "Doesn't matter", "Prefer not to say"],
  castReligionMatterOrNot: ["It's a must", "Doesn't matter", "Prefer not to say"],
};
const GENDERS = ["Man", "Woman", "Non-binary"];
const MIN_AGE = 18;
const MAX_AGE = 85;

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

const pick = (list, value) => {
  const v = String(value ?? "").trim().toLowerCase();
  return list.find((o) => o.toLowerCase() === v);
};

// "Male"/"Female" are accepted too and saved as "Man"/"Woman"
const pickGender = (value) => {
  const v = String(value ?? "").trim().toLowerCase();
  if (v === "male") return "Man";
  if (v === "female") return "Woman";
  return pick(GENDERS, value);
};

// Returns { values, errors }: values = cleaned fields to save (only the ones sent), errors = messages.
export function validatePreferences(body = {}) {
  const values = {};
  const errors = [];

  for (const field of PREFERENCE_FIELDS) {
    if (body[field] === undefined) continue;
    const raw = body[field];

    if (field === "gender" || field === "lookingFor") {
      const match = pickGender(raw);
      if (match) values[field] = match;
      else errors.push(`${field} must be one of: ${GENDERS.join(", ")}`);
    } else if (field === "age") {
      const n = Number(raw);
      if (Number.isInteger(n) && n >= MIN_AGE && n <= MAX_AGE) values.age = String(n);
      else errors.push(`age must be a whole number between ${MIN_AGE} and ${MAX_AGE}`);
    } else if (field === "lookingPartnerAge") {
      // "from-to", e.g. "25-32" (same format the signup questionnaire saves)
      const m = /^\s*(\d{2})\s*-\s*(\d{2})\s*$/.exec(String(raw));
      const from = m ? Number(m[1]) : NaN;
      const to = m ? Number(m[2]) : NaN;
      if (m && from >= MIN_AGE && to <= MAX_AGE && from <= to) values.lookingPartnerAge = `${from}-${to}`;
      else errors.push(`lookingPartnerAge must look like "25-32" (ages ${MIN_AGE}-${MAX_AGE}, from <= to)`);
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
