import {
    Body,
    Controller,
    Cookies,
    CookieSerializeOptions,
    Post,
    Res,
} from "@nestjs/common";
import { HttpAdapterHost } from "@nestjs/core";
import { REFRESH_COOKIE, refreshCookieOptions } from "./auth.constants.js";
import { AuthService } from "./auth.service.js";
import { ChangePasswordDto } from "./dto/change-password.dto.js";
import { ForgotPasswordDto } from "./dto/forgot-password.dto.js";
import { LoginDto } from "./dto/login.dto.js";
import { RegisterDto } from "./dto/register.dto.js";
import { ResendVerificationDto } from "./dto/resend-verification.dto.js";
import { ResetPasswordDto } from "./dto/reset-password.dto.js";
import { VerifyEmailDto } from "./dto/verify-email.dto.js";

@Controller("auth")
export class AuthController {
    constructor(
        private readonly authService: AuthService,
        private readonly adapterHost: HttpAdapterHost,
    ) {}

    private readonly setCookieOptions: CookieSerializeOptions = {
        ...refreshCookieOptions,
        path: "/api/v1/auth",
        maxAge: 30 * 24 * 60 * 60,
    };

    private readonly clearCookieOptions: CookieSerializeOptions = {
        ...refreshCookieOptions,
        path: "/api/v1",
    };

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
            REFRESH_COOKIE,
            refreshToken,
            this.setCookieOptions,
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
                REFRESH_COOKIE,
                refreshToken,
                this.setCookieOptions,
            );

            return { accessToken };
        } catch (error) {
            this.adapterHost.httpAdapter.clearCookie(
                res,
                REFRESH_COOKIE,
                this.clearCookieOptions,
            );

            throw error;
        }
    }

    @Post("logout")
    async logout(
        @Cookies() cookies: Record<string, string>,
        @Res({ passthrough: true }) res: Response,
    ) {
        await this.authService.logout(cookies?.refreshToken);

        this.adapterHost.httpAdapter.clearCookie(
            res,
            REFRESH_COOKIE,
            this.clearCookieOptions,
        );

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

        this.adapterHost.httpAdapter.clearCookie(
            res,
            REFRESH_COOKIE,
            this.clearCookieOptions,
        );

        return {
            message: "Logged out from all devices successfully",
        };
    }

    @Post("forgot-password")
    async forgotPassword(@Body() forgotPasswordDto: ForgotPasswordDto) {
        await this.authService.forgotPassword(forgotPasswordDto);

        return {
            message:
                "If an account exists, a password reset email has been sent.",
        };
    }

    @Post("reset-password")
    async resetPassword(@Body() resetPasswordDto: ResetPasswordDto) {
        await this.authService.resetPassword(resetPasswordDto);

        return { message: "Password reset successfully. Please log in." };
    }

    @Post("change-password")
    async changePassword(
        // @CurrentUser() user: AuthUser,
        @Body() dto: ChangePasswordDto,
        @Res({ passthrough: true }) res: Response,
    ) {
        // await this.authService.changePassword(user.id, dto);

        // All refresh tokens are revoked, so drop this device's cookie too
        this.adapterHost.httpAdapter.clearCookie(
            res,
            REFRESH_COOKIE,
            this.clearCookieOptions,
        );

        return { message: "Password changed. Please log in again." };
    }
}
