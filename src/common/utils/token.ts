import { createHash, randomBytes } from "crypto";

export const generateCryptoToken = () => randomBytes(32).toString("base64url");
export const hashCryptoToken = (token: string) =>
    createHash("sha256").update(token).digest("hex");
