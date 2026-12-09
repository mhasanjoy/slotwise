import {
    ConflictException,
    Injectable,
    NotFoundException,
    UnauthorizedException,
} from "@nestjs/common";
import bcrypt from "bcrypt";
import { config } from "../common/config.js";
import { generateJwtToken, verifyToken } from "../common/utils/jwt.js";
import { db } from "../prisma/db.js";
import { LoginDto } from "./dto/login.dto.js";
import { RegisterDto } from "./dto/register.dto.js";

@Injectable()
export class AuthService {
    async register(registerDto: RegisterDto) {
        try {
            const existingUser = await db.orm.public.User.select("id").first({
                email: registerDto.email.toLowerCase(),
            });

            if (existingUser) {
                throw new ConflictException("Email already registered!");
            }

            const hashedPassword = await bcrypt.hash(
                registerDto.password,
                config.BCRYPT_SALT_ROUNDS,
            );

            const user = {
                firstName: registerDto.firstName,
                lastName: registerDto.lastName,
                email: registerDto.email.toLowerCase(),
                password: hashedPassword,
            };

            const createdUser = await db.orm.public.User.create(user);
            const { password, ...newUser } = createdUser;

            return newUser;
        } catch (error) {
            console.error(error);
            throw error;
        }
    }

    async login(loginDto: LoginDto) {
        try {
            const user = await db.orm.public.User.select(
                "id",
                "email",
                "password",
                "role",
            ).first({ email: loginDto.email });

            if (!user) {
                throw new NotFoundException("User not found!");
            }

            if (!user.password) {
                throw new UnauthorizedException("Invalid email or password!");
            }

            const isPasswordVerified = await bcrypt.compare(
                loginDto.password,
                user.password,
            );

            if (!isPasswordVerified) {
                throw new UnauthorizedException("Invalid email or password!");
            }

            const payload = {
                id: user.id,
                email: user.email,
                role: user.role,
            };

            const accessToken = generateJwtToken(
                payload,
                config.ACCESS_TOKEN_SECRET,
                { expiresIn: "10m" },
            );

            const refreshToken = generateJwtToken(
                payload,
                config.REFRESH_TOKEN_SECRET,
                { expiresIn: "30d" },
            );

            return { accessToken, refreshToken };
        } catch (error) {
            console.error(error);
            throw error;
        }
    }

    refreshToken(refreshToken: string) {
        try {
            if (!refreshToken) {
                throw new UnauthorizedException("Refresh token is required");
            }

            const { id, email, role } = verifyToken(
                refreshToken,
                config.REFRESH_TOKEN_SECRET,
            );

            const payload = {
                id,
                email,
                role,
            };

            const accessToken = generateJwtToken(
                payload,
                config.ACCESS_TOKEN_SECRET,
                { expiresIn: "10m" },
            );

            return accessToken;
        } catch (error) {
            throw new UnauthorizedException("Invalid or expired refresh token");
        }
    }
}
