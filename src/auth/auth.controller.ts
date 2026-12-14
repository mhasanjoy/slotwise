import { Body, Controller, Cookies, Post, Res } from "@nestjs/common";
import { HttpAdapterHost } from "@nestjs/core";
import { AuthService } from "./auth.service.js";
import { LoginDto } from "./dto/login.dto.js";
import { RegisterDto } from "./dto/register.dto.js";
import { ResendVerificationDto } from "./dto/resend-verification.dto.js";
import { VerifyEmailDto } from "./dto/verify-email.dto.js";

@Controller("auth")
export class AuthController {
    constructor(
        private readonly authService: AuthService,
        private readonly adapterHost: HttpAdapterHost,
    ) {}

    @Post("register")
    async register(@Body() registerDto: RegisterDto) {
        return await this.authService.register(registerDto);
    }

    @Post("verify-email")
    async verifyEmail(@Body("token") verifyEmailDto: VerifyEmailDto) {
        return await this.authService.verifyEmail(verifyEmailDto);
    }

    @Post("resend-verification")
    async resendVerification(@Body() dto: ResendVerificationDto) {
        await this.authService.resendVerification(dto.email.toLowerCase());

        return {
            message:
                "If an account needs verification, a new email has been sent.",
        };
    }

    @Post("login")
    async login(
        @Body() loginDto: LoginDto,
        @Res({ passthrough: true }) res: Response,
    ) {
        const { accessToken, refreshToken } =
            await this.authService.login(loginDto);

        this.adapterHost.httpAdapter.setCookie(
            res,
            "refreshToken",
            refreshToken,
            {
                httpOnly: true,
                secure: process.env.NODE_ENV === "production",
                sameSite: "strict",
                path: "/api/v1/auth",
                maxAge: 30 * 24 * 60 * 60,
            },
        );

        return { accessToken };
    }

    @Post("refresh-token")
    async refreshToken(
        @Cookies() cookies: Record<string, string>,
        @Res({ passthrough: true }) res: Response,
    ) {
        try {
            const { accessToken, refreshToken } =
                await this.authService.refreshToken(cookies?.refreshToken);

            this.adapterHost.httpAdapter.setCookie(
                res,
                "refreshToken",
                refreshToken,
                {
                    httpOnly: true,
                    secure: process.env.NODE_ENV === "production",
                    sameSite: "strict",
                    path: "/api/v1/auth",
                    maxAge: 30 * 24 * 60 * 60,
                },
            );

            return { accessToken };
        } catch (error) {
            this.adapterHost.httpAdapter.clearCookie(res, "refreshToken", {
                httpOnly: true,
                secure: process.env.NODE_ENV === "production",
                sameSite: "strict",
                path: "/api/v1/auth",
            });

            throw error;
        }
    }

    @Post("logout")
    async logout(
        @Cookies() cookies: Record<string, string>,
        @Res({ passthrough: true }) res: Response,
    ) {
        await this.authService.logout(cookies?.refreshToken);

        this.adapterHost.httpAdapter.clearCookie(res, "refreshToken", {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "strict",
            path: "/api/v1/auth",
        });

        return {
            message: "Logged out successfully",
        };
    }

    @Post("logout-all")
    async logoutAll(
        @Cookies() cookies: Record<string, string>,
        @Res({ passthrough: true }) res: Response,
    ) {
        await this.authService.logoutAll(cookies?.refreshToken);

        this.adapterHost.httpAdapter.clearCookie(res, "refreshToken", {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "strict",
            path: "/api/v1/auth",
        });

        return {
            message: "Logged out from all devices successfully",
        };
    }
}
