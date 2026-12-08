// One-off script to grant an active Exclusive plan to a user by email.
// Usage: node scripts/grant-exclusive-plan.js [email]
import { grantExclusivePlanToEmail } from "../Utils/seedPlans.js";

const targetEmail = process.argv[2] || "rssdemo@gmail.com";
const result = await grantExclusivePlanToEmail(targetEmail);
console.log("Result:", result);
process.exit(0);
