import {
    BadRequestException,
    ConflictException,
    ForbiddenException,
    Injectable,
    Logger,
    UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import bcrypt from "bcrypt";
import { isUniqueViolation } from "../common/helpers/db-errors.js";
import { generateJwtToken } from "../common/utils/jwt.js";
import { generateCryptoToken, hashCryptoToken } from "../common/utils/token.js";
import { MailService } from "../mail/mail.service.js";
import { db } from "../prisma/db.js";
import { LoginDto } from "./dto/login.dto.js";
import { RegisterDto } from "./dto/register.dto.js";
import { VerifyEmailDto } from "./dto/verify-email.dto.js";

@Injectable()
export class AuthService {
    private readonly logger = new Logger(AuthService.name);

    constructor(
        private readonly configService: ConfigService,
        private readonly mailService: MailService,
    ) {}

    async register(registerDto: RegisterDto) {
        const token = generateCryptoToken();
        let newUser: { email: string };

        try {
            const saltRounds =
                this.configService.getOrThrow<string>("bcrypt.saltRounds");

            const hashedPassword = await bcrypt.hash(
                registerDto.password,
                saltRounds,
            );

            const user = {
                firstName: registerDto.firstName,
                lastName: registerDto.lastName,
                email: registerDto.email.toLowerCase(),
                password: hashedPassword,
            };

            newUser = await db.orm.public.User.select("email").create({
                ...user,
                tokens: (t) =>
                    t.create({
                        type: "EMAIL_VERIFICATION",
                        tokenHash: hashCryptoToken(token),
                        expiresAt: new Date(Date.now() + 15 * 60 * 1000),
                    }),
            });
        } catch (error) {
            if (isUniqueViolation(error, "users_email_key")) {
                throw new ConflictException("Email already registered!");
            }

            this.logger.error(error);
            throw error;
        }

        this.mailService
            .sendVerificationEmail(newUser.email, token)
            .catch((err) =>
                this.logger.error("Verification email failed: ", err),
            );

        return {
            message:
                "Registration successful. Check your email to verify your account.",
        };
    }

    async verifyEmail(verifyEmailDto: VerifyEmailDto) {
        try {
            const tokenHash = hashCryptoToken(verifyEmailDto.token);

            const userToken = await db.orm.public.UserToken.select(
                "id",
                "userId",
            )
                .where((t) => t.expiresAt.gte(new Date()))
                .first({
                    type: "EMAIL_VERIFICATION",
                    tokenHash,
                    usedAt: null,
                });

            if (!userToken) {
                throw new BadRequestException(
                    "Invalid or expired email verification link.",
                );
            }

            await db.transaction(async (tx) => {
                const claimed = await tx.orm.public.UserToken.where({
                    id: userToken.id,
                    usedAt: null,
                }).update({
                    usedAt: new Date(),
                });

                if (!claimed) {
                    // lost the race, or the token was already used
                    throw new BadRequestException(
                        "Invalid or expired email verification link.",
                    );
                }

                const activated = await tx.orm.public.User.where({
                    id: userToken.userId,
                    status: "PENDING_VERIFICATION",
                    deletedAt: null,
                }).update({
                    status: "ACTIVE",
                    emailVerifiedAt: new Date(),
                });

                if (!activated) {
                    throw new BadRequestException(
                        "Invalid or expired email verification link.",
                    );
                }
            });

            return {
                message: "Your account have been verified successfully!",
            };
        } catch (error) {
            this.logger.error(error);
            throw error;
        }
    }

    async resendVerification(email: string) {
        const token = generateCryptoToken();
        let user: { id: string; email: string } | null = null;

        try {
            user = await db.orm.public.User.select("id", "email").first({
                email,
                deletedAt: null,
                status: "PENDING_VERIFICATION",
                emailVerifiedAt: null,
            });

            if (!user) {
                return; // same response as success
            }

            // Cooldown: don't issue a new token if one was created very recently
            const recent = await db.orm.public.UserToken.select("id")
                .where((ut) =>
                    ut.createdAt.gt(new Date(Date.now() - 60 * 1000)),
                )
                .first({
                    userId: user.id,
                    type: "EMAIL_VERIFICATION",
                });

            if (recent) {
                return;
            }

            await db.transaction(async (tx) => {
                // Invalidate older unused tokens so only the newest link works
                await tx.orm.public.UserToken.where({
                    userId: user?.id,
                    type: "EMAIL_VERIFICATION",
                    usedAt: null,
                }).update({
                    usedAt: new Date(),
                });

                await tx.orm.public.UserToken.create({
                    userId: user?.id,
                    type: "EMAIL_VERIFICATION",
                    tokenHash: hashCryptoToken(token),
                    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
                });
            });
        } catch (error) {
            this.logger.error(error);
            throw error;
        }

        if (user) {
            this.mailService
                .sendVerificationEmail(user.email, token)
                .catch((err) =>
                    this.logger.error("Verification email failed: ", err),
                );
        }
    }

    async login(loginDto: LoginDto) {
        try {
            const user = await db.orm.public.User.select(
                "id",
                "email",
                "password",
                "status",
                "role",
            ).first({ email: loginDto.email.toLowerCase(), deletedAt: null });

            if (!user || !user.email || !user.password) {
                throw new UnauthorizedException("Invalid email or password!");
            }

            const isPasswordVerified = await bcrypt.compare(
                loginDto.password,
                user.password,
            );

            if (!isPasswordVerified) {
                throw new UnauthorizedException("Invalid email or password!");
            }

            if (user.status === "PENDING_VERIFICATION") {
                throw new ForbiddenException("Please verify your email first");
            }
            if (user.status === "SUSPENDED") {
                throw new ForbiddenException("Account is suspended");
            }

            const payload = {
                id: user.id,
                email: user.email,
                role: user.role,
            };

            const accessSecret =
                this.configService.getOrThrow<string>("jwt.accessSecret");

            const accessToken = generateJwtToken(payload, accessSecret, {
                expiresIn: "15m",
            });

            const refreshToken = generateCryptoToken();
            const tokenHash = hashCryptoToken(refreshToken);

            await db.orm.public.RefreshToken.create({
                userId: user.id,
                tokenHash,
                expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
            });

            return { accessToken, refreshToken };
        } catch (error) {
            this.logger.error(error);
            throw error;
        }
    }

    async refreshToken(refreshToken: string | undefined) {
        try {
            if (!refreshToken) {
                throw new UnauthorizedException(
                    "Invalid or expired refresh token",
                );
            }

            const tokenHash = hashCryptoToken(refreshToken);

            const storedToken = await db.orm.public.RefreshToken.select(
                "id",
                "userId",
            )
                .where((rt) => rt.expiresAt.gte(new Date()))
                .first({
                    tokenHash,
                    revokedAt: null,
                    usedAt: null,
                });

            if (!storedToken) {
                throw new UnauthorizedException(
                    "Invalid or expired refresh token",
                );
            }

            const user = await db.orm.public.User.select("email", "role").first(
                {
                    id: storedToken.userId,
                    status: "ACTIVE",
                    deletedAt: null,
                },
            );

            if (!user) {
                await db.orm.public.RefreshToken.where({
                    userId: storedToken.userId,
                    revokedAt: null,
                }).updateAll({ revokedAt: new Date() });

                throw new UnauthorizedException(
                    "Invalid or expired refresh token",
                );
            }

            const payload = {
                id: storedToken.userId,
                email: user.email,
                role: user.role,
            };

            const accessSecret =
                this.configService.getOrThrow<string>("jwt.accessSecret");

            const accessToken = generateJwtToken(payload, accessSecret, {
                expiresIn: "15m",
            });

            const newRefreshToken = generateCryptoToken();
            const newHashedToken = hashCryptoToken(newRefreshToken);

            await db.transaction(async (tx) => {
                const claimed = await tx.orm.public.RefreshToken.where({
                    id: storedToken.id,
                    usedAt: null,
                    revokedAt: null,
                }).update({
                    usedAt: new Date(),
                });

                if (!claimed) {
                    // lost the race, or the token was already used or revoked
                    throw new UnauthorizedException(
                        "Invalid or expired refresh token",
                    );
                }

                await tx.orm.public.RefreshToken.create({
                    userId: storedToken.userId,
                    tokenHash: newHashedToken,
                    expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
                });
            });

            return { accessToken, refreshToken: newRefreshToken };
        } catch (error) {
            this.logger.error(error);
            throw error;
        }
    }

    async logout(refreshToken: string | undefined): Promise<void> {
        try {
            if (!refreshToken) {
                return;
            }

            const tokenHash = hashCryptoToken(refreshToken);

            await db.orm.public.RefreshToken.where({ tokenHash }).update({
                revokedAt: new Date(),
            });
        } catch (error) {
            this.logger.error(error);
            throw error;
        }
    }

    async logoutAll(refreshToken: string | undefined): Promise<void> {
        try {
            if (!refreshToken) {
                throw new UnauthorizedException(
                    "Invalid or expired refresh token",
                );
            }

            const tokenHash = hashCryptoToken(refreshToken);

            const storedToken = await db.orm.public.RefreshToken.select(
                "userId",
            )
                .where((rt) => rt.expiresAt.gte(new Date()))
                .first({
                    tokenHash,
                    usedAt: null,
                    revokedAt: null,
                });

            if (!storedToken) {
                throw new UnauthorizedException(
                    "Invalid or expired refresh token",
                );
            }

            await db.orm.public.RefreshToken.where({
                userId: storedToken.userId,
                revokedAt: null,
                usedAt: null,
            }).updateAll({
                revokedAt: new Date(),
            });
        } catch (error) {
            this.logger.error(error);
            throw error;
        }
    }
}
