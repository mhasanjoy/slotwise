import { Transform } from "class-transformer";
import { IsEmail, IsNotEmpty, IsString } from "class-validator";
import { Password } from "../../common/decorators/password.decorator.js";

export class RegisterDto {
    @IsString()
    @IsNotEmpty()
    firstName: string;

    @IsString()
    @IsNotEmpty()
    lastName: string;

    @Transform(({ value }) =>
        typeof value === "string" ? value.toLowerCase() : value,
    )
    @IsEmail()
    @IsNotEmpty()
    email: string;

    @Password()
    password: string;
}
