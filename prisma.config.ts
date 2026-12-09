import {
    defineConfig as ormConfig,
    postgres18,
    postgresDriver,
} from "@prisma/orm-postgres/config";
import { definePrismaConfig } from "prisma/config";
import { config } from "./src/common/config.js";

export default definePrismaConfig({
    orm: ormConfig({
        contract: {
            path: "./src/prisma/contract.prisma",
            requiredCapabilities: [...postgres18, ...postgresDriver],
        },
        db: {
            connection: config.DATABASE_URL,
        },
    }),
});
