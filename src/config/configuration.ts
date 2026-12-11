export default () => ({
    nodeEnv: process.env.NODE_ENV || "development",
    port: Number(process.env.PORT || 3000),
    app: {
        url: process.env.APP_URL,
    },

    database: {
        url: process.env.DATABASE_URL,
    },

    bcrypt: {
        saltRounds: Number(process.env.BCRYPT_SALT_ROUNDS || 12),
    },

    mail: {
        host: process.env.MAIL_HOST || "smtp.gmail.com",
        port: Number(process.env.MAIL_PORT || 587),
        secure: process.env.MAIL_SECURE === "true",
        user: process.env.MAIL_USER,
        password: process.env.MAIL_PASSWORD,
        from: process.env.MAIL_FROM,
    },

    jwt: {
        accessSecret: process.env.ACCESS_TOKEN_SECRET,
        refreshSecret: process.env.REFRESH_TOKEN_SECRET,
    },
});
