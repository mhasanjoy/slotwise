import { Body, Controller, Post, Query } from "@nestjs/common";
import { HttpAdapterHost } from "@nestjs/core";
import { AuthService } from "./auth.service.js";
import { RegisterDto } from "./dto/register.dto.js";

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
    async verifyEmail(@Query("token") token: string) {
        return await this.authService.verifyEmail(token);
    }

    // @Post("login")
    // async login(
    //     @Body() loginDto: LoginDto,
    //     @Res({ passthrough: true }) res: Response,
    // ) {
    //     const { accessToken, refreshToken } =
    //         await this.authService.login(loginDto);

    //     this.adapterHost.httpAdapter.setCookie(
    //         res,
    //         "refreshToken",
    //         refreshToken,
    //         {
    //             httpOnly: true,
    //             secure: process.env.NODE_ENV === "production",
    //             sameSite: "strict",
    //             maxAge: 30 * 24 * 60 * 60,
    //         },
    //     );

    //     return { accessToken };
    // }

    // @Post("refresh-token")
    // refreshToken(@Cookies() cookies: Record<string, string>) {
    //     return this.authService.refreshToken(cookies.refreshToken);
    // }
}
