import { Module } from "@nestjs/common";
import { CommonModule } from "../common/common.module.js";
import { CloudinaryService } from "../common/services/cloudinary.service.js";
import { MailModule } from "../mail/mail.module.js";
import { AuthController } from "./auth.controller.js";
import { AuthService } from "./auth.service.js";

@Module({
    imports: [MailModule, CommonModule, CloudinaryService],
    controllers: [AuthController],
    providers: [AuthService],
})
export class AuthModule {}
