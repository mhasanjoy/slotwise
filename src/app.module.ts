import {
    MiddlewareConsumer,
    Module,
    NestModule,
    RequestMethod,
} from "@nestjs/common";
import { AuthModule } from "./auth/auth.module.js";
import { CommonModule } from "./common/common.module.js";
import { RequestLoggerMiddleware } from "./common/middlewares/request-logger.middleware.js";
import { PasswordService } from "./common/services/password.service.js";
import { ConfigModule } from "./config/config.module.js";
import { MailModule } from "./mail/mail.module.js";
import { RoleModule } from "./role/role.module.js";

@Module({
    imports: [ConfigModule, AuthModule, MailModule, CommonModule, RoleModule],
    providers: [PasswordService],
})
export class AppModule implements NestModule {
    configure(consumer: MiddlewareConsumer) {
        consumer.apply(RequestLoggerMiddleware).forRoutes({
            path: "{*path}",
            method: RequestMethod.ALL,
        });
    }
}
