import Joi from "joi";

export const envValidationSchema = Joi.object({
    NODE_ENV: Joi.string()
        .valid("development", "production", "test")
        .default("development"),
    PORT: Joi.number().port().default(3000),
    APP_URL: Joi.string().required(),

    DATABASE_URL: Joi.string().required(),

    BCRYPT_SALT_ROUNDS: Joi.number().integer().min(10).default(12),

    MAIL_HOST: Joi.string().default("smtp.gmail.com"),
    MAIL_PORT: Joi.number().port().default(587),
    MAIL_SECURE: Joi.boolean().default(false),
    MAIL_USER: Joi.string().email().required(),
    MAIL_PASSWORD: Joi.string().required(),
    MAIL_FROM: Joi.string().required(),

    ACCESS_TOKEN_SECRET: Joi.string().min(32).required(),
    JWT_ISSUER: Joi.string().required(),
    JWT_AUDIENCE: Joi.string().required(),

    CLOUDINARY_CLOUD_NAME: Joi.string().required(),
    CLOUDINARY_API_KEY: Joi.string().required(),
    CLOUDINARY_API_SECRET: Joi.string().required(),
});
