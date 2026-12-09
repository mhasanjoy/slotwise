import "dotenv/config";

function requiredEnv(key: string): string {
    const value = process.env[key]?.trim();

    if (!value) {
        throw new Error(`Missing required environment variable: ${key}`);
    }

    return value;
}

function optionalEnv(key: string, fallback?: string): string | undefined {
    return process.env[key]?.trim() || fallback;
}

export const config = Object.freeze({
    NODE_ENV: optionalEnv("NODE_ENV", "development")!,
    PORT: Number(optionalEnv("PORT", "3000")),
    DATABASE_URL: requiredEnv("DATABASE_URL"),
    BCRYPT_SALT_ROUNDS: Number(optionalEnv("BCRYPT_SALT_ROUNDS", "12")),
    ACCESS_TOKEN_SECRET: requiredEnv("ACCESS_TOKEN_SECRET"),
    REFRESH_TOKEN_SECRET: requiredEnv("REFRESH_TOKEN_SECRET"),
});
