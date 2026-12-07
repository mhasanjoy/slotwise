import {
    MiddlewareConsumer,
    Module,
    NestModule,
    RequestMethod,
} from "@nestjs/common";
import { AuthModule } from "./auth/auth.module.js";
import { RequestLoggerMiddleware } from "./common/middlewares/request-logger.middleware.js";

@Module({
    imports: [AuthModule],
})
export class AppModule implements NestModule {
    configure(consumer: MiddlewareConsumer) {
        consumer.apply(RequestLoggerMiddleware).forRoutes({
            path: "*",
            method: RequestMethod.ALL,
        });
    }
}
