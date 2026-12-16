import Answer from "../Models/answer.model.js";
import recommendation from "../Models/recommendation.model.js";
import errorhandler from "../Utils/errorhandler.js";
import { catchAsyncError } from "../Middlewares/catchAsyncError.js";
import {
  PREFERENCE_FIELDS,
  PREFERENCE_QUESTION_IDS,
  genderForDisplay,
  validatePreferences,
} from "../Utils/preferences.js";

const toPreferences = (rec) => {
  const preferences = {};
  for (const field of PREFERENCE_FIELDS) preferences[field] = rec?.[field] ?? null;
  preferences.gender = genderForDisplay(preferences.gender);
  return preferences;
};

// GET /api/v1/preferences
export const getPreferences = catchAsyncError(async (req, res, next) => {
  const userId = req.user.userId;

  const rec = await recommendation.findOne({ where: { userId } });
  if (!rec) {
    return next(new errorhandler("Preferences not found!", 404));
  }

  res.status(200).json({ success: true, preferences: toPreferences(rec) });
});

// PATCH /api/v1/preferences  (send only the fields you want to change)
export const updatePreferences = catchAsyncError(async (req, res, next) => {
  const userId = req.user.userId;

  const { values, errors } = validatePreferences(req.body);
  if (errors.length > 0) {
    return next(new errorhandler(errors.join("; "), 400));
  }
  if (Object.keys(values).length === 0) {
    return next(
      new errorhandler(`Send at least one of: ${PREFERENCE_FIELDS.join(", ")}`, 400)
    );
  }

  const rec = await recommendation.findOne({ where: { userId } });
  if (!rec) {
    return next(new errorhandler("Preferences not found!", 404));
  }

  // keep the signup answers and the recommendation row in step
  for (const [field, value] of Object.entries(values)) {
    const questionId = PREFERENCE_QUESTION_IDS[field];
    const existing = await Answer.findOne({ where: { userId, questionId } });
    if (existing) await existing.update({ answer: value });
    else await Answer.create({ userId, questionId, answer: value });
  }
  await rec.update(values);

  res.status(200).json({
    success: true,
    message: "Preferences updated successfully",
    preferences: toPreferences(await rec.reload()),
  });
});
