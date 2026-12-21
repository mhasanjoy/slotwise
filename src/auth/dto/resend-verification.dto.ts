import { Transform } from "class-transformer";
import { IsEmail, IsNotEmpty } from "class-validator";

export class ResendVerificationDto {
    @Transform(({ value }) =>
        typeof value === "string" ? value.toLowerCase() : value,
    )
    @IsEmail()
    @IsNotEmpty()
    email: string;
}
