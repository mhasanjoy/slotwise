import { ConflictException, Injectable } from "@nestjs/common";
import bcrypt from "bcrypt";
import { config } from "../config/index.js";
import { db } from "../prisma/db.js";
import { RegisterDto } from "./dto/register.dto.js";

@Injectable()
export class AuthService {
    async register(registerDto: RegisterDto) {
        try {
            const existingUser = await db.orm.public.User.first({
                email: registerDto.email.toLowerCase(),
            });

            if (existingUser) {
                throw new ConflictException("Email already registered!");
            }

            const hashedPassword = bcrypt.hashSync(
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
            if (error instanceof Error) {
                console.error(error.message);
                throw error;
            }
        }
    }
}
