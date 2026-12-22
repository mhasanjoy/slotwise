import { SYSTEM_ROLES } from "../role/role.constants.js";
import { db } from "./db.js";

async function seedRoles() {
    await db.orm.public.Role.createAll(
        SYSTEM_ROLES.map((role) => ({
            name: role.name,
            description: role.description,
            isSystem: true,
        })),
        {
            onConflict: "skip",
            conflictOn: ["name"],
        },
    );

    console.log("Roles seeded successfully!");
}

seedRoles()
    .catch((error) => {
        console.error("Failed to seed roles:", error);
        process.exitCode = 1;
    })
    .finally(async () => {
        await db.close();
    });
