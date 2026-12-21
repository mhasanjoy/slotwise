import {
    Body,
    Controller,
    Cookies,
    CookieSerializeOptions,
    HttpCode,
    Post,
    Res,
    UploadedFile,
    UseGuards,
} from "@nestjs/common";
import { HttpAdapterHost } from "@nestjs/core";
import type { AuthUser } from "../common/decorators/current-user.decorator.js";
import { CurrentUser } from "../common/decorators/current-user.decorator.js";
import { ImageUpload } from "../common/decorators/image-upload.decorator.js";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard.js";
import { ImageFilePipe } from "../common/pipes/image-file.pipe.js";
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
    @HttpCode(201)
    @ImageUpload("profileImage")
    async register(
        @Body() dto: RegisterDto,
        @UploadedFile(new ImageFilePipe({ required: false }))
        file?: Express.Multer.File,
    ) {
        return await this.authService.register(dto, file);
    }

    @Post("verify-email")
    @HttpCode(200)
    async verifyEmail(@Body() dto: VerifyEmailDto) {
        return await this.authService.verifyEmail(dto);
    }

    @Post("resend-verification")
    @HttpCode(200)
    async resendVerification(@Body() dto: ResendVerificationDto) {
        await this.authService.resendVerification(dto);

        return {
            message:
                "If an account needs verification, a new email has been sent.",
        };
    }

    @Post("login")
    @HttpCode(200)
    async login(
        @Body() dto: LoginDto,
        @Res({ passthrough: true }) res: Response,
    ) {
        const { accessToken, refreshToken } = await this.authService.login(dto);

        this.adapterHost.httpAdapter.setCookie(
            res,
            REFRESH_COOKIE,
            refreshToken,
            this.setCookieOptions,
        );

        return { accessToken };
    }

    @Post("refresh-token")
    @HttpCode(200)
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
    @HttpCode(200)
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

    @UseGuards(JwtAuthGuard)
    @Post("logout-all")
    @HttpCode(200)
    async logoutAll(
        @CurrentUser() user: AuthUser,
        @Res({ passthrough: true }) res: Response,
    ) {
        await this.authService.logoutAll(user.id);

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
    @HttpCode(200)
    async forgotPassword(@Body() dto: ForgotPasswordDto) {
        await this.authService.forgotPassword(dto);

        return {
            message:
                "If an account exists, a password reset email has been sent.",
        };
    }

    @Post("reset-password")
    @HttpCode(200)
    async resetPassword(@Body() dto: ResetPasswordDto) {
        await this.authService.resetPassword(dto);

        return { message: "Password reset successfully. Please log in." };
    }

    @Post("change-password")
    @HttpCode(200)
    async changePassword(
        @CurrentUser() user: AuthUser,
        @Body() dto: ChangePasswordDto,
        @Res({ passthrough: true }) res: Response,
    ) {
        await this.authService.changePassword(user.id, dto);

        // All refresh tokens are revoked, so drop this device's cookie too
        this.adapterHost.httpAdapter.clearCookie(
            res,
            REFRESH_COOKIE,
            this.clearCookieOptions,
        );

        return { message: "Password changed. Please log in again." };
    }
}
