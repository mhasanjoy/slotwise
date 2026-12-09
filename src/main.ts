import { ValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module.js";
import { config } from "./common/config.js";
import { TrimPipe } from "./common/pipes/trim.pipe.js";
import { ResponseInterceptor } from "./common/response.interceptor.js";

async function bootstrap() {
    const app = await NestFactory.create(AppModule);

    app.setGlobalPrefix("/api/v1");

    app.useGlobalPipes(
        new TrimPipe(),
        new ValidationPipe({
            whitelist: true,
            forbidNonWhitelisted: true,
            transform: true,
        }),
    );

    app.useGlobalInterceptors(new ResponseInterceptor());

    await app.listen(config.PORT);
}

await bootstrap();
