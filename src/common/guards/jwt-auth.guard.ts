import {
    CanActivate,
    ExecutionContext,
    Injectable,
    UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtPayloadType } from "../../auth/auth.interface.js";
import { db } from "../../prisma/db.js";
import { verifyJwtToken } from "../utils/jwt.js";

@Injectable()
export class JwtAuthGuard implements CanActivate {
    constructor(private readonly configService: ConfigService) {}

    async canActivate(context: ExecutionContext): Promise<boolean> {
        const accessSecret =
            this.configService.getOrThrow<string>("jwt.accessSecret");
        const issuer = this.configService.getOrThrow<string>("jwt.issuer");
        const audience = this.configService.getOrThrow<string>("jwt.audience");
        const req = context.switchToHttp().getRequest();
        const header: string | undefined = req.headers["authorization"];
        const token = header?.startsWith("Bearer ") ? header.slice(7) : null;

        if (!token) {
            throw new UnauthorizedException("Invalid or expired access token");
        }

        let payload: JwtPayloadType;

        try {
            payload = verifyJwtToken(token, accessSecret, {
                issuer,
                audience,
            });
        } catch {
            throw new UnauthorizedException("Invalid or expired access token");
        }

        // One cheap query so suspend/delete take effect immediately
        const user = await db.orm.public.User.select("id", "email").first({
            id: payload.sub,
            status: "ACTIVE",
            deletedAt: null,
        });

        if (!user) {
            throw new UnauthorizedException("Invalid or expired access token");
        }

        req.user = { id: user.id, email: user.email };

        return true;
    }
}
