import {
    BadRequestException,
    ConflictException,
    ForbiddenException,
    Injectable,
    Logger,
    UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { isUniqueViolation } from "../common/helpers/db-errors.js";
import { CloudinaryService } from "../common/services/cloudinary.service.js";
import { PasswordService } from "../common/services/password.service.js";
import { generateJwtToken } from "../common/utils/jwt.js";
import { generateCryptoToken, hashCryptoToken } from "../common/utils/token.js";
import { MailService } from "../mail/mail.service.js";
import { db } from "../prisma/db.js";
import { ChangePasswordDto } from "./dto/change-password.dto.js";
import { ForgotPasswordDto } from "./dto/forgot-password.dto.js";
import { LoginDto } from "./dto/login.dto.js";
import { RegisterDto } from "./dto/register.dto.js";
import { ResendVerificationDto } from "./dto/resend-verification.dto.js";
import { ResetPasswordDto } from "./dto/reset-password.dto.js";
import { VerifyEmailDto } from "./dto/verify-email.dto.js";

@Injectable()
export class AuthService {
    private readonly logger = new Logger(AuthService.name);

    constructor(
        private readonly configService: ConfigService,
        private readonly mailService: MailService,
        private readonly passwordService: PasswordService,
        private readonly cloudinaryService: CloudinaryService,
    ) {}

    private async attachProfileImage(
        userId: string,
        file: Express.Multer.File,
    ) {
        let publicId: string | undefined;

        try {
            const uploaded = await this.cloudinaryService.uploadImage(
                file.buffer,
            );

            publicId = uploaded.public_id;

            const updated = await db.orm.public.User.where({
                id: userId,
            }).update({
                profileImageUrl: uploaded.secure_url,
            });

            if (!updated) {
                throw new Error("User row missing after create");
            }
        } catch (error) {
            // The image is optional: log, clean up, and still let registration succeed
            this.logger.error("Profile image attach failed: ", error);

            if (publicId) {
                await this.cloudinaryService.deleteImage(publicId);
            }
        }
    }

    async register(dto: RegisterDto, file?: Express.Multer.File) {
        const token = generateCryptoToken();
        let newUser: { id: string; email: string };

        try {
            const passwordHash = await this.passwordService.hash(dto.password);

            const user = {
                firstName: dto.firstName,
                lastName: dto.lastName,
                email: dto.email,
                passwordHash,
            };

            newUser = await db.orm.public.User.select("id", "email").create({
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

        if (file) {
            await this.attachProfileImage(newUser.id, file);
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

    async verifyEmail(dto: VerifyEmailDto) {
        try {
            const tokenHash = hashCryptoToken(dto.token);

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
                message: "Your account has been verified successfully!",
            };
        } catch (error) {
            this.logger.error(error);
            throw error;
        }
    }

    async resendVerification(dto: ResendVerificationDto) {
        const token = generateCryptoToken();
        let user: { id: string; email: string } | null = null;
        let issued = false;

        try {
            user = await db.orm.public.User.select("id", "email").first({
                email: dto.email,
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
                }).updateAll({
                    usedAt: new Date(),
                });

                await tx.orm.public.UserToken.create({
                    userId: user?.id,
                    type: "EMAIL_VERIFICATION",
                    tokenHash: hashCryptoToken(token),
                    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
                });
            });

            issued = true;
        } catch (error) {
            this.logger.error(error);
            throw error;
        }

        if (user && issued) {
            this.mailService
                .sendVerificationEmail(user.email, token)
                .catch((err) =>
                    this.logger.error("Verification email failed: ", err),
                );
        }
    }

    async login(dto: LoginDto) {
        try {
            const user = await db.orm.public.User.select(
                "id",
                "email",
                "passwordHash",
                "status",
            ).first({ email: dto.email, deletedAt: null });

            if (!user || !user.email || !user.passwordHash) {
                throw new UnauthorizedException("Invalid email or password!");
            }

            const isPasswordVerified = await this.passwordService.verify(
                dto.password,
                user.passwordHash,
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

            const accessSecret =
                this.configService.getOrThrow<string>("jwt.accessSecret");
            const issuer = this.configService.getOrThrow<string>("jwt.issuer");
            const audience =
                this.configService.getOrThrow<string>("jwt.audience");

            const accessToken = generateJwtToken({}, accessSecret, {
                expiresIn: "15m",
                issuer,
                audience,
                subject: user.id,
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

            const user = await db.orm.public.User.select("email").first({
                id: storedToken.userId,
                status: "ACTIVE",
                deletedAt: null,
            });

            if (!user) {
                await db.orm.public.RefreshToken.where({
                    userId: storedToken.userId,
                    revokedAt: null,
                }).updateAll({ revokedAt: new Date() });

                throw new UnauthorizedException(
                    "Invalid or expired refresh token",
                );
            }

            const accessSecret =
                this.configService.getOrThrow<string>("jwt.accessSecret");
            const issuer = this.configService.getOrThrow<string>("jwt.issuer");
            const audience =
                this.configService.getOrThrow<string>("jwt.audience");

            const accessToken = generateJwtToken({}, accessSecret, {
                expiresIn: "15m",
                issuer,
                audience,
                subject: storedToken.userId,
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

    async logoutAll(userId: string): Promise<void> {
        try {
            await db.orm.public.RefreshToken.where({
                userId,
                revokedAt: null,
            }).updateAll({
                revokedAt: new Date(),
            });
        } catch (error) {
            this.logger.error(error);
            throw error;
        }
    }

    async forgotPassword(dto: ForgotPasswordDto): Promise<void> {
        const token = generateCryptoToken();

        try {
            const user = await db.orm.public.User.select("id", "email").first({
                email: dto.email,
                status: "ACTIVE",
                deletedAt: null,
            });

            if (!user) return; // same response as success

            const recent = await db.orm.public.UserToken.select("id")
                .where((ut) =>
                    ut.createdAt.gte(new Date(Date.now() - 60 * 1000)),
                )
                .first({ userId: user.id, type: "PASSWORD_RESET" });

            if (recent) return;

            await db.transaction(async (tx) => {
                // Only the newest link should work
                await tx.orm.public.UserToken.where({
                    userId: user.id,
                    type: "PASSWORD_RESET",
                    usedAt: null,
                }).updateAll({ usedAt: new Date() });

                await tx.orm.public.UserToken.create({
                    userId: user.id,
                    type: "PASSWORD_RESET",
                    tokenHash: hashCryptoToken(token),
                    expiresAt: new Date(Date.now() + 15 * 60 * 1000),
                });
            });

            // After commit, not awaited
            this.mailService
                .sendPasswordResetEmail(user.email, token)
                .catch((err) =>
                    this.logger.error("Password reset email failed: ", err),
                );
        } catch (error) {
            this.logger.error(error);
            throw error;
        }
    }

    async resetPassword(dto: ResetPasswordDto): Promise<void> {
        const tokenHash = hashCryptoToken(dto.token);

        // Hash before the transaction: bcrypt is slow, don't hold it open
        const newHashedPassword = await this.passwordService.hash(
            dto.newPassword,
        );

        let email: string = "";

        try {
            await db.transaction(async (tx) => {
                const now = new Date();

                // Atomic claim: only one request can flip usedAt from null
                const claimed = await tx.orm.public.UserToken.select(
                    "userId",
                    "expiresAt",
                )
                    .where({
                        tokenHash,
                        type: "PASSWORD_RESET",
                        usedAt: null,
                    })
                    .update({ usedAt: now });

                // Expiry checked on the claimed row; throwing rolls the claim back
                if (!claimed || claimed.expiresAt <= now) {
                    throw new BadRequestException(
                        "Invalid or expired reset link.",
                    );
                }

                const user = await tx.orm.public.User.where({
                    id: claimed.userId,
                    status: "ACTIVE",
                    deletedAt: null,
                }).update({ passwordHash: newHashedPassword });

                if (!user) {
                    throw new BadRequestException(
                        "Invalid or expired reset link.",
                    );
                }

                // Everyone gets logged out
                await tx.orm.public.RefreshToken.where({
                    userId: claimed.userId,
                    revokedAt: null,
                }).updateAll({ revokedAt: now });

                // Invalidate any other outstanding reset links
                await tx.orm.public.UserToken.where({
                    userId: claimed.userId,
                    type: "PASSWORD_RESET",
                    usedAt: null,
                }).updateAll({ usedAt: now });

                email = user.email;
            });
        } catch (error) {
            this.logger.error(error);
            throw error;
        }

        this.mailService
            .sendPasswordChangedEmail(email)
            .catch((err) =>
                this.logger.error("Password changed email failed: ", err),
            );
    }

    async changePassword(
        userId: string,
        dto: ChangePasswordDto,
    ): Promise<void> {
        try {
            const user = await db.orm.public.User.select(
                "email",
                "passwordHash",
            ).first({
                id: userId,
                status: "ACTIVE",
                deletedAt: null,
            });

            if (!user) {
                throw new UnauthorizedException("Invalid user.");
            }

            if (!user.passwordHash) {
                throw new BadRequestException(
                    "This account has no password. Use forgot password to set one.",
                );
            }

            const matches = await this.passwordService.verify(
                dto.currentPassword,
                user.passwordHash,
            );

            if (!matches)
                throw new BadRequestException("Current password is incorrect.");

            if (dto.currentPassword === dto.newPassword) {
                throw new BadRequestException(
                    "New password must be different.",
                );
            }

            const newHashedPassword = await this.passwordService.hash(
                dto.newPassword,
            );

            await db.transaction(async (tx) => {
                // Compare-and-set on the old hash: a concurrent change can't be overwritten
                const updated = await tx.orm.public.User.where({
                    id: userId,
                    passwordHash: user.passwordHash,
                }).update({ passwordHash: newHashedPassword });

                if (!updated) {
                    throw new BadRequestException(
                        "Password was changed concurrently. Try again.",
                    );
                }

                await tx.orm.public.RefreshToken.where({
                    userId,
                    revokedAt: null,
                }).updateAll({ revokedAt: new Date() });
            });

            this.mailService
                .sendPasswordChangedEmail(user.email)
                .catch((err) =>
                    this.logger.error("Password changed email failed: ", err),
                );
        } catch (error) {
            this.logger.error(error);
            throw error;
        }
    }
}
