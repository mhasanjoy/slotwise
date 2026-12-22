import jwt from "jsonwebtoken";
import { JwtPayloadType } from "../../auth/auth.interface.js";

export const generateJwtToken = (
    payload: Record<string, unknown>,
    TOKEN_SECRET: jwt.Secret,
    options: jwt.SignOptions,
) => {
    return jwt.sign(payload, TOKEN_SECRET, options);
};

export const verifyJwtToken = (
    token: string,
    TOKEN_SECRET: jwt.Secret,
    options: jwt.VerifyOptions,
) => {
    return jwt.verify(token, TOKEN_SECRET, options) as JwtPayloadType;
};
