import type { JwtPayload } from "jsonwebtoken";

export interface JwtPayloadType extends JwtPayload {
    id: string;
    email: string;
    role: string;
}
