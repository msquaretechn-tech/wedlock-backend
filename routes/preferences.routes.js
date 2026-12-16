import express from "express";
import { isAuthenticated } from "../Middlewares/auth.js";
import { getPreferences, updatePreferences } from "../Controllers/preferences.controller.js";

const preferencesRouter = express.Router();

preferencesRouter.get("/", isAuthenticated, getPreferences);
preferencesRouter.patch("/", isAuthenticated, updatePreferences);

export default preferencesRouter;
