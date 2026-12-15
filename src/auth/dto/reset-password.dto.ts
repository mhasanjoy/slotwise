import { IsNotEmpty, IsString, MaxLength } from "class-validator";
import { Password } from "../../common/decorators/password.decorator.js";

export class ResetPasswordDto {
    @IsString()
    @IsNotEmpty()
    @MaxLength(128)
    token: string;

    @Password()
    newPassword: string;
}
