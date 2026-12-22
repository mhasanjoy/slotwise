import type { JwtPayload } from "jsonwebtoken";

export interface JwtPayloadType extends JwtPayload {
    sub: string;
}
