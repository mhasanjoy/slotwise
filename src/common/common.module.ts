import { Global, Module } from "@nestjs/common";
import { JwtAuthGuard } from "./guards/jwt-auth.guard.js";
import { CloudinaryService } from "./services/cloudinary.service.js";
import { PasswordService } from "./services/password.service.js";

@Global()
@Module({
    providers: [PasswordService, JwtAuthGuard, CloudinaryService],
    exports: [PasswordService, JwtAuthGuard, CloudinaryService],
})
export class CommonModule {}
