import {
    BadRequestException,
    ConflictException,
    Injectable,
    Logger,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import bcrypt from "bcrypt";
import { generateCryptoToken, hashCryptoToken } from "../common/utils/token.js";
import { MailService } from "../mail/mail.service.js";
import { db } from "../prisma/db.js";
import { RegisterDto } from "./dto/register.dto.js";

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

            const existingUser = await db.orm.public.User.select("id").first({
                email: registerDto.email.toLowerCase(),
            });

            if (existingUser) {
                throw new ConflictException("Email already registered!");
            }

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
            this.logger.error(error);
            throw error;
        }

        this.mailService
            .sendVerificationEmail(newUser.email, token)
            .catch((err) =>
                this.logger.error("Verification email failed", err),
            );

        return {
            message:
                "Registration successful. Check your email to verify your account.",
        };
    }

    async verifyEmail(token: string) {
        try {
            const tokenHash = hashCryptoToken(token);

            const userToken = await db.orm.public.UserToken.select(
                "id",
                "userId",
                "type",
                "expiresAt",
            ).first({
                tokenHash,
                usedAt: null,
            });

            if (
                !userToken ||
                userToken.type !== "EMAIL_VERIFICATION" ||
                userToken.expiresAt < new Date()
            ) {
                throw new BadRequestException(
                    "Invalid or expired email verification link.",
                );
            }

            await db.transaction(async (tx) => {
                await tx.orm.public.User.where({
                    id: userToken.userId,
                }).update({
                    status: "ACTIVE",
                    emailVerifiedAt: new Date(),
                });

                await tx.orm.public.UserToken.where({
                    id: userToken.id,
                }).update({
                    usedAt: new Date(),
                });
            });

            return {
                message: "Your account have been verified successfully!",
            };
        } catch (error) {
            this.logger.error(error);
            throw error;
        }
    }

    // async login(loginDto: LoginDto) {
    //     try {
    //         const user = await db.orm.public.User.select(
    //             "id",
    //             "email",
    //             "password",
    //             "role",
    //         ).first({ email: loginDto.email });

    //         if (!user) {
    //             throw new NotFoundException("User not found!");
    //         }

    //         if (!user.password) {
    //             throw new UnauthorizedException("Invalid email or password!");
    //         }

    //         const isPasswordVerified = await bcrypt.compare(
    //             loginDto.password,
    //             user.password,
    //         );

    //         if (!isPasswordVerified) {
    //             throw new UnauthorizedException("Invalid email or password!");
    //         }

    //         const payload = {
    //             id: user.id,
    //             email: user.email,
    //             role: user.role,
    //         };

    //         const accessToken = generateJwtToken(
    //             payload,
    //             config.ACCESS_TOKEN_SECRET,
    //             { expiresIn: "10m" },
    //         );

    //         const refreshToken = generateJwtToken(
    //             payload,
    //             config.REFRESH_TOKEN_SECRET,
    //             { expiresIn: "30d" },
    //         );

    //         return { accessToken, refreshToken };
    //     } catch (error) {
    //         console.error(error);
    //         throw error;
    //     }
    // }

    // refreshToken(refreshToken: string) {
    //     try {
    //         if (!refreshToken) {
    //             throw new UnauthorizedException("Refresh token is required");
    //         }

    //         const { id, email, role } = verifyToken(
    //             refreshToken,
    //             config.REFRESH_TOKEN_SECRET,
    //         );

    //         const payload = {
    //             id,
    //             email,
    //             role,
    //         };

    //         const accessToken = generateJwtToken(
    //             payload,
    //             config.ACCESS_TOKEN_SECRET,
    //             { expiresIn: "10m" },
    //         );

    //         return accessToken;
    //     } catch (error) {
    //         throw new UnauthorizedException("Invalid or expired refresh token");
    //     }
    // }
}
