import { CookieSerializeOptions } from "@nestjs/common";

export const REFRESH_COOKIE = "refreshToken";

export const refreshCookieOptions: CookieSerializeOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
};
