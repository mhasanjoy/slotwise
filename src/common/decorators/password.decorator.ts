import { applyDecorators } from "@nestjs/common";
import { IsNotEmpty, IsString, MaxLength, MinLength } from "class-validator";

export const Password = () =>
    applyDecorators(
        IsString(),
        IsNotEmpty(),
        MinLength(8, { message: "Password must be at least 8 characters" }),
        MaxLength(72, { message: "Password cannot exceed 72 characters" }),
    );
