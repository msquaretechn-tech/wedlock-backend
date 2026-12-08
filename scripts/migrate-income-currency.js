// One-off migration: rename "AU$" -> "A$" in income values so stored profile
// values keep matching the Income dropdown. Safe to run more than once.
//   node scripts/migrate-income-currency.js
import { fn, col, Op } from "sequelize";
import dropdown from "../Models/dropdown.model.js";
import qualificationDetails from "../Models/qualificationDetails.model.js";
import Recommendation from "../Models/recommendation.model.js";

const targets = [
    [dropdown, "dropdownValue", "dropdown values"],
    [qualificationDetails, "income", "profile incomes"],
    [Recommendation, "income", "recommendation incomes"],
];

for (const [model, column, label] of targets) {
    const [count] = await model.update(
        { [column]: fn("REPLACE", col(column), "AU$", "A$") },
        { where: { [column]: { [Op.like]: "%AU$%" } } }
    );
    console.log(`${label}: ${count} row(s) updated`);
}
process.exit(0);
